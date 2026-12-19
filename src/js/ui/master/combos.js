// Stammdaten: Kombinationen (Funktion „Ballistik“) – Waffe + Kaliber + Optik + Munition mit Visierhöhe und Fleck,
// dazu eine Kontrolltabelle aus dem Rechenkern (Standardwetter, kein Wind).
import { normalizeCaliber } from '../../core/ammo.js';
import { buildSetup, checkRanges, computeShots, resultNotes } from '../../core/ballistics/shots.js';
import { comboLabel, comboRowText, describeCombo, parseVelocityText, resolveCombo, sanitizeCombo, sanitizeComboList } from '../../core/combos.js';
import { toNumberOrNull } from '../../core/optics.js';
import { MOA_PER_MRAD } from '../../core/shotPlot.js';
import { store } from '../../store.js';
import { showToast } from '../dialogs.js';
import { addOption, byId, fillSelect } from '../dom.js';
import { confirmRemoveMaster, createMasterRow, emptyHint, expandMasterSection, setError, setMasterSummary } from './common.js';
import { formatFixed, formatPlain } from '../../core/format.js';
import { persist } from '../persist.js';
import { cancelRecordEdit, newRecord, openRecord, recordSaved, registerRecordKind } from '../itemPage.js';

const refs = () => ({ weapons: store.customWeapons, optics: store.customOptics, ammo: store.customAmmo });
const byName = (a, b) => a.localeCompare(b, 'de');
// Klicks mit Richtung: "24 ↑", "3 ↓", "0"; ohne Klickwert "–"
const clickText = (n) => (n === null ? '–' : (n === 0 ? '0' : `${Math.abs(n)} ${n > 0 ? '↑' : '↓'}`));

/* --------------------------------- Liste --------------------------------- */
export function renderComboList() {
  const wrap = byId('comboList');
  if (!wrap) return;
  wrap.innerHTML = '';
  setMasterSummary('masterCombos', String(store.customCombos.length));
  if (!store.customCombos.length) {
    wrap.appendChild(emptyHint('Noch keine Kombinationen. Lege zuerst Waffe, Optik und Munition an, dann „+ Neue Kombination“.'));
    return;
  }
  const r = refs();
  [...store.customCombos]
    .map(c => ({ c, label: comboLabel(c, r), text: comboRowText(c, r) }))
    .sort((a, b) => byName(a.label, b.label))
    .forEach(({ c, label, text }) => wrap.appendChild(createMasterRow({
      title: text.title,
      subtitle: text.gear,
      label,
      onOpen: () => openRecord('combo', c.id)
    })));
}

// Zusatz im Lösch-Dialog von Waffe, Optik und Munition: " In 2 Kombinationen verwendet."
/* -------------------------------- Formular -------------------------------- */
// Auswahl füllen; leer → Hinweis-Eintrag; gespeicherter Wert, der fehlt, bleibt als „(nicht mehr vorhanden)“ wählbar
function fillComboSelect(id, options, value, emptyLabel) {
  const sel = byId(id);
  fillSelect(sel, options, { first: options.length ? null : ['', emptyLabel] });
  if (value && !options.some(([v]) => v === value)) addOption(sel, value, `${value} (nicht mehr vorhanden)`);
  sel.value = value || (options[0] ? options[0][0] : '');
}

function selectedWeapon() {
  return store.customWeapons.find(w => w.id === byId('comboFormWeapon').value) || null;
}

// Kaliber der gewählten Waffe und passende Munition anbieten (Auswahl bleibt erhalten, wenn möglich)
function fillCaliberAndAmmo(caliber, ammoId) {
  const w = selectedWeapon();
  const calibers = w ? w.calibers || [] : [];
  fillComboSelect('comboFormCaliber', calibers.map(c => [c, c]), caliber || calibers[0] || '', '– Waffe ohne Kaliber –');
  const key = normalizeCaliber(byId('comboFormCaliber').value);
  const ammo = store.customAmmo
    .filter(a => key && normalizeCaliber(a.caliber) === key)
    .map(a => [a.id, a.name])
    .sort((a, b) => byName(a[1], b[1]));
  fillComboSelect('comboFormAmmo', ammo, ammoId, '– keine Munition in diesem Kaliber –');
}

function writeComboForm(c) {
  const v = c || {};
  const txt = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
  const weapons = [...store.customWeapons].sort((a, b) => byName(a.name, b.name)).map(w => [w.id, w.name]);
  fillComboSelect('comboFormWeapon', weapons, v.weaponId, '– keine Waffe angelegt –');
  const optics = store.customOptics.map(o => [o.id, o.name]);
  fillComboSelect('comboFormOptic', optics, v.opticId, '– keine Optik angelegt –');
  fillCaliberAndAmmo(v.caliber, v.ammoId);
  byId('comboFormSightHeight').value = txt(v.sightHeightMm);
  byId('comboFormZero').value = txt(v.zeroDistanceM);
  byId('comboFormZeroTemp').value = txt(v.zeroTempC);
  byId('comboFormZeroPressure').value = txt(v.zeroPressureHpa);
  byId('comboFormV0').value = txt(v.measuredV0);
  byId('comboFormName').value = v.name || '';
  byId('comboFormRemark').value = v.remark || '';
}

const NUMBER_FIELDS = [
  ['comboFormSightHeight', 'sightHeightMm', 5, 200, 'Visierhöhe bitte in mm angeben (z. B. 55).'],
  ['comboFormZero', 'zeroDistanceM', 5, 2000, 'Fleck bitte als Entfernung in m angeben (z. B. 50).'],
  ['comboFormZeroTemp', 'zeroTempC', -40, 60, 'Fleck-Temperatur bitte in °C angeben (−40 bis 60).'],
  ['comboFormZeroPressure', 'zeroPressureHpa', 500, 1100, 'Fleck-Luftdruck bitte in hPa angeben (z. B. 1013).']
];

// Formular lesen: { rec } oder { error }
// existing: gespeicherte Kombination – Messpunkte und Abgleich hat das Formular nicht, sie bleiben erhalten
function readComboForm(id, existing = null) {
  const raw = {
    id,
    dope: existing ? existing.dope : [],
    truing: existing ? existing.truing : null,
    weaponId: byId('comboFormWeapon').value,
    caliber: byId('comboFormCaliber').value,
    opticId: byId('comboFormOptic').value,
    ammoId: byId('comboFormAmmo').value,
    name: byId('comboFormName').value,
    remark: byId('comboFormRemark').value
  };
  if (!raw.weaponId) return { error: 'Bitte eine Waffe wählen (zuerst unter „Waffen“ anlegen).' };
  if (!raw.caliber) return { error: 'Die Waffe hat kein Kaliber – bitte bei der Waffe ergänzen.' };
  if (!raw.opticId) return { error: 'Bitte eine Optik wählen (zuerst unter „Optiken“ anlegen).' };
  if (!raw.ammoId) return { error: 'Bitte eine Munition in diesem Kaliber wählen (zuerst unter „Munition“ anlegen).' };
  for (const [inputId, key, min, max, message] of NUMBER_FIELDS) {
    const text = byId(inputId).value.trim();
    const n = toNumberOrNull(text, min, max);
    if (text && n === null) return { error: message };
    raw[key] = n;
  }
  const v0 = parseVelocityText(byId('comboFormV0').value);
  if (!v0) return { error: 'V0 bitte als Geschwindigkeit angeben (z. B. 327 oder 1073 fps).' };
  raw.measuredV0 = v0.value;
  return { rec: sanitizeCombo(raw) };
}

// Kontrolltabelle aus dem aktuellen Formularstand (ohne Speichern)
function renderComboCheck() {
  const body = byId('comboCheckBody');
  body.innerHTML = '';
  const { rec } = readComboForm(store.comboEditId || 'vorschau');
  if (!rec) {
    body.textContent = 'Waffe, Optik und Munition wählen.';
    return;
  }
  const { ok, missing, hints, setup } = buildSetup(rec, refs());
  if (!ok) {
    body.textContent = `Für die Rechnung fehlt: ${missing.join(', ')}.`;
    return;
  }
  const ranges = checkRanges(rec.zeroDistanceM);
  const result = computeShots(setup, { ranges });
  if (!result.ok) {
    body.textContent = result.error;
    return;
  }
  const unit = setup.optic.unit === 'moa' ? 'MOA' : 'mrad';
  const factor = setup.optic.unit === 'moa' ? MOA_PER_MRAD : 1;
  const table = document.createElement('table');
  table.className = 'w-full tabular-nums';
  table.innerHTML = `<thead><tr class="text-slate-400"><th class="text-left font-semibold">Entf.</th><th class="text-right font-semibold">Höhe ${unit}</th><th class="text-right font-semibold">Klicks</th><th class="text-right font-semibold">V m/s</th></tr></thead>`;
  const tbody = document.createElement('tbody');
  result.rows.forEach((row, i) => {
    const tr = document.createElement('tr');
    const cells = row
      ? [`${row.range} m`, formatFixed(row.upMrad * factor, 1), clickText(row.upClicks), String(Math.round(row.velocity))]
      : [`${ranges[i]} m`, '–', '–', '–'];
    cells.forEach((text, i) => {
      const td = document.createElement('td');
      td.className = i ? 'text-right' : 'text-left';
      td.textContent = text;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  body.appendChild(table);
  const saved = store.comboEditId ? store.customCombos.find(c => c.id === store.comboEditId) : null;
  const extra = saved && saved.truing ? ['Mit den Ausgangswerten gerechnet – der Abgleich aus Messpunkten gilt im Rechner.'] : [];
  [...resultNotes(result, setup), ...hints, ...extra].forEach(text => {
    const p = document.createElement('p');
    p.className = 'text-[11px] text-slate-400';
    p.textContent = text;
    body.appendChild(p);
  });
}

export function openComboForm(id = null) {
  const c = id ? store.customCombos.find(x => x.id === id) : null;
  store.comboEditId = c ? c.id : null;
  byId('comboFormTitle').textContent = c ? 'Kombination bearbeiten' : 'Neue Kombination';
  writeComboForm(c);
  setError('comboFormError', '');
  expandMasterSection('masterCombos');
  byId('comboForm').classList.remove('hidden');
  renderComboCheck();
  byId('comboFormWeapon').focus({ preventScroll: true });
}

export function closeComboForm() {
  store.comboEditId = null;
  byId('comboForm').classList.add('hidden');
}

async function saveComboForm() {
  const existing = store.comboEditId ? store.customCombos.find(c => c.id === store.comboEditId) : null;
  const { rec, error } = readComboForm(existing ? existing.id : undefined, existing);
  if (error) return setError('comboFormError', error);
  store.customCombos = sanitizeComboList(existing
    ? store.customCombos.map(c => (c.id === rec.id ? rec : c))
    : [...store.customCombos, rec]);
  recordSaved(rec.id);
  renderComboList();
  showToast(existing ? 'Kombination aktualisiert' : 'Kombination angelegt');
  await persist('customCombos', store.customCombos);
}

function confirmRemoveCombo(id) {
  const c = store.customCombos.find(x => x.id === id);
  if (!c) return;
  confirmRemoveMaster({
    kind: 'combo', id, storeKey: 'customCombos', label: 'Kombination', name: comboLabel(c, refs()),
    note: 'Waffe, Optik und Munition bleiben erhalten.',
    rerender: renderComboList
  });
}

// Detailseite (ui/itemPage.js)
function comboFacts(c) {
  const r = resolveCombo(c, refs());
  const num = (v, unit) => (v === null || v === undefined ? '' : `${formatPlain(v)} ${unit}`);
  return [
    ['Waffe', r.weapon ? r.weapon.name : 'fehlt'], ['Kaliber', c.caliber], ['Optik', r.optic ? r.optic.name : 'fehlt'],
    ['Munition', r.ammo ? r.ammo.name : 'fehlt'],
    ['Visierhöhe', num(c.sightHeightMm, 'mm')], ['Fleck', num(c.zeroDistanceM, 'm')],
    ['Fleck-Temperatur', num(c.zeroTempC, '°C')], ['Fleck-Luftdruck', num(c.zeroPressureHpa, 'hPa')],
    ['V0 gemessen', num(c.measuredV0, 'm/s')], ['Bemerkung', c.remark],
    ['Hinweis', describeCombo(c, refs()).includes('fehlt') ? describeCombo(c, refs()) : '']
  ];
}

export function bindComboEvents() {
  registerRecordKind({
    kind: 'combo', label: 'Kombination', newTitle: 'Neue Kombination', formId: 'comboForm',
    find: (id) => store.customCombos.find(c => c.id === id) || null,
    title: (c) => comboLabel(c, refs()), facts: comboFacts,
    open: openComboForm, close: closeComboForm, remove: confirmRemoveCombo
  });
  byId('btnNewCombo').addEventListener('click', () => newRecord('combo'));
  byId('btnComboFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnComboFormSave').addEventListener('click', saveComboForm);
  byId('comboFormWeapon').addEventListener('change', () => fillCaliberAndAmmo('', byId('comboFormAmmo').value));
  byId('comboFormCaliber').addEventListener('change', () => fillCaliberAndAmmo(byId('comboFormCaliber').value, byId('comboFormAmmo').value));
  document.querySelectorAll('.combo-form-input').forEach(el => {
    el.addEventListener('input', () => { setError('comboFormError', ''); renderComboCheck(); });
    el.addEventListener('change', renderComboCheck);
    if (el.tagName === 'INPUT') {
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveComboForm(); } });
    }
  });
}

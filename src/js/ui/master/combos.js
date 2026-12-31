// Stammdaten: Kombinationen (Funktion „Ballistik“) – Waffe + Kaliber + Optik + Munition mit Visierhöhe und Fleck,
// dazu eine Kontrolltabelle aus dem Rechenkern (Standardwetter, kein Wind).
import { normalizeCaliber } from '../../core/ammo.js';
import { buildSetup, checkRanges, computeShots, resultNotes } from '../../core/ballistics/shots.js';
import { comboGee, geeCheckDefault, geeInfo, geeMakerOff } from '../../core/ballistics/zeroCompare.js';
import { geeCheckText, geeMakerText, geePeakText, geeStaleText } from '../../core/ballistics/text.js';
import { usableClick } from '../../core/ballistics/hold.js';
import { comboLabel, comboRowText, describeCombo, parseVelocityText, resolveCombo, sanitizeCombo, sanitizeComboList } from '../../core/combos.js';
import { unitShort } from '../../core/optics.js';
import { toNumberOrNull } from '../../core/util.js';
import { MOA_PER_MRAD } from '../../core/shotPlot.js';
import { store } from '../../store.js';
import { comboRefs } from '../comboStore.js';
import { addLine, addOption, byId, fillSelect } from '../dom.js';
import { createMasterRow, emptyHint, registerMasterKind, saveMasterRecord, setError, setMasterSummary } from './common.js';
import { compareAlphanumeric, formatFixed, formatPlain, sortByName } from '../../core/format.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord } from '../itemPage.js';

// Klicks mit Richtung: "24 ↑", "3 ↓", "0"; ohne Klickwert "–"
const clickText = (n) => (n === null ? '–' : (n === 0 ? '0' : `${Math.abs(n)} ${n > 0 ? '↑' : '↓'}`));

/* --------------------------------- Liste --------------------------------- */
function renderComboList() {
  const wrap = byId('comboList');
  wrap.innerHTML = '';
  setMasterSummary('masterCombos', String(store.customCombos.length));
  if (!store.customCombos.length) {
    wrap.appendChild(emptyHint('Noch keine Kombinationen angelegt. Lege zuerst Waffe, Optik und Munition an und tippe dann auf „+ Neue Kombination“.'));
    return;
  }
  const r = comboRefs();
  [...store.customCombos]
    .map(c => ({ c, label: comboLabel(c, r), text: comboRowText(c, r) }))
    .sort((a, b) => compareAlphanumeric(a.label, b.label))
    .forEach(({ c, label, text }) => wrap.appendChild(createMasterRow({
      title: text.title,
      subtitle: text.gear,
      label,
      onOpen: () => openRecord('combo', c.id)
    })));
}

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
    .sort((a, b) => compareAlphanumeric(a[1], b[1]));
  fillComboSelect('comboFormAmmo', ammo, ammoId, '– keine Munition in diesem Kaliber –');
}

function writeComboForm(c) {
  const v = c || {};
  const weapons = sortByName(store.customWeapons).map(w => [w.id, w.name]);
  fillComboSelect('comboFormWeapon', weapons, v.weaponId, '– keine Waffe angelegt –');
  const optics = store.customOptics.map(o => [o.id, o.name]);
  fillComboSelect('comboFormOptic', optics, v.opticId, '– keine Optik angelegt –');
  fillCaliberAndAmmo(v.caliber, v.ammoId);
  byId('comboFormSightHeight').value = formatPlain(v.sightHeightMm);
  byId('comboFormZero').value = formatPlain(v.zeroDistanceM);
  byId('comboFormZeroTemp').value = formatPlain(v.zeroTempC);
  byId('comboFormZeroPressure').value = formatPlain(v.zeroPressureHpa);
  byId('comboFormV0').value = formatPlain(v.measuredV0);
  byId('comboFormGee').checked = Boolean(v.zeroGee);
  byId('comboFormGeeCheck').value = formatPlain(v.geeCheckM);
  byId('comboFormName').value = v.name || '';
  byId('comboFormRemark').value = v.remark || '';
}

const NUMBER_FIELDS = [
  ['comboFormSightHeight', 'sightHeightMm', 5, 200, 'Bitte gib die Visierhöhe in mm an (z. B. 55).'],
  ['comboFormZero', 'zeroDistanceM', 5, 2000, 'Bitte gib den Fleck als Entfernung in m an (z. B. 50).'],
  ['comboFormZeroTemp', 'zeroTempC', -40, 60, 'Bitte gib die Fleck-Temperatur in °C an (−40 bis 60).'],
  ['comboFormZeroPressure', 'zeroPressureHpa', 500, 1100, 'Bitte gib den Fleck-Luftdruck in hPa an (z. B. 1013).'],
  ['comboFormGeeCheck', 'geeCheckM', 5, 1000, 'Bitte gib an, auf welche Entfernung du einschießt (in m, z. B. 100).']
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
    remark: byId('comboFormRemark').value,
    zeroGee: byId('comboFormGee').checked
  };
  if (!raw.weaponId) return { error: 'Bitte wähle eine Waffe aus. Lege sie bei Bedarf unter „Waffen“ an.' };
  if (!raw.caliber) return { error: 'Für die Waffe ist kein Kaliber angelegt. Bitte ergänze es bei der Waffe.' };
  if (!raw.opticId) return { error: 'Bitte wähle eine Optik aus. Lege sie bei Bedarf unter „Optiken“ an.' };
  if (!raw.ammoId) return { error: 'Bitte wähle eine Munition in diesem Kaliber aus. Lege sie bei Bedarf unter „Munition“ an.' };
  for (const [inputId, key, min, max, message] of NUMBER_FIELDS) {
    const text = byId(inputId).value.trim();
    const n = toNumberOrNull(text, min, max);
    if (text && n === null) return { error: message };
    raw[key] = n;
  }
  const v0 = parseVelocityText(byId('comboFormV0').value);
  if (!v0) return { error: 'Bitte gib die V0 als Geschwindigkeit an (z. B. 327 oder 1073 fps).' };
  raw.measuredV0 = v0.value;
  return { rec: sanitizeCombo(raw) };
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// GEE (Nutzer 2026-12-31, F1 A): mit Häkchen trägt das Formular die gerechnete GEE als Fleck ein und sperrt das Feld;
// darunter Einschießhilfe, Fleckschuss-Bereich, Herstellerangabe und – bei geänderten Daten – der bisher eingetragene Fleck
function renderComboGee() {
  const on = byId('comboFormGee').checked;
  const zero = byId('comboFormZero');
  zero.readOnly = false;
  zero.classList.remove('border-dashed');
  byId('comboFormGeeBox').classList.toggle('hidden', !on);
  if (!on) return;
  const value = byId('comboFormGeeValue');
  const lines = byId('comboFormGeeLines');
  lines.innerHTML = '';
  value.textContent = '–';
  const { rec, error } = readComboForm(currentRecordId() || 'vorschau');
  if (!rec) return addLine(lines, error || 'Waffe, Optik und Munition wählen.');
  const refs = comboRefs();
  const built = buildSetup({ ...rec, zeroDistanceM: rec.zeroDistanceM ?? 100 }, refs);
  if (!built.ok) return addLine(lines, `Für die GEE fehlt: ${built.missing.filter(m => m !== 'Fleck-Entfernung').join(', ')}.`);
  const info = geeInfo(built.setup, { checkM: rec.geeCheckM });
  if (!info) return addLine(lines, 'Für diese Kombination gibt es keine GEE.');
  zero.value = String(info.gee);
  zero.readOnly = true;
  zero.classList.add('border-dashed');
  value.textContent = `${info.gee} m`;
  byId('comboFormGeeCheck').placeholder = String(geeCheckDefault(info.gee));
  const r = resolveCombo(rec, refs);
  addLine(lines, `Einschießen: ${geeCheckText(info, usableClick(r.optic) ? info.checkClicks : null)}`);
  addLine(lines, capital(geePeakText(info)));
  const makerM = r.ammo && r.ammo.ballistics ? r.ammo.ballistics.geeM ?? null : null;
  const maker = geeMakerText(info.gee, makerM, geeMakerOff(info.gee, makerM));
  if (maker.text) addLine(lines, maker.text);
  if (maker.hint) addLine(lines, maker.hint, 'text-amber-300');
  const saved = store.customCombos.find(c => c.id === currentRecordId());
  if (saved && saved.zeroGee && saved.zeroDistanceM !== info.gee) {
    addLine(lines, `${geeStaleText(info.gee, saved.zeroDistanceM)} „Speichern“ übernimmt ${info.gee} m, danach neu einschießen.`, 'text-gold-300');
  }
}

// Kontrolltabelle aus dem aktuellen Formularstand (ohne Speichern)
function renderComboCheck() {
  renderComboGee();
  const body = byId('comboCheckBody');
  body.innerHTML = '';
  const { rec } = readComboForm(currentRecordId() || 'vorschau');
  if (!rec) {
    body.textContent = 'Waffe, Optik und Munition wählen.';
    return;
  }
  const { ok, missing, hints, setup } = buildSetup(rec, comboRefs());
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
  const unit = unitShort(setup.optic.unit);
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
  const saved = store.customCombos.find(c => c.id === currentRecordId());
  const extra = saved && saved.truing ? ['Berechnet mit den Ausgangswerten. Der Abgleich aus Messpunkten gilt im Rechner.'] : [];
  [...resultNotes(result, setup), ...hints, ...extra].forEach(text => {
    addLine(body, text, 'text-[11px] text-slate-400');
  });
}

function openComboForm(id = null) {
  const c = id ? store.customCombos.find(x => x.id === id) : null;
  writeComboForm(c);
  setError('comboFormError', '');
  byId('comboForm').classList.remove('hidden');
  renderComboCheck();
  byId('comboFormWeapon').focus({ preventScroll: true });
}

export function closeComboForm() {
  byId('comboForm').classList.add('hidden');
}

async function saveComboForm() {
  const existing = store.customCombos.find(c => c.id === currentRecordId()) || null;
  const { rec, error } = readComboForm(existing ? existing.id : undefined, existing);
  if (error) return setError('comboFormError', error);
  await saveMasterRecord({
    storeKey: 'customCombos', rec, label: 'Kombination', errorId: 'comboFormError', sanitizeList: sanitizeComboList,
    uniqueName: false, createdText: () => 'Kombination angelegt'
  });
}

// Detailseite: „auf GEE eingeschossen · auf 100 m 4,0 cm hoch treffen“, bei geänderten Daten der neue Wert
function geeFact(c) {
  const g = comboGee(c, comboRefs(), buildSetup);
  if (!g) return '';
  if (!g.ok) return g.missing.length ? `auf GEE eingeschossen, für die Rechnung fehlt: ${g.missing.join(', ')}` : 'auf GEE eingeschossen';
  const text = `auf GEE eingeschossen · ${geeCheckText(g)}`;
  return g.stale ? `${text} · ${geeStaleText(g.gee, c.zeroDistanceM)} Zum Übernehmen bearbeiten und speichern.` : text;
}

// Detailseite (ui/itemPage.js)
function comboFacts(c) {
  const r = resolveCombo(c, comboRefs());
  const num = (v, unit) => (v === null || v === undefined ? '' : `${formatPlain(v)} ${unit}`);
  return [
    ['Waffe', r.weapon ? r.weapon.name : 'fehlt'], ['Kaliber', c.caliber], ['Optik', r.optic ? r.optic.name : 'fehlt'],
    ['Munition', r.ammo ? r.ammo.name : 'fehlt'],
    ['Visierhöhe', num(c.sightHeightMm, 'mm')], ['Fleck', num(c.zeroDistanceM, 'm')],
    ['Fleck-Temperatur', num(c.zeroTempC, '°C')], ['Fleck-Luftdruck', num(c.zeroPressureHpa, 'hPa')],
    ['V0 gemessen', num(c.measuredV0, 'm/s')], ['GEE', geeFact(c)], ['Bemerkung', c.remark],
    ['Hinweis', describeCombo(c, comboRefs()).includes('fehlt') ? describeCombo(c, comboRefs()) : '']
  ];
}

export function bindComboEvents() {
  registerMasterKind({
    kind: 'combo', storeKey: 'customCombos', label: 'Kombination', listView: 'master:combos', newTitle: 'Neue Kombination', formId: 'comboForm',
    name: (c) => comboLabel(c, comboRefs()), title: (c) => comboLabel(c, comboRefs()), facts: comboFacts,
    removeNote: 'Waffe, Optik und Munition bleiben erhalten.',
    render: renderComboList, open: openComboForm, close: closeComboForm, save: saveComboForm
  });
  byId('btnNewCombo').addEventListener('click', () => newRecord('combo'));
  byId('btnComboFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnComboFormSave').addEventListener('click', saveComboForm);
  byId('comboFormWeapon').addEventListener('change', () => fillCaliberAndAmmo('', byId('comboFormAmmo').value));
  byId('comboFormCaliber').addEventListener('change', () => fillCaliberAndAmmo(byId('comboFormCaliber').value, byId('comboFormAmmo').value));
  document.querySelectorAll('.combo-form-input').forEach(el => {
    el.addEventListener('input', () => { setError('comboFormError', ''); renderComboCheck(); });
    el.addEventListener('change', renderComboCheck);
  });
}

// Munition: Auswahl im Setup der Aktivität, Liste & Formular in den Stammdaten.
import {
  AMMO_VELOCITY_CLASSES, createAmmoId, describeAmmoBallistics, describeAmmoDetails, findAmmoForState, normalizeBulletWeight,
  normalizeCaliber, normalizePackSize, normalizeVelocity, normalizeVelocityUnit, sanitizeAmmoBallistics, sanitizeAmmoRecord
} from '../core/ammo.js';
import { toNumberOrNull } from '../core/optics.js';
import { COMMON_AMMO_MANUFACTURERS, COMMON_BULLET_TYPES, COMMON_CALIBERS } from '../core/constants.js';
import { dbSetMeta } from '../core/db.js';
import { getAmmoForWeapon as selectAmmoForWeapon, sortAmmo } from '../core/masterdata.js';
import { countSessionsUsing } from '../core/refs.js';
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { markDirty } from './draft.js';
import { renderDatalists } from './editor.js';
import { createMasterRow, expandMasterSection, groupHeading, setMasterSummary, usageHint } from './master/common.js';
import { comboUsageHint, renderComboList } from './master/combos.js';
import { applyMasterDataChange } from './sessions.js';

/* ---------- Munitions-Datensätze: Auswahl, Kaliber-Filter, Formular ---------- */
// Munition der aktuellen Aktivität (über die ID, ältere Einträge über die Bezeichnung)
const currentAmmo = () => findAmmoForState(store.customAmmo, store.state);

export function getSortedAmmo() {
  return sortAmmo(store.customAmmo);
}

// Gruppiert (bereits sortierte) Datensätze nach Kaliber: [{ caliber, items }]
export function groupAmmoByCaliber(list) {
  const groups = [];
  const byKey = new Map();
  list.forEach(a => {
    const key = normalizeCaliber(a.caliber);
    if (!byKey.has(key)) {
      const g = { caliber: a.caliber || 'Ohne Kaliber', items: [] };
      byKey.set(key, g);
      groups.push(g);
    }
    byKey.get(key).items.push(a);
  });
  return groups;
}

export async function persistCustomAmmo() {
  try {
    await dbSetMeta('customAmmo', store.customAmmo);
  } catch (err) {
    console.error('Munition speichern fehlgeschlagen:', err);
    showToast('Munition konnte nicht dauerhaft gespeichert werden.');
  }
  renderDatalists();
}

// Munition der Aktivität setzen (null = keine)
export function selectAmmoById(id) {
  const rec = id ? store.customAmmo.find(a => a.id === id) : null;
  if (id && !rec) return;
  const next = rec ? rec.name : '';
  const nextId = rec ? rec.id : '';
  if (store.state.ammo !== next || store.state.ammoId !== nextId) {
    store.state.ammo = next;
    store.state.ammoId = nextId;
    markDirty();
  }
  renderAmmoPresetsUI();
}

const getAmmoForWeapon = () => selectAmmoForWeapon(store.customAmmo, store.customWeapons, store.state);

// Nach einem Waffenwechsel: Munition aus den Stammdaten, die nicht zum neuen Kaliber passt, entfernen
export function clearMismatchedAmmo() {
  const current = currentAmmo();
  if (!current) return;
  const { filtered, list } = getAmmoForWeapon();
  if (filtered && !list.some(a => a.id === current.id)) {
    store.state.ammo = '';
    store.state.ammoId = '';
  }
}

// Auswahlliste im Setup: nur Munition, die zur gewählten Waffe passt
export function renderAmmoPresetsUI() {
  const { weaponCaliber, filtered, list } = getAmmoForWeapon();
  const current = currentAmmo();
  const currentName = (store.state.ammo || '').trim();
  const total = store.customAmmo.length;

  const select = byId('selectAmmoPreset');
  select.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = !total
    ? '— Noch keine Munition in den Stammdaten —'
    : (list.length ? '— Keine Munition —' : `— Keine Munition für ${weaponCaliber} —`);
  select.appendChild(placeholder);

  let selectedId = '';
  const appendOption = (parent, a) => {
    const opt = document.createElement('option');
    opt.value = a.id;
    opt.textContent = a.name;
    if (current && a.id === current.id) selectedId = a.id;
    parent.appendChild(opt);
  };
  if (filtered) {
    list.forEach(a => appendOption(select, a));
  } else {
    groupAmmoByCaliber(list).forEach(g => {
      const og = document.createElement('optgroup');
      og.label = `Kaliber ${g.caliber}`;
      g.items.forEach(a => appendOption(og, a));
      select.appendChild(og);
    });
  }

  // Munition aus einem Eintrag, die nicht (mehr) in den Stammdaten steht oder nicht zur Waffe passt
  if (currentName && !selectedId) {
    const opt = document.createElement('option');
    opt.value = '__current__';
    opt.textContent = `${currentName} (${current ? 'passt nicht zur Waffe' : 'nicht in den Stammdaten'})`;
    select.appendChild(opt);
    selectedId = '__current__';
  }
  select.value = selectedId;

  const infoEl = byId('ammoInfo');
  // Nur Daten der gewählten Munition – keine Bedienhinweise (Stammdaten-Knopf steht im Kartenkopf)
  infoEl.textContent = current && selectedId !== '__current__' ? describeAmmoDetails(current) : '';
  infoEl.classList.toggle('hidden', !infoEl.textContent);

  const warnEl = byId('ammoCaliberWarning');
  const mismatch = Boolean(current && filtered && !list.some(a => a.id === current.id));
  warnEl.textContent = mismatch ? `⚠ Kaliber der Munition (${current.caliber}) passt nicht zur Waffe (${weaponCaliber}).` : '';
  warnEl.classList.toggle('hidden', !mismatch);
}

export function renderAmmoFormDatalists() {
  const calibers = new Map();
  const addCaliber = (c) => {
    const text = String(c || '').trim();
    const key = normalizeCaliber(text);
    if (key && !calibers.has(key)) calibers.set(key, text);
  };
  store.customAmmo.forEach(a => addCaliber(a.caliber));
  store.customWeapons.forEach(w => w.calibers.forEach(addCaliber));
  COMMON_CALIBERS.forEach(addCaliber);

  const calDl = byId('caliberDatalist');
  calDl.innerHTML = '';
  calibers.forEach(text => {
    const o = document.createElement('option'); o.value = text; calDl.appendChild(o);
  });

  fillTextDatalist('bulletTypeDatalist', [...store.customAmmo.map(a => a.bulletType), ...COMMON_BULLET_TYPES]);
  fillTextDatalist('ammoManufacturerDatalist', [...store.customAmmo.map(a => a.manufacturer), ...COMMON_AMMO_MANUFACTURERS]);
  fillTextDatalist('ammoProductDatalist', store.customAmmo.map(a => a.product));

  const classSelect = byId('ammoFormVelocityClass');
  if (!classSelect.options.length) {
    [{ id: '', option: '— keine —' }, ...AMMO_VELOCITY_CLASSES].forEach(c => {
      const o = document.createElement('option'); o.value = c.id; o.textContent = c.option; classSelect.appendChild(o);
    });
  }
}

// Vorschlagsliste ohne Duplikate (Groß/klein egal), erste Schreibweise gewinnt
function fillTextDatalist(id, values) {
  const unique = new Map();
  values.forEach(v => {
    const text = String(v || '').trim();
    if (text && !unique.has(text.toLowerCase())) unique.set(text.toLowerCase(), text);
  });
  const dl = byId(id);
  dl.innerHTML = '';
  unique.forEach(text => {
    const o = document.createElement('option'); o.value = text; dl.appendChild(o);
  });
}

// Formularfelder <-> Datensatz-Felder
const AMMO_FORM_FIELDS = {
  manufacturer: 'ammoFormManufacturer',
  product: 'ammoFormProduct',
  caliber: 'ammoFormCaliber',
  bulletType: 'ammoFormBulletType',
  bulletWeight: 'ammoFormWeight',
  velocityClass: 'ammoFormVelocityClass',
  velocity: 'ammoFormVelocity',
  velocityUnit: 'ammoFormVelocityUnit',
  packSize: 'ammoFormPackSize',
  articleNo: 'ammoFormArticleNo',
  lotNo: 'ammoFormLotNo',
  remark: 'ammoFormRemark'
};

// Ballistik-Angaben: Feld → [Eingabefeld, kleinster, größter Wert, Bezeichnung im Fehlertext] (core/ammo.js: sanitizeAmmoBallistics)
const AMMO_BALLISTICS_FIELDS = {
  bc: ['ammoFormBc', 0.01, 2, 'BC (z. B. 0,120)'],
  bulletLengthMm: ['ammoFormBulletLength', 1, 100, 'Geschosslänge in mm'],
  bulletDiameterMm: ['ammoFormBulletDiameter', 1, 30, 'Durchmesser in mm'],
  testBarrelMm: ['ammoFormTestBarrel', 50, 2000, 'Testlauf in mm'],
  tempCoef: ['ammoFormTempCoef', 0, 10, 'Temperatur-Einfluss in m/s je °C']
};

export function readAmmoForm() {
  return Object.fromEntries(Object.entries(AMMO_FORM_FIELDS).map(([key, id]) => [key, byId(id).value]));
}

// Ballistik-Angaben lesen: { ballistics } oder { error }. Die Felder sind immer da (nur ausgeblendet), damit
// Bearbeiten bei ausgeschalteter Funktion nichts verliert.
function readAmmoBallistics() {
  const raw = { dragModel: byId('ammoFormDrag').value };
  for (const [key, [id, min, max, label]] of Object.entries(AMMO_BALLISTICS_FIELDS)) {
    const text = byId(id).value.trim();
    raw[key] = text;
    if (text && toNumberOrNull(text, min, max) === null) return { error: `${label} bitte als Zahl angeben.` };
  }
  return { ballistics: sanitizeAmmoBallistics(raw) };
}

function writeAmmoForm(rec) {
  Object.entries(AMMO_FORM_FIELDS).forEach(([key, id]) => {
    let value = rec ? String(rec[key] || '') : '';
    if (key === 'bulletWeight') value = value.replace('.', ',');
    if (key === 'velocityUnit') value = value || 'fps';
    byId(id).value = value;
  });
  const b = (rec && rec.ballistics) || {};
  byId('ammoFormDrag').value = b.dragModel || '';
  Object.entries(AMMO_BALLISTICS_FIELDS).forEach(([key, [id]]) => {
    byId(id).value = b[key] === null || b[key] === undefined ? '' : String(b[key]).replace('.', ',');
  });
}

export function setAmmoFormError(message) {
  const el = byId('ammoFormError');
  el.textContent = message || '';
  el.classList.toggle('hidden', !message);
}

export function updateAmmoFormPreview() {
  // Ungültige Zahlen fallen in der Vorschau weg; der Fehler kommt beim Speichern
  const rec = sanitizeAmmoRecord({ ...readAmmoForm(), id: 'preview' });
  byId('ammoFormPreview').textContent = rec ? rec.name : '–';
  const details = byId('ammoFormDetails');
  details.textContent = rec ? describeAmmoDetails({ ...rec, remark: '' }) : ''; // z. B. Gramm und m/s umgerechnet
  details.classList.toggle('hidden', !details.textContent);
}

export function isAmmoFormOpen() {
  return !byId('ammoForm').classList.contains('hidden');
}

export function openAmmoForm(editId = null) {
  const rec = editId ? store.customAmmo.find(a => a.id === editId) : null;
  if (editId && !rec) return;
  store.ammoEditId = rec ? rec.id : null;

  byId('ammoFormTitle').textContent = rec ? 'Munition bearbeiten' : 'Neue Munition anlegen';
  byId('btnAmmoFormSave').textContent = rec ? 'Änderungen speichern' : 'Speichern';
  byId('btnAmmoFormSaveCopy').classList.toggle('hidden', !rec);

  renderAmmoFormDatalists();
  writeAmmoForm(rec);
  setAmmoFormError('');
  updateAmmoFormPreview();

  expandMasterSection('masterAmmo');
  const form = byId('ammoForm');
  form.classList.remove('hidden');
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  byId('ammoFormManufacturer').focus({ preventScroll: true });
}

export function closeAmmoForm() {
  store.ammoEditId = null;
  setAmmoFormError('');
  byId('ammoForm').classList.add('hidden');
}

// asNew: bearbeiteten Datensatz als Vorlage für einen neuen nutzen (z. B. neues Los)
export async function saveAmmoForm({ asNew = false } = {}) {
  const d = readAmmoForm();
  if (!d.manufacturer.trim()) return setAmmoFormError('Bitte einen Hersteller angeben.');
  if (!d.caliber.trim()) return setAmmoFormError('Bitte ein Kaliber angeben.');
  const weight = normalizeBulletWeight(d.bulletWeight);
  if (weight === null) return setAmmoFormError('Gewicht bitte als Zahl in grain angeben (z. B. 124 oder 40,5).');
  const velocity = normalizeVelocity(d.velocity);
  if (velocity === null) return setAmmoFormError('V0 bitte als Zahl angeben (z. B. 1240 fps oder 378 m/s).');
  const packSize = normalizePackSize(d.packSize);
  if (packSize === null) return setAmmoFormError('Stück pro Packung bitte als ganze Zahl angeben (z. B. 50).');
  const { ballistics, error } = readAmmoBallistics();
  if (error) return setAmmoFormError(error);

  const editId = asNew ? null : store.ammoEditId;
  const existing = editId ? store.customAmmo.find(a => a.id === editId) : null;
  if (editId && !existing) {
    closeAmmoForm();
    return;
  }

  const rec = sanitizeAmmoRecord({ ...d, id: existing ? existing.id : createAmmoId(), bulletWeight: weight, velocity, velocityUnit: normalizeVelocityUnit(d.velocityUnit, d.velocity), packSize, ballistics });
  if (!rec) return setAmmoFormError('Bitte die Munition genauer beschreiben.');
  const duplicate = store.customAmmo.some(a => a.id !== rec.id && a.name.toLowerCase() === rec.name.toLowerCase());
  if (duplicate) return setAmmoFormError(`„${rec.name}“ ist bereits als Datensatz vorhanden.`);

  if (existing) {
    store.customAmmo = store.customAmmo.map(a => (a.id === rec.id ? rec : a));
    showToast('Munitions-Datensatz aktualisiert');
  } else {
    store.customAmmo.push(rec);
    showToast(`${rec.name} angelegt`);
  }

  closeAmmoForm();
  renderAmmoPresetsUI();
  renderAmmoList();
  await persistCustomAmmo();
  // Neue Bezeichnung in alle Einträge übernehmen, die diese Munition verwenden (über die ID)
  if (existing) {
    await applyMasterDataChange();
  }
}

export function confirmRemoveAmmo(id) {
  const rec = store.customAmmo.find(a => a.id === id);
  if (!rec) return;
  openConfirm(
    'Munition entfernen?',
    `„${rec.name}“ aus den Munitions-Datensätzen entfernen?${usageHint(countSessionsUsing(store.sessions, 'ammoId', id))}${comboUsageHint('ammoId', id)} Bereits gespeicherte Trainings behalten ihre Munitionsangabe.`,
    async () => {
      store.customAmmo = store.customAmmo.filter(a => a.id !== id);
      if (store.ammoEditId === id) closeAmmoForm();
      renderAmmoPresetsUI();
      renderAmmoList();
      await persistCustomAmmo();
      showToast('Munitions-Datensatz entfernt');
    }
  );
}

// Stammdaten: Liste aller Munitions-Datensätze, nach Kaliber gruppiert
export function renderAmmoList() {
  const wrap = byId('ammoList');
  wrap.innerHTML = '';
  renderComboList(); // Namen in den Kombinationen
  setMasterSummary('masterAmmo', String(store.customAmmo.length));
  const sorted = getSortedAmmo();
  if (!sorted.length) {
    const p = document.createElement('p');
    p.className = 'text-xs text-slate-400 leading-relaxed';
    p.textContent = 'Noch keine Munition. Über „+ Neue Munition“ anlegen.';
    wrap.appendChild(p);
    return;
  }
  groupAmmoByCaliber(sorted).forEach(g => {
    wrap.appendChild(groupHeading(g.caliber));
    g.items.forEach(a => wrap.appendChild(createMasterRow({
      title: a.name,
      subtitle: [describeAmmoDetails(a), store.ballisticsEnabled ? describeAmmoBallistics(a.ballistics) : ''].filter(Boolean).join(' · '),
      onEdit: () => openAmmoForm(a.id),
      onRemove: () => confirmRemoveAmmo(a.id)
    })));
  });
}

export function bindAmmoFormEvents() {
  byId('btnNewAmmo').addEventListener('click', () => openAmmoForm());
  byId('btnAmmoFormClose').addEventListener('click', closeAmmoForm);
  byId('btnAmmoFormCancel').addEventListener('click', closeAmmoForm);
  byId('btnAmmoFormSave').addEventListener('click', () => saveAmmoForm());
  byId('btnAmmoFormSaveCopy').addEventListener('click', () => saveAmmoForm({ asNew: true }));
  document.querySelectorAll('.ammo-form-input').forEach(inp => {
    inp.addEventListener('input', () => { setAmmoFormError(''); updateAmmoFormPreview(); });
    inp.addEventListener('change', updateAmmoFormPreview);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveAmmoForm(); } });
  });
}

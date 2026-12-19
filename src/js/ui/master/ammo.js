// Stammdaten: Munition – Liste und Formular (Auswahl im Setup des Eintrags: ../ammo.js).
import {
  AMMO_VELOCITY_CLASSES, createAmmoId, describeAmmoBallistics, describeAmmoDetails, formatBulletWeight, formatBulletWeightGrams,
  formatVelocity, normalizeBulletWeight, velocityClassLabel,
  normalizeCaliber, normalizePackSize, normalizeVelocity, normalizeVelocityUnit, sanitizeAmmoBallistics,
  sanitizeAmmoRecord
} from '../../core/ammo.js';
import { toNumberOrNull } from '../../core/optics.js';
import { COMMON_AMMO_MANUFACTURERS, COMMON_BULLET_TYPES, COMMON_CALIBERS } from '../../core/constants.js';
import { store } from '../../store.js';
import { showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { confirmRemoveMaster, createMasterRow, expandMasterSection, groupHeading, setError, setMasterSummary } from './common.js';
import { renderComboList } from './combos.js';
import { applyMasterDataChange } from '../sessions.js';
import { getSortedAmmo, groupAmmoByCaliber, persistCustomAmmo, renderAmmoPresetsUI } from '../ammo.js';
import { cancelRecordEdit, newRecord, openRecord, recordSaved, registerRecordKind } from '../itemPage.js';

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

function readAmmoForm() {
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

function updateAmmoFormPreview() {
  // Ungültige Zahlen fallen in der Vorschau weg; der Fehler kommt beim Speichern
  const rec = sanitizeAmmoRecord({ ...readAmmoForm(), id: 'preview' });
  byId('ammoFormPreview').textContent = rec ? rec.name : '–';
  const details = byId('ammoFormDetails');
  details.textContent = rec ? describeAmmoDetails({ ...rec, remark: '' }) : ''; // z. B. Gramm und m/s umgerechnet
  details.classList.toggle('hidden', !details.textContent);
}

function openAmmoForm(editId = null) {
  const rec = editId ? store.customAmmo.find(a => a.id === editId) : null;
  if (editId && !rec) return;
  store.ammoEditId = rec ? rec.id : null;

  byId('ammoFormTitle').textContent = rec ? 'Munition bearbeiten' : 'Neue Munition anlegen';
  byId('btnAmmoFormSave').textContent = rec ? 'Änderungen speichern' : 'Speichern';
  byId('btnAmmoFormSaveCopy').classList.toggle('hidden', !rec);

  renderAmmoFormDatalists();
  writeAmmoForm(rec);
  setError('ammoFormError', '');
  updateAmmoFormPreview();

  expandMasterSection('masterAmmo');
  const form = byId('ammoForm');
  form.classList.remove('hidden');
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  byId('ammoFormManufacturer').focus({ preventScroll: true });
}

export function closeAmmoForm() {
  store.ammoEditId = null;
  setError('ammoFormError', '');
  byId('ammoForm').classList.add('hidden');
}

// asNew: bearbeiteten Datensatz als Vorlage für einen neuen nutzen (z. B. neues Los)
async function saveAmmoForm({ asNew = false } = {}) {
  const d = readAmmoForm();
  if (!d.manufacturer.trim()) return setError('ammoFormError', 'Bitte einen Hersteller angeben.');
  if (!d.caliber.trim()) return setError('ammoFormError', 'Bitte ein Kaliber angeben.');
  const weight = normalizeBulletWeight(d.bulletWeight);
  if (weight === null) return setError('ammoFormError', 'Gewicht bitte als Zahl in grain angeben (z. B. 124 oder 40,5).');
  const velocity = normalizeVelocity(d.velocity);
  if (velocity === null) return setError('ammoFormError', 'V0 bitte als Zahl angeben (z. B. 1240 fps oder 378 m/s).');
  const packSize = normalizePackSize(d.packSize);
  if (packSize === null) return setError('ammoFormError', 'Stück pro Packung bitte als ganze Zahl angeben (z. B. 50).');
  const { ballistics, error } = readAmmoBallistics();
  if (error) return setError('ammoFormError', error);

  const editId = asNew ? null : store.ammoEditId;
  const existing = editId ? store.customAmmo.find(a => a.id === editId) : null;
  if (editId && !existing) return setError('ammoFormError', 'Dieser Datensatz ist nicht mehr vorhanden.');

  const rec = sanitizeAmmoRecord({ ...d, id: existing ? existing.id : createAmmoId(), bulletWeight: weight, velocity, velocityUnit: normalizeVelocityUnit(d.velocityUnit, d.velocity), packSize, ballistics });
  if (!rec) return setError('ammoFormError', 'Bitte die Munition genauer beschreiben.');
  const duplicate = store.customAmmo.some(a => a.id !== rec.id && a.name.toLowerCase() === rec.name.toLowerCase());
  if (duplicate) return setError('ammoFormError', `„${rec.name}“ ist bereits als Datensatz vorhanden.`);

  if (existing) {
    store.customAmmo = store.customAmmo.map(a => (a.id === rec.id ? rec : a));
    showToast('Munitions-Datensatz aktualisiert');
  } else {
    store.customAmmo.push(rec);
    showToast(`${rec.name} angelegt`);
  }

  recordSaved(rec.id);
  renderAmmoPresetsUI();
  renderAmmoList();
  await persistCustomAmmo();
  // Neue Bezeichnung in alle Einträge übernehmen, die diese Munition verwenden (über die ID)
  if (existing) {
    await applyMasterDataChange();
  }
}

function confirmRemoveAmmo(id) {
  const rec = store.customAmmo.find(a => a.id === id);
  if (!rec) return;
  confirmRemoveMaster({
    kind: 'ammo', id, storeKey: 'customAmmo', label: 'Munition', name: rec.name,
    rerender: () => { renderAmmoPresetsUI(); renderAmmoList(); }
  });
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
      onOpen: () => openRecord('ammo', a.id)
    })));
  });
}

// Detailseite (ui/itemPage.js)
function ammoFacts(a) {
  const b = a.ballistics;
  return [
    ['Hersteller', a.manufacturer], ['Produktlinie', a.product], ['Kaliber', a.caliber], ['Geschosstyp', a.bulletType],
    ['Gewicht', a.bulletWeight ? `${formatBulletWeight(a.bulletWeight)} / ${formatBulletWeightGrams(a.bulletWeight)}` : ''],
    ['Geschwindigkeit', velocityClassLabel(a.velocityClass)], ['V0', formatVelocity(a.velocity, a.velocityUnit)],
    ['Stück / Packung', a.packSize], ['Artikel-Nr.', a.articleNo], ['Los-Nr.', a.lotNo], ['Bemerkung', a.remark],
    ['Ballistik', store.ballisticsEnabled && b ? describeAmmoBallistics(b) : '']
  ];
}

export function bindAmmoFormEvents() {
  registerRecordKind({
    kind: 'ammo', label: 'Munition', newTitle: 'Neue Munition', formId: 'ammoForm',
    find: (id) => store.customAmmo.find(a => a.id === id) || null,
    title: (a) => a.name, facts: ammoFacts,
    open: openAmmoForm, close: closeAmmoForm, remove: confirmRemoveAmmo
  });
  byId('btnNewAmmo').addEventListener('click', () => newRecord('ammo'));
  byId('btnAmmoFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnAmmoFormSave').addEventListener('click', () => saveAmmoForm());
  byId('btnAmmoFormSaveCopy').addEventListener('click', () => saveAmmoForm({ asNew: true }));
  document.querySelectorAll('.ammo-form-input').forEach(inp => {
    inp.addEventListener('input', () => { setError('ammoFormError', ''); updateAmmoFormPreview(); });
    inp.addEventListener('change', updateAmmoFormPreview);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveAmmoForm(); } });
  });
}

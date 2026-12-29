// Stammdaten: Munition – Liste und Formular (Auswahl im Setup des Eintrags: ../ammo.js).
import {
  AMMO_VELOCITY_CLASSES, createAmmoId, describeAmmoBallistics, describeAmmoDetails, formatBulletWeight, formatBulletWeightGrams,
  formatVelocity, normalizeBulletWeight, velocityClassLabel,
  normalizeCaliber, normalizePackSize, normalizeVelocity, normalizeVelocityUnit, sanitizeAmmoBallistics,
  sanitizeAmmoRecord
} from '../../core/ammo.js';
import { toNumberOrNull } from '../../core/util.js';
import { COMMON_AMMO_MANUFACTURERS, COMMON_BULLET_TYPES, COMMON_CALIBERS } from '../../core/constants.js';
import { store } from '../../store.js';
import { byId, fillDatalist, fillSelect } from '../dom.js';
import { createMasterRow, emptyHint, groupHeading, registerMasterKind, saveMasterRecord, setError, setMasterSummary } from './common.js';
import { getSortedAmmo, groupAmmoByCaliber, persistCustomAmmo } from '../ammo.js';
import { shortCodeFact } from './codes.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord, openRecordEditor } from '../itemPage.js';
import { formatPlain } from '../../core/format.js';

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

  fillDatalist('caliberDatalist', [...calibers.values()]);
  fillDatalist('bulletTypeDatalist', [...store.customAmmo.map(a => a.bulletType), ...COMMON_BULLET_TYPES]);
  fillDatalist('ammoManufacturerDatalist', [...store.customAmmo.map(a => a.manufacturer), ...COMMON_AMMO_MANUFACTURERS]);
  fillDatalist('ammoProductDatalist', store.customAmmo.map(a => a.product));

  const classSelect = byId('ammoFormVelocityClass');
  if (!classSelect.options.length) {
    fillSelect(classSelect, AMMO_VELOCITY_CLASSES.map(c => [c.id, c.option]), { first: ['', '— keine —'] });
  }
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
    if (text && toNumberOrNull(text, min, max) === null) return { error: `${label}: Bitte gib eine Zahl an.` };
  }
  return { ballistics: sanitizeAmmoBallistics(raw) };
}

function writeAmmoForm(rec) {
  Object.entries(AMMO_FORM_FIELDS).forEach(([key, id]) => {
    let value = rec ? String(rec[key] || '') : '';
    if (key === 'bulletWeight') value = formatPlain(value);
    if (key === 'velocityUnit') value = value || 'fps';
    byId(id).value = value;
  });
  const b = (rec && rec.ballistics) || {};
  byId('ammoFormDrag').value = b.dragModel || '';
  Object.entries(AMMO_BALLISTICS_FIELDS).forEach(([key, [id]]) => {
    byId(id).value = formatPlain(b[key]);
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

// Vorausgefüllt aus dem Munitions-Link der KI (ui/ammoLink.js): { rec, changed, note } bis zum nächsten Öffnen des Formulars
let prefill = null;

// Feld des Formulars zu einem Feld des Datensatzes („ballistics.bc“ für die Ballistik)
const fieldId = (key) => {
  if (key === 'ballistics.dragModel') return 'ammoFormDrag';
  if (key.startsWith('ballistics.')) return (AMMO_BALLISTICS_FIELDS[key.slice(11)] || [])[0];
  return AMMO_FORM_FIELDS[key];
};

// Werte der KI gold umranden; die Markierung verschwindet mit der ersten Änderung des Felds oder beim Schließen
function markKiFields(changed, note) {
  document.querySelectorAll('#ammoForm .field-ki').forEach(el => el.classList.remove('field-ki'));
  (changed || []).map(fieldId).filter(Boolean).forEach(id => byId(id).classList.add('field-ki'));
  byId('ammoFormKiNote').textContent = note || '';
  byId('ammoFormKiNote').classList.toggle('hidden', !note);
}

/**
 * Formular mit den Werten aus dem Munitions-Link öffnen: neu (id = null) oder die vorhandene Munition (E2 A).
 * Gespeichert wird erst mit „Speichern“; Verlassen ohne Speichern fragt nach.
 */
export function openAmmoPrefilled({ id = null, rec, changed, note }) {
  prefill = { rec, changed, note };
  if (id) openRecordEditor('ammo', id, { unsaved: true });
  else newRecord('ammo', { unsaved: true });
}

function openAmmoForm(editId = null) {
  const rec = editId ? store.customAmmo.find(a => a.id === editId) : null;
  if (editId && !rec) return;
  const fromLink = prefill;
  prefill = null;

  byId('btnAmmoFormSave').textContent = rec ? 'Änderungen speichern' : 'Speichern';
  byId('btnAmmoFormSaveCopy').classList.toggle('hidden', !rec);

  renderAmmoFormDatalists();
  writeAmmoForm(fromLink ? fromLink.rec : rec);
  markKiFields(fromLink && fromLink.changed, fromLink && fromLink.note);
  setError('ammoFormError', '');
  updateAmmoFormPreview();

  const form = byId('ammoForm');
  form.classList.remove('hidden');
  byId('ammoFormManufacturer').focus({ preventScroll: true });
}

function closeAmmoForm() {
  setError('ammoFormError', '');
  markKiFields(null, '');
  byId('ammoForm').classList.add('hidden');
}

// asNew: bearbeiteten Datensatz als Vorlage für einen neuen nutzen (z. B. neues Los)
async function saveAmmoForm({ asNew = false } = {}) {
  const d = readAmmoForm();
  if (!d.manufacturer.trim()) return setError('ammoFormError', 'Bitte gib einen Hersteller an.');
  if (!d.caliber.trim()) return setError('ammoFormError', 'Bitte gib ein Kaliber an.');
  const weight = normalizeBulletWeight(d.bulletWeight);
  if (weight === null) return setError('ammoFormError', 'Bitte gib das Gewicht als Zahl in Grain an (z. B. 124 oder 40,5).');
  const velocity = normalizeVelocity(d.velocity);
  if (velocity === null) return setError('ammoFormError', 'Bitte gib die V0 als Zahl an (z. B. 1240 fps oder 378 m/s).');
  const packSize = normalizePackSize(d.packSize);
  if (packSize === null) return setError('ammoFormError', 'Bitte gib die Stückzahl pro Packung als ganze Zahl an (z. B. 50).');
  const { ballistics, error } = readAmmoBallistics();
  if (error) return setError('ammoFormError', error);

  const editId = asNew ? null : currentRecordId();
  const existing = editId ? store.customAmmo.find(a => a.id === editId) : null;
  if (editId && !existing) return setError('ammoFormError', 'Dieser Datensatz ist nicht mehr vorhanden.');

  const rec = sanitizeAmmoRecord({ ...d, id: existing ? existing.id : createAmmoId(), bulletWeight: weight, velocity, velocityUnit: normalizeVelocityUnit(d.velocityUnit, d.velocity), packSize, ballistics });
  if (!rec) return setError('ammoFormError', 'Bitte beschreibe die Munition genauer.');
  await saveMasterRecord({
    storeKey: 'customAmmo', rec, label: 'Munition', errorId: 'ammoFormError', persistList: persistCustomAmmo,
    duplicateText: (r) => `„${r.name}“ ist bereits als Datensatz vorhanden.`, updatedText: 'Munitions-Datensatz aktualisiert',
    relink: true // Neue Bezeichnung in alle Einträge übernehmen, die diese Munition verwenden (über die ID)
  });
}

// Stammdaten: Liste aller Munitions-Datensätze, nach Kaliber gruppiert
function renderAmmoList() {
  const wrap = byId('ammoList');
  wrap.innerHTML = '';
  setMasterSummary('masterAmmo', String(store.customAmmo.length));
  const sorted = getSortedAmmo();
  if (!sorted.length) {
    wrap.appendChild(emptyHint('Noch keine Munition angelegt. Tippe auf „+ Neue Munition“.'));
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
    shortCodeFact('ammo', a.id), ['Stück / Packung', a.packSize], ['Artikel-Nr.', a.articleNo], ['Los-Nr.', a.lotNo], ['Bemerkung', a.remark],
    ['Ballistik', store.ballisticsEnabled && b ? describeAmmoBallistics(b) : '']
  ];
}

export function bindAmmoFormEvents() {
  registerMasterKind({
    kind: 'ammo', storeKey: 'customAmmo', label: 'Munition', section: 'masterAmmo', newTitle: 'Neue Munition', formId: 'ammoForm',
    name: (a) => a.name, title: (a) => a.name, facts: ammoFacts,
    render: renderAmmoList, open: openAmmoForm, close: closeAmmoForm, save: () => saveAmmoForm()
  });
  byId('btnNewAmmo').addEventListener('click', () => newRecord('ammo'));
  byId('btnAmmoFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnAmmoFormSave').addEventListener('click', () => saveAmmoForm());
  byId('btnAmmoFormSaveCopy').addEventListener('click', () => saveAmmoForm({ asNew: true }));
  document.querySelectorAll('.ammo-form-input').forEach(inp => {
    inp.addEventListener('input', () => { setError('ammoFormError', ''); inp.classList.remove('field-ki'); updateAmmoFormPreview(); });
    inp.addEventListener('change', updateAmmoFormPreview);
  });
}

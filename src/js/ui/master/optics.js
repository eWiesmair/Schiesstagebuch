// Stammdaten: Optiken (Funktion „Ballistik“) – Katalog, eigene Eingabe oder Optik-Link der KI (ui/opticLink.js).
import {
  describeOptic, findCatalogOptic, OPTIC_CATALOG, parseAngleText, sanitizeOptic, sanitizeOpticList, unitShort
} from '../../core/optics.js';
import { toNumberOrNull } from '../../core/util.js';
import { drawableReticle, reticlePreviewSvg } from '../../core/ballistics/reticleDraw.js';
import { findReticle, RETICLES } from '../../core/reticles.js';
import { opticReticleLabel, ownReticleOf } from '../../core/ownReticles.js';
import { store } from '../../store.js';
import { byId, fillSelect, setFieldOff } from '../dom.js';
import { resolvedOptic } from '../comboStore.js';
import { createMasterRow, emptyHint, registerMasterKind, saveMasterRecord, setError, setMasterSummary } from './common.js';
import { formatPlain } from '../../core/format.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord, openRecordEditor } from '../itemPage.js';
import { clearKiMark, markKiFields } from '../kiLink.js';

/* --------------------------------- Liste --------------------------------- */
function renderOpticList() {
  const wrap = byId('opticList');
  wrap.innerHTML = '';
  setMasterSummary('masterOptics', String(store.customOptics.length));
  if (!store.customOptics.length) {
    wrap.appendChild(emptyHint('Noch keine Optiken angelegt. Tippe auf „+ Neue Optik“, um eine aus dem Katalog auszuwählen oder selbst einzugeben.'));
    return;
  }
  store.customOptics.forEach(o => wrap.appendChild(createMasterRow({
    title: o.name,
    subtitle: describeOptic(o),
    onOpen: () => openRecord('optic', o.id)
  })));
}

/* -------------------------------- Formular -------------------------------- */
// Formular aus einem Datensatz (oder Katalog-Eintrag) füllen
function writeOpticForm(o) {
  const v = o || {};
  byId('opticFormName').value = v.name || '';
  byId('opticFormPlane').value = v.focalPlane || 'sfp';
  byId('opticFormCalMag').value = formatPlain(v.calibrationMag);
  byId('opticFormMagMin').value = formatPlain(v.magMin);
  byId('opticFormMagMax').value = formatPlain(v.magMax);
  byId('opticFormUnit').value = v.unit || 'mrad';
  byId('opticFormClick').value = formatPlain(v.clickValue);
  byId('opticFormTravelElev').value = formatPlain(v.travelElevation);
  byId('opticFormTravelWind').value = formatPlain(v.travelWindage);
  byId('opticFormCaps').checked = v.turretCaps === true;
  byId('opticFormZeroStop').checked = v.zeroStop === true;
  byId('opticFormAboveZero').value = formatPlain(v.travelAboveZero);
  const known = findReticle(v.reticleId) || ownReticleOf(v, store.customReticles);
  byId('opticFormReticle').value = known ? known.id : '';
  byId('opticFormReticleName').value = v.reticleName || '';
  byId('opticFormRemark').value = v.remark || '';
  updateOpticFormVisibility();
}

// Abhängige Felder (ausgegraut statt ausgeblendet): Kalibrierung nur bei SFP, Weg über Null nur mit Zero-Stop,
// Absehen-Name nur ohne Katalog; Winkelfelder zeigen die gewählte Einheit
function updateOpticFormVisibility() {
  const sfp = byId('opticFormPlane').value === 'sfp';
  const reticleId = byId('opticFormReticle').value;
  const reticle = findReticle(reticleId);
  const own = store.customReticles.find(r => r.id === reticleId) || null;
  setFieldOff(byId('opticFormCalMagWrap'), !sfp);
  setFieldOff(byId('opticFormAboveZeroWrap'), !byId('opticFormZeroStop').checked);
  setFieldOff(byId('opticFormReticleNameWrap'), Boolean(reticle || own));
  document.querySelectorAll('.optic-unit-suffix').forEach(el => { el.textContent = unitShort(byId('opticFormUnit').value); });
  const drawable = previewDrawable({ reticleId });
  const preview = byId('opticFormReticlePreview');
  preview.classList.toggle('hidden', !drawable);
  preview.innerHTML = drawable ? reticlePreviewSvg(drawable, 'opticRetPrev') : '';
  const unit = unitShort(byId('opticFormUnit').value);
  const hints = [`Winkel in ${unit}; Eingaben in cm auf 100 m werden umgerechnet (1 cm = 0,1 mrad).`];
  if (reticle) {
    hints.push(`Absehen ${reticle.name}: ${reticle.focalPlane.toUpperCase()}, ${reticle.note}.`);
    if (reticle.focalPlane !== byId('opticFormPlane').value) hints.push(`Achtung: Das Absehen sitzt laut Katalog in der ${reticle.focalPlane === 'ffp' ? '1.' : '2.'} Bildebene.`);
  }
  if (own) hints.push(`Absehen ${own.name}: aus deinen Stammdaten${own.verified ? '' : ', noch nicht mit der Herstellerzeichnung verglichen'}.`);
  if (sfp && ((reticle && reticle.holdMarks) || own) && !byId('opticFormCalMag').value.trim()) {
    hints.push('Bitte gib für Haltepunkte im SFP-Absehen die Kalibrier-Vergrößerung an.');
  }
  byId('opticFormHint').textContent = hints.join(' ');
}

// Vorschau für eingebaute und eigene Absehen mit Maßen (nur ein Name: im Rechner als Hilfsraster)
function previewDrawable(optic) {
  if (!optic.reticleId) return null;
  const drawable = drawableReticle(resolvedOptic(optic));
  return drawable && drawable.kind !== 'grid' ? drawable : null;
}

// Formular lesen: { rec } oder { error }
function readOpticForm(id) {
  const unit = byId('opticFormUnit').value;
  const raw = {
    id,
    name: byId('opticFormName').value,
    catalogId: byId('opticFormCatalog').value,
    focalPlane: byId('opticFormPlane').value,
    unit,
    zeroStop: byId('opticFormZeroStop').checked,
    turretCaps: byId('opticFormCaps').checked,
    reticleId: byId('opticFormReticle').value,
    // eigenes Absehen: Der Name steht auch bei der Optik (bleibt, wenn das Absehen gelöscht wird)
    reticleName: store.customReticles.find(r => r.id === byId('opticFormReticle').value)?.name || byId('opticFormReticleName').value,
    remark: byId('opticFormRemark').value
  };
  if (!raw.name.trim()) return { error: 'Bitte gib einen Namen an.' };
  const numbers = [
    ['calibrationMag', 'opticFormCalMag', 0.5, 100, 'Kalibrier-Vergrößerung'],
    ['magMin', 'opticFormMagMin', 0.5, 100, 'Vergrößerung von'],
    ['magMax', 'opticFormMagMax', 0.5, 100, 'Vergrößerung bis']
  ];
  for (const [key, inputId, min, max, label] of numbers) {
    const text = byId(inputId).value.trim();
    raw[key] = toNumberOrNull(text, min, max);
    if (text && raw[key] === null && !(key === 'calibrationMag' && raw.focalPlane !== 'sfp')) return { error: `${label}: Bitte gib eine Zahl an (z. B. 10).` };
  }
  const angles = [
    ['clickValue', 'opticFormClick', 0.001, 10, 'Klickwert'],
    ['travelElevation', 'opticFormTravelElev', 0, 500, 'Verstellweg Höhe'],
    ['travelWindage', 'opticFormTravelWind', 0, 500, 'Verstellweg Seite'],
    ['travelAboveZero', 'opticFormAboveZero', 0, 500, 'Verstellweg über Null']
  ];
  for (const [key, inputId, min, max, label] of angles) {
    if (key === 'travelAboveZero' && !raw.zeroStop) continue;
    const parsed = parseAngleText(byId(inputId).value, unit);
    const ok = parsed && (parsed.value === null || (parsed.value >= min && parsed.value <= max));
    if (!ok) return { error: `${label}: Bitte gib eine Zahl in ${unitShort(unit)} an (oder in cm auf 100 m, z. B. 1 cm/100 m).` };
    raw[key] = parsed.value;
  }
  return { rec: sanitizeOptic(raw) };
}

// Vorausgefüllt aus dem Optik-Link der KI (ui/opticLink.js): { rec, changed, note } bis zum nächsten Öffnen des Formulars
let prefill = null;

// Feld des Datensatzes → Eingabefeld ('reticle': Auswahl bzw. Name des Absehens)
const OPTIC_FORM_FIELDS = {
  name: 'opticFormName', focalPlane: 'opticFormPlane', calibrationMag: 'opticFormCalMag', magMin: 'opticFormMagMin', magMax: 'opticFormMagMax',
  unit: 'opticFormUnit', clickValue: 'opticFormClick', travelElevation: 'opticFormTravelElev', travelWindage: 'opticFormTravelWind',
  turretCaps: 'opticFormCaps', zeroStop: 'opticFormZeroStop', travelAboveZero: 'opticFormAboveZero', remark: 'opticFormRemark'
};

function markOpticKi(fromLink) {
  const reticleField = fromLink && fromLink.rec.reticleId ? 'opticFormReticle' : 'opticFormReticleName';
  markKiFields('opticForm', 'opticFormKiNote', fromLink ? fromLink.changed.map(k => (k === 'reticle' ? reticleField : OPTIC_FORM_FIELDS[k])) : [], fromLink ? fromLink.note : '');
}

/**
 * Formular mit den Werten aus dem Optik-Link öffnen: neu (id = null) oder die vorhandene Optik.
 * Gespeichert wird erst mit „Speichern“; Verlassen ohne Speichern fragt nach.
 */
export function openOpticPrefilled({ id = null, rec, changed, note }) {
  prefill = { rec, changed, note };
  if (id) openRecordEditor('optic', id, { unsaved: true });
  else newRecord('optic', { unsaved: true });
}

function openOpticForm(id = null) {
  const saved = id ? store.customOptics.find(x => x.id === id) : null;
  const fromLink = prefill;
  prefill = null;
  const o = fromLink ? fromLink.rec : saved;
  fillSelect(byId('opticFormCatalog'), OPTIC_CATALOG.map(c => [c.catalogId, c.name]), { keepFirst: true });
  fillSelect(byId('opticFormReticle'), [...store.customReticles, ...RETICLES].map(r => [r.id, opticReticleLabel({ reticleId: r.id }, store.customReticles)]), { keepFirst: true });
  byId('opticFormCatalog').value = o ? o.catalogId : '';
  writeOpticForm(o);
  markOpticKi(fromLink);
  setError('opticFormError', '');
  byId('opticForm').classList.remove('hidden');
  byId(o ? 'opticFormName' : 'opticFormCatalog').focus({ preventScroll: true });
}

export function closeOpticForm() {
  markOpticKi(null);
  byId('opticForm').classList.add('hidden');
}

// Katalog gewählt: alle Felder mit den Herstellerangaben füllen (Name nur, wenn noch leer oder aus dem Katalog)
function applyCatalogChoice() {
  const c = findCatalogOptic(byId('opticFormCatalog').value);
  if (!c) return;
  const name = byId('opticFormName').value.trim();
  const keepName = name && !OPTIC_CATALOG.some(x => x.name === name);
  writeOpticForm({ ...c, name: keepName ? name : c.name, remark: byId('opticFormRemark').value });
  markOpticKi(null); // jetzt gelten die Werte des Katalogs
}

async function saveOpticForm() {
  const { rec, error } = readOpticForm(currentRecordId() || undefined);
  if (error) return setError('opticFormError', error);
  await saveMasterRecord({ storeKey: 'customOptics', rec, label: 'Optik', errorId: 'opticFormError', sanitizeList: sanitizeOpticList });
}

// Detailseite (ui/itemPage.js)
function opticFacts(o) {
  const unit = unitShort(o.unit);
  const angle = (v) => (v === null || v === undefined ? '' : `${formatPlain(v)} ${unit}`);
  const mag = o.magMin !== null && o.magMax !== null
    ? (o.magMin === o.magMax ? `${formatPlain(o.magMin)}×` : `${formatPlain(o.magMin)}–${formatPlain(o.magMax)}×`) : '';
  return [
    ['Bildebene', o.focalPlane === 'sfp' ? 'SFP (2. Ebene)' : 'FFP (1. Ebene)'],
    ['Kalibriert bei', o.focalPlane === 'sfp' && o.calibrationMag !== null ? `${formatPlain(o.calibrationMag)}×` : ''],
    ['Vergrößerung', mag], ['Einheit', o.unit === 'moa' ? 'MOA' : 'mrad (MIL)'],
    ['Klickwert', o.clickValue !== null ? `${angle(o.clickValue)} je Klick` : ''],
    ['Verstellweg Höhe', angle(o.travelElevation)], ['Verstellweg Seite', angle(o.travelWindage)],
    ['Türme', o.turretCaps ? 'mit Schutzkappen' : ''],
    ['Zero-Stop', o.zeroStop ? (o.travelAboveZero !== null ? `ja, ${angle(o.travelAboveZero)} über Null` : 'ja') : ''],
    ['Absehen', opticReticleLabel(o, store.customReticles)],
    ['Bemerkung', o.remark]
  ];
}

// Vorschau des Absehens (wie im Formular)
function opticPreview(o) {
  const drawable = previewDrawable(o);
  if (!drawable) return null;
  const box = document.createElement('div');
  box.className = 'w-32 h-32 mx-auto rounded-full';
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', 'Vorschau des Absehens');
  box.innerHTML = reticlePreviewSvg(drawable, 'recordRetPrev');
  return box;
}

export function bindOpticEvents() {
  registerMasterKind({
    kind: 'optic', storeKey: 'customOptics', label: 'Optik', listView: 'master:optics', newTitle: 'Neue Optik', formId: 'opticForm',
    name: (o) => o.name, title: (o) => o.name, facts: opticFacts, extra: opticPreview,
    render: renderOpticList, open: openOpticForm, close: closeOpticForm, save: saveOpticForm
  });
  byId('btnNewOptic').addEventListener('click', () => newRecord('optic'));
  byId('btnOpticFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnOpticFormSave').addEventListener('click', saveOpticForm);
  byId('opticFormCatalog').addEventListener('change', applyCatalogChoice);
  document.querySelectorAll('.optic-form-input').forEach(el => {
    el.addEventListener('input', () => { setError('opticFormError', ''); clearKiMark(el); });
    el.addEventListener('change', updateOpticFormVisibility);
  });
}

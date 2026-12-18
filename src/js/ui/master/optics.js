// Stammdaten: Optiken (Funktion „Ballistik“) – Katalog oder eigene Eingabe; außerdem das Ein-/Ausblenden aller
// Ballistik-Angaben (Optiken, Laufdaten der Waffen, Ballistik-Block der Munition).
import {
  describeOptic, findCatalogOptic, OPTIC_CATALOG, parseAngleText, sanitizeOptic, sanitizeOpticList, toNumberOrNull
} from '../../core/optics.js';
import { drawableReticle, reticleSvg } from '../../core/ballistics/reticleDraw.js';
import { findReticle, RETICLES } from '../../core/reticles.js';
import { store } from '../../store.js';
import { renderAmmoList } from '../ammo.js';
import { setSectionSummary } from '../collapsible.js';
import { openConfirm, showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { createMasterRow, emptyHint, expandMasterSection, persist, setError, setMasterSummary } from './common.js';
import { closeComboForm, comboUsageHint, renderComboList } from './combos.js';
import { renderWeaponBallistics } from './weapons.js';
import { formatPlain } from '../../core/format.js';

const unitLabel = (unit) => (unit === 'moa' ? 'MOA' : 'mrad');

/* ------------------------- Funktion „Ballistik“ -------------------------- */
export function renderBallisticsUI() {
  const on = store.ballisticsEnabled;
  setSectionSummary('featureBallistics', on ? 'Aktiviert' : 'Aus', on ? 'ok' : '');
  byId('toggleBallistics').checked = on;
  byId('masterOptics').classList.toggle('hidden', !on);
  byId('masterCombos').classList.toggle('hidden', !on);
  byId('ammoFormBallistics').classList.toggle('hidden', !on);
  if (!on) { closeOpticForm(); closeComboForm(); }
  renderOpticList();
  renderWeaponBallistics();
  renderAmmoList();
}

/* --------------------------------- Liste --------------------------------- */
export function renderOpticList() {
  const wrap = byId('opticList');
  wrap.innerHTML = '';
  renderComboList(); // Namen in den Kombinationen
  setMasterSummary('masterOptics', String(store.customOptics.length));
  if (!store.customOptics.length) {
    wrap.appendChild(emptyHint('Noch keine Optiken. Über „+ Neue Optik“ aus dem Katalog wählen oder selbst eingeben.'));
    return;
  }
  store.customOptics.forEach(o => wrap.appendChild(createMasterRow({
    title: o.name,
    subtitle: describeOptic(o),
    onEdit: () => openOpticForm(o.id),
    onRemove: () => confirmRemoveOptic(o.id)
  })));
}

/* -------------------------------- Formular -------------------------------- */
function fillSelect(id, options) {
  const sel = byId(id);
  const first = sel.options[0];
  sel.innerHTML = '';
  sel.append(first, ...options.map(([value, label]) => new Option(label, value)));
}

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
  byId('opticFormReticle').value = v.reticleId || '';
  byId('opticFormReticleName').value = v.reticleName || '';
  byId('opticFormRemark').value = v.remark || '';
  updateOpticFormVisibility();
}

// Abhängige Felder: Kalibrierung nur bei SFP, Weg über Null nur mit Zero-Stop, Absehen-Name nur ohne Katalog
function updateOpticFormVisibility() {
  const sfp = byId('opticFormPlane').value === 'sfp';
  const reticle = findReticle(byId('opticFormReticle').value);
  byId('opticFormCalMagWrap').classList.toggle('hidden', !sfp);
  byId('opticFormAboveZeroWrap').classList.toggle('hidden', !byId('opticFormZeroStop').checked);
  byId('opticFormReticleNameWrap').classList.toggle('hidden', Boolean(reticle));
  // Vorschau nur für gezeichnete Katalog-Absehen (eigene Absehen: im Rechner als Hilfsraster)
  const drawable = reticle ? drawableReticle({ reticleId: reticle.id }) : null;
  const preview = byId('opticFormReticlePreview');
  preview.classList.toggle('hidden', !drawable);
  preview.innerHTML = drawable ? reticleSvg(drawable, { half: drawable.kind === 'vpa2' ? 11 : drawable.kind === 'cdr' ? 48 : 7, id: 'opticRetPrev' }) : '';
  const unit = unitLabel(byId('opticFormUnit').value);
  const hints = [`Winkel in ${unit}; Eingaben in cm auf 100 m werden umgerechnet (1 cm = 0,1 mrad).`];
  if (reticle) {
    hints.push(`Absehen ${reticle.name}: ${reticle.focalPlane.toUpperCase()}, ${reticle.note}.`);
    if (reticle.focalPlane !== byId('opticFormPlane').value) hints.push(`Achtung: Das Absehen sitzt laut Katalog in der ${reticle.focalPlane === 'ffp' ? '1.' : '2.'} Bildebene.`);
  }
  if (sfp && reticle && reticle.holdMarks && !byId('opticFormCalMag').value.trim()) {
    hints.push('Für Haltepunkte im SFP-Absehen bitte die Kalibrier-Vergrößerung angeben.');
  }
  byId('opticFormHint').textContent = hints.join(' ');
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
    reticleName: byId('opticFormReticleName').value,
    remark: byId('opticFormRemark').value
  };
  if (!raw.name.trim()) return { error: 'Bitte einen Namen angeben.' };
  const numbers = [
    ['calibrationMag', 'opticFormCalMag', 0.5, 100, 'Kalibrier-Vergrößerung'],
    ['magMin', 'opticFormMagMin', 0.5, 100, 'Vergrößerung von'],
    ['magMax', 'opticFormMagMax', 0.5, 100, 'Vergrößerung bis']
  ];
  for (const [key, inputId, min, max, label] of numbers) {
    const text = byId(inputId).value.trim();
    raw[key] = toNumberOrNull(text, min, max);
    if (text && raw[key] === null && !(key === 'calibrationMag' && raw.focalPlane !== 'sfp')) return { error: `${label} bitte als Zahl angeben (z. B. 10).` };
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
    if (!ok) return { error: `${label} bitte als Zahl in ${unitLabel(unit)} angeben (oder in cm auf 100 m, z. B. 1 cm/100 m).` };
    raw[key] = parsed.value;
  }
  return { rec: sanitizeOptic(raw) };
}

export function openOpticForm(id = null) {
  const o = id ? store.customOptics.find(x => x.id === id) : null;
  store.opticEditId = o ? o.id : null;
  byId('opticFormTitle').textContent = o ? 'Optik bearbeiten' : 'Neue Optik';
  fillSelect('opticFormCatalog', OPTIC_CATALOG.map(c => [c.catalogId, c.name]));
  fillSelect('opticFormReticle', RETICLES.map(r => [r.id, `${r.name} (${r.maker})`]));
  byId('opticFormCatalog').value = o ? o.catalogId : '';
  writeOpticForm(o);
  setError('opticFormError', '');
  expandMasterSection('masterOptics');
  byId('opticForm').classList.remove('hidden');
  byId(o ? 'opticFormName' : 'opticFormCatalog').focus({ preventScroll: true });
}

export function closeOpticForm() {
  store.opticEditId = null;
  byId('opticForm').classList.add('hidden');
}

// Katalog gewählt: alle Felder mit den Herstellerangaben füllen (Name nur, wenn noch leer oder aus dem Katalog)
function applyCatalogChoice() {
  const c = findCatalogOptic(byId('opticFormCatalog').value);
  if (!c) return;
  const name = byId('opticFormName').value.trim();
  const keepName = name && !OPTIC_CATALOG.some(x => x.name === name);
  writeOpticForm({ ...c, name: keepName ? name : c.name, remark: byId('opticFormRemark').value });
}

export async function saveOpticForm() {
  const existing = store.opticEditId ? store.customOptics.find(o => o.id === store.opticEditId) : null;
  const { rec, error } = readOpticForm(existing ? existing.id : undefined);
  if (error) return setError('opticFormError', error);
  if (store.customOptics.some(o => o.id !== rec.id && o.name.toLowerCase() === rec.name.toLowerCase())) {
    return setError('opticFormError', `„${rec.name}“ ist bereits vorhanden.`);
  }
  store.customOptics = sanitizeOpticList(existing
    ? store.customOptics.map(o => (o.id === rec.id ? rec : o))
    : [...store.customOptics, rec]);
  closeOpticForm();
  renderOpticList();
  showToast(existing ? 'Optik aktualisiert' : `${rec.name} angelegt`);
  await persist('customOptics', store.customOptics);
}

function confirmRemoveOptic(id) {
  const o = store.customOptics.find(x => x.id === id);
  if (!o) return;
  openConfirm('Optik löschen?', `„${o.name}“ aus den Stammdaten löschen?${comboUsageHint('opticId', id)}`, async () => {
    store.customOptics = store.customOptics.filter(x => x.id !== id);
    if (store.opticEditId === id) closeOpticForm();
    renderOpticList();
    showToast('Optik gelöscht');
    await persist('customOptics', store.customOptics);
  });
}

export function bindOpticEvents() {
  byId('btnNewOptic').addEventListener('click', () => openOpticForm());
  byId('btnOpticFormCancel').addEventListener('click', closeOpticForm);
  byId('btnOpticFormSave').addEventListener('click', saveOpticForm);
  byId('opticFormCatalog').addEventListener('change', applyCatalogChoice);
  document.querySelectorAll('.optic-form-input').forEach(el => {
    el.addEventListener('input', () => setError('opticFormError', ''));
    el.addEventListener('change', updateOpticFormVisibility);
    if (el.tagName === 'INPUT' && el.type === 'text') {
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveOpticForm(); } });
    }
  });
}

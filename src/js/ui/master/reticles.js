// Stammdaten: Absehen (Funktion „Ballistik“, core/ownReticles.js) – eigene Absehen aus Bausteinen mit Vorschau beim Ausfüllen;
// die eingebauten (core/reticles.js) stehen mit in der Liste, sind aber fest („Als Kopie bearbeiten“, Nutzer 2026-12-31, E5 A).
import {
  copyBuiltIn, describeReticle, formatDrops, formatWindRows, hasReticleDrawing, linkOptics, parseDrops, parseWindRows, RETICLE_NUMBERS, RING_SHAPES,
  sanitizeReticle, sanitizeReticleList
} from '../../core/ownReticles.js';
import { drawableReticle, ownDrawable, reticlePreviewSvg } from '../../core/ballistics/reticleDraw.js';
import { formatPlain, plural } from '../../core/format.js';
import { planMasterRemoval } from '../../core/masterRemoval.js';
import { unitShort } from '../../core/optics.js';
import { findReticle, RETICLES } from '../../core/reticles.js';
import { toNumberOrNull } from '../../core/util.js';
import { store } from '../../store.js';
import { byId, fillSelect } from '../dom.js';
import { clearKiMark, markKiFields } from '../kiLink.js';
import { cancelRecordEdit, currentRecordId, newRecord, openRecord, openRecordEditor } from '../itemPage.js';
import { persist } from '../persist.js';
import { createMasterRow, emptyHint, groupHeading, registerMasterKind, rerenderMaster, saveMasterRecord, setError, setMasterSummary } from './common.js';

const VERIFIED = { text: 'geprüft', tone: 'ok' };
const UNVERIFIED = { text: 'ungeprüft', tone: 'warn' };
const usedIn = (id) => planMasterRemoval('reticle', id, store).uses.reduce((n, u) => n + u.names.length, 0);
const usageText = (id) => { const n = usedIn(id); return n ? `in ${plural(n, 'Optik', 'Optiken')}` : ''; };
const drawableOf = (r) => (findReticle(r.id) ? drawableReticle({ reticleId: r.id }) : ownDrawable(r));

/* --------------------------------- Liste --------------------------------- */
function reticleIcon(r) {
  const icon = document.createElement('span');
  icon.className = 'shrink-0 w-11 h-11 rounded-full overflow-hidden bg-tactical-800';
  icon.setAttribute('aria-hidden', 'true');
  const drawable = drawableOf(r);
  if (drawable) icon.innerHTML = reticlePreviewSvg(drawable, `retIcon-${r.id}`);
  return icon;
}

function renderReticleList() {
  const wrap = byId('reticleList');
  wrap.innerHTML = '';
  const own = store.customReticles;
  setMasterSummary('masterReticles', String(own.length + RETICLES.length));
  if (!own.length) wrap.appendChild(emptyHint('Noch keine eigenen Absehen angelegt. Tippe auf „+ Neues Absehen“ und übertrage die Maße aus der Zeichnung des Herstellers.'));
  own.forEach(r => wrap.appendChild(createMasterRow({
    icon: reticleIcon(r),
    title: r.name,
    subtitle: [usageText(r.id), describeReticle(r)].filter(Boolean).join(' · '),
    badge: r.verified ? VERIFIED : UNVERIFIED,
    onOpen: () => openRecord('reticle', r.id)
  })));
  wrap.appendChild(groupHeading('Fest in der App'));
  RETICLES.forEach(r => wrap.appendChild(createMasterRow({
    icon: reticleIcon(r),
    title: r.name,
    subtitle: [usageText(r.id), r.maker, unitShort(r.unit)].filter(Boolean).join(' · '),
    onOpen: () => openRecord('reticle', r.id)
  })));
}

/* -------------------------------- Formular -------------------------------- */
const inputOf = (key) => byId(`reticleForm${key[0].toUpperCase()}${key.slice(1)}`);
const TEXTS = ['name', 'maker', 'unit', 'ringShape', 'source', 'remark'];
const CHECKS = ['postLine', 'verified'];

function writeReticleForm(r) {
  const v = r || { unit: 'mrad', ringShape: 'full', drops: [], windRows: [] };
  TEXTS.forEach(key => { inputOf(key).value = v[key] || ''; });
  CHECKS.forEach(key => { inputOf(key).checked = v[key] === true; });
  Object.keys(RETICLE_NUMBERS).forEach(key => { inputOf(key).value = formatPlain(v[key]); });
  inputOf('drops').value = formatDrops(v.drops);
  inputOf('windRows').value = formatWindRows(v.windRows);
  renderReticlePreview();
}

// Formular lesen: { rec, error } – error = erste ungültige Angabe; rec enthält dann nur die gültigen (für die Vorschau)
function readReticleForm(id) {
  const raw = { id };
  let error = '';
  const fail = (text) => { error = error || text; };
  TEXTS.forEach(key => { raw[key] = inputOf(key).value; });
  CHECKS.forEach(key => { raw[key] = inputOf(key).checked; });
  if (!raw.name.trim()) fail('Bitte gib einen Namen an.');
  Object.entries(RETICLE_NUMBERS).forEach(([key, [min, max, label]]) => {
    const text = inputOf(key).value.trim();
    raw[key] = toNumberOrNull(text, min, max);
    if (text && raw[key] === null) fail(`${label}: Bitte gib eine Zahl von ${formatPlain(min)} bis ${formatPlain(max)} an.`);
  });
  const drops = parseDrops(inputOf('drops').value);
  if (drops.error) fail(`Fallpunkte: „${drops.error}“ ist nicht lesbar. Beispiel: 4 = 1,6; 5 = 2,8`);
  const wind = parseWindRows(inputOf('windRows').value);
  if (wind.error) fail(`Windpunkte: „${wind.error}“ ist nicht lesbar. Beispiel: 1–2: 1–2; 3: 0,5/1/1,5`);
  // zusammengehörige Angaben: Ohne die zweite würde nichts gezeichnet
  const pairs = [['step', ['down', 'up'], 'Strichskala Höhe: Bitte gib „Strich alle“ und „unten bis“ an.'], ['sideStep', ['side'], 'Strichskala Seite: Bitte gib „Strich alle“ und „bis“ an.']];
  pairs.forEach(([step, ends, text]) => { if ((raw[step] !== null) !== ends.some(e => raw[e] !== null)) fail(text); });
  const rec = sanitizeReticle({ ...raw, name: raw.name.trim() || 'Absehen', drops: drops.drops, windRows: wind.rows });
  [['step', 'Höhe'], ['sideStep', 'Seite'], ['sideFine', 'Seite']].forEach(([key, label]) => {
    if (raw[key] !== null && rec[key] === null) fail(`Strichskala ${label}: zu viele Striche. Bitte prüfe Abstand und Reichweite.`);
  });
  return { rec, error };
}

function renderReticlePreview() {
  const { rec } = readReticleForm();
  const drawable = ownDrawable(rec);
  const preview = byId('reticleFormPreview');
  preview.innerHTML = drawable ? reticlePreviewSvg(drawable, 'reticleFormPrev') : '<span class="flex h-full items-center justify-center px-5">Vorschau erscheint mit den ersten Maßen</span>';
  document.querySelectorAll('.reticle-unit-suffix').forEach(el => { el.textContent = unitShort(rec.unit); });
  byId('reticleFormHint').textContent = hasReticleDrawing(rec) ? '' : 'Ohne Maße zeigt der Rechner ein Hilfsraster statt des Absehens.';
}

// Vorausgefüllt (Kopie eines eingebauten Absehens oder Absehen-Link der KI): bis zum nächsten Öffnen des Formulars.
// fromLink: { changed, note, afterSave } – Werte der KI gold umranden; afterSave nach dem Speichern (Optik-Link derselben Antwort)
let prefill = null;
let fromLink = null;
let afterSave = null;

// Feld-ID je Feld des Datensatzes (für die Markierung der KI-Werte)
const fieldId = (key) => `reticleForm${key[0].toUpperCase()}${key.slice(1)}`;

/**
 * Formular mit den Werten aus dem Absehen-Link öffnen: neu (id = null) oder das vorhandene Absehen. Gespeichert wird erst mit
 * „Speichern“; afterSave läuft danach (z. B. der Optik-Link derselben KI-Antwort).
 */
export function openReticlePrefilled({ id = null, rec, changed, note, afterSave: next = null }) {
  prefill = rec;
  fromLink = { changed, note, afterSave: next };
  if (id) openRecordEditor('reticle', id, { unsaved: true });
  else newRecord('reticle', { unsaved: true });
}

function openReticleForm(id = null) {
  const rec = prefill || (id ? store.customReticles.find(x => x.id === id) : null);
  const link = fromLink;
  prefill = null;
  fromLink = null;
  afterSave = link ? link.afterSave : null;
  fillSelect(byId('reticleFormRingShape'), RING_SHAPES.map(s => [s.id, s.label]));
  writeReticleForm(rec);
  markKiFields('reticleForm', 'reticleFormKiNote', link ? link.changed.map(fieldId) : [], link ? link.note : '');
  setError('reticleFormError', '');
  byId('reticleForm').classList.remove('hidden');
  byId('reticleFormName').focus({ preventScroll: true });
}

export function closeReticleForm() {
  markKiFields('reticleForm', 'reticleFormKiNote');
  byId('reticleForm').classList.add('hidden');
}

async function saveReticleForm() {
  const { rec, error } = readReticleForm(currentRecordId() || undefined);
  if (error) return setError('reticleFormError', error);
  if (RETICLES.some(r => r.name.toLowerCase() === rec.name.toLowerCase())) return setError('reticleFormError', `„${rec.name}“ ist fest in der App. Bitte wähle einen anderen Namen.`);
  const { optics, linked } = linkOptics(store.customOptics, rec, store.customReticles);
  const hint = linked.length ? ` und mit ${plural(linked.length, 'Optik', 'Optiken')} verknüpft` : '';
  const saved = await saveMasterRecord({
    storeKey: 'customReticles', rec, label: 'Absehen', errorId: 'reticleFormError', sanitizeList: sanitizeReticleList,
    createdText: (r) => `${r.name} angelegt${hint}`, updatedText: `Absehen aktualisiert${hint}`,
    // Name an den Optiken nachführen; Optiken, die bisher nur diesen Namen haben, verknüpfen
    beforeStore: () => { store.customOptics = optics; },
    persistList: async () => { await persist('customReticles', store.customReticles); await persist('customOptics', store.customOptics); }
  });
  if (!saved) return;
  rerenderMaster('customOptics');
  const next = afterSave;
  afterSave = null;
  if (next) next();
}

/* ------------------------------- Detailseite ------------------------------- */
function reticleFacts(r) {
  const builtIn = findReticle(r.id);
  const u = unitShort(r.unit);
  const val = (v) => (v === null || v === undefined ? '' : `${formatPlain(v)} ${u}`);
  const head = [['Hersteller', r.maker], ['Einheit', r.unit === 'moa' ? 'MOA' : 'mrad (MIL)']];
  if (builtIn) return [...head, ['Bildebene', r.focalPlane.toUpperCase()], ['Maße', r.note], ['Herkunft', 'fest in der App, nach Herstellerangaben']];
  const list = (...parts) => parts.filter(Boolean).join(', ');
  return [
    ...head,
    ['Skala Höhe', r.step !== null ? list(`Strich alle ${val(r.step)}`, r.down !== null && `unten bis ${formatPlain(r.down)}`, r.up !== null && `oben bis ${formatPlain(r.up)}`) : ''],
    ['Skala Seite', r.sideStep !== null ? list(`Strich alle ${val(r.sideStep)}`, `bis ${formatPlain(r.side)}`,
      r.sideFine !== null && `dazwischen alle ${formatPlain(r.sideFine)}${r.sideFineFrom !== null ? ` ab ${formatPlain(r.sideFineFrom)}` : ''}`) : ''],
    ['Fallpunkte', formatDrops(r.drops)],
    ['Windpunkte', formatWindRows(r.windRows)],
    ['Punkt', r.dot !== null ? `Ø ${val(r.dot)}` : ''],
    ['Kreis', r.ring !== null ? list(`Ø ${val(r.ring)}`, RING_SHAPES.find(s => s.id === r.ringShape).label) : ''],
    ['Balken', list(r.postSide !== null && `seitlich ab ${formatPlain(r.postSide)}`, r.postDown !== null && `unten ab ${formatPlain(r.postDown)}`, r.postUp !== null && `oben ab ${formatPlain(r.postUp)}`)],
    ['Prüfung', r.verified ? 'mit der Herstellerzeichnung verglichen' : 'ungeprüft: noch nicht mit der Herstellerzeichnung verglichen'],
    ['Quelle', r.source], ['Bemerkung', r.remark]
  ];
}

function reticlePreview(r) {
  const drawable = drawableOf(r);
  if (!drawable) return null;
  const box = document.createElement('div');
  box.className = 'w-full max-w-[280px] aspect-square mx-auto rounded-full overflow-hidden';
  box.innerHTML = reticlePreviewSvg(drawable, 'recordRetPrev');
  return box;
}

function editCopy(r) {
  prefill = copyBuiltIn(r.id, store.customReticles);
  newRecord('reticle', { unsaved: true });
}

export function bindReticleMasterEvents() {
  registerMasterKind({
    kind: 'reticle', storeKey: 'customReticles', label: 'Absehen', listView: 'master:reticles', newTitle: 'Neues Absehen', formId: 'reticleForm',
    name: (r) => r.name, title: (r) => r.name, facts: reticleFacts, extra: reticlePreview,
    find: (id) => findReticle(id) || store.customReticles.find(r => r.id === id) || null,
    canRemove: (r) => !findReticle(r.id),
    editAs: (r) => (findReticle(r.id) ? { label: 'Als Kopie bearbeiten', run: () => editCopy(r) } : null),
    render: renderReticleList, open: openReticleForm, close: closeReticleForm, save: saveReticleForm
  });
  byId('btnNewReticle').addEventListener('click', () => newRecord('reticle'));
  byId('btnReticleFormCancel').addEventListener('click', cancelRecordEdit);
  byId('btnReticleFormSave').addEventListener('click', saveReticleForm);
  byId('reticleForm').addEventListener('input', (e) => { setError('reticleFormError', ''); if (e.target.classList.contains('reticle-form-input')) clearKiMark(e.target); renderReticlePreview(); });
  byId('reticleForm').addEventListener('change', (e) => { if (e.target.matches('select, input[type="checkbox"]')) clearKiMark(e.target); });
}

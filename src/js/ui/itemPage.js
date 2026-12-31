// Datensatz-Seite: eine Unterseite je Datensatz für alle Stammdaten-Listen, den Schützen und die Behördenkontakte
// (Nutzer F1/F2/G1–G4 A, 2026-12-19). Gemeinsamer Ablauf für alle Formulare:
// - Liste → Antippen → Details (nur lesen, „Verwendet in“ zugeklappt, Löschen, Bearbeiten).
// - „Bearbeiten“ macht dieselbe Seite zum Formular; „+ Neu“ öffnet sie gleich im Bearbeiten-Modus.
// - Zurück: Bearbeiten → Details → Liste (Zurück-Knopf, Zurück-Taste, Escape); mit ungespeicherten Änderungen erst die
//   Rückfrage „Änderungen verwerfen?“.
// - Speichern → zurück zu den Details (Hinweis „… aktualisiert“ kommt von der Liste selbst).
// Verlauf: „item“ = Details, „item:edit“ = Formular (ui/navHistory.js). Die Listen melden ihre Art mit
// registerRecordKind an und rufen recordSaved/recordRemoved; Lesen und Füllen der Felder bleibt in den Listen.
import { planMasterRemoval } from '../core/masterRemoval.js';
import { plural } from '../core/format.js';
import { store } from '../store.js';
import { bindCollapsibleSections, setSectionOpen, setSectionSummary } from './collapsible.js';
import { openConfirm } from './dialogs.js';
import { addLine, byId } from './dom.js';
import { registerView, switchView } from './router.js';
import { previousView } from './navHistory.js';

const KINDS = new Map();
// Offener Datensatz: { kind, id (null = neu), editing, snapshot (Formularstand beim Öffnen),
// unsaved (Formular ist von außen vorausgefüllt, z. B. Munitions-Link: gilt bis zum Speichern als geändert) }
let current = null;
// Arten mit „Verwendet in“ (Regeln: core/masterRemoval.js) – Kombination, Verein, Behördenkontakt haben keine
const USAGE_KINDS = new Set(['weapon', 'ammo', 'optic', 'reticle', 'target', 'profile', 'range']);

/**
 * Art anmelden. def: {
 *   kind (wie core/masterRemoval.js), label („Waffe“), newTitle („Neue Waffe“), listView ('master' | 'proof'),
 *   header (Titel im App-Kopf), formId, find(id) → Datensatz | null, title(rec), facts(rec) → [[Beschriftung, Wert]]
 *   (leere Werte entfallen; Wert Text oder Element), extra?(rec) → Element | null (Vorschau, Links),
 *   card?(rec, host) zeichnet eine eigene Karte unter den Angaben (Wartung der Waffe),
 *   open(id | null) füllt und zeigt das Formular, close() blendet es aus, remove?(id) Löschen mit Rückfrage,
 *   canRemove?(rec), editAs?(rec) → { label, run } | null (anderer Knopf statt „Bearbeiten“, z. B. „Als Kopie bearbeiten“), save() speichert das Formular (auch per Enter), section? (Abschnitt der Liste, der beim Bearbeiten im Hintergrund aufklappt – beim Zurückkommen
 *   ist er offen; Nutzer E1 A, 2026-12-20)
 * }
 */
export function registerRecordKind(def) {
  KINDS.set(def.kind, { listView: 'master', header: 'Stammdaten', canRemove: () => true, ...def });
}

const currentDef = () => (current ? KINDS.get(current.kind) : null);

/** ID des Datensatzes auf der Detailseite – im Formular der bearbeitete (null = neuer Datensatz oder keine Seite) */
export const currentRecordId = () => (current ? current.id : null);

// Formularstand (Felder, Auswahl-Knöpfe, Kaliber-Chips) zum Erkennen ungespeicherter Änderungen
function formState(form) {
  const parts = [];
  form.querySelectorAll('input, select, textarea').forEach(el => {
    if (el.closest('#suggestList')) return;
    parts.push(el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value);
  });
  form.querySelectorAll('button').forEach(b => { if (!b.closest('#suggestList')) parts.push(b.className); });
  return JSON.stringify(parts);
}

function isRecordDirty() {
  const def = currentDef();
  return Boolean(def && current.editing && (current.unsaved || formState(byId(def.formId)) !== current.snapshot));
}

// Formulare stehen je Art in views/forms/ im Halter #itemFormHost (views/item.html); open() zeigt das eigene
function startForm(def, id) {
  if (def.section) setSectionOpen(def.section, true);
  def.open(id);
  current.editing = true;
  current.snapshot = formState(byId(def.formId));
}

// Anderen Datensatz öffnen; ein noch offenes Formular wird vorher geschlossen (es ist immer höchstens eines sichtbar)
function setCurrent(kind, id, unsaved = false) {
  if (current && current.editing) currentDef().close();
  current = { kind, id, editing: false, snapshot: null, unsaved };
}

/** Liste → Details eines Datensatzes */
export function openRecord(kind, id) {
  setCurrent(kind, id);
  switchView('item');
}

/**
 * „+ Neu“: gleich im Bearbeiten-Modus (das Formular füllt renderItemPage, sobald die Seite sichtbar ist).
 * unsaved: Formular wird vorausgefüllt (z. B. Munitions-Link) – Verlassen ohne Speichern fragt nach.
 */
export function newRecord(kind, { unsaved = false } = {}) {
  setCurrent(kind, null, unsaved);
  switchView('item:edit');
}

/** Gleich das Formular eines Datensatzes (z. B. aus dem Ballistik-Rechner); Zurück führt dorthin. unsaved wie newRecord */
export function openRecordEditor(kind, id, { unsaved = false } = {}) {
  setCurrent(kind, id, unsaved);
  switchView('item:edit');
}

function editRecord() {
  const def = currentDef();
  if (!def) return;
  const other = editAs(def, def.find(current.id));
  if (other) { other.run(); return; }
  current.editing = false;
  switchView('item:edit');
}

const editAs = (def, rec) => (def.editAs && rec ? def.editAs(rec) : null);

// Eine Seite zurück (Formular → Details, Details → Liste bzw. woher man kam)
function goBack(def) {
  switchView(previousView() || def.listView);
}

// Formular verlassen (ohne Rückfrage)
function leaveEdit() {
  const def = currentDef();
  def.close();
  Object.assign(current, { editing: false, unsaved: false });
  goBack(def);
}

const DISCARD_QUESTION = ['Änderungen verwerfen?', 'Die Änderungen sind nicht gespeichert und gehen verloren.'];
const DISCARD_LABELS = { okLabel: 'Verwerfen', cancelLabel: 'Weiter bearbeiten' };

/** Sprung aus dem App-Kopf zu einem anderen Datensatz: offenes Formular mit Änderungen erst nach Rückfrage verlassen */
export function confirmLeaveRecord(next) {
  if (store.activeView === 'item' && isRecordDirty()) openConfirm(...DISCARD_QUESTION, next, DISCARD_LABELS);
  else next();
}

/** Abbrechen, Zurück, Escape im Formular: bei ungespeicherten Änderungen erst nachfragen */
export function cancelRecordEdit() {
  if (!current || !current.editing) return;
  if (!isRecordDirty()) { leaveEdit(); return; }
  openConfirm(...DISCARD_QUESTION, leaveEdit, DISCARD_LABELS);
}

/** Zurück-Knopf und Escape der Seite */
export function recordBack() {
  if (!current) return;
  if (current.editing) cancelRecordEdit();
  else goBack(currentDef());
}

/** Von der Liste nach erfolgreichem Speichern aufgerufen (statt das Formular nur zu schließen): zurück zu den Details */
export function recordSaved(id) {
  const def = currentDef();
  if (!def || !current.editing) return;
  def.close();
  current = { kind: current.kind, id, editing: false, snapshot: null };
  // Verlauf: Formular-Eintrag weg (zurück zu den Details bzw. zur Liste) und – wenn neu – Details oben drauf
  // (wartet ggf. auf den Rücksprung, ui/navHistory.js)
  const prev = previousView();
  if (prev && prev !== 'item') switchView(prev);
  switchView('item');
}

/** Datensatz gelöscht (ui/master/common.js): steht er gerade offen, zurück zur Liste */
export function recordRemoved(kind, id) {
  if (!current || current.kind !== kind || current.id !== id) return;
  const def = currentDef();
  if (current.editing) def.close();
  current = null;
  if (store.activeView === 'item') goBack(def);
}

/**
 * Zurück-/Vor-Taste (ui/backButton.js): true = erledigt. Aus dem Formular mit Änderungen: Schritt zurücknehmen und
 * nachfragen; ohne Änderungen das Formular schließen und normal weiter.
 */
export function handleRecordHistory(from, to, undo) {
  if (from !== 'item:edit' || to === 'item:edit' || !current || !current.editing) return false;
  if (isRecordDirty()) { undo(); cancelRecordEdit(); return true; }
  currentDef().close();
  current.editing = false;
  return false;
}

/* --------------------------------- Anzeige --------------------------------- */

function renderFacts(facts) {
  const dl = byId('itemFacts');
  dl.innerHTML = '';
  facts.filter(([, value]) => value !== null && value !== undefined && value !== '').forEach(([label, value]) => {
    const dt = document.createElement('dt');
    dt.className = 'pt-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 break-words';
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.className = 'min-w-0 text-sm font-medium text-white break-words whitespace-pre-line';
    if (value instanceof Node) dd.appendChild(value); else dd.textContent = String(value);
    dl.append(dt, dd);
  });
  dl.classList.toggle('hidden', !dl.childElementCount);
}

// „Verwendet in“ (Nutzer G4 A): Kombinationen / Wertungsmodi mit Namen, Anzahl der Einträge; beim Öffnen zugeklappt
function renderUsage(kind, id) {
  const section = byId('itemUsage');
  const show = USAGE_KINDS.has(kind);
  section.classList.toggle('hidden', !show);
  if (!show) return;
  const plan = planMasterRemoval(kind, id, store);
  const body = byId('itemUsageBody');
  body.innerHTML = '';
  const parts = [];
  [...plan.blockers, ...(plan.uses || [])].forEach(b => {
    parts.push(`${b.names.length} ${b.label}`);
    const block = document.createElement('div');
    const head = document.createElement('div');
    head.className = 'text-[11px] font-bold uppercase tracking-wider text-slate-400';
    head.textContent = b.label;
    const list = document.createElement('ul');
    list.className = 'mt-1 space-y-1';
    b.names.forEach(name => {
      const li = document.createElement('li');
      li.className = 'text-sm text-white break-words';
      li.textContent = name;
      list.appendChild(li);
    });
    block.append(head, list);
    body.appendChild(block);
  });
  if (['weapon', 'ammo', 'profile', 'range'].includes(kind)) {
    addLine(body, plan.sessions ? `In ${plural(plan.sessions, 'Eintrag', 'Einträgen')} im Tagebuch` : 'In keinem Eintrag im Tagebuch', 'text-sm text-white');
    if (plan.sessions) parts.push(plural(plan.sessions, 'Eintrag', 'Einträge'));
  }
  if (!body.childElementCount) {
    addLine(body, 'Noch nicht verwendet.', 'text-sm text-slate-400');
  }
  setSectionSummary('itemUsage', parts.length ? parts.join(' · ') : 'nirgends');
  setSectionOpen('itemUsage', false);
}

function renderDetail(def, rec) {
  byId('itemKind').textContent = def.label;
  byId('itemTitle').textContent = def.title(rec);
  const extra = byId('itemExtra');
  extra.innerHTML = '';
  const node = def.extra ? def.extra(rec) : null;
  if (node) extra.appendChild(node);
  extra.classList.toggle('hidden', !node);
  renderFacts(def.facts(rec));
  const card = byId('itemCard');
  card.innerHTML = '';
  if (def.card) def.card(rec, card);
  card.classList.toggle('hidden', !card.childElementCount);
  renderUsage(def.kind, current.id);
  byId('btnItemDelete').classList.toggle('hidden', !def.remove || !def.canRemove(rec));
  byId('btnItemEdit').textContent = (editAs(def, rec) || { label: 'Bearbeiten' }).label;
  byId('btnItemEdit').classList.toggle('col-span-2', !def.remove || !def.canRemove(rec));
}

/** Von switchView aufgerufen: page 'edit' = Formular, sonst Details */
export function renderItemPage(page) {
  const def = currentDef();
  const rec = def && current.id ? def.find(current.id) : null;
  // Datensatz fehlt (inzwischen gelöscht, Seite über die Vor-Taste erreicht): zurück zur Liste
  if (!def || (!rec && !(page === 'edit' && !current.id))) {
    setTimeout(() => switchView(def ? def.listView : 'master'), 0);
    return;
  }
  const editing = page === 'edit';
  byId('headerTitle').textContent = def.header;
  byId('itemDetail').classList.toggle('hidden', editing);
  byId('itemFormHost').classList.toggle('hidden', !editing);
  // Formular erst füllen, wenn die Seite sichtbar ist (Fokus aufs erste Feld); bleibt beim Zurückkehren erhalten
  if (editing && !current.editing) startForm(def, current.id);
  if (editing) {
    // Kleine Zeile sagt, was passiert; der Name bleibt vollständig lesbar (lange Namen brechen um)
    byId('itemKind').textContent = rec ? `${def.label} bearbeiten` : def.label;
    byId('itemTitle').textContent = rec ? def.title(rec) : def.newTitle;
    return;
  }
  renderDetail(def, rec);
}

// Enter in einem Eingabefeld des offenen Formulars speichert – gleich für alle Formulare. Felder mit eigener Enter-Taste
// (Kaliber der Waffe, gewählter Vorschlag der Vorschlagsliste) fangen sie vorher ab.
const NO_ENTER_SAVE = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color']);
function onFormEnter(e) {
  const def = currentDef();
  const el = e.target;
  if (e.key !== 'Enter' || !def || !def.save || !current.editing) return;
  if (!(el instanceof HTMLInputElement) || NO_ENTER_SAVE.has(el.type)) return;
  e.preventDefault();
  def.save();
}

export function bindItemPageEvents() {
  registerView('item', { open: (page) => renderItemPage(page), page: (name) => (name === 'edit' ? name : null) });
  bindCollapsibleSections('#viewItem');
  byId('itemFormHost').addEventListener('keydown', onFormEnter);
  byId('btnItemBack').addEventListener('click', recordBack);
  byId('btnItemEdit').addEventListener('click', editRecord);
  byId('btnItemDelete').addEventListener('click', () => {
    const def = currentDef();
    if (def && def.remove) def.remove(current.id);
  });
}

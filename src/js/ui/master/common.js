// Stammdaten: gemeinsame Bausteine (Listenzeile, Gruppenüberschrift, Fehlertext, Speichern).
import { describeRemovalBlock, describeRemovalQuestion, planMasterRemoval, restoreRemoved } from '../../core/masterRemoval.js';
import { store } from '../../store.js';
import { bindCollapsibleSections, setSectionOpen, setSectionSummary } from '../collapsible.js';
import { deleteWithUndo, showToast } from '../dialogs.js';
import { byId, setChipOn } from '../dom.js';
import { recordRemoved, recordSaved, registerRecordKind } from '../itemPage.js';
import { applyMasterDataChange } from '../sessionStore.js';
import { displayHomepage, phoneHref } from '../../core/contact.js';
import { persist } from '../persist.js';

/**
 * Auswahl-Knöpfe (Waffenart, Wertung, Zielscheiben-Icon, Innenzone): der Knopf mit data-<key> = value ist gewählt.
 * cls: gemeinsame Klasse der Knöpfe, key: Name in dataset (z. B. 'weaponType').
 */
export function renderChoiceButtons(cls, key, value) {
  document.querySelectorAll(`.${cls}`).forEach(btn => setChipOn(btn, btn.dataset[key] === value));
}

// Fehlertexte der Kontaktfelder (Schießstand, Verein, Schütze)
export const EMAIL_ERROR = 'Bitte gib eine gültige E-Mail-Adresse an.';
export const HOMEPAGE_ERROR = 'Bitte gib eine gültige Webseite an (z. B. www.verein.at).';

export function setError(id, message) {
  const el = byId(id);
  el.textContent = message || '';
  el.classList.toggle('hidden', !message);
}

// Listenzeile (Nutzer G1 A): ganze Zeile öffnet die Detailseite (ui/itemPage.js), rechts nur „›“.
// badge: { text, tone: 'ok' | 'warn' } rechts; label: Name für die Ansage „… öffnen“ (Standard: Titel); action: Wort statt nur „›“ („Starten ›“)
export function createMasterRow({ icon, title, subtitle, badge, label, action = '', onOpen }) {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'w-full flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-xl bg-tactical-950 hover:bg-tactical-800 border border-white/10 text-left transition active:scale-[0.99]';
  row.setAttribute('aria-label', action ? `${title}: ${action}` : `${label || title} öffnen`);
  if (badge) row.setAttribute('aria-description', badge.text);
  if (icon) row.appendChild(icon);
  const text = document.createElement('span');
  text.className = 'min-w-0 flex-1';
  const t = document.createElement('span');
  t.className = 'block text-sm font-semibold text-white truncate';
  t.textContent = title;
  text.appendChild(t);
  if (subtitle) {
    const st = document.createElement('span');
    st.className = 'block text-[11px] text-slate-400 truncate';
    st.textContent = subtitle;
    text.appendChild(st);
  }
  row.appendChild(text);
  if (badge) {
    const pill = document.createElement('span');
    pill.className = `shrink-0 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${badge.tone === 'ok' ? 'border-emerald-500/40 text-emerald-300' : 'border-amber-500/40 text-amber-300'}`;
    pill.textContent = badge.text;
    row.appendChild(pill);
  }
  const chevron = document.createElement('span');
  chevron.className = action ? 'shrink-0 text-xs font-semibold text-gold-300' : 'shrink-0 text-lg leading-none text-slate-500';
  chevron.setAttribute('aria-hidden', 'true');
  chevron.textContent = action ? `${action} ›` : '›';
  row.appendChild(chevron);
  row.addEventListener('click', onOpen);
  return row;
}

// Werte-Zeilen und Link-Chips der Detailseite (Adresse, Navigation, Homepage, Telefon, E-Mail)
export function contactLinks({ route = '', homepage = '', phone = '', email = '', name = '' } = {}) {
  const links = document.createElement('div');
  links.className = 'flex flex-wrap gap-1.5';
  if (route) links.appendChild(contactLink('Navigation ↗', route, `Route zu ${name} in Google Maps`));
  if (homepage) links.appendChild(contactLink('Homepage ↗', homepage, displayHomepage(homepage)));
  if (phoneHref(phone)) links.appendChild(contactLink(`☎ ${phone}`, phoneHref(phone), `${phone} anrufen`, false));
  if (email) links.appendChild(contactLink('E-Mail', `mailto:${email}`, email, false));
  return links.childElementCount ? links : null;
}

// Link-Chip (Navigation, Homepage, Telefon, E-Mail) in Listenzeilen
function contactLink(label, href, title, external = true) {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = label;
  a.title = title;
  if (external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  a.className = 'px-2 py-1 rounded-lg bg-gold-500/10 border border-gold-500/20 text-[11px] font-semibold text-gold-300 hover:text-gold-200 hover:bg-gold-500/20 transition';
  a.addEventListener('click', (e) => e.stopPropagation());
  return a;
}

// Zwischenüberschrift einer Gruppe (z. B. Waffenart, Kaliber)
export function groupHeading(text) {
  const heading = document.createElement('div');
  heading.className = 'pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400';
  heading.textContent = text;
  return heading;
}

export function emptyHint(text) {
  const p = document.createElement('p');
  p.className = 'text-xs text-slate-400 leading-relaxed';
  p.textContent = text;
  return p;
}

// Auf- und zuklappbare Bereiche: gemeinsame Umsetzung in ../collapsible.js
export const setMasterSummary = (sectionId, text) => setSectionSummary(sectionId, text);

export function expandMasterSection(sectionId) {
  setSectionOpen(sectionId, true);
}

export function bindMasterSections() {
  bindCollapsibleSections('#viewMaster');
}

/* --------------------------- Neu zeichnen ---------------------------- */
// Was eine Liste außer sich selbst noch zeigt (Namen in Kombinationen, Auswahl im Editor, Scheibe im Wertungsmodus, Wertungsmodus der Karte).
// Jede Liste meldet ihr Zeichnen über registerMasterKind an, der Editor über registerRenderer('editor', …).
const RENDERERS = new Map();
const DEPENDENTS = {
  customWeapons: ['customCombos', 'targetCards', 'shortCodes', 'editor'],
  customAmmo: ['customCombos', 'shortCodes', 'editor'],
  customOptics: ['customReticles', 'customCombos'], // Absehen: „in N Optiken“
  customReticles: ['customOptics'],
  targets: ['scoringProfiles', 'targetCards', 'shortCodes', 'editor'],
  scoringProfiles: ['targetCards', 'shortCodes', 'editor'],
  customRanges: ['targetCards', 'shortCodes', 'editor'],
  targetCards: ['shortCodes'] // Vorschläge aus den Karten
};

/** Zeichnen anmelden; view: Ansicht, in der die Liste steht ('master' = Stammdaten, sonst z. B. 'proof', 'editor') */
export function registerRenderer(key, render, view = key) {
  RENDERERS.set(key, { render, view });
}

/** Liste (Meta-Schlüssel) neu zeichnen und alles, was ihre Daten mitbenutzt */
export function rerenderMaster(key) {
  renderMasterLists([key, ...(DEPENDENTS[key] || [])]);
}

/** Nur diese Listen zeichnen (ohne Abhängige); ohne Angabe alle Listen der Stammdaten-Ansicht */
export function renderMasterLists(keys = [...RENDERERS].filter(([, r]) => r.view === 'master').map(([k]) => k)) {
  keys.forEach(k => {
    const r = RENDERERS.get(k);
    if (r) r.render();
  });
}

/* ------------------------ Anmelden, Speichern ------------------------ */

/**
 * Liste für die Detailseite anmelden (ui/itemPage.js registerRecordKind) – find und remove ergeben sich aus storeKey.
 * def wie registerRecordKind, dazu: storeKey (Meta-Schlüssel = Feld im store), name(rec) (Anzeige in Rückfrage/Hinweis),
 * render() (Liste zeichnen), removeNote (Zusatz der Rückfrage), removable (false = kein Löschen).
 */
export function registerMasterKind({ storeKey, name, render, removeNote = '', removable = true, ...def }) {
  registerRenderer(storeKey, render, def.listView || 'master');
  const find = (id) => (store[storeKey] || []).find(x => x && x.id === id) || null;
  const remove = (id) => {
    const rec = find(id);
    if (!rec || (def.canRemove && !def.canRemove(rec))) return;
    confirmRemoveMaster({ kind: def.kind, id, storeKey, label: def.label, name: name(rec), note: removeNote });
  };
  registerRecordKind({ find, ...(removable ? { remove } : {}), ...def });
}

/**
 * Datensatz einer Liste speichern – gleicher Ablauf für alle Arten: gleicher Name schon da → Fehler; ersetzen bzw.
 * anhängen und Liste prüfen; zurück zu den Details; neu zeichnen; Hinweis; speichern; nach Änderung die Einträge
 * nachführen (Name in allen Einträgen, die den Datensatz verwenden).
 * opts: storeKey, rec (geprüft; ID eines vorhandenen = bearbeiten), label, errorId,
 *   sanitizeList? (Liste prüfen/sortieren), uniqueName (Standard true), duplicateText?, createdText?, updatedText?,
 *   beforeStore?(existing) (z. B. offenen Eintrag anpassen), relink (Einträge nachführen), persistList? (speichern).
 * Liefert true, wenn gespeichert.
 */
export async function saveMasterRecord({
  storeKey, rec, label, errorId, sanitizeList = (list) => list, uniqueName = true,
  duplicateText = (r) => `„${r.name}“ ist bereits vorhanden.`, createdText = (r) => `${r.name} angelegt`,
  updatedText = `${label} aktualisiert`, beforeStore, relink = false, persistList = () => persist(storeKey, store[storeKey])
}) {
  const list = store[storeKey];
  const existing = list.find(x => x.id === rec.id) || null;
  if (uniqueName && list.some(x => x.id !== rec.id && x.name.toLowerCase() === rec.name.toLowerCase())) {
    setError(errorId, duplicateText(rec));
    return false;
  }
  if (beforeStore) beforeStore(existing);
  store[storeKey] = sanitizeList(existing ? list.map(x => (x.id === rec.id ? rec : x)) : [...list, rec]);
  recordSaved(rec.id);
  rerenderMaster(storeKey);
  showToast(existing ? updatedText : createdText(rec));
  await persistList();
  if (relink && existing) {
    await applyMasterDataChange();
    rerenderMaster('editor');
  }
  return true;
}

/**
 * Stammdatensatz löschen – gleich für alle Arten (Regeln: core/masterRemoval.js). Hängt ein anderer Datensatz davon
 * ab, nur ein Hinweis (gesperrt); sonst Rückfrage, Löschen und „Rückgängig“ im Hinweis (ui/dialogs.js deleteWithUndo:
 * stellt ihn unverändert an der alten Stelle wieder her). Store-Schlüssel = Meta-Schlüssel.
 * opts: kind (core/masterRemoval.js), id, storeKey, label („Waffe“), name (Anzeige), note (Zusatz der Rückfrage).
 * Danach wird neu gezeichnet (rerenderMaster). Steht der Datensatz auf der Detailseite offen, geht es zurück zur Liste.
 */
function confirmRemoveMaster({ kind, id, storeKey, label, name, note = '' }) {
  const index = (store[storeKey] || []).findIndex(x => x && x.id === id);
  if (index < 0) return;
  const record = store[storeKey][index];
  const plan = planMasterRemoval(kind, id, store);
  if (plan.blockers.length) {
    showToast(describeRemovalBlock(name, plan), { ms: 6000 });
    return;
  }
  deleteWithUndo({
    title: `${label} löschen?`,
    message: describeRemovalQuestion(name, plan, note),
    done: `${label} gelöscht`,
    undone: `${label} wiederhergestellt`,
    remove: () => {
      store[storeKey] = store[storeKey].filter(x => x.id !== id);
      recordRemoved(kind, id);
      rerenderMaster(storeKey);
      return persist(storeKey, store[storeKey]);
    },
    undo: () => {
      store[storeKey] = restoreRemoved(store[storeKey], record, index);
      rerenderMaster(storeKey);
      return persist(storeKey, store[storeKey]);
    }
  });
}

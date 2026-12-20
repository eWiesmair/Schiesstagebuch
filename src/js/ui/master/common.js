// Stammdaten: gemeinsame Bausteine (Listenzeile, Gruppenüberschrift, Fehlertext, Speichern).
import { describeRemovalBlock, describeRemovalQuestion, planMasterRemoval, restoreRemoved } from '../../core/masterRemoval.js';
import { store } from '../../store.js';
import { bindCollapsibleSections, setSectionOpen, setSectionSummary } from '../collapsible.js';
import { deleteWithUndo, showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { recordRemoved } from '../itemPage.js';
import { displayHomepage, phoneHref } from '../../core/contact.js';
import { persist } from '../persist.js';

const CHOICE_BASE = 'p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-xs font-semibold transition active:scale-95';
const CHOICE_ON = 'bg-gold-500/15 border-gold-400 text-gold-300';
const CHOICE_OFF = 'bg-tactical-900 border-white/10 text-slate-300 hover:bg-tactical-800';

/**
 * Auswahl-Knöpfe (Waffenart, Wertung, Zielscheiben-Icon, Innenzone): der Knopf mit data-<key> = value ist gewählt.
 * cls: gemeinsame Klasse der Knöpfe (bleibt erhalten), key: Name in dataset (z. B. 'weaponType').
 */
export function renderChoiceButtons(cls, key, value) {
  document.querySelectorAll(`.${cls}`).forEach(btn => {
    btn.className = `${cls} ${CHOICE_BASE} ${btn.dataset[key] === value ? CHOICE_ON : CHOICE_OFF}`;
  });
}

// Fehlertexte der Kontaktfelder (Schießstand, Verein, Schütze)
export const EMAIL_ERROR = 'Bitte eine gültige E-Mail-Adresse angeben.';
export const HOMEPAGE_ERROR = 'Bitte eine gültige Homepage angeben (z. B. www.verein.at).';

export function setError(id, message) {
  const el = byId(id);
  el.textContent = message || '';
  el.classList.toggle('hidden', !message);
}

// Listenzeile (Nutzer G1 A): ganze Zeile öffnet die Detailseite (ui/itemPage.js), rechts nur „›“.
// label: Name für die Ansage „… öffnen“ (Standard: Titel)
export function createMasterRow({ icon, title, subtitle, label, onOpen }) {
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'w-full flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-xl bg-tactical-950 hover:bg-tactical-800 border border-white/10 text-left transition active:scale-[0.99]';
  row.setAttribute('aria-label', `${label || title} öffnen`);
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
  const chevron = document.createElement('span');
  chevron.className = 'shrink-0 text-lg leading-none text-slate-500';
  chevron.setAttribute('aria-hidden', 'true');
  chevron.textContent = '›';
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

/**
 * Stammdatensatz löschen – gleich für alle Arten (Regeln: core/masterRemoval.js). Hängt ein anderer Datensatz davon
 * ab, nur ein Hinweis (gesperrt); sonst Rückfrage, Löschen und „Rückgängig“ im Hinweis (ui/dialogs.js deleteWithUndo:
 * stellt ihn unverändert an der alten Stelle wieder her). Store-Schlüssel = Meta-Schlüssel.
 * opts: kind (core/masterRemoval.js), id, storeKey, label („Waffe“), name (Anzeige), note (Zusatz der Rückfrage),
 * rerender() (Listen/Auswahlfelder neu zeichnen). Steht der Datensatz auf der Detailseite offen, geht es zurück zur Liste.
 */
export function confirmRemoveMaster({ kind, id, storeKey, label, name, note = '', rerender }) {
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
      rerender();
      return persist(storeKey, store[storeKey]);
    },
    undo: () => {
      store[storeKey] = restoreRemoved(store[storeKey], record, index);
      rerender();
      return persist(storeKey, store[storeKey]);
    }
  });
}

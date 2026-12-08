// Stammdaten: gemeinsame Bausteine (Listenzeile, Gruppenüberschrift, Fehlertext, Speichern).
import { dbSetMeta } from '../../core/db.js';
import { store } from '../../store.js';
import { writeBackupToLinkedFile } from '../backup.js';
import { showToast } from '../dialogs.js';
import { byId } from '../dom.js';

export const CHOICE_BASE = 'p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-xs font-semibold transition active:scale-95';
export const CHOICE_ON = 'bg-gold-500/15 border-gold-400 text-gold-300';
export const CHOICE_OFF = 'bg-tactical-900 border-white/10 text-slate-300 hover:bg-tactical-800';

export function setError(id, message) {
  const el = byId(id);
  el.textContent = message || '';
  el.classList.toggle('hidden', !message);
}

// Listenzeile mit Titel, Untertitel, optionalen Details, Bearbeiten und Löschen
export function createMasterRow({ icon, title, subtitle, details, onEdit, onRemove, removeTitle }) {
  const row = document.createElement('div');
  row.className = 'flex items-center gap-3 px-3 py-2.5 rounded-xl bg-tactical-950 border border-white/10';
  if (icon) row.appendChild(icon);
  const text = document.createElement('div');
  text.className = 'min-w-0 flex-1';
  const t = document.createElement('div');
  t.className = 'text-sm font-semibold text-white truncate';
  t.textContent = title;
  text.appendChild(t);
  if (subtitle) {
    const st = document.createElement('div');
    st.className = 'text-[11px] text-slate-400 truncate';
    st.textContent = subtitle;
    text.appendChild(st);
  }
  if (details) text.appendChild(details);
  row.appendChild(text);
  const mk = (label, cls, aria, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `shrink-0 px-2.5 py-1.5 rounded-lg text-sm transition ${cls}`;
    b.textContent = label;
    b.setAttribute('aria-label', aria);
    b.title = aria;
    b.addEventListener('click', fn);
    return b;
  };
  row.appendChild(mk('✎', 'text-slate-400 hover:text-gold-300 hover:bg-white/5', `${title} bearbeiten`, onEdit));
  if (onRemove) row.appendChild(mk('×', 'text-slate-400 hover:text-red-400 hover:bg-red-500/15', removeTitle || `${title} löschen`, onRemove));
  return row;
}

// Link-Chip (Navigation, Homepage, Telefon, E-Mail) in Listenzeilen
export function contactLink(label, href, title, external = true) {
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

// Zusatz im Lösch-Dialog: " In 3 Einträgen verwendet." ('' = nicht verwendet)
export function usageHint(count) {
  if (!count) return '';
  return ` In ${count} ${count === 1 ? 'Eintrag' : 'Einträgen'} verwendet.`;
}

export function emptyHint(text) {
  const p = document.createElement('p');
  p.className = 'text-xs text-slate-400 leading-relaxed';
  p.textContent = text;
  return p;
}

export async function persist(key, value) {
  try {
    await dbSetMeta(key, value);
    if (store.backupFileHandle) await writeBackupToLinkedFile(true);
  } catch (err) {
    console.error('Stammdaten speichern fehlgeschlagen:', err);
    showToast('Konnte nicht dauerhaft gespeichert werden.');
  }
}

// Auf- und zuklappbare Bereiche (Standard: zugeklappt). Der Kopf bleibt sichtbar
// und zeigt eine Kurzinfo (z. B. Anzahl); Formular und Liste liegen im Körper.
export function setMasterSectionOpen(sectionId, open) {
  const section = byId(sectionId);
  const toggle = section && section.querySelector('.master-toggle');
  if (!toggle) return;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.querySelector('.master-chevron').classList.toggle('rotate-90', open);
  byId(`${sectionId}Body`).classList.toggle('hidden', !open);
}

export function expandMasterSection(sectionId) {
  setMasterSectionOpen(sectionId, true);
}

export function isMasterSectionOpen(sectionId) {
  const toggle = byId(sectionId)?.querySelector('.master-toggle');
  return toggle?.getAttribute('aria-expanded') === 'true';
}

export function setMasterSummary(sectionId, text) {
  const el = byId(sectionId)?.querySelector('.master-summary');
  if (!el) return;
  el.textContent = text || '';
  el.classList.toggle('hidden', !text);
}

export function bindMasterSections() {
  document.querySelectorAll('#viewMaster .master-toggle').forEach(toggle => {
    const sectionId = toggle.closest('section').id;
    toggle.addEventListener('click', () => setMasterSectionOpen(sectionId, !isMasterSectionOpen(sectionId)));
  });
}

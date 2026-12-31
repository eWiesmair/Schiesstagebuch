// Auf- und zuklappbare Bereiche (Einstellungen, Datensatz-Seite). Standard: zugeklappt.
// Aufbau: <section id="X"> mit Knopf .collapse-toggle (inkl. .collapse-chevron, .collapse-summary)
// und Körper #XBody. Der Kopf bleibt sichtbar und zeigt eine Kurzinfo (z. B. Anzahl).
import { byId } from './dom.js';

export function setSectionOpen(sectionId, open) {
  const section = byId(sectionId);
  const toggle = section && section.querySelector('.collapse-toggle');
  if (!toggle) return;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.querySelector('.collapse-chevron').classList.toggle('rotate-90', open);
  byId(`${sectionId}Body`).classList.toggle('hidden', !open);
}

export function isSectionOpen(sectionId) {
  const toggle = byId(sectionId)?.querySelector('.collapse-toggle');
  return toggle?.getAttribute('aria-expanded') === 'true';
}

// Farben der Kurzinfo (Pille im Kopf): einheitlich für alle Bereiche, auch für das Update-Abzeichen „Über die App“
const SUMMARY_TONES = {
  '': ['bg-white/5', 'border-white/10', 'text-slate-400'],
  ok: ['bg-emerald-500/10', 'border-emerald-500/30', 'text-emerald-300'],
  warn: ['bg-amber-500/10', 'border-amber-500/30', 'text-amber-300'],
  info: ['bg-sky-500/10', 'border-sky-500/30', 'text-sky-300']
};

// Kurzinfo im Kopf; tone '' (neutral) | 'ok' (grün) | 'warn' (gelb, z. B. „Backup fällig“) | 'info' (blau)
// Steht für den Bereich eine Zeile in einer Übersicht (Einstellungen, Stammdaten), füllt sie auch deren Pille ([data-hub-summary="<Abschnitt>"]).
export function setSectionSummary(sectionId, text, tone = '') {
  const active = SUMMARY_TONES[tone] || SUMMARY_TONES[''];
  const fill = (el) => {
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('hidden', !text);
    Object.values(SUMMARY_TONES).flat().forEach(cls => el.classList.toggle(cls, active.includes(cls)));
  };
  fill(document.querySelector(`[aria-controls="${sectionId}Body"] .collapse-summary`)); // nur der eigene Kopf, nicht der eines Unterpunkts
  document.querySelectorAll(`[data-hub-summary="${sectionId}"]`).forEach(fill); // z. B. Cloud: Zeile und „Verwendet für“
}

// Alle Klapp-Knöpfe einer Ansicht verbinden (z. B. '#viewMaster').
export function bindCollapsibleSections(rootSelector) {
  document.querySelectorAll(`${rootSelector} .collapse-toggle`).forEach(toggle => {
    const sectionId = toggle.closest('section').id;
    toggle.addEventListener('click', () => setSectionOpen(sectionId, !isSectionOpen(sectionId)));
  });
}

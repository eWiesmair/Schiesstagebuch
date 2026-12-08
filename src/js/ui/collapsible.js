// Auf- und zuklappbare Bereiche (Stammdaten, Backup). Standard: zugeklappt.
// Aufbau: <section id="X"> mit Knopf .master-toggle (inkl. .master-chevron, .master-summary)
// und Körper #XBody. Der Kopf bleibt sichtbar und zeigt eine Kurzinfo (z. B. Anzahl).
import { byId } from './dom.js';

export function setSectionOpen(sectionId, open) {
  const section = byId(sectionId);
  const toggle = section && section.querySelector('.master-toggle');
  if (!toggle) return;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.querySelector('.master-chevron').classList.toggle('rotate-90', open);
  byId(`${sectionId}Body`).classList.toggle('hidden', !open);
}

export function isSectionOpen(sectionId) {
  const toggle = byId(sectionId)?.querySelector('.master-toggle');
  return toggle?.getAttribute('aria-expanded') === 'true';
}

// Kurzinfo im Kopf; tone 'warn' färbt sie gelb (z. B. „Backup fällig“).
export function setSectionSummary(sectionId, text, tone = '') {
  const el = byId(sectionId)?.querySelector('.master-summary');
  if (!el) return;
  el.textContent = text || '';
  el.classList.toggle('hidden', !text);
  el.classList.toggle('text-amber-300', tone === 'warn');
  el.classList.toggle('text-emerald-400', tone === 'ok');
  el.classList.toggle('text-slate-400', tone !== 'warn' && tone !== 'ok');
}

// Alle Klapp-Knöpfe einer Ansicht verbinden (z. B. '#viewMaster').
export function bindCollapsibleSections(rootSelector) {
  document.querySelectorAll(`${rootSelector} .master-toggle`).forEach(toggle => {
    const sectionId = toggle.closest('section').id;
    toggle.addEventListener('click', () => setSectionOpen(sectionId, !isSectionOpen(sectionId)));
  });
}

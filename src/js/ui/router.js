// Ansichten und der Wechsel zwischen ihnen (switchView). Jede Ansicht meldet ihr Zeichnen selbst an (registerView in
// ihrem bind…Events); der Router importiert keine Ansicht. Element einer Ansicht: #view<Name> (z. B. viewLogbook).
import { store } from '../store.js';
import { byId } from './dom.js';
import { recordView } from './navHistory.js';

// Ansicht → Titel in der Kopfzeile (feste Liste: auch eine nicht angemeldete Ansicht wird aus- und eingeblendet)
const VIEW_TITLES = {
  home: 'Schießtagebuch', editor: 'Erfassen', logbook: 'Tagebuch', entry: 'Eintrag', master: 'Stammdaten', stats: 'Analyse',
  proof: 'Nachweis', backup: 'Einstellungen', ballistics: 'Ballistik', item: 'Stammdaten',
  appointments: 'Termine'
};
const VIEWS = Object.keys(VIEW_TITLES);
const elementId = (view) => `view${view.charAt(0).toUpperCase()}${view.slice(1)}`;

const registered = new Map();

/**
 * Zeichnen einer Ansicht anmelden.
 * - render(): neu zeichnen (beim Öffnen, sofern kein open, und über refreshView, solange die Ansicht offen ist)
 * - open(page, { openSection }): beim Öffnen (z. B. Seite wählen, Blättern zurücksetzen)
 * - page(name): gültige Unterseite („backup:cloud“, „item:edit“) oder null
 */
export function registerView(view, { render = () => {}, open = null, page = () => null } = {}) {
  if (!VIEW_TITLES[view]) throw new Error(`Unbekannte Ansicht: ${view}`);
  registered.set(view, { render, open: open || (() => render()), page });
}

// „backup:cloud“ → { view: 'backup', page: 'cloud' }; unbekannte Unterseite → null (Übersicht bzw. Details)
function parseViewName(name) {
  const [view, page] = String(name).split(':');
  const def = registered.get(view);
  return { view, page: def && page ? def.page(page) : null };
}

// viewName: Ansicht, bei den Einstellungen auch „backup:<Seite>“ (Unterseite, eigener Verlaufseintrag)
// fromHistory: Wechsel kam über die Zurück-/Vor-Taste → Verlauf nicht erneut ändern
// openSection: auf einer Einstellungsseite mit mehreren Bereichen diesen Bereich aufgeklappt öffnen
export function switchView(viewName, { fromHistory = false, openSection = null } = {}) {
  const parsed = parseViewName(viewName);
  store.activeView = VIEWS.includes(parsed.view) ? parsed.view : 'home';
  const view = store.activeView;
  if (!fromHistory) recordView(parsed.page ? `${view}:${parsed.page}` : view);
  VIEWS.forEach(v => byId(elementId(v)).classList.toggle('hidden', v !== view));
  // Navigation nur über das Logo links oben (führt zur Startseite)
  byId('headerHomeHint').classList.toggle('hidden', view === 'home');
  byId('headerTitle').textContent = VIEW_TITLES[view];
  byId('headerSummaryBadge').classList.toggle('hidden', view !== 'editor');
  registered.get(view)?.open(parsed.page, { openSection });
  window.scrollTo({ top: 0 });
}

// Ansicht neu zeichnen, wenn sie gerade offen ist (nach Speichern, Import, Abgleich …)
export function refreshView(...views) {
  views.forEach(view => {
    if (store.activeView === view) registered.get(view)?.render();
  });
}

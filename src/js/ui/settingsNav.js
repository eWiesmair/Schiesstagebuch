// Einstellungen: Übersicht (Hub) und Unterseiten. Eine Unterseite zeigt genau einen Bereich (Abschnitt) der Ansicht.
// Im Verlauf (Zurück-Taste) steht sie als „backup:<Seite>“, die Übersicht als „backup“.
import { store } from '../store.js';
import { setSectionOpen } from './collapsible.js';
import { byId } from './dom.js';

// Seite → Abschnitte der Ansicht (eine Seite kann mehrere zeigen), Titel; parent: Seite, zu der „Zurück“ führt (sonst Übersicht);
// collapsed: Unterpunkte (verschachtelte Abschnitte) beim Öffnen der Seite zugeklappt statt offen
export const SETTINGS_PAGES = {
  features: { sections: ['backupFeatures'], title: 'Funktionen', collapsed: true },
  data: { sections: ['backupData'], title: 'Sicherung', collapsed: true },
  cloud: { sections: ['backupCloud', 'backupDb'], title: 'Cloud & Datenbank', collapsed: true },
  cleanup: { sections: ['backupCleanup'], title: 'Bereinigung' },
  about: { sections: ['aboutCard'], title: 'Über die App' },
  'info-mantis': { sections: ['settingsInfoMantis'], title: 'MantisX', parent: 'features', info: true },
  'info-ki': { sections: ['settingsInfoKi'], title: 'Scheibenfoto mit KI auswerten', parent: 'features', info: true }
};

// Karten-Rahmen: nur bei Seiten mit mehreren Bereichen (sonst ist die Seite selbst der Bereich)
const CARD_CLASSES = ['rounded-2xl', 'bg-tactical-900', 'border', 'border-white/10', 'p-4', 'sm:p-5'];

// „backup:cloud“ → { view: 'backup', page: 'cloud' }; unbekannte Seite → Übersicht
export function parseViewName(name) {
  const [view, page] = String(name).split(':');
  return { view, page: view === 'backup' && SETTINGS_PAGES[page] ? page : null };
}

// Ziel des Zurück-Knopfs einer Unterseite (Name für switchView)
export function settingsBackTarget(page = store.settingsPage) {
  const parent = SETTINGS_PAGES[page]?.parent;
  return parent ? `backup:${parent}` : 'backup';
}

export function applySettingsPage(page) {
  // Zurück von einer Info-Unterseite (ⓘ) zur Elternseite: Klapp-Zustand der Unterpunkte beibehalten
  const fromChildInfo = Boolean(page) && SETTINGS_PAGES[store.settingsPage]?.parent === page;
  store.settingsPage = page || null;
  const current = page ? SETTINGS_PAGES[page] : null;
  byId('settingsHub').classList.toggle('hidden', Boolean(current));
  byId('settingsPageHeader').classList.toggle('hidden', !current);
  if (current) byId('settingsPageTitle').textContent = current.title;
  const visible = new Set(current ? current.sections : []);
  Object.values(SETTINGS_PAGES).flatMap(def => def.sections).forEach(id => byId(id).classList.toggle('hidden', !visible.has(id)));
  if (current && !current.info) {
    const multi = current.sections.length > 1;
    current.sections.forEach(id => {
      const section = byId(id);
      CARD_CLASSES.forEach(cls => section.classList.toggle(cls, multi));
      // Einzelner Bereich = die Seite selbst: Aufklapp-Kopf entfällt; bei mehreren bleiben die Köpfe (mit Kurzinfo) zum Einklappen
      section.querySelector(':scope > h2').classList.toggle('hidden', !multi);
      setSectionOpen(id, true);
      if (!fromChildInfo) section.querySelectorAll('section[id]').forEach(sub => setSectionOpen(sub.id, !current.collapsed));
    });
  }
  byId('settingsPages').classList.toggle('hidden', !current);
}

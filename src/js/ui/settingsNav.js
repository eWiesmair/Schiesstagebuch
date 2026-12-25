// Einstellungen: Übersicht (Hub) und Unterseiten. Eine Unterseite zeigt genau einen Bereich (Abschnitt) der Ansicht.
// Im Verlauf (Zurück-Taste) steht sie als „backup:<Seite>“, die Übersicht als „backup“.
// Gezeichnet wird nur die offene Seite (renderBackupView); beim Öffnen einer Seite zeichnet switchView sie neu.
import { store } from '../store.js';
import { renderAboutCard } from './about.js';
import { renderBackupStatus } from './backup.js';
import { renderAppointmentSettings } from './appointments.js';
import { renderCloudSection } from './cloud.js';
import { setSectionOpen, setSectionSummary } from './collapsible.js';
import { renderDbCounts } from './dbView.js';
import { renderDemoImport } from './demo.js';
import { byId } from './dom.js';
import { renderGithubPage } from './githubPage.js';
import { bindHomeOptions, renderHomeOptions } from './homeOptions.js';
import { registerView, switchView } from './router.js';
import { renderImportUndo } from './importUndo.js';
import { renderLaserImport, renderMantisImport } from './mantisImport.js';
import { renderBallisticsUI } from './master.js';
import { renderShareSelection } from './masterShare.js';
import { renderFeatureToggles, renderStorageStatus } from './storage.js';
import { renderTrashSection } from './trash.js';

// Funktionen: Schalter, Ballistik (Schalter und Status), KI-Scheibenfoto (ohne Schalter, immer nutzbar), MantisX/Laser-Import
function renderFeaturesPage() {
  renderFeatureToggles();
  renderBallisticsUI();
  renderAppointmentSettings();
  setSectionSummary('featureKi', 'Verfügbar', 'ok');
  renderMantisImport();
  renderLaserImport();
}

// Seite → Abschnitte der Ansicht (eine Seite kann mehrere zeigen), Titel; parent: Seite, zu der „Zurück“ führt (sonst Übersicht);
// collapsed: Unterpunkte (verschachtelte Abschnitte) beim Öffnen der Seite zugeklappt statt offen;
// render: Zeichnen der Seite (renderBackupView)
const SETTINGS_PAGES = {
  features: { sections: ['backupFeatures'], title: 'Funktionen', collapsed: true, render: [renderFeaturesPage] },
  home: { sections: ['settingsHome'], title: 'Startseite', render: [renderHomeOptions] },
  data: { sections: ['backupData'], title: 'Sicherung', collapsed: true, render: [renderBackupStatus, renderShareSelection, renderImportUndo, renderDemoImport] },
  cloud: { sections: ['backupCloud', 'backupDb'], title: 'Cloud & Datenbank', collapsed: true, render: [renderCloudSection, renderDbCounts, renderStorageStatus] },
  github: { sections: ['settingsGithub'], title: 'GitHub-Ablage', render: [renderGithubPage] },
  cleanup: { sections: ['backupCleanup'], title: 'Bereinigung', render: [renderTrashSection, renderCloudSection] }, // Cloud-Daten löschen
  about: { sections: ['aboutCard'], title: 'Über die App', collapsed: true, render: [renderAboutCard] },
  'info-mantis': { sections: ['settingsInfoMantis'], title: 'MantisX', parent: 'features', info: true, render: [] },
  'info-ki': { sections: ['settingsInfoKi'], title: 'Scheibenfoto mit KI auswerten', parent: 'features', info: true, render: [] }
};

// Übersicht: Kurzinfos (Pillen) der Zeilen Sicherung, Cloud & Datenbank, GitHub-Ablage, Bereinigung, Über die App (setSectionSummary)
const HUB_RENDER = [renderBackupStatus, renderCloudSection, renderGithubPage, renderTrashSection, renderAboutCard];

// Offene Seite (bzw. Übersicht) neu zeichnen
export function renderBackupView() {
  const page = SETTINGS_PAGES[store.settingsPage];
  (page ? page.render : HUB_RENDER).forEach(render => render());
}

// Karten-Rahmen: nur bei Seiten mit mehreren Bereichen (sonst ist die Seite selbst der Bereich);
// gleiche Optik wie die Klapp-Zeilen unter „Funktionen“ (Titel + Untertitel, Pille, Pfeil rechts)
const CARD_CLASSES = ['rounded-xl', 'bg-tactical-950', 'border', 'border-white/10'];

// Ziel des Zurück-Knopfs einer Unterseite (Name für switchView)
export function settingsBackTarget(page = store.settingsPage) {
  const parent = SETTINGS_PAGES[page]?.parent;
  return parent ? `backup:${parent}` : 'backup';
}

// openSection: Bereich, der auf einer Seite mit mehreren Bereichen beim Öffnen aufgeklappt wird (sonst alle zugeklappt); auch ein Unterpunkt
export function applySettingsPage(page, { openSection = null } = {}) {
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
      // Einzelner Bereich = die Seite selbst: Aufklapp-Kopf entfällt, Bereich offen;
      // bei mehreren starten die Bereiche zugeklappt (Kopf mit Kurzinfo), Ausnahme: openSection (z. B. Sync-Abzeichen)
      section.querySelector(':scope > h2').classList.toggle('hidden', !multi);
      if (fromChildInfo) return;
      setSectionOpen(id, !multi || id === openSection);
      section.querySelectorAll('section[id]').forEach(sub => setSectionOpen(sub.id, !current.collapsed || sub.id === openSection));
    });
  }
  byId('settingsPages').classList.toggle('hidden', !current);
}

export function bindSettingsNav() {
  bindHomeOptions();
  registerView('backup', {
    render: renderBackupView,
    open: (page, { openSection }) => { applySettingsPage(page, { openSection }); renderBackupView(); },
    page: (name) => (SETTINGS_PAGES[name] ? name : null)
  });
  document.querySelectorAll('[data-settings-page]').forEach(el => el.addEventListener('click', () => switchView(`backup:${el.dataset.settingsPage}`)));
  byId('btnSettingsBack').addEventListener('click', () => switchView(settingsBackTarget()));
}

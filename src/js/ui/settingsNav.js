// Einstellungen: Übersicht (Hub) und Unterseiten. Eine Unterseite zeigt genau einen Bereich (<section>) der Ansicht.
// Im Verlauf (Zurück-Taste) steht sie als „backup:<Seite>“, die Übersicht als „backup“.
// Gezeichnet wird nur die offene Seite (renderBackupView); beim Öffnen einer Seite zeichnet switchView sie neu.
import { store } from '../store.js';
import { renderAboutCard } from './about.js';
import { renderBackupStatus } from './backup.js';
import { renderAppointmentSettings } from './appointments.js';
import { renderCloudSection } from './cloud.js';
import { setSectionOpen, setSectionSummary } from './collapsible.js';
import { renderDataPage, renderDataStatus } from './dataPage.js';
import { renderDbCounts, renderDbSections } from './dbView.js';
import { renderDemoImport } from './demo.js';
import { byId } from './dom.js';
import { renderGithubPage } from './githubPage.js';
import { bindHomeOptions, renderHomeOptions } from './homeOptions.js';
import { registerView, switchView } from './router.js';
import { renderImportUndo } from './importUndo.js';
import { openRestorePage, renderRestorePage } from './restorePage.js';
import { renderLaserImport, renderMantisImport } from './mantisImport.js';
import { renderBallisticsUI } from './master.js';
import { renderShareSelection } from './masterShare.js';
import { renderFeatureToggles, renderStorageStatus } from './storage.js';
import { renderTrashSection } from './trash.js';
import { renderWatchExample } from './watchLink.js';

// Funktionen: Schalter, Ballistik (Schalter und Status), KI-Scheibenfoto und Garmin (ohne Schalter, immer nutzbar), MantisX/Laser-Import
function renderFeaturesPage() {
  renderFeatureToggles();
  renderBallisticsUI();
  renderAppointmentSettings();
  setSectionSummary('featureKi', 'Verfügbar', 'ok');
  setSectionSummary('featureGarmin', 'Verfügbar', 'ok');
  renderWatchExample();
  renderMantisImport();
  renderLaserImport();
}

// Seite → Bereich der Ansicht (section), Titel; parent: Seite, zu der „Zurück“ führt (sonst Übersicht);
// info: Text-Seite hinter einem ⓘ; render: Zeichnen der Seite (renderBackupView); opened: einmal beim Öffnen
// Daten & Sicherung (Nutzer 2026-12-26): nach dem geordnet, was man tun will, und danach, wo die Daten liegen
const SETTINGS_PAGES = {
  features: { section: 'backupFeatures', title: 'Funktionen', render: [renderFeaturesPage] },
  home: { section: 'settingsHome', title: 'Startseite', render: [renderHomeOptions] },
  data: { section: 'settingsData', title: 'Daten & Sicherung', render: [renderDataPage] },
  restore: { section: 'settingsRestore', title: 'Wiederherstellen', parent: 'data', render: [renderRestorePage, renderTrashSection, renderImportUndo], opened: openRestorePage },
  trash: { section: 'backupTrash', title: 'Papierkorb', parent: 'restore', render: [renderTrashSection] },
  device: { section: 'backupDevice', title: 'Dieses Gerät', parent: 'data', render: [renderDbCounts, renderDbSections, renderStorageStatus] },
  cloud: { section: 'backupCloud', title: 'Cloud-Abgleich', parent: 'data', render: [renderCloudSection] },
  github: { section: 'settingsGithub', title: 'GitHub', parent: 'data', render: [renderGithubPage] },
  file: { section: 'backupJson', title: 'Datei', parent: 'data', render: [renderBackupStatus] },
  share: { section: 'settingsShare', title: 'Weitergeben und laden', parent: 'data', render: [renderShareSelection, renderDemoImport] },
  about: { section: 'aboutCard', title: 'Über die App', render: [renderAboutCard] },
  'info-mantis': { section: 'settingsInfoMantis', title: 'MantisX', parent: 'features', info: true, render: [] },
  'info-appointments': { section: 'settingsInfoAppointments', title: 'Termine', parent: 'features', info: true, render: [] },
  'info-ki': { section: 'settingsInfoKi', title: 'Scheibenfoto mit KI auswerten', parent: 'features', info: true, render: [] }
};

// Übersicht: Kurzinfos (Pillen) der Zeilen Daten & Sicherung, Über die App (setSectionSummary)
const HUB_RENDER = [renderDataStatus, renderAboutCard];

// Offene Seite (bzw. Übersicht) neu zeichnen
export function renderBackupView() {
  const page = SETTINGS_PAGES[store.settingsPage];
  (page ? page.render : HUB_RENDER).forEach(render => render());
}

// Ziel des Zurück-Knopfs einer Unterseite (Name für switchView)
export function settingsBackTarget(page = store.settingsPage) {
  const parent = SETTINGS_PAGES[page]?.parent;
  return parent ? `backup:${parent}` : 'backup';
}

// openSection: Unterpunkt, der beim Öffnen der Seite aufgeklappt ist (sonst alle zugeklappt)
export function applySettingsPage(page, { openSection = null } = {}) {
  // Zurück von einer Info-Unterseite (ⓘ) zur Elternseite: Klapp-Zustand der Unterpunkte beibehalten
  const previous = SETTINGS_PAGES[store.settingsPage];
  const fromChildInfo = Boolean(page) && Boolean(previous?.info) && previous.parent === page;
  store.settingsPage = page || null;
  const current = page ? SETTINGS_PAGES[page] : null;
  byId('settingsHub').classList.toggle('hidden', Boolean(current));
  byId('settingsPageHeader').classList.toggle('hidden', !current);
  if (current) byId('settingsPageTitle').textContent = current.title;
  Object.values(SETTINGS_PAGES).forEach(def => byId(def.section).classList.toggle('hidden', def !== current));
  if (current && !fromChildInfo) byId(current.section).querySelectorAll('section[id]').forEach(sub => setSectionOpen(sub.id, sub.id === openSection));
  byId('settingsPages').classList.toggle('hidden', !current);
  current?.opened?.();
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

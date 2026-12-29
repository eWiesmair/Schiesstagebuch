// Einstellungen: Übersicht (Hub) und Unterseiten. Eine Unterseite zeigt genau einen Bereich (<section>) der Ansicht.
// Im Verlauf (Zurück-Taste) steht sie als „backup:<Seite>“, die Übersicht als „backup“.
// Gezeichnet wird nur die offene Seite (renderBackupView); beim Öffnen einer Seite zeichnet switchView sie neu.
import { store } from '../store.js';
import { renderAboutCard } from './about.js';
import { renderBackupStatus } from './backup.js';
import { renderAppointmentSettings } from './appointments.js';
import { renderCloudSection } from './cloud.js';
import { setSectionOpen } from './collapsible.js';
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
import { renderWatchCopy } from './ballistics/watchCopy.js';

// Funktionen: Liste mit „An“/„Aus“ je Funktion; dieselben Aufrufe füllen auch die Seite der Funktion
const renderBallisticsFeature = () => { renderFeatureToggles(); renderBallisticsUI(); };
const renderMantisFeature = () => { renderFeatureToggles(); renderMantisImport(); };
const renderLaserFeature = () => { renderFeatureToggles(); renderLaserImport(); };

// Seite → Bereich der Ansicht (section), Titel; parent: Seite, zu der „Zurück“ führt (sonst Übersicht);
// render: Zeichnen der Seite (renderBackupView); opened: einmal beim Öffnen
// Daten & Sicherung (Nutzer 2026-12-26): nach dem geordnet, was man tun will, und danach, wo die Daten liegen
const SETTINGS_PAGES = {
  features: { section: 'backupFeatures', title: 'Funktionen', render: [renderBallisticsFeature, renderAppointmentSettings, renderMantisImport, renderLaserImport] },
  'feature-ballistics': { section: 'featureBallistics', title: 'Ballistik', parent: 'features', render: [renderBallisticsFeature] },
  'feature-appointments': { section: 'featureAppointments', title: 'Termine', parent: 'features', render: [renderAppointmentSettings] },
  'feature-ki': { section: 'featureKi', title: 'KI-Trefferauswertung', parent: 'features', render: [] },
  'feature-mantis': { section: 'featureMantis', title: 'MantisX', parent: 'features', render: [renderMantisFeature] },
  'feature-laser': { section: 'featureLaser', title: 'Laser Academy', parent: 'features', render: [renderLaserFeature] },
  'garmin-ipsc': { section: 'garminIpsc', title: 'Garmin: IPSC', parent: 'features', render: [renderWatchExample] },
  'garmin-ballistics': { section: 'garminBallistics', title: 'Garmin: Ballistik', parent: 'features', render: [renderWatchCopy] },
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
  // Hilfe (src/views/help.html): Anleitungen und Schnittstellen. anywhere: von mehreren Stellen erreichbar, „Zurück“ führt dorthin, woher man kam
  'info-ballistics': { section: 'settingsInfoBallistics', title: 'Anleitung: Ballistik', parent: 'feature-ballistics', render: [] },
  'info-mantis': { section: 'settingsInfoMantis', title: 'Anleitung: MantisX', parent: 'feature-mantis', render: [] },
  'info-laser': { section: 'settingsInfoLaser', title: 'Anleitung: Laser Academy', parent: 'feature-laser', render: [] },
  'info-ipsc': { section: 'settingsInfoIpsc', title: 'Anleitung: Garmin IPSC', parent: 'garmin-ipsc', render: [] },
  'info-watch-ballistics': { section: 'settingsInfoWatchBallistics', title: 'Anleitung: Garmin Ballistik', parent: 'garmin-ballistics', render: [] },
  'info-cards': { section: 'settingsInfoCards', title: 'Anleitung: Scheibenkarten', anywhere: true, render: [] },
  'info-appointments': { section: 'settingsInfoAppointments', title: 'Anleitung: Termine', parent: 'feature-appointments', render: [] },
  'info-ki': { section: 'settingsInfoKi', title: 'Anleitung: KI-Trefferauswertung', parent: 'feature-ki', render: [] },
  api: { section: 'apiOverview', title: 'Schnittstellen', parent: 'about', render: [] },
  'api-shot': { section: 'apiShot', title: 'Treffer-Link', parent: 'api', anywhere: true, render: [] },
  'api-watch': { section: 'apiWatch', title: 'Uhr-Link', parent: 'api', anywhere: true, render: [] },
  'api-card': { section: 'apiCard', title: 'Karten-Link', parent: 'api', anywhere: true, render: [] },
  'api-stb1': { section: 'apiStb1', title: 'Ballistik-Text STB1', parent: 'api', anywhere: true, render: [] },
  'api-key': { section: 'apiKey', title: 'Termin-Schlüssel', parent: 'api', anywhere: true, render: [] },
  'api-csv': { section: 'apiCsv', title: 'CSV-Dateien', parent: 'api', anywhere: true, render: [] }
};

// Seiten mit anywhere: Ansicht, von der aus sie zuletzt geöffnet wurden (Name für switchView)
const cameFrom = new Map();

// Übersicht: Kurzinfos (Pillen) der Zeilen Daten & Sicherung, Über die App (setSectionSummary)
const HUB_RENDER = [renderDataStatus, renderAboutCard];

// Offene Seite (bzw. Übersicht) neu zeichnen
export function renderBackupView() {
  const page = SETTINGS_PAGES[store.settingsPage];
  (page ? page.render : HUB_RENDER).forEach(render => render());
}

// Ziel des Zurück-Knopfs einer Unterseite (Name für switchView)
export function settingsBackTarget(page = store.settingsPage) {
  if (cameFrom.has(page)) return cameFrom.get(page);
  const parent = SETTINGS_PAGES[page]?.parent;
  return parent ? `backup:${parent}` : 'backup';
}

// Seite zeigen (null = Übersicht); Klapp-Punkte einer Seite sind beim Öffnen zugeklappt
export function applySettingsPage(page) {
  store.settingsPage = page || null;
  const current = page ? SETTINGS_PAGES[page] : null;
  byId('settingsHub').classList.toggle('hidden', Boolean(current));
  byId('settingsPageHeader').classList.toggle('hidden', !current);
  if (current) byId('settingsPageTitle').textContent = current.title;
  Object.values(SETTINGS_PAGES).forEach(def => byId(def.section).classList.toggle('hidden', def !== current));
  if (current) byId(current.section).querySelectorAll('section[id]').forEach(sub => setSectionOpen(sub.id, false));
  byId('settingsPages').classList.toggle('hidden', !current);
  current?.opened?.();
}

function openFrom(page) {
  const { activeView, settingsPage } = store;
  if (SETTINGS_PAGES[page]?.anywhere) cameFrom.set(page, activeView === 'backup' ? `backup:${settingsPage}` : activeView);
  switchView(`backup:${page}`);
}

export function bindSettingsNav() {
  bindHomeOptions();
  registerView('backup', {
    render: renderBackupView,
    open: (page) => { applySettingsPage(page); renderBackupView(); },
    page: (name) => (SETTINGS_PAGES[name] ? name : null)
  });
  document.querySelectorAll('[data-settings-page]').forEach(el => el.addEventListener('click', () => openFrom(el.dataset.settingsPage)));
  byId('btnSettingsBack').addEventListener('click', () => switchView(settingsBackTarget()));
}

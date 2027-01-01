// Einstellungen: Übersicht (Hub) und Unterseiten. Eine Unterseite zeigt genau einen Bereich (<section>) der Ansicht.
// Im Verlauf (Zurück-Taste) steht sie als „backup:<Seite>“, die Übersicht als „backup“.
// Gezeichnet wird nur die offene Seite (renderBackupView); beim Öffnen einer Seite zeichnet switchView sie neu.
import { store } from '../store.js';
import { renderAboutCard } from './about.js';
import { bindAnalysisOptions, renderAnalysisOptions } from './analysisOptions.js';
import { renderBackupStatus } from './backup.js';
import { renderAppointmentSettings } from './appointments.js';
import { renderCloudSection } from './cloud.js';
import { setSectionOpen } from './collapsible.js';
import { renderConnectionSummaries } from './connections.js';
import { renderDataPage, renderDataStatus } from './dataPage.js';
import { renderDbCounts, renderDbSections } from './dbView.js';
import { renderDemoImport } from './demo.js';
import { byId } from './dom.js';
import { renderGithubCalendar } from './githubCalendar.js';
import { openGithubConnection, renderGithubPage } from './githubPage.js';
import { bindHomeOptions, renderHomeOptions } from './homeOptions.js';
import { registerView, switchView } from './router.js';
import { forgetOrigin, openSettings, settingsOrigin } from './settingsLink.js';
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
  'feature-appointments': { section: 'featureAppointments', title: 'Termine', parent: 'features', render: [renderAppointmentSettings, renderGithubCalendar] },
  'feature-ki': { section: 'featureKi', title: 'KI-Trefferauswertung', parent: 'features', render: [] },
  'feature-ammo-ki': { section: 'featureAmmoKi', title: 'KI-Munitionsdaten', parent: 'features', anywhere: true, render: [] },
  'feature-optic-ki': { section: 'featureOpticKi', title: 'KI-Optikdaten', parent: 'features', anywhere: true, render: [] },
  'feature-mantis': { section: 'featureMantis', title: 'MantisX', parent: 'features', render: [renderMantisFeature] },
  'feature-laser': { section: 'featureLaser', title: 'Laser Academy', parent: 'features', render: [renderLaserFeature] },
  'garmin-ipsc': { section: 'garminIpsc', title: 'Garmin: IPSC', parent: 'features', render: [renderWatchExample] },
  'garmin-ballistics': { section: 'garminBallistics', title: 'Garmin: Ballistik', parent: 'features', render: [renderWatchCopy] },
  home: { section: 'settingsHome', title: 'Startseite', render: [renderHomeOptions] },
  analysis: { section: 'settingsAnalysis', title: 'Analyse', render: [renderAnalysisOptions] },
  data: { section: 'settingsData', title: 'Daten & Sicherung', render: [renderDataPage] },
  restore: { section: 'settingsRestore', title: 'Wiederherstellen', parent: 'data', anywhere: true, render: [renderRestorePage, renderTrashSection, renderImportUndo], opened: openRestorePage },
  trash: { section: 'backupTrash', title: 'Papierkorb', parent: 'restore', render: [renderTrashSection] },
  device: { section: 'backupDevice', title: 'Dieses Gerät', parent: 'data', render: [renderDbCounts, renderDbSections, renderStorageStatus] },
  cloud: { section: 'backupCloud', title: 'Cloud-Abgleich', parent: 'data', render: [renderCloudSection] },
  github: { section: 'settingsGithub', title: 'GitHub-Backup', parent: 'data', render: [renderGithubPage] },
  file: { section: 'backupJson', title: 'Backup-Datei', parent: 'data', render: [renderBackupStatus] },
  share: { section: 'settingsShare', title: 'Teilen', parent: 'data', render: [renderShareSelection] },
  template: { section: 'settingsTemplate', title: 'Vorlage und Demo-Daten', parent: 'data', render: [renderDemoImport] },
  // Verbindungen (Nutzer 2026-12-29): Dienste einmal einrichten; verwendet werden sie unter github, cloud und feature-appointments
  connections: { section: 'settingsConnections', title: 'Verbindungen', render: [renderCloudSection, renderConnectionSummaries] },
  'conn-github': { section: 'connGithub', title: 'GitHub', parent: 'connections', anywhere: true, render: [renderGithubPage, renderGithubCalendar], opened: openGithubConnection },
  'conn-cloud': { section: 'connCloud', title: 'Cloud', parent: 'connections', anywhere: true, render: [renderCloudSection] },
  about: { section: 'aboutCard', title: 'Über die App', render: [renderAboutCard] },
  'about-install': { section: 'aboutInstall', title: 'App installieren', parent: 'about', render: [] },
  'about-report': { section: 'aboutReport', title: 'Problem melden', parent: 'about', render: [] },
  'about-privacy': { section: 'aboutPrivacy', title: 'Datenschutz', parent: 'about', render: [] },
  'about-legal': { section: 'aboutLegal', title: 'Urheberrecht und Nutzung', parent: 'about', render: [renderAboutCard] },
  'about-software': { section: 'aboutSoftware', title: 'Verwendete Software', parent: 'about', render: [] },
  'about-tech': { section: 'aboutTech', title: 'Technische Angaben', parent: 'about', render: [renderAboutCard] },
  // Hilfe (src/views/help.html): Anleitungen und Schnittstellen. anywhere: von mehreren Stellen erreichbar, „Zurück“ führt dorthin, woher man kam
  'info-ballistics': { section: 'settingsInfoBallistics', title: 'Anleitung: Ballistik', parent: 'feature-ballistics', render: [] },
  'info-mantis': { section: 'settingsInfoMantis', title: 'Anleitung: MantisX', parent: 'feature-mantis', render: [] },
  'info-laser': { section: 'settingsInfoLaser', title: 'Anleitung: Laser Academy', parent: 'feature-laser', render: [] },
  'info-ipsc': { section: 'settingsInfoIpsc', title: 'Anleitung: Garmin IPSC', parent: 'garmin-ipsc', render: [] },
  'info-watch-ballistics': { section: 'settingsInfoWatchBallistics', title: 'Anleitung: Garmin Ballistik', parent: 'garmin-ballistics', render: [] },
  'info-cards': { section: 'settingsInfoCards', title: 'Anleitung: Scheibenkarten', anywhere: true, render: [] },
  'info-home': { section: 'settingsInfoHome', title: 'Anleitung: Startseite', parent: 'home', render: [] },
  'info-calendar': { section: 'settingsInfoCalendar', title: 'Anleitung: Kalender verbinden', parent: 'feature-appointments', render: [] },
  'info-appointments': { section: 'settingsInfoAppointments', title: 'Anleitung: Termine eintragen', parent: 'feature-appointments', render: [] },
  'info-ki': { section: 'settingsInfoKi', title: 'Anleitung: KI-Trefferauswertung', parent: 'feature-ki', render: [] },
  'info-ammo-ki': { section: 'settingsInfoAmmoKi', title: 'Anleitung: KI-Munitionsdaten', parent: 'feature-ammo-ki', render: [] },
  'info-optic-ki': { section: 'settingsInfoOpticKi', title: 'Anleitung: KI-Optikdaten', parent: 'feature-optic-ki', render: [] },
  'info-backup': { section: 'settingsInfoBackup', title: 'Anleitung: Datensicherung', parent: 'data', anywhere: true, render: [] },
  'info-share': { section: 'settingsInfoShare', title: 'Anleitung: Teilen', parent: 'share', render: [] },
  'info-connections': { section: 'settingsInfoConnections', title: 'Anleitung: Verbindungen', parent: 'connections', render: [] },
  'info-github': { section: 'settingsInfoGithub', title: 'Anleitung: GitHub', parent: 'conn-github', anywhere: true, render: [] },
  'info-cloud': { section: 'settingsInfoCloud', title: 'Anleitung: Cloud', parent: 'conn-cloud', anywhere: true, render: [] },
  api: { section: 'apiOverview', title: 'Schnittstellen', parent: 'about', render: [] },
  'api-shot': { section: 'apiShot', title: 'Treffer-Link', parent: 'api', anywhere: true, render: [] },
  'api-watch': { section: 'apiWatch', title: 'Uhr-Link', parent: 'api', anywhere: true, render: [] },
  'api-ammo': { section: 'apiAmmo', title: 'Munitions-Link', parent: 'api', anywhere: true, render: [] },
  'api-optic': { section: 'apiOptic', title: 'Optik-Link', parent: 'api', anywhere: true, render: [] },
  'api-reticle': { section: 'apiReticle', title: 'Absehen-Link', parent: 'api', anywhere: true, render: [] },
  'api-card': { section: 'apiCard', title: 'Karten-Link', parent: 'api', anywhere: true, render: [] },
  'api-stb1': { section: 'apiStb1', title: 'Ballistik-Text STB1', parent: 'api', anywhere: true, render: [] },
  'api-key': { section: 'apiKey', title: 'Termin-Schlüssel', parent: 'api', anywhere: true, render: [] },
  'api-share': { section: 'apiShare', title: 'Stammdaten-Datei', parent: 'api', anywhere: true, render: [] },
  'api-csv': { section: 'apiCsv', title: 'CSV-Dateien', parent: 'api', anywhere: true, render: [] }
};

// Übersicht: Kurzinfos (Pillen) der Zeilen Daten & Sicherung, Verbindungen, Über die App (setSectionSummary)
const HUB_RENDER = [renderDataStatus, renderConnectionSummaries, renderAboutCard];

// Offene Seite (bzw. Übersicht) neu zeichnen
export function renderBackupView() {
  const page = SETTINGS_PAGES[store.settingsPage];
  (page ? page.render : HUB_RENDER).forEach(render => render());
}

// Ziel des Zurück-Knopfs einer Unterseite (Name für switchView)
function settingsBackTarget(page) {
  const { anywhere = false, parent = '' } = SETTINGS_PAGES[page] || {};
  if (anywhere && settingsOrigin(page)) return settingsOrigin(page);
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

export function bindSettingsNav() {
  bindHomeOptions();
  bindAnalysisOptions();
  registerView('backup', {
    render: renderBackupView,
    open: (page) => { applySettingsPage(page); renderBackupView(); },
    page: (name) => (SETTINGS_PAGES[name] ? name : null)
  });
  document.querySelectorAll('[data-settings-page]').forEach(el => el.addEventListener('click', () => openSettings(el.dataset.settingsPage)));
  byId('btnSettingsBack').addEventListener('click', () => {
    const page = store.settingsPage;
    const target = settingsBackTarget(page);
    forgetOrigin(page);
    switchView(target);
  });
}

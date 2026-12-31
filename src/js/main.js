// Einstiegspunkt: Datenbank öffnen, Zustand wiederherstellen, UI starten.
import { DB_OUTDATED_EVENT, dbDeleteMeta, dbGetMeta, dbSetMeta, dbUpdateJournal, openDatabase } from './core/db.js';
import { applyProfileToState, findProfileForState } from './core/profiles.js';
import { cloneSessionToEditor, createNewEditorState } from './core/model.js';
import { linkSessionRefs } from './core/refs.js';
import { linkSessionTarget } from './core/scoringSplit.js';
import { store } from './store.js';
import { bindAppointmentEvents, loadAppointmentsCache, refreshAppointmentsIfStale } from './ui/appointments.js';
import { bindAboutEvents, initAppInfo } from './ui/about.js';
import { bindBackButton } from './ui/backButton.js';
import { loadDraftFromLocal } from './ui/draft.js';
import { renderAllEditorUI, renderTabsUI } from './ui/editor.js';
import { switchView } from './ui/router.js';
import { bindEntryEvents } from './ui/entryView.js';
import { bindNavigationEvents } from './ui/events.js';
import { startHeaderHints } from './ui/headerHints.js';
import { bindEditorEvents } from './ui/editorEvents.js';
import { bindDialogEvents, showToast } from './ui/dialogs.js';
import { bindExportEvents } from './ui/export.js';
import { bindLogbookEvents } from './ui/logbook.js';
import { bindStatsEvents } from './ui/statsView.js';
import { bindBackupEvents } from './ui/backup.js';
import { bindDataPageEvents } from './ui/dataPage.js';
import { bindRestorePageEvents } from './ui/restorePage.js';
import { bindHelpEvents } from './ui/help.js';
import { bindSettingsNav } from './ui/settingsNav.js';
import { initNavHistory, leaveLinkEntry } from './ui/navHistory.js';
import { bindRecordEvents } from './ui/record.js';
import { bindBallisticsEvents } from './ui/ballistics.js';
import { loadBallisticsCalc } from './ui/ballistics/calcState.js';
import { bindMasterEvents } from './ui/master.js';
import { bindProofEvents } from './ui/proof.js';
import { renderCanvas } from './ui/preview.js';
import { bindStorageEvents, initBackupReminder, requestPersistentStorage } from './ui/storage.js';
import { loadStoreFromDb } from './ui/storeLoad.js';
import { fillImportNamesOnce, refreshSessionsFromDb } from './ui/sessionStore.js';
import { loadTrash } from './ui/trash.js';
import { loadImportUndo } from './ui/importUndo.js';
import { bindCloudEvents, initCloud } from './ui/cloud.js';
import { bindCardLinkEvents } from './ui/cardLink.js';
import { requestGithubBackup } from './ui/githubBackup.js';
import { bindGithubEvents } from './ui/githubPage.js';
import { loadGithubStore } from './ui/githubStore.js';
import { bindAmmoLinkEvents } from './ui/ammoLink.js';
import { bindOpticLinkEvents } from './ui/opticLink.js';
import { bindShotLinkEvents, importShotLink, takeShotLinkFromAddress } from './ui/shotLink.js';
import { bindShotPlotEvents } from './ui/shotPlot.js';
import { bindWatchLinkEvents } from './ui/watchLink.js';
import { bindMantisImportEvents } from './ui/mantisImport.js';
import { bindDemoEvents, loadDemoState } from './ui/demo.js';
import { bindWelcomeEvents } from './ui/welcome.js';
import { bindDeviceLinkEvents, takeDeviceLinkFromAddress, acceptDeviceLink } from './ui/deviceLink.js';
import { bindSuggestEvents } from './ui/suggest.js';
import { bindItemPageEvents } from './ui/itemPage.js';
import { bindMoveRunEvents } from './ui/moveRun.js';
import { showScoringReport } from './ui/scoringReport.js';
import { bindSharedImportEvents } from './ui/sharedImport.js';

// Entfernter Direkt-Sync (verknüpfte Backup-Datei) und entfernte Einstellungen: Reste älterer Versionen löschen.
// Nur löschen, nie lesen – manche Chrome-Versionen stürzen beim Lesen gespeicherter Datei-Verknüpfungen ab.
async function removeLegacyData() {
  try {
    await dbDeleteMeta('backupFileHandle');
    await dbDeleteMeta('backupFileSync');
    await dbDeleteMeta('afterSaveOffer'); // entfernte Einstellung „Nach dem Speichern Backup & PNG anbieten“
    await dbDeleteMeta('welcomeDone'); // früher dauerhaft gemerktes „Leer starten“
    localStorage.removeItem('schiesstagebuch_fsHandleRestorePending');
  } catch { /* unkritisch */ }
}

// Jeder Bereich verbindet seine Bedienelemente selbst (bind…Events im Modul des Bereichs); hier nur die Liste.
// Neue Bereiche hier eintragen; Unterbereiche ruft ihr Bereich auf (z. B. Stammdaten → Waffen, Eintrag → MantisX-Schüsse).
const BIND_EVENTS = [
  bindNavigationEvents, bindDialogEvents, bindEditorEvents, bindExportEvents, bindLogbookEvents, bindStatsEvents,
  bindBackupEvents, bindDataPageEvents, bindRestorePageEvents, bindSettingsNav, bindHelpEvents, bindStorageEvents, bindAboutEvents, bindMasterEvents, bindEntryEvents, bindRecordEvents, bindProofEvents,
  bindCloudEvents, bindShotPlotEvents, bindShotLinkEvents, bindAmmoLinkEvents, bindOpticLinkEvents, bindCardLinkEvents, bindWatchLinkEvents, bindMantisImportEvents, bindMoveRunEvents, bindSharedImportEvents, bindDeviceLinkEvents,
  bindSuggestEvents, bindItemPageEvents, bindBallisticsEvents, bindDemoEvents, bindWelcomeEvents, bindAppointmentEvents, bindGithubEvents
];

async function init() {
  const pendingShotLink = takeShotLinkFromAddress();
  const pendingDeviceLink = takeDeviceLinkFromAddress();
  initAppInfo();
  BIND_EVENTS.forEach(bind => bind());

  // Neuere App-Version in einem anderen Tab hat die Datenbank aktualisiert: hier nicht weiter speichern
  window.addEventListener(DB_OUTDATED_EVENT, () => {
    showToast('Die App wurde in einem anderen Tab aktualisiert. Bitte lade diese Seite neu.');
  });

  try {
    await openDatabase();
    // Stammdaten (Tabelle core/masterLists.js); Wertungsmodi und Scheiben: eine neue App startet ohne
    // (Auswahl der leeren App: ui/welcome.js)
    // dazu geteilte Einstellungen, MantisX-Löschliste und Papierkorb (ui/storeLoad.js, wie nach dem Cloud-Abgleich)
    const created = await loadStoreFromDb();
    for (const [key, list] of Object.entries(created)) await dbSetMeta(key, list);
    store.lastBackupAt = await dbGetMeta('lastBackupAt', null);
    await loadBallisticsCalc();
    await loadAppointmentsCache();
    await loadGithubStore();
    await refreshSessionsFromDb();
    await fillImportNamesOnce();
    await loadTrash(); // Abgelaufenes und wieder Vorhandenes (braucht das Tagebuch) entfernen
    await loadImportUndo(); // Schnappschuss vor dem letzten Import (nach 30 Tagen verworfen)
    // Änderungsprotokoll für den Server-Sync anlegen bzw. mit dem Datenbestand abgleichen
    await dbUpdateJournal();
    await initBackupReminder();
    await requestPersistentStorage();
    await removeLegacyData();
    await loadDemoState(); // vor der Cloud: gesperrt, solange Demo-Daten geladen sind
    await initCloud();
  } catch (err) {
    console.error('Datenbank-Initialisierung fehlgeschlagen:', err);
    showToast('Der Browser blockiert die Datenbank. Daten bleiben nur bis zum Schließen der App erhalten.');
  }

  // Letzten Entwurf wiederherstellen oder den aktuellsten Eintrag laden
  const draft = loadDraftFromLocal();
  if (draft && draft.state) {
    store.state = cloneSessionToEditor(draft.state);
    // Prüfen, ob referenzierte ID noch in DB existiert
    if (store.state.id && !store.sessions.some(s => s.id === store.state.id)) {
      store.state.id = null;
      delete store.state.appointment; // inzwischen gelöscht: Der Termin lässt sich neu starten
    }
    store.isDirty = Boolean(draft.isDirty);
    // Entwurf mit den Stammdaten verknüpfen (ältere Entwürfe ohne IDs, inzwischen umbenannte Datensätze)
    linkSessionRefs(store.state, { weapons: store.customWeapons, ammo: store.customAmmo, ranges: store.customRanges });
    linkSessionTarget(store.state, store.targets);
  } else if (store.sessions.length > 0) {
    store.state = cloneSessionToEditor(store.sessions[0]);
    store.isDirty = false;
  } else {
    store.state = createNewEditorState();
    store.isDirty = false;
  }

  // Wertungsmodus des aktuellen Eintrags zuordnen (neuer Eintrag: erster Modus)
  const profile = findProfileForState(store.scoringProfiles, store.state);
  if (profile) store.state.scoringProfileId = profile.id;
  else if (!store.state.id && !store.isDirty) applyProfileToState(store.state, store.scoringProfiles[0], store.targets);

  switchView('home');
  initNavHistory('home');
  startHeaderHints();
  bindBackButton();
  renderTabsUI();
  renderAllEditorUI();
  refreshAppointmentsIfStale();
  requestGithubBackup();

  // Treffer-, Karten- oder Uhr-Link beim Start bzw. bei bereits offener App (nur der Teil nach „#“ ändert sich)
  if (pendingShotLink) importShotLink(pendingShotLink);
  if (pendingDeviceLink) acceptDeviceLink(pendingDeviceLink);
  await showScoringReport();
  window.addEventListener('hashchange', () => {
    const hash = takeShotLinkFromAddress();
    if (hash) leaveLinkEntry(() => importShotLink(hash));
    const deviceLink = takeDeviceLinkFromAddress();
    if (deviceLink) acceptDeviceLink(deviceLink);
  });

  if (document.fonts && document.fonts.ready) {
    Promise.all([
      document.fonts.load('500 42px "Barlow Condensed"'),
      document.fonts.load('700 80px "Barlow Condensed"')
    ])
      .catch(() => {})
      .finally(() => {
        document.fonts.ready.then(() => renderCanvas());
      });
  }
}

// Offline-Cache für die Webseite (GitHub). Als lokale Datei (file://) nicht möglich und nicht nötig.
function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.register('./sw.js').catch(err => console.warn('Offline-Cache nicht verfügbar:', err));
}

window.addEventListener('DOMContentLoaded', init);
window.addEventListener('load', registerServiceWorker);

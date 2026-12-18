// Einstiegspunkt: Datenbank öffnen, Zustand wiederherstellen, UI starten.
import { sanitizeAmmoList } from './core/ammo.js';
import { sanitizeOpticList } from './core/optics.js';
import { sanitizeComboList } from './core/combos.js';
import { sanitizeAuthorityLog } from './core/authority.js';
import { DB_OUTDATED_EVENT, dbDeleteMeta, dbGetMeta, dbSetMeta, dbUpdateJournal, openDatabase } from './core/db.js';
import {
  applyProfileToState, findProfileForState, resolveStartupMasterData, sanitizeWeaponList
} from './core/masterdata.js';
import { MANTIS_DELETED_META_KEY, mergeMantisDeletedIds } from './core/journal.js';
import { cloneSessionToEditor, createNewEditorState } from './core/model.js';
import { sanitizeClubList, sanitizeShooter } from './core/people.js';
import { sanitizeRangeList } from './core/ranges.js';
import { linkSessionRefs } from './core/refs.js';
import { store } from './store.js';
import { bindAboutEvents, initAppInfo } from './ui/about.js';
import { bindBackButton } from './ui/backButton.js';
import { showToast } from './ui/dialogs.js';
import { loadDraftFromLocal } from './ui/draft.js';
import { renderAllEditorUI, renderTabsUI, switchView } from './ui/editor.js';
import { bindEntryEvents } from './ui/entryView.js';
import { bindEvents } from './ui/events.js';
import { initNavHistory } from './ui/navHistory.js';
import { bindRecordEvents } from './ui/record.js';
import { loadBallisticsCalc } from './ui/ballistics.js';
import { bindMasterEvents } from './ui/master.js';
import { bindProofEvents } from './ui/proof.js';
import { renderCanvas } from './ui/preview.js';
import { bindStorageEvents, initBackupReminder, loadSettingsFromDb, requestPersistentStorage } from './ui/storage.js';
import { fillImportNamesOnce, refreshSessionsFromDb } from './ui/sessions.js';
import { loadTrash } from './ui/trash.js';
import { loadImportUndo } from './ui/importUndo.js';
import { bindCloudEvents, initCloud } from './ui/cloud.js';
import { isShotLink } from './core/shotLink.js';
import { bindShotPlotEvents, importShotLink } from './ui/shotPlot.js';
import { bindMantisImportEvents } from './ui/mantisImport.js';
import { bindDeviceLinkEvents, takeDeviceLinkFromAddress, acceptDeviceLink } from './ui/deviceLink.js';
import { bindMoveRunEvents } from './ui/moveRun.js';
import { bindSharedImportEvents } from './ui/sharedImport.js';

// Entfernter Direkt-Sync (verknüpfte Backup-Datei) und entfernte Einstellungen: Reste älterer Versionen löschen.
// Nur löschen, nie lesen – manche Chrome-Versionen stürzen beim Lesen gespeicherter Datei-Verknüpfungen ab.
async function removeLegacyData() {
  try {
    await dbDeleteMeta('backupFileHandle');
    await dbDeleteMeta('backupFileSync');
    await dbDeleteMeta('afterSaveOffer'); // entfernte Einstellung „Nach dem Speichern Backup & PNG anbieten“
    localStorage.removeItem('schiesstagebuch_fsHandleRestorePending');
  } catch { /* unkritisch */ }
}

// Treffer-Link (#treffer?…, z. B. aus der Fotoauswertung in der Claude-App) aus der Adresse nehmen,
// damit er beim Neuladen nicht erneut übernommen wird.
function takeShotLinkFromAddress() {
  if (!isShotLink(location.hash)) return null;
  const hash = location.hash;
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* Verlauf nicht verfügbar */ }
  return hash;
}

export async function init() {
  const pendingShotLink = takeShotLinkFromAddress();
  const pendingDeviceLink = takeDeviceLinkFromAddress();
  initAppInfo();
  bindAboutEvents();
  bindEvents();
  bindStorageEvents();
  bindMasterEvents();
  bindEntryEvents();
  bindRecordEvents();
  bindProofEvents();
  bindCloudEvents();
  bindShotPlotEvents();
  bindMantisImportEvents();
  bindMoveRunEvents();
  bindSharedImportEvents();
  bindDeviceLinkEvents();

  // Neuere App-Version in einem anderen Tab hat die Datenbank aktualisiert: hier nicht weiter speichern
  window.addEventListener(DB_OUTDATED_EVENT, () => {
    showToast('Die App wurde in einem anderen Tab aktualisiert – bitte diese Seite neu laden.');
  });

  try {
    await openDatabase();
    store.customWeapons = sanitizeWeaponList(await dbGetMeta('customWeapons', []));
    store.customAmmo = sanitizeAmmoList(await dbGetMeta('customAmmo', []));
    store.customOptics = sanitizeOpticList(await dbGetMeta('customOptics', []));
    store.customCombos = sanitizeComboList(await dbGetMeta('customCombos', []));
    store.customRanges = sanitizeRangeList(await dbGetMeta('customRanges', []));
    store.shooter = sanitizeShooter(await dbGetMeta('shooterProfile', null));
    store.clubs = sanitizeClubList(await dbGetMeta('clubs', []));
    store.authorityLog = sanitizeAuthorityLog(await dbGetMeta('authorityLog', []));
    store.lastBackupAt = await dbGetMeta('lastBackupAt', null);
    await loadSettingsFromDb();
    await loadBallisticsCalc();
    store.mantisDeletedIds = mergeMantisDeletedIds(await dbGetMeta(MANTIS_DELETED_META_KEY, []));
    await refreshSessionsFromDb();
    await fillImportNamesOnce();
    // Wertungsmodi und Scheiben: eine neue App startet ohne (Vorlage über „Vorlage laden“ oder selbst anlegen)
    const master = resolveStartupMasterData(await dbGetMeta('scoringProfiles', null), await dbGetMeta('targets', null));
    store.scoringProfiles = master.profiles;
    store.targets = master.targets;
    for (const [key, list] of Object.entries(master.persist)) await dbSetMeta(key, list);
    await loadTrash();
    await loadImportUndo(); // Schnappschuss vor dem letzten Import (nach 30 Tagen verworfen)
    // Änderungsprotokoll für den Server-Sync anlegen bzw. mit dem Datenbestand abgleichen
    await dbUpdateJournal();
    await initBackupReminder();
    await requestPersistentStorage();
    await removeLegacyData();
    await initCloud();
  } catch (err) {
    console.error('Datenbank-Initialisierung fehlgeschlagen:', err);
    showToast('Warnung: IndexedDB blockiert – nur Sitzungsspeicher aktiv.');
  }

  // Letzten Entwurf wiederherstellen oder aktuellste Aktivität laden
  const draft = loadDraftFromLocal();
  if (draft && draft.state) {
    store.state = cloneSessionToEditor(draft.state);
    // Prüfen, ob referenzierte ID noch in DB existiert
    if (store.state.id && !store.sessions.some(s => s.id === store.state.id)) {
      store.state.id = null;
    }
    store.isDirty = Boolean(draft.isDirty);
    // Entwurf mit den Stammdaten verknüpfen (ältere Entwürfe ohne IDs, inzwischen umbenannte Datensätze)
    linkSessionRefs(store.state, { weapons: store.customWeapons, ammo: store.customAmmo, ranges: store.customRanges });
  } else if (store.sessions.length > 0) {
    store.state = cloneSessionToEditor(store.sessions[0]);
    store.isDirty = false;
  } else {
    store.state = createNewEditorState();
    store.isDirty = false;
  }

  // Wertungsmodus der aktuellen Aktivität zuordnen (neue Aktivität: erster Modus)
  const profile = findProfileForState(store.scoringProfiles, store.state);
  if (profile) store.state.scoringProfileId = profile.id;
  else if (!store.state.id && !store.isDirty) applyProfileToState(store.state, store.scoringProfiles[0], store.targets);

  switchView('home');
  initNavHistory('home');
  bindBackButton();
  renderTabsUI();
  renderAllEditorUI();

  // Treffer-Link beim Start bzw. bei bereits offener App (nur der Teil nach „#“ ändert sich)
  if (pendingShotLink) importShotLink(pendingShotLink);
  if (pendingDeviceLink) acceptDeviceLink(pendingDeviceLink);
  window.addEventListener('hashchange', () => {
    const hash = takeShotLinkFromAddress();
    if (hash) importShotLink(hash);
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

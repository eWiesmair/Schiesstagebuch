// Einstiegspunkt: Datenbank öffnen, Zustand wiederherstellen, UI starten.
import { sanitizeAmmoList } from './core/ammo.js';
import { dbGetMeta, dbSetMeta, openDatabase } from './core/db.js';
import {
  applyProfileToState, DEFAULT_SCORING_PROFILES, deriveProfilesFromSessions, findProfileForState,
  sanitizeScoringProfileList, sanitizeWeaponList
} from './core/masterdata.js';
import { cloneSessionToEditor, createNewEditorState } from './core/model.js';
import { store } from './store.js';
import { showToast } from './ui/dialogs.js';
import { loadDraftFromLocal } from './ui/draft.js';
import { renderAllEditorUI, renderTabsUI, switchView } from './ui/editor.js';
import { bindEvents } from './ui/events.js';
import { bindMasterEvents } from './ui/master.js';
import { renderCanvas } from './ui/preview.js';
import { bindStorageEvents, renderBackupReminder, requestPersistentStorage } from './ui/storage.js';
import { adoptWeaponsFromSessions, migrateLegacyStorageIfNeeded, refreshSessionsFromDb } from './ui/sessions.js';

export async function init() {
  bindEvents();
  bindStorageEvents();
  bindMasterEvents();

  try {
    await openDatabase();
    await migrateLegacyStorageIfNeeded();
    store.customWeapons = sanitizeWeaponList(await dbGetMeta('customWeapons', []));
    store.customAmmo = sanitizeAmmoList(await dbGetMeta('customAmmo', []));
    store.lastBackupAt = await dbGetMeta('lastBackupAt', null);
    store.afterSaveOffer = await dbGetMeta('afterSaveOffer', true);
    await refreshSessionsFromDb();
    await adoptWeaponsFromSessions();
    store.customWeapons = sanitizeWeaponList(store.customWeapons);
    await dbSetMeta('customWeapons', store.customWeapons); // vergibt IDs für ältere Waffen-Einträge
    // Wertungsmodi: beim ersten Start Standard-Modi + Kombinationen aus bestehenden Einträgen
    const savedProfiles = await dbGetMeta('scoringProfiles', null);
    store.scoringProfiles = sanitizeScoringProfileList(savedProfiles || deriveProfilesFromSessions(DEFAULT_SCORING_PROFILES, store.sessions));
    if (!savedProfiles) await dbSetMeta('scoringProfiles', store.scoringProfiles);
    await requestPersistentStorage();
    renderBackupReminder();
  } catch (err) {
    console.error('Datenbank-Initialisierung fehlgeschlagen:', err);
    showToast('Warnung: IndexedDB blockiert – nur Sitzungsspeicher aktiv.');
  }

  // Letzten Entwurf wiederherstellen oder aktuellstes Training laden
  const draft = loadDraftFromLocal();
  if (draft && draft.state) {
    store.state = cloneSessionToEditor(draft.state);
    // Prüfen, ob referenzierte ID noch in DB existiert
    if (store.state.id && !store.sessions.some(s => s.id === store.state.id)) {
      store.state.id = null;
    }
    store.isDirty = Boolean(draft.isDirty);
  } else if (store.sessions.length > 0) {
    store.state = cloneSessionToEditor(store.sessions[0]);
    store.isDirty = false;
  } else {
    store.state = createNewEditorState();
    store.isDirty = false;
  }

  // Wertungsmodus der aktuellen Aktivität zuordnen (neue Aktivität: erster Modus)
  if (!store.scoringProfiles.length) store.scoringProfiles = sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES);
  const profile = findProfileForState(store.scoringProfiles, store.state);
  if (profile) store.state.scoringProfileId = profile.id;
  else if (!store.state.id && !store.isDirty) applyProfileToState(store.state, store.scoringProfiles[0]);

  switchView('home');
  renderTabsUI();
  renderAllEditorUI();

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

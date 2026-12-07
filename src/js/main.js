// Einstiegspunkt: Datenbank öffnen, Zustand wiederherstellen, UI starten.
import { sanitizeAmmoList } from './core/ammo.js';
import { dbGetMeta, openDatabase } from './core/db.js';
import { cloneSessionToEditor, createNewEditorState } from './core/model.js';
import { store } from './store.js';
import { showToast } from './ui/dialogs.js';
import { loadDraftFromLocal } from './ui/draft.js';
import { renderAllEditorUI, renderTabsUI, switchView } from './ui/editor.js';
import { bindEvents } from './ui/events.js';
import { renderCanvas } from './ui/preview.js';
import { bindStorageEvents, renderBackupReminder, requestPersistentStorage } from './ui/storage.js';
import { adoptWeaponsFromSessions, migrateLegacyStorageIfNeeded, refreshSessionsFromDb } from './ui/sessions.js';

export async function init() {
  bindEvents();
  bindStorageEvents();

  try {
    await openDatabase();
    await migrateLegacyStorageIfNeeded();
    store.customWeapons = await dbGetMeta('customWeapons', []);
    store.customAmmo = sanitizeAmmoList(await dbGetMeta('customAmmo', []));
    store.lastBackupAt = await dbGetMeta('lastBackupAt', null);
    store.afterSaveOffer = await dbGetMeta('afterSaveOffer', true);
    await refreshSessionsFromDb();
    await adoptWeaponsFromSessions();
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

  switchView('editor');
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

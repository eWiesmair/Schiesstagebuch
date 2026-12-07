// Tagebuch-Operationen: speichern, laden, löschen, Vorlage, Migration.
import { dbDeleteSession, dbGetAllSessions, dbPutSession } from '../core/db.js';
import { formatShortDate } from '../core/format.js';
import { cloneSessionToEditor, createId, createNewEditorState, getTodayIso } from '../core/model.js';
import { toStoredSession } from '../core/session.js';
import { store } from '../store.js';
import { renderBackupView, writeBackupToLinkedFile } from './backup.js';
import { openConfirm, showToast } from './dialogs.js';
import { pickDiscipline } from './discipline.js';
import { saveDraftToLocal } from './draft.js';
import { openAfterSaveSheet, renderBackupReminder } from './storage.js';
import { renderAllEditorUI, renderDatalists, renderDetailsUI, renderSessionStatusUI, renderTabsUI, switchView, updateGlobalCounters } from './editor.js';
import { renderLogbookView } from './logbook.js';
import { renderStatsView } from './statsView.js';

export function buildSessionPayload(forceNewId = false) {
  const nowIso = new Date().toISOString();
  const st = store.state;
  const id = (!forceNewId && st.id) ? st.id : createId();
  const createdAt = (!forceNewId && st.createdAt) ? st.createdAt : nowIso;
  const trimmed = Object.fromEntries(
    ['weaponName', 'distance', 'ammo', 'location', 'position', 'notes', 'competitionName', 'competitionReport']
      .map(k => [k, String(st[k] || '').trim()])
  );
  return toStoredSession(cloneSessionToEditor({ ...st, ...trimmed }), { id, createdAt, updatedAt: nowIso });
}

export async function refreshSessionsFromDb() {
  store.sessions = await dbGetAllSessions();
  store.sessions.sort((a, b) => {
    const d = (b.date || '').localeCompare(a.date || '');
    if (d !== 0) return d;
    return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
  });
  updateGlobalCounters();
  renderBackupReminder();
  renderDatalists();
  if (store.activeView === 'logbook') renderLogbookView();
  if (store.activeView === 'stats') renderStatsView();
  if (store.activeView === 'backup') renderBackupView();
}

export async function saveCurrentSession(asCopy = false) {
  try {
    const payload = buildSessionPayload(asCopy);
    await dbPutSession(payload);
    store.state.id = payload.id;
    store.state.createdAt = payload.createdAt;
    store.state.updatedAt = payload.updatedAt;
    store.isDirty = false;
    saveDraftToLocal();

    await refreshSessionsFromDb();
    renderSessionStatusUI();
    renderDetailsUI();

    const linkedFileWritten = store.backupFileHandle ? await writeBackupToLinkedFile(true) : false;

    const message = asCopy ? 'Als neuer Eintrag gespeichert' : 'Im Tagebuch gespeichert';
    if (!openAfterSaveSheet(linkedFileWritten)) showToast(message);
  } catch (err) {
    console.error('Fehler beim Speichern:', err);
    showToast(/nicht offen/i.test(String(err && err.message))
      ? 'Speichern nicht möglich: Dieser Browser erlaubt hier keine Datenbank (z. B. privater Modus).'
      : 'Speichern fehlgeschlagen – bitte Backup sichern.');
  }
}

export function guardUnsavedChanges(action) {
  if (!store.isDirty) {
    action();
    return;
  }
  openConfirm(
    'Ungespeicherte Änderungen',
    'Das aktuelle Training enthält ungespeicherte Änderungen. Möchtest du diese verwerfen und fortfahren?',
    () => {
      store.isDirty = false;
      action();
    }
  );
}

export function loadSessionIntoEditor(id) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  guardUnsavedChanges(() => {
    store.state = cloneSessionToEditor(found);
    store.isDirty = false;
    store.activeRound = 0;
    store.activeShot = 0;
    saveDraftToLocal();
    switchView('editor');
    renderAllEditorUI();
    showToast(`Geladen: ${formatShortDate(found.date)} • ${found.weaponName}`);
  });
}

export function duplicateSessionAsTemplate(id) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  guardUnsavedChanges(() => {
    const template = cloneSessionToEditor(found);
    store.state = createNewEditorState({ ...pickDiscipline(template), position: template.position, date: getTodayIso() });
    store.isDirty = false;
    store.activeRound = 0;
    store.activeShot = 0;
    saveDraftToLocal();
    switchView('editor');
    store.activeTab = 'hits';
    renderTabsUI();
    renderAllEditorUI();
    showToast('Vorlage übernommen – bereit für neue Treffer');
  });
}

export function startNewSession() {
  guardUnsavedChanges(() => {
    // Einstellungen (Art, Waffe, Munition, Wertung, Ablauf, Stand) behalten – Treffer & Notizen leeren
    store.state = createNewEditorState({ ...pickDiscipline(store.state), date: getTodayIso() });
    store.isDirty = false;
    store.activeRound = 0;
    store.activeShot = 0;
    saveDraftToLocal();
    switchView('editor');
    store.activeTab = 'hits';
    renderTabsUI();
    renderAllEditorUI();
    showToast('Neue Aktivität gestartet');
  });
}

export function confirmDeleteSession(id) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  openConfirm(
    'Training löschen?',
    `Möchtest du das Training vom ${formatShortDate(found.date)} (${found.weaponName}) unwiderruflich aus dem Tagebuch löschen?`,
    async () => {
      await dbDeleteSession(id);
      if (store.state.id === id) {
        store.state.id = null;
        store.state.createdAt = null;
        store.state.updatedAt = null;
        store.isDirty = true;
        saveDraftToLocal();
      }
      await refreshSessionsFromDb();
      renderSessionStatusUI();
      renderDetailsUI();
      if (store.backupFileHandle) await writeBackupToLinkedFile(true);
      showToast('Eintrag gelöscht');
    }
  );
}

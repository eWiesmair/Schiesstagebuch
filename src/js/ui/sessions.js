// Tagebuch-Operationen: speichern, laden, löschen, Vorlage, Migration.
import { dbGetAllSessions, dbPutSession, dbPutSessions } from '../core/db.js';
import { createSensorRun, isEmptySensorRun } from '../core/sensor.js';
import { formatShortDate } from '../core/format.js';
import { applyProfileToState } from '../core/masterdata.js';
import { cloneSessionToEditor, createId, createNewEditorState, getTodayIso, getWeaponLabel } from '../core/model.js';
import { linkAllSessions, linkSessionRefs } from '../core/refs.js';
import { clampFutureTimestamps, toStoredSession } from '../core/session.js';
import { TRASH_DAYS } from '../core/trash.js';
import { store } from '../store.js';
import { renderBackupView, writeBackupToLinkedFile } from './backup.js';
import { openConfirm, showToast } from './dialogs.js';
import { pickDiscipline } from './discipline.js';
import { saveDraftToLocal } from './draft.js';
import { openAfterSaveSheet, renderBackupReminder } from './storage.js';
import { isEditingFromEntry, renderAllEditorUI, renderDatalists, renderSessionStatusUI, renderTabsUI, switchView, updateGlobalCounters } from './editor.js';
import { openEntryView } from './entryView.js';
import { renderLogbookView } from './logbook.js';
import { renderStatsView } from './statsView.js';
import { moveSessionsToTrash } from './trash.js';

export function buildSessionPayload(forceNewId = false) {
  const nowIso = new Date().toISOString();
  const st = store.state;
  const id = (!forceNewId && st.id) ? st.id : createId();
  const createdAt = (!forceNewId && st.createdAt) ? st.createdAt : nowIso;
  const trimmed = Object.fromEntries(
    ['weaponName', 'weaponCaliber', 'distance', 'ammo', 'location', 'competitionName', 'competitionReport']
      .map(k => [k, String(st[k] || '').trim()])
  );
  // DryFire: leere Durchgänge nicht speichern, Übungsnamen ohne Leerzeichen am Rand
  trimmed.sensorRuns = (Array.isArray(st.sensorRuns) ? st.sensorRuns : [])
    .map(r => createSensorRun({ ...r, drill: String((r && r.drill) || '').trim() }))
    .filter(r => !isEmptySensorRun(r));
  return toStoredSession(cloneSessionToEditor({ ...st, ...trimmed }), { id, createdAt, updatedAt: nowIso });
}

const masterData = () => ({ weapons: store.customWeapons, ammo: store.customAmmo, ranges: store.customRanges });

// Einträge mit den Stammdaten verknüpfen (IDs ergänzen, Namen nachführen) und Änderungen zurückschreiben.
// Der Bearbeitungsstand (updatedAt) bleibt dabei unverändert – außer er liegt in der Zukunft
// (z. B. aus einer älteren Importdatei): dann auf "jetzt", sonst gälte der Eintrag nach jedem Backup weiter als ungesichert.
async function linkSessionsToMasterData() {
  const nowIso = new Date().toISOString();
  const changed = new Set(linkAllSessions(store.sessions, masterData()));
  for (const s of store.sessions) if (clampFutureTimestamps(s, nowIso)) changed.add(s);
  if (!changed.size) return;
  try {
    await dbPutSessions([...changed]);
  } catch (err) {
    console.warn('Verknüpfung mit den Stammdaten nicht gespeichert:', err);
  }
}

// Nach einer Änderung an Waffen, Munition oder Schießständen: Einträge, Entwurf und Ansicht nachführen.
export async function applyMasterDataChange() {
  const master = masterData();
  if (linkSessionRefs(store.state, master)) saveDraftToLocal();
  if (store.viewState) linkSessionRefs(store.viewState, master);
  await refreshSessionsFromDb();
}

export async function refreshSessionsFromDb() {
  store.sessions = await dbGetAllSessions();
  await linkSessionsToMasterData();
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
    // Aus der Eintrag-Ansicht bearbeitet → nach dem Speichern wieder dorthin (schreibgeschützt)
    const returnToEntry = store.activeView === 'editor' && isEditingFromEntry();
    const payload = buildSessionPayload(asCopy);
    await dbPutSession(payload);
    store.state.id = payload.id;
    store.state.createdAt = payload.createdAt;
    store.state.updatedAt = payload.updatedAt;
    store.isDirty = false;
    saveDraftToLocal();

    await refreshSessionsFromDb();
    renderSessionStatusUI();
    if (returnToEntry) {
      store.editReturnEntryId = null;
      openEntryView(payload.id);
    }

    // Direkt-Sync: 'written' | 'failed' | null (keine Datei verknüpft)
    const fileSync = store.backupFileHandle ? (await writeBackupToLinkedFile(true) ? 'written' : 'failed') : null;

    const message = asCopy ? 'Als neuer Eintrag gespeichert' : 'Im Tagebuch gespeichert';
    if (!openAfterSaveSheet(fileSync)) {
      showToast(fileSync === 'failed' ? `${message} – Backup-Datei nicht beschrieben (siehe Backup → Direkt-Sync)` : message);
    }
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

// fromEntry: aus der Eintrag-Ansicht geöffnet → Zurück-Button im Editor, nach dem Speichern zurück zur Ansicht
export function loadSessionIntoEditor(id, { fromEntry = false } = {}) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  guardUnsavedChanges(() => {
    store.state = cloneSessionToEditor(found);
    store.editReturnEntryId = fromEntry ? id : null;
    store.isDirty = false;
    store.activeRound = 0;
    store.activeShot = 0;
    saveDraftToLocal();
    switchView('editor');
    renderAllEditorUI();
    showToast(`Geladen: ${formatShortDate(found.date)} • ${getWeaponLabel(found)}`);
  });
}

// Editor → zurück zur Eintrag-Ansicht. Ungespeicherte Änderungen werden nach Rückfrage verworfen.
export function returnFromEditorToEntry() {
  const id = store.editReturnEntryId;
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  const back = () => {
    store.editReturnEntryId = null;
    openEntryView(id);
  };
  if (!store.isDirty) { back(); return; }
  openConfirm(
    'Änderungen verwerfen?',
    'Die Änderungen an diesem Eintrag sind noch nicht gespeichert. Verwerfen und zurück zur Ansicht?',
    () => {
      store.state = cloneSessionToEditor(found);
      store.isDirty = false;
      saveDraftToLocal();
      renderAllEditorUI();
      back();
    },
    { okLabel: 'Verwerfen', cancelLabel: 'Weiter bearbeiten' }
  );
}

export function duplicateSessionAsTemplate(id) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  guardUnsavedChanges(() => {
    const template = cloneSessionToEditor(found);
    store.state = createNewEditorState({ ...pickDiscipline(template), date: getTodayIso() });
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
    // Einstellungen (Art, Waffe, Munition, Wertung, Ablauf, Stand) behalten – Treffer leeren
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

// Home → Erfassen: komplett leere Maske (heute, Training, erster Wertungsmodus, sonst nichts gewählt).
// Ist noch eine ungespeicherte Aktivität offen: fortsetzen oder verwerfen & neu.
export function openCaptureFromHome() {
  const fresh = () => {
    store.state = createNewEditorState({ date: getTodayIso() });
    if (store.scoringProfiles[0]) applyProfileToState(store.state, store.scoringProfiles[0]);
    store.isDirty = false;
    store.activeRound = 0;
    store.activeShot = 0;
    store.activeTab = 'setup'; // zuerst Waffe, Stand, Wertung wählen
    saveDraftToLocal();
    switchView('editor');
    renderTabsUI();
    renderAllEditorUI();
  };
  if (!store.isDirty) { fresh(); return; }
  openConfirm(
    'Ungespeicherte Aktivität',
    'Es ist noch eine ungespeicherte Aktivität offen. Fortsetzen oder verwerfen und mit einer leeren Aktivität beginnen?',
    fresh,
    { okLabel: 'Verwerfen & neu', cancelLabel: 'Fortsetzen', onCancel: () => switchView('editor') }
  );
}

export function confirmDeleteSession(id) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  openConfirm(
    'Eintrag löschen?',
    `Der Eintrag vom ${formatShortDate(found.date)}${getWeaponLabel(found) ? ` (${getWeaponLabel(found)})` : ''} kommt in den Papierkorb und kann dort ${TRASH_DAYS} Tage lang wiederhergestellt werden (Backup → Papierkorb).`,
    async () => {
      try {
        await moveSessionsToTrash([id]);
      } catch (err) {
        console.error('Löschen fehlgeschlagen:', err);
        showToast('Löschen fehlgeschlagen.');
        return;
      }
      if (store.state.id === id) {
        store.state.id = null;
        store.state.createdAt = null;
        store.state.updatedAt = null;
        store.isDirty = true;
        saveDraftToLocal();
      }
      renderSessionStatusUI();
      if (store.activeView === 'entry' && store.viewEntryId === id) switchView('logbook');
      showToast('Eintrag in den Papierkorb verschoben');
    },
    { okLabel: 'Löschen' }
  );
}

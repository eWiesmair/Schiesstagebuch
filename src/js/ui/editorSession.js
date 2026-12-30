// Abläufe des Editors mit dem Tagebuch: speichern, laden, Vorlage, neu, zurück zur Ansicht, löschen.
// Bausteine (Laden in den Editor, Rückfragen) in editorChange.js; das Tagebuch im Speicher in sessionStore.js.
import { dbPutSession } from '../core/db.js';
import { createSensorRun, filledRuns } from '../core/sensor.js';
import { formatShortDate } from '../core/format.js';
import { applyProfileToState } from '../core/profiles.js';
import { cloneSessionToEditor, createNewEditorState, getTodayIso, getWeaponLabel, pickTemplateFields } from '../core/model.js';
import { createId } from '../core/util.js';
import { toStoredSession } from '../core/session.js';
import { TRASH_DAYS } from '../core/trash.js';
import { store } from '../store.js';
import { deleteWithUndo, showToast } from './dialogs.js';
import { confirmDiscard, openInEditor } from './editorChange.js';
import { saveDraftToLocal } from './draft.js';
import { isEditingFromEntry, renderAllEditorUI, renderSessionStatusUI } from './editor.js';
import { switchView } from './router.js';
import { openEntryView } from './entryView.js';
import { prepareSessionForStore, upsertStoreSessions } from './sessionStore.js';
import { moveSessionsToTrash, restoreSessionsFromTrash } from './trash.js';

function buildSessionPayload(forceNewId = false) {
  const nowIso = new Date().toISOString();
  const st = store.state;
  if (forceNewId && st.id) delete st.appointment; // Kopie: Zum Termin gehört weiter der bisherige Eintrag
  const id = (!forceNewId && st.id) ? st.id : createId();
  const createdAt = (!forceNewId && st.createdAt) ? st.createdAt : nowIso;
  const trimmed = Object.fromEntries(
    ['weaponName', 'weaponCaliber', 'distance', 'ammo', 'location', 'competitionName', 'competitionReport']
      .map(k => [k, String(st[k] || '').trim()])
  );
  // DryFire: leere Durchgänge nicht speichern, Übungsnamen ohne Leerzeichen am Rand
  trimmed.sensorRuns = filledRuns(st.sensorRuns).map(r => createSensorRun({ ...r, drill: String(r.drill || '').trim() }));
  return toStoredSession(cloneSessionToEditor({ ...st, ...trimmed }), { id, createdAt, updatedAt: nowIso });
}

// Eintrag des Editors ins Tagebuch schreiben (ohne Hinweis und Wechsel der Ansicht); wirft bei einem Fehler
async function storeCurrentSession(asCopy = false) {
  const payload = prepareSessionForStore(buildSessionPayload(asCopy));
  await dbPutSession(payload);
  store.state.id = payload.id;
  store.state.createdAt = payload.createdAt;
  store.state.updatedAt = payload.updatedAt;
  store.isDirty = false;
  saveDraftToLocal();

  upsertStoreSessions([payload]);
  renderSessionStatusUI();
  return payload;
}

function showSaveError(err) {
  console.error('Fehler beim Speichern:', err);
  showToast(/nicht offen/i.test(String(err && err.message))
    ? 'Speichern nicht möglich. Der Browser lässt hier keine Datenbank zu, zum Beispiel im privaten Modus.'
    : 'Speichern fehlgeschlagen. Bitte erstelle ein Backup.');
}

/** Offenen Eintrag vor dem Wechsel zu einem anderen sichern (Scheibenkarte). false = nicht gespeichert, dann nicht wechseln. */
export async function saveBeforeSwitch() {
  if (!store.isDirty) return true;
  try {
    await storeCurrentSession();
    return true;
  } catch (err) {
    showSaveError(err);
    return false;
  }
}

export async function saveCurrentSession(asCopy = false) {
  try {
    // Aus der Eintrag-Ansicht bearbeitet → nach dem Speichern wieder dorthin (schreibgeschützt)
    const returnToEntry = store.activeView === 'editor' && isEditingFromEntry();
    const payload = await storeCurrentSession(asCopy);
    if (returnToEntry) {
      store.editReturnEntryId = null;
      openEntryView(payload.id);
    }

    showToast(asCopy ? 'Als neuer Eintrag gespeichert' : 'Im Tagebuch gespeichert');
  } catch (err) {
    showSaveError(err);
  }
}

// fromEntry: aus der Eintrag-Ansicht geöffnet → Zurück-Button im Editor, nach dem Speichern zurück zur Ansicht
export function loadSessionIntoEditor(id, { fromEntry = false } = {}) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  confirmDiscard(() => {
    store.editReturnEntryId = fromEntry ? id : null;
    openInEditor(cloneSessionToEditor(found), { toast: `Geladen: ${formatShortDate(found.date)} • ${getWeaponLabel(found)}` });
  });
}

// Editor → zurück zur Eintrag-Ansicht. Ungespeicherte Änderungen werden nach Rückfrage verworfen.
export function returnFromEditorToEntry() {
  const id = store.editReturnEntryId;
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  const changed = store.isDirty;
  confirmDiscard(() => {
    if (changed) { // gespeicherten Stand wiederherstellen
      store.state = cloneSessionToEditor(found);
      saveDraftToLocal();
      renderAllEditorUI();
    }
    store.editReturnEntryId = null;
    openEntryView(id);
  }, {
    title: 'Änderungen verwerfen?',
    message: 'Die Änderungen an diesem Eintrag sind nicht gespeichert. Möchtest du sie verwerfen und zur Ansicht zurückkehren?',
    okLabel: 'Verwerfen',
    cancelLabel: 'Weiter bearbeiten'
  });
}

export function duplicateSessionAsTemplate(id) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  confirmDiscard(() => {
    const template = cloneSessionToEditor(found);
    openInEditor(createNewEditorState({ ...pickTemplateFields(template, { sensor: store.mantisEnabled }), date: getTodayIso() }), { tab: 'hits', toast: 'Vorlage übernommen. Du kannst neue Treffer erfassen.' });
  });
}

export function startNewSession() {
  confirmDiscard(() => {
    // Einstellungen (Art, Waffe, Munition, Wertung, Ablauf, Stand) behalten – Treffer leeren; IPSC: nach mehreren Stages mit einer leeren beginnen
    openInEditor(createNewEditorState({ ...pickTemplateFields(store.state, { sensor: store.mantisEnabled, allStages: false }), date: getTodayIso() }), { tab: 'hits', toast: 'Neuer Eintrag gestartet' });
  });
}

// Home → Erfassen: komplett leere Maske (heute, Training, erster Wertungsmodus, sonst nichts gewählt).
// Ist noch ein ungespeicherter Eintrag offen: fortsetzen oder verwerfen & neu.
export function openCaptureFromHome() {
  confirmDiscard(() => {
    const state = createNewEditorState({ date: getTodayIso() });
    if (store.scoringProfiles[0]) applyProfileToState(state, store.scoringProfiles[0], store.targets);
    openInEditor(state, { tab: 'setup' }); // zuerst Waffe, Stand, Wertung wählen
  }, {
    title: 'Ungespeicherter Eintrag',
    message: 'Ein ungespeicherter Eintrag ist noch geöffnet. Möchtest du ihn fortsetzen oder verwerfen und mit einem leeren Eintrag beginnen?',
    okLabel: 'Verwerfen & neu',
    cancelLabel: 'Fortsetzen',
    onCancel: () => switchView('editor')
  });
}

// Eintrag löschen: Rückfrage, Papierkorb (30 Tage) und „Rückgängig“ im Hinweis (ui/dialogs.js deleteWithUndo)
export function confirmDeleteSession(id) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  // War er im Editor offen und wurde dort seither nicht geändert, bekommt der Editor beim Rückgängig den Eintrag wieder
  let editorBefore = null;
  deleteWithUndo({
    title: 'Eintrag löschen?',
    message: `Der Eintrag vom ${formatShortDate(found.date)}${getWeaponLabel(found) ? ` (${getWeaponLabel(found)})` : ''} wird in den Papierkorb verschoben und lässt sich dort ${TRASH_DAYS} Tage lang wiederherstellen (Einstellungen → Daten & Sicherung → Wiederherstellen).`,
    done: 'Eintrag in den Papierkorb verschoben',
    undone: 'Eintrag wiederhergestellt',
    remove: async () => {
      await moveSessionsToTrash([id]);
      if (store.state.id === id) {
        const wasDirty = store.isDirty;
        store.state.id = null;
        store.state.createdAt = null;
        store.state.updatedAt = null;
        delete store.state.appointment; // gelöscht: Der Termin lässt sich neu starten
        store.isDirty = true;
        saveDraftToLocal();
        if (!wasDirty) editorBefore = JSON.stringify(store.state);
      }
      renderSessionStatusUI();
      if (store.activeView === 'entry' && store.viewEntryId === id) switchView('logbook');
    },
    undo: async () => {
      if (!(await restoreSessionsFromTrash([id]))) return false;
      const restored = store.sessions.find(s => s.id === id);
      if (editorBefore && restored && !store.state.id && JSON.stringify(store.state) === editorBefore) {
        store.state = cloneSessionToEditor(restored);
        store.isDirty = false;
        saveDraftToLocal();
        renderAllEditorUI();
      }
      renderSessionStatusUI();
      return true;
    }
  });
}

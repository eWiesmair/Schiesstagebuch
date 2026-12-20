// Tagebuch-Operationen: speichern, laden, löschen, Vorlage, Migration.
import { dbGetAllSessions, dbGetMeta, dbPutSession, dbPutSessions, dbSetMeta } from '../core/db.js';
import { fillImportName } from '../core/mantisImport.js';
import { createSensorRun, isEmptySensorRun } from '../core/sensor.js';
import { formatShortDate } from '../core/format.js';
import { applyProfileToState } from '../core/profiles.js';
import { cloneSessionToEditor, createNewEditorState, getTodayIso, getWeaponLabel } from '../core/model.js';
import { createId } from '../core/util.js';
import { linkAllSessions, linkSessionRefs } from '../core/refs.js';
import { clampFutureTimestamps, toStoredSession, upgradeSessionSummary } from '../core/session.js';
import { TRASH_DAYS } from '../core/trash.js';
import { store } from '../store.js';
import { renderBackupView } from './backup.js';
import { deleteWithUndo, openConfirm, showToast } from './dialogs.js';
import { pickDiscipline } from './discipline.js';
import { saveDraftToLocal } from './draft.js';
import { renderHomeView } from './home.js';
import { isEditingFromEntry, renderAllEditorUI, renderDatalists, renderSessionStatusUI, renderTabsUI, switchView } from './editor.js';
import { openEntryView } from './entryView.js';
import { renderLogbookView } from './logbook.js';
import { openAllSetupCards } from './setupCards.js';
import { renderStatsView } from './statsView.js';
import { moveSessionsToTrash, restoreSessionsFromTrash } from './trash.js';

function buildSessionPayload(forceNewId = false) {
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

// Neueste zuerst; am selben Tag zuletzt bearbeitete zuerst
function compareNewestFirst(a, b) {
  const d = (b.date || '').localeCompare(a.date || '');
  if (d !== 0) return d;
  return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
}

// Einen Eintrag vor dem Schreiben auf den Stand der Stammdaten bringen (Verknüpfung) und
// Zeitstempel in der Zukunft kürzen – so muss danach nicht das ganze Tagebuch neu geladen werden.
export function prepareSessionForStore(session) {
  linkSessionRefs(session, masterData());
  clampFutureTimestamps(session);
  upgradeSessionSummary(session);
  return session;
}

// Einträge mit den Stammdaten verknüpfen (IDs ergänzen, Namen nachführen), veraltete Kennzahlen neu berechnen
// (SUMMARY_VERSION) und Änderungen zurückschreiben. Der Bearbeitungsstand (updatedAt) bleibt dabei unverändert –
// außer er liegt in der Zukunft (z. B. aus einer älteren Importdatei): dann auf "jetzt", sonst gälte der Eintrag
// nach jedem Backup weiter als ungesichert. Geänderte Einträge gehen über das Journal einmalig in die Cloud.
async function normalizeStoredSessions() {
  const nowIso = new Date().toISOString();
  const changed = new Set(linkAllSessions(store.sessions, masterData()));
  for (const s of store.sessions) {
    if (clampFutureTimestamps(s, nowIso)) changed.add(s);
    if (upgradeSessionSummary(s)) changed.add(s);
  }
  if (!changed.size) return;
  try {
    await dbPutSessions([...changed]);
  } catch (err) {
    console.warn('Verknüpfung/Kennzahlen der Einträge nicht gespeichert:', err);
  }
}

// Einmal je Gerät: Import-Einträgen ohne „Übung / Programm“ die Quelle als Namen geben (siehe fillImportName).
// Danach nie wieder – ein später von Hand gelöschter Name bleibt leer.
export async function fillImportNamesOnce() {
  try {
    if (await dbGetMeta('importNamesFilled', false)) return;
    const changed = store.sessions.filter(fillImportName);
    if (changed.length) await dbPutSessions(changed);
    await dbSetMeta('importNamesFilled', true);
    if (changed.length) renderSessionViews();
  } catch (err) {
    console.warn('Namen der Import-Einträge nicht nachgetragen:', err);
  }
}

// Nach einer Änderung an Waffen, Munition oder Schießständen: Einträge, Entwurf und Ansicht nachführen.
export async function applyMasterDataChange() {
  const master = masterData();
  if (linkSessionRefs(store.state, master)) saveDraftToLocal();
  if (store.viewState) linkSessionRefs(store.viewState, master);
  await refreshSessionsFromDb();
}

// Alle Einträge aus IndexedDB laden und verknüpfen – nur beim Start, nach Stammdaten-Änderungen und nach
// Import/Cloud-Einspielen. Einzelne Speicher-/Löschvorgänge ändern store.sessions direkt (siehe unten).
export async function refreshSessionsFromDb() {
  store.sessions = await dbGetAllSessions();
  await normalizeStoredSessions();
  store.sessions.sort(compareNewestFirst);
  renderSessionViews();
}

// Gespeicherte Einträge (bereits in IndexedDB geschrieben) im Speicher ersetzen bzw. ergänzen
export function upsertStoreSessions(sessions) {
  const byId = new Map((sessions || []).filter(s => s && s.id).map(s => [s.id, s]));
  if (!byId.size) return;
  store.sessions = store.sessions.filter(s => !byId.has(s.id)).concat([...byId.values()]);
  store.sessions.sort(compareNewestFirst);
  renderSessionViews();
}

// Gelöschte Einträge (bereits aus IndexedDB entfernt) aus dem Speicher nehmen
export function removeStoreSessions(ids) {
  const gone = new Set(ids || []);
  if (!gone.size) return;
  store.sessions = store.sessions.filter(s => !gone.has(s.id));
  renderSessionViews();
}

// Ansichten, die vom Tagebuch abhängen, neu zeichnen
function renderSessionViews() {
  renderDatalists();
  if (store.activeView === 'home') renderHomeView();
  if (store.activeView === 'logbook') renderLogbookView();
  if (store.activeView === 'stats') renderStatsView();
  if (store.activeView === 'backup') renderBackupView();
}

export async function saveCurrentSession(asCopy = false) {
  try {
    // Aus der Eintrag-Ansicht bearbeitet → nach dem Speichern wieder dorthin (schreibgeschützt)
    const returnToEntry = store.activeView === 'editor' && isEditingFromEntry();
    const payload = prepareSessionForStore(buildSessionPayload(asCopy));
    await dbPutSession(payload);
    store.state.id = payload.id;
    store.state.createdAt = payload.createdAt;
    store.state.updatedAt = payload.updatedAt;
    store.isDirty = false;
    saveDraftToLocal();

    upsertStoreSessions([payload]);
    renderSessionStatusUI();
    if (returnToEntry) {
      store.editReturnEntryId = null;
      openEntryView(payload.id);
    }

    showToast(asCopy ? 'Als neuer Eintrag gespeichert' : 'Im Tagebuch gespeichert');
  } catch (err) {
    console.error('Fehler beim Speichern:', err);
    showToast(/nicht offen/i.test(String(err && err.message))
      ? 'Speichern nicht möglich: Dieser Browser erlaubt hier keine Datenbank (z. B. privater Modus).'
      : 'Speichern fehlgeschlagen – bitte Backup sichern.');
  }
}

function guardUnsavedChanges(action) {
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
    openAllSetupCards(); // anderer/neuer Eintrag: alle Setup-Karten wieder offen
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
    openAllSetupCards(); // anderer/neuer Eintrag: alle Setup-Karten wieder offen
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
    openAllSetupCards(); // anderer/neuer Eintrag: alle Setup-Karten wieder offen
    store.isDirty = false;
    store.activeRound = 0;
    store.activeShot = 0;
    saveDraftToLocal();
    switchView('editor');
    store.activeTab = 'hits';
    renderTabsUI();
    renderAllEditorUI();
    showToast('Neuer Eintrag gestartet');
  });
}

// Home → Erfassen: komplett leere Maske (heute, Training, erster Wertungsmodus, sonst nichts gewählt).
// Ist noch ein ungespeicherter Eintrag offen: fortsetzen oder verwerfen & neu.
export function openCaptureFromHome() {
  const fresh = () => {
    store.state = createNewEditorState({ date: getTodayIso() });
    openAllSetupCards(); // anderer/neuer Eintrag: alle Setup-Karten wieder offen
    if (store.scoringProfiles[0]) applyProfileToState(store.state, store.scoringProfiles[0], store.targets);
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
    'Ungespeicherter Eintrag',
    'Es ist noch ein ungespeicherter Eintrag offen. Fortsetzen oder verwerfen und mit einem leeren Eintrag beginnen?',
    fresh,
    { okLabel: 'Verwerfen & neu', cancelLabel: 'Fortsetzen', onCancel: () => switchView('editor') }
  );
}

// Eintrag löschen: Rückfrage, Papierkorb (30 Tage) und „Rückgängig“ im Hinweis (ui/dialogs.js deleteWithUndo)
export function confirmDeleteSession(id) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  // War er im Editor offen und wurde dort seither nicht geändert, bekommt der Editor beim Rückgängig den Eintrag wieder
  let editorBefore = null;
  deleteWithUndo({
    title: 'Eintrag löschen?',
    message: `Der Eintrag vom ${formatShortDate(found.date)}${getWeaponLabel(found) ? ` (${getWeaponLabel(found)})` : ''} kommt in den Papierkorb und kann dort ${TRASH_DAYS} Tage lang wiederhergestellt werden (Einstellungen → Bereinigung → Papierkorb).`,
    done: 'Eintrag in den Papierkorb verschoben',
    undone: 'Eintrag wiederhergestellt',
    remove: async () => {
      await moveSessionsToTrash([id]);
      if (store.state.id === id) {
        const wasDirty = store.isDirty;
        store.state.id = null;
        store.state.createdAt = null;
        store.state.updatedAt = null;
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

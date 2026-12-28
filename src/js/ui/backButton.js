// Zurück-Taste (Android-Navigationsleiste, Browser): erst offene Dialoge schließen, dann aus einer IPSC-Stage zur Liste, dann zur vorherigen Ansicht.
import { store } from '../store.js';
import { isEditingFromEntry } from './editor.js';
import { switchView } from './router.js';
import { handleRecordHistory } from './itemPage.js';
import { openEntryView } from './entryView.js';
import { dismissTopModal, hasOpenModal } from './modal.js';
import { bindNavHistory, guardModal, whenHistorySettled } from './navHistory.js';
import { returnFromEditorToEntry } from './editorSession.js';
import { closeStage } from './stageEdit.js';

export function bindBackButton() {
  bindNavHistory((from, to, undo) => {
    // Offenes Fenster: Verlaufsschritt zurücknehmen, dann wie ✕/Abbrechen schließen (ui/modal.js). Erst nach dem
    // Zurücknehmen, weil „Abbrechen“ selbst die Ansicht wechseln kann (Rückfrage „Fortsetzen“ → Editor).
    if (hasOpenModal()) { undo(); whenHistorySettled(dismissTopModal); return; }
    // Eintrag inzwischen gelöscht: diesen Schritt überspringen
    if (to === 'entry' && !store.sessions.some(s => s.id === store.viewEntryId)) { history.back(); return; }
    // IPSC: geöffnete Stage → zurück zur Liste der Stages
    if (from === 'editor' && to !== 'editor' && closeStage()) { undo(); return; }
    // Bearbeiten aus der Eintrag-Ansicht: wie der Zurück-Knopf im Editor (ungespeicherte Änderungen → Rückfrage)
    if (from === 'editor' && to !== 'editor' && isEditingFromEntry()) {
      if (store.isDirty) { undo(); returnFromEditorToEntry(); return; }
      store.editReturnEntryId = null;
      if (to === 'entry' && store.viewEntryId) { openEntryView(store.viewEntryId); return; }
    }
    // Datensatz-Seite: aus dem Formular mit ungespeicherten Änderungen erst nachfragen (ui/itemPage.js)
    if (handleRecordHistory(from, to, undo)) return;
    switchView(to, { fromHistory: true });
  }, {
    // Startseite mit offenem Fenster (Schutz-Eintrag): Fenster wie ✕/Abbrechen schließen; liegt noch eins darunter,
    // wieder schützen
    guardBack: () => { dismissTopModal(); if (hasOpenModal()) guardModal(); }
  });
  if (hasOpenModal()) guardModal(); // schon beim Start offen
}

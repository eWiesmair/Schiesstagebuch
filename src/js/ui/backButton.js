// Zurück-Taste (Android-Navigationsleiste, Browser): erst offene Dialoge schließen, dann zur vorherigen Ansicht.
import { store } from '../store.js';
import { closeDopeDialog, closeReticleModal, closeTrueDialog, closeWeatherDialog } from './ballistics.js';
import { closeConfirm, closeZoomModal } from './dialogs.js';
import { byId } from './dom.js';
import { isEditingFromEntry, switchView } from './editor.js';
import { openEntryView } from './entryView.js';
import { closePngModal } from './export.js';
import { bindNavHistory } from './navHistory.js';
import { closeDeviceLinkModal } from './deviceLink.js';
import { closeMoveRunModal } from './moveRun.js';
import { closeSharedImportModal } from './sharedImport.js';
import { closeRecordModal, closeRecordPreview } from './record.js';
import { returnFromEditorToEntry } from './sessions.js';
import { closeShotPlot } from './shotPlot.js';

// Oberstes zuerst (Bestätigung kann über anderen Dialogen liegen)
const OVERLAYS = [
  ['confirmModal', closeConfirm],
  ['zoomModal', closeZoomModal],
  ['balRetModal', closeReticleModal],
  ['balWxModal', closeWeatherDialog],
  ['balDopeModal', closeDopeDialog],
  ['balTrueModal', closeTrueDialog],
  ['shotPlotModal', closeShotPlot],
  ['pngModal', closePngModal],
  ['moveRunModal', closeMoveRunModal],
  ['sharedImportModal', closeSharedImportModal],
  ['deviceLinkModal', closeDeviceLinkModal],
  ['recordPreview', closeRecordPreview],
  ['recordModal', closeRecordModal]
];

// Oberstes offenes Fenster schließen (auch für Escape, ui/events.js); false = keines offen
export function closeTopOverlay() {
  const open = OVERLAYS.find(([id]) => !byId(id).classList.contains('hidden'));
  if (!open) return false;
  open[1]();
  return true;
}

export function bindBackButton() {
  bindNavHistory((from, to, undo) => {
    if (closeTopOverlay()) { undo(); return; }
    // Eintrag inzwischen gelöscht: diesen Schritt überspringen
    if (to === 'entry' && !store.sessions.some(s => s.id === store.viewEntryId)) { history.back(); return; }
    // Bearbeiten aus der Eintrag-Ansicht: wie der Zurück-Knopf im Editor (ungespeicherte Änderungen → Rückfrage)
    if (from === 'editor' && to !== 'editor' && isEditingFromEntry()) {
      if (store.isDirty) { undo(); returnFromEditorToEntry(); return; }
      store.editReturnEntryId = null;
      if (to === 'entry' && store.viewEntryId) { openEntryView(store.viewEntryId); return; }
    }
    switchView(to, { fromHistory: true });
  });
}

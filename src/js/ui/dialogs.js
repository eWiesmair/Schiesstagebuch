// Toast-Meldungen, Bestätigungsdialog und Vollbild-Vorschau.
import { store } from '../store.js';
import { byId } from './dom.js';
import { hideModal, showModal } from './modal.js';
import { getExportTarget, prepareExports, setZoomImage, showGraphicBlobInZoom } from './export.js';

/**
 * Kurzer Hinweis oben. Optional eine Aktion: { label, run } – dann bleibt der Hinweis länger stehen (ms) und der
 * Knopf ist antippbar (z. B. „Rückgängig“ nach einem Import).
 */
export function showToast(message, { action = null, ms = action ? 10000 : 2300 } = {}) {
  const toast = byId('toast');
  const btn = byId('toastAction');
  byId('toastText').textContent = message;
  btn.textContent = action ? action.label : '';
  btn.classList.toggle('hidden', !action);
  btn.onclick = action ? () => { hideToast(); action.run(); } : null;
  toast.classList.remove('opacity-0', '-translate-y-2');
  toast.classList.add('opacity-100', 'translate-y-0');
  clearTimeout(store.toastTimer);
  store.toastTimer = setTimeout(hideToast, ms);
}

function hideToast() {
  const toast = byId('toast');
  clearTimeout(store.toastTimer);
  toast.classList.add('opacity-0', '-translate-y-2');
  toast.classList.remove('opacity-100', 'translate-y-0');
  byId('toastAction').classList.add('hidden');
  byId('toastAction').onclick = null;
}

// Optionen: okLabel, cancelLabel, onCancel (bei „Abbrechen“, ✕, Zurück-Taste und Escape – Nutzer, 2026-12-19)
export function openConfirm(title, message, onConfirm, { okLabel = 'Bestätigen', cancelLabel = 'Abbrechen', onCancel = null } = {}) {
  byId('confirmTitle').textContent = title;
  byId('confirmMessage').textContent = message;
  byId('btnConfirmOk').textContent = okLabel;
  byId('btnConfirmCancel').textContent = cancelLabel;
  store.confirmCallback = onConfirm;
  store.confirmCancelCallback = onCancel;
  showModal('confirmModal', { dismiss: cancelConfirm });
}

// „Abbrechen“, ✕, Zurück-Taste, Escape: schließen und onCancel ausführen
function cancelConfirm() {
  const cb = store.confirmCancelCallback;
  closeConfirm();
  if (typeof cb === 'function') cb();
}

/**
 * Einheitliches Löschen (Stammdaten, Einträge, Messpunkte, Treffer, MantisX-Durchgang): Rückfrage mit Knopf „Löschen“,
 * danach Hinweis mit „Rückgängig“ (10 s). Ohne title ohne Rückfrage (z. B. ✕ an einem Durchgang).
 * remove(): löscht – false bzw. ein Fehler = nicht gelöscht (dann kein Hinweis bzw. failed). undo(): Stand davor
 * wiederherstellen (false = nichts zurückzuholen). done/undone: Texte der Hinweise.
 */
export function deleteWithUndo({ title = '', message = '', okLabel = 'Löschen', remove, undo, done, undone, failed = 'Löschen fehlgeschlagen.' }) {
  const runUndo = async () => {
    try {
      if ((await undo()) !== false) showToast(undone);
    } catch (err) {
      console.error('Rückgängig fehlgeschlagen:', err);
      showToast('Rückgängig fehlgeschlagen.');
    }
  };
  const run = async () => {
    try {
      if ((await remove()) === false) return;
    } catch (err) {
      console.error(failed, err);
      showToast(failed);
      return;
    }
    showToast(done, { action: { label: 'Rückgängig', run: runUndo } });
  };
  if (title) openConfirm(title, `${message} Danach kurz rückgängig machbar.`.trim(), run, { okLabel });
  else run();
}

export function closeConfirm() {
  hideModal('confirmModal');
  store.confirmCallback = null;
  store.confirmCancelCallback = null;
}

export function openZoomModal() {
  setZoomImage('graphic', getExportTarget().canvas.toDataURL('image/png'), 'Vorschau 1920 × 1080 px (16:9)');
  prepareExports();
  showZoomModal();
  showGraphicBlobInZoom();
}

// Vollbild-Ansicht zeigen (Bild vorher mit setZoomImage setzen)
export function showZoomModal() {
  showModal('zoomModal', { dismiss: closeZoomModal });
}

export function closeZoomModal() {
  hideModal('zoomModal');
}

// Rückfrage-Fenster: Abbrechen / OK
export function bindDialogEvents() {
  // Confirm Modal
  byId('btnConfirmCancel').addEventListener('click', cancelConfirm);
  byId('btnConfirmClose').addEventListener('click', cancelConfirm);
  byId('btnConfirmOk').addEventListener('click', () => {
    const cb = store.confirmCallback;
    closeConfirm();
    if (typeof cb === 'function') cb();
  });
}

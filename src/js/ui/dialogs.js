// Toast-Meldungen, Bestätigungsdialog und Vollbild-Vorschau.
import { store } from '../store.js';
import { byId } from './dom.js';
import { getExportTarget, prepareExports, setZoomImage, showGraphicBlobInZoom } from './export.js';

export function showToast(message) {
  const toast = byId('toast');
  byId('toastInner').textContent = message;
  toast.classList.remove('opacity-0', '-translate-y-2');
  toast.classList.add('opacity-100', 'translate-y-0');
  clearTimeout(store.toastTimer);
  store.toastTimer = setTimeout(() => {
    toast.classList.add('opacity-0', '-translate-y-2');
    toast.classList.remove('opacity-100', 'translate-y-0');
  }, 2300);
}

// Optionen: okLabel, cancelLabel, onCancel (nur beim Antippen von "Abbrechen", nicht bei Escape)
export function openConfirm(title, message, onConfirm, { okLabel = 'Bestätigen', cancelLabel = 'Abbrechen', onCancel = null } = {}) {
  byId('confirmTitle').textContent = title;
  byId('confirmMessage').textContent = message;
  byId('btnConfirmOk').textContent = okLabel;
  byId('btnConfirmCancel').textContent = cancelLabel;
  store.confirmCallback = onConfirm;
  store.confirmCancelCallback = onCancel;
  byId('confirmModal').classList.remove('hidden');
}

export function closeConfirm() {
  byId('confirmModal').classList.add('hidden');
  store.confirmCallback = null;
  store.confirmCancelCallback = null;
}

export function openZoomModal() {
  setZoomImage('graphic', getExportTarget().canvas.toDataURL('image/png'), 'Vorschau 1920 × 1080 px (16:9)');
  prepareExports();
  byId('zoomModal').classList.remove('hidden');
  showGraphicBlobInZoom();
}

export function closeZoomModal() {
  byId('zoomModal').classList.add('hidden');
}

// Toast-Meldungen, Bestätigungsdialog und Vollbild-Vorschau.
import { store } from '../store.js';
import { canvas, renderCanvas } from './preview.js';

export function showToast(message) {
  const toast = document.getElementById('toast');
  document.getElementById('toastInner').textContent = message;
  toast.classList.remove('opacity-0', '-translate-y-2');
  toast.classList.add('opacity-100', 'translate-y-0');
  clearTimeout(store.toastTimer);
  store.toastTimer = setTimeout(() => {
    toast.classList.add('opacity-0', '-translate-y-2');
    toast.classList.remove('opacity-100', 'translate-y-0');
  }, 2300);
}

export function openConfirm(title, message, onConfirm) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  store.confirmCallback = onConfirm;
  document.getElementById('confirmModal').classList.remove('hidden');
}

export function closeConfirm() {
  document.getElementById('confirmModal').classList.add('hidden');
  store.confirmCallback = null;
}

export function openZoomModal() {
  renderCanvas();
  document.getElementById('zoomPreviewImg').src = canvas.toDataURL('image/png');
  document.getElementById('zoomModal').classList.remove('hidden');
}

export function closeZoomModal() {
  document.getElementById('zoomModal').classList.add('hidden');
}

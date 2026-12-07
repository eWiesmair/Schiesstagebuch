// PNG-Export, Teilen und Datei-Downloads.
import { renderCanvasTo } from '../core/canvas.js';
import { buildExportFilename, formatGermanDate } from '../core/format.js';
import { cloneSessionToEditor } from '../core/model.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { canvas, renderCanvas } from './preview.js';

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadPng() {
  renderCanvas();
  const filename = buildExportFilename(store.state);
  canvas.toBlob(blob => {
    if (!blob) return showToast('PNG-Erzeugung fehlgeschlagen.');
    triggerBlobDownload(blob, filename);
    showToast(`PNG gespeichert: ${filename}`);
  }, 'image/png');
}

export function exportSessionPngDirect(sess) {
  const off = document.createElement('canvas');
  off.width = 1920;
  off.height = 1080;
  const offCtx = off.getContext('2d');
  const st = cloneSessionToEditor(sess);
  renderCanvasTo(offCtx, st);
  const filename = buildExportFilename(st);
  off.toBlob(blob => {
    if (!blob) return showToast('PNG-Export fehlgeschlagen.');
    triggerBlobDownload(blob, filename);
    showToast(`PNG gespeichert: ${filename}`);
  }, 'image/png');
}

export async function sharePng() {
  try {
    renderCanvas();
    const filename = buildExportFilename(store.state);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return showToast('PNG konnte nicht erstellt werden.');
    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: `Schießtraining – ${store.state.weaponName}`,
        text: `${store.state.weaponName} (${store.state.distance}) am ${formatGermanDate(store.state.date)}`
      });
      showToast('Grafik geteilt');
    } else {
      triggerBlobDownload(blob, filename);
      showToast('Teilen nicht unterstützt – PNG gespeichert.');
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    downloadPng();
  }
}

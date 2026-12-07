// PNG-Export, Teilen und Datei-Downloads.
import { layoutCompetitionReport, renderCanvasTo, renderCompetitionReportTo } from '../core/canvas.js';
import { hasCompetitionReport, isCompetition } from '../core/competition.js';
import { buildExportFilename, buildReportFilename, formatGermanDate } from '../core/format.js';
import { cloneSessionToEditor, getWeaponLabel } from '../core/model.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { entryCanvas, renderEntryCanvas } from './entryView.js';
import { canvas, renderCanvas } from './preview.js';

// Was gerade exportiert wird: in der Ansicht der angezeigte Eintrag, sonst die Aktivität im Erfassen-Modus
export function getExportTarget() {
  if (store.activeView === 'entry' && store.viewState) {
    renderEntryCanvas();
    return { state: store.viewState, canvas: entryCanvas };
  }
  renderCanvas();
  return { state: store.state, canvas };
}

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
  const { state, canvas: c } = getExportTarget();
  const filename = buildExportFilename(state);
  c.toBlob(blob => {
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
    const { state, canvas: c } = getExportTarget();
    const filename = buildExportFilename(state);
    const blob = await new Promise(resolve => c.toBlob(resolve, 'image/png'));
    if (!blob) return showToast('PNG konnte nicht erstellt werden.');
    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: `Schießtraining – ${getWeaponLabel(state)}`,
        text: `${getWeaponLabel(state)} (${state.distance}) am ${formatGermanDate(state.date)}`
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

// Teilen (Handy: Teilen-Menü) mit Rückfall auf Download
async function shareOrDownloadBlob(blob, filename, title) {
  const file = new File([blob], filename, { type: blob.type || 'image/png' });
  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      showToast('Geteilt');
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  triggerBlobDownload(blob, filename);
  showToast(`Gespeichert: ${filename}`);
}

// Zusatz-Export: Bewerbsbericht als eigenes PNG im gleichen Design
export async function exportCompetitionReport(targetState = store.state, { share = false } = {}) {
  if (!isCompetition(targetState)) return showToast('Der Bewerbsbericht ist nur bei „Bewerb“ verfügbar.');
  if (document.fonts && document.fonts.load) {
    await Promise.all([
      document.fonts.load('400 34px Inter'),
      document.fonts.load('700 64px "Barlow Condensed"')
    ]).catch(() => {});
  }
  const off = document.createElement('canvas');
  off.width = 1920;
  const layout = layoutCompetitionReport(off.getContext('2d'), targetState);
  off.height = layout.height; // setzt den Kontext zurück -> danach zeichnen
  renderCompetitionReportTo(off.getContext('2d'), targetState, layout);
  const filename = buildReportFilename(targetState);
  const blob = await new Promise(resolve => off.toBlob(resolve, 'image/png'));
  if (!blob) return showToast('Bewerbsbericht konnte nicht erstellt werden.');
  if (share) return shareOrDownloadBlob(blob, filename, 'Bewerbsbericht');
  triggerBlobDownload(blob, filename);
  showToast(hasCompetitionReport(targetState)
    ? `Bewerbsbericht gespeichert: ${filename}`
    : `Bewerbsbericht ohne Text gespeichert: ${filename}`);
}

export function exportSessionReportDirect(sess) {
  return exportCompetitionReport(cloneSessionToEditor(sess));
}

// Dialog "PNG erstellen": Ergebnis-Grafik und (bei Bewerb) Bewerbsbericht
export function openPngModal() {
  document.getElementById('pngReportBlock').classList.toggle('hidden', !isCompetition(getExportTarget().state));
  document.getElementById('pngModal').classList.remove('hidden');
}

export function closePngModal() {
  document.getElementById('pngModal').classList.add('hidden');
}

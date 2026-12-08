// PNG-Export, Teilen und Datei-Downloads.
import { layoutCompetitionReport, renderCompetitionReportTo } from '../core/canvas.js';
import { isCompetition } from '../core/competition.js';
import { buildExportFilename, buildReportFilename } from '../core/format.js';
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

// Datei in den Download-Ordner laden (PC, Android, iPhone: Dateien-App › Downloads).
// Die Blob-URL bleibt bewusst lange gültig: Android-Chrome übergibt den Download an den Download-Manager,
// der die Datei erst verzögert liest – ein frühes revokeObjectURL lässt den Download dort scheitern.
export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 60000);
}

function dataUrlToBlob(dataUrl) {
  const [head, b64] = dataUrl.split(',');
  const bin = atob(b64 || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: (head.match(/data:([^;]+)/) || [])[1] || 'image/png' });
}

// toBlob liefert auf manchen Handys null (Speicher knapp) -> Rückfall auf toDataURL
const canvasToBlob = (c) => new Promise(resolve => {
  const fallback = () => {
    try {
      const url = c.toDataURL('image/png');
      resolve(url.startsWith('data:image/png') ? dataUrlToBlob(url) : null);
    } catch {
      resolve(null);
    }
  };
  try {
    c.toBlob(b => (b && b.size ? resolve(b) : fallback()), 'image/png');
  } catch {
    fallback();
  }
});

// Chrome lässt pro Seite nur einen Download zu, bis der Nutzer wieder mit der Seite interagiert. Am Handy zählt
// dafür nur ein Touch-Ereignis – und das meldet Chrome nur, wenn die Seite Touch-Listener hat. Ohne diesen
// (leeren, passiven) Listener blockiert Android-Chrome den zweiten Download (z. B. Bericht nach Grafik) bis zum Neuladen.
export function enableRepeatDownloads() {
  const noop = () => {};
  document.addEventListener('touchstart', noop, { passive: true });
  document.addEventListener('pointerdown', noop, { passive: true });
}

async function buildGraphic(state, c) {
  return { blob: await canvasToBlob(c), filename: buildExportFilename(state) };
}

// Bewerbsbericht als eigenes PNG im gleichen Design
async function buildReport(state) {
  if (document.fonts && document.fonts.load) {
    await Promise.all([
      document.fonts.load('400 34px Inter'),
      document.fonts.load('700 64px "Barlow Condensed"')
    ]).catch(() => {});
  }
  const off = document.createElement('canvas');
  off.width = 1920;
  const layout = layoutCompetitionReport(off.getContext('2d'), state);
  off.height = layout.height; // setzt den Kontext zurück -> danach zeichnen
  renderCompetitionReportTo(off.getContext('2d'), state, layout);
  return { blob: await canvasToBlob(off), filename: buildReportFilename(state) };
}

// Bilder vorab erzeugen (beim Öffnen von PNG-Dialog bzw. Zoom): Das Teilen-Menü startet dann ohne Wartezeit –
// iPhone/Safari erlaubt es nur unmittelbar nach dem Antippen.
let prepared = { key: '', graphic: null, report: null, graphicPromise: null };
const exportKey = (state) => JSON.stringify(state);

export function prepareExports() {
  const { state, canvas: c } = getExportTarget();
  const key = exportKey(state);
  const graphicPromise = buildGraphic(state, c).then(g => {
    if (prepared.key === key) prepared.graphic = g;
    return g;
  });
  graphicPromise.catch(() => {});
  prepared = { key, graphic: null, report: null, graphicPromise };
  if (isCompetition(state)) buildReport(state).then(r => { if (prepared.key === key) prepared.report = r; }).catch(() => {});
}

// Bereits vorbereitetes Bild (synchron, damit Download/Teilen direkt im Antippen-Ereignis starten)
function getPrepared(kind) {
  const { state } = getExportTarget();
  return prepared.key === exportKey(state) ? prepared[kind] : null;
}

async function getGraphic() {
  const ready = getPrepared('graphic');
  if (ready) return ready;
  const { state, canvas: c } = getExportTarget();
  if (prepared.key === exportKey(state) && prepared.graphicPromise) return prepared.graphicPromise;
  return buildGraphic(state, c);
}

// Vorschau-Grafik als blob:-Bild anzeigen: Nur dafür bietet Android-Chrome beim langen Drücken
// „Bild herunterladen“ an (bei data:-Bildern nur Kopieren/Teilen).
export function showGraphicBlobInZoom() {
  getGraphic().then(item => {
    const modal = document.getElementById('zoomModal');
    if (!item || !item.blob || modal.classList.contains('hidden') || modal.dataset.kind !== 'graphic') return;
    setZoomImage('graphic', URL.createObjectURL(item.blob), document.getElementById('zoomTitle').textContent);
  }, () => {});
}

async function getReport() {
  const { state } = getExportTarget();
  if (!isCompetition(state)) return null;
  return getPrepared('report') || buildReport(state);
}

function saveItem(item, label) {
  if (!item || !item.blob) return showToast(`${label} konnte nicht erstellt werden.`);
  triggerBlobDownload(item.blob, item.filename);
  showToast(`Im Download-Ordner gespeichert: ${item.filename}`);
}

// Vorbereitetes Bild sofort verwenden, sonst erst erzeugen
function withGraphic(fn) {
  const ready = getPrepared('graphic');
  if (ready) return fn(ready, 'PNG');
  getGraphic().then(item => fn(item, 'PNG'), () => fn(null, 'PNG'));
}

function withReport(fn) {
  if (!isCompetition(getExportTarget().state)) return showToast('Der Bewerbsbericht ist nur bei „Bewerb“ verfügbar.');
  const ready = getPrepared('report');
  if (ready) return fn(ready, 'Bewerbsbericht');
  getReport().then(item => fn(item, 'Bewerbsbericht'), () => fn(null, 'Bewerbsbericht'));
}

export const downloadPng = () => withGraphic(saveItem);
export const downloadReport = () => withReport(saveItem);

// Vollbild-Ansicht zeigt Grafik oder Bewerbsbericht; „Speichern“ dort richtet sich danach.
// Ausweichweg, falls ein Download blockiert wird: Bild lange drücken → „Bild herunterladen“.
const zoomKind = () => document.getElementById('zoomModal').dataset.kind || 'graphic';
export const downloadZoom = () => (zoomKind() === 'report' ? downloadReport() : downloadPng());

let zoomUrl = null;
export function setZoomImage(kind, src, title) {
  const img = document.getElementById('zoomPreviewImg');
  if (zoomUrl) URL.revokeObjectURL(zoomUrl);
  zoomUrl = src.startsWith('blob:') ? src : null;
  img.src = src;
  img.alt = kind === 'report' ? 'Bewerbsbericht' : 'Vollbild-Vorschau der Trainingsgrafik';
  document.getElementById('zoomTitle').textContent = title;
  document.getElementById('zoomModal').dataset.kind = kind;
}

// Bewerbsbericht in der Vollbild-Ansicht öffnen
export function openReportView() {
  withReport((item, label) => {
    if (!item || !item.blob) return showToast(`${label} konnte nicht erstellt werden.`);
    closePngModal();
    setZoomImage('report', URL.createObjectURL(item.blob), 'Bewerbsbericht');
    document.getElementById('zoomModal').classList.remove('hidden');
  });
}

// Dialog "PNG erstellen": Ergebnis-Grafik und (bei Bewerb) Bewerbsbericht
export function openPngModal() {
  document.getElementById('pngReportBlock').classList.toggle('hidden', !isCompetition(getExportTarget().state));
  prepareExports();
  document.getElementById('pngModal').classList.remove('hidden');
}

export function closePngModal() {
  document.getElementById('pngModal').classList.add('hidden');
}

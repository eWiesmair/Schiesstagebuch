// PNG-Export, Teilen, Datei-Downloads und Vollbild-Vorschau (Zoom).
import { PLOT_PNG, hasShotPlotImage, layoutCompetitionReport, renderCompetitionReportTo, renderShotPlotTo } from '../core/canvas.js';
import { isCompetition } from '../core/competition.js';
import { buildExportFilename, buildPlotFilename, buildReportFilename } from '../core/format.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { hideModal, showModal } from './modal.js';
import { entryCanvas, renderEntryCanvas } from './entryView.js';
import { canvas, renderCanvas } from './preview.js';

// Was gerade exportiert wird: in der Ansicht der angezeigte Eintrag, sonst der Eintrag im Erfassen-Modus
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
function triggerBlobDownload(blob, filename) {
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

// Datei über das Teilen-Menü (Handy: iCloud Drive, Google Drive, Mail, Messenger …), sonst als Download.
// Liefert 'shared', 'downloaded' oder 'aborted' (Teilen abgebrochen).
export async function shareOrDownload(blob, filename, title) {
  const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const file = typeof File === 'function' ? new File([blob], filename, { type: blob.type }) : null;
  if (isTouch && file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'aborted';
      // Teilen fehlgeschlagen -> Download
    }
  }
  triggerBlobDownload(blob, filename);
  return 'downloaded';
}

export function dataUrlToBlob(dataUrl) {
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
function enableRepeatDownloads() {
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

// Trefferbild (Lage der Treffer auf der Scheibe) als eigenes PNG
async function buildPlot(state) {
  if (document.fonts && document.fonts.load) {
    await Promise.all([
      document.fonts.load('400 28px Inter'),
      document.fonts.load('700 62px "Barlow Condensed"')
    ]).catch(() => {});
  }
  const off = document.createElement('canvas');
  off.width = PLOT_PNG.width;
  off.height = PLOT_PNG.height;
  renderShotPlotTo(off.getContext('2d'), state);
  return { blob: await canvasToBlob(off), filename: buildPlotFilename(state) };
}

// Bilder vorab erzeugen (beim Öffnen von PNG-Dialog bzw. Zoom): Das Teilen-Menü startet dann ohne Wartezeit –
// iPhone/Safari erlaubt es nur unmittelbar nach dem Antippen.
let prepared = { key: '', graphic: null, report: null, plot: null, graphicPromise: null };
const exportKey = (state) => JSON.stringify(state);

export function prepareExports() {
  const { state, canvas: c } = getExportTarget();
  const key = exportKey(state);
  const graphicPromise = buildGraphic(state, c).then(g => {
    if (prepared.key === key) prepared.graphic = g;
    return g;
  });
  graphicPromise.catch(() => {});
  prepared = { key, graphic: null, report: null, plot: null, graphicPromise };
  if (isCompetition(state)) buildReport(state).then(r => { if (prepared.key === key) prepared.report = r; }).catch(() => {});
  if (hasShotPlotImage(state)) buildPlot(state).then(p => { if (prepared.key === key) prepared.plot = p; }).catch(() => {});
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
    const modal = byId('zoomModal');
    if (!item || !item.blob || modal.classList.contains('hidden') || modal.dataset.kind !== 'graphic') return;
    setZoomImage('graphic', URL.createObjectURL(item.blob), byId('zoomTitle').textContent);
  }, () => {});
}

async function getReport() {
  const { state } = getExportTarget();
  if (!isCompetition(state)) return null;
  return getPrepared('report') || buildReport(state);
}

// „Speichern“ wie beim Backup: Handy → Teilen-Menü (dort auch „Bild sichern“), PC → Download-Ordner.
// Das Bild ist vorbereitet, damit das Teilen-Menü noch im Antippen startet (iPhone verlangt das).
function saveItem(item, label) {
  if (!item || !item.blob) return showToast(`${label} konnte nicht erstellt werden.`);
  shareOrDownload(item.blob, item.filename, label === 'PNG' ? 'Ergebnisgrafik' : label).then(result => {
    if (result === 'shared') showToast(`${label === 'PNG' ? 'Grafik' : label} geteilt`);
    else if (result === 'downloaded') showToast(`Im Download-Ordner gespeichert: ${item.filename}`);
  });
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

function withPlot(fn) {
  const { state } = getExportTarget();
  if (!hasShotPlotImage(state)) return showToast('Kein Trefferbild vorhanden – erst Treffer auf der Scheibe setzen.');
  const ready = getPrepared('plot');
  if (ready) return fn(ready, 'Trefferbild');
  buildPlot(state).then(item => fn(item, 'Trefferbild'), () => fn(null, 'Trefferbild'));
}

const downloadPng = () => withGraphic(saveItem);
const downloadReport = () => withReport(saveItem);
const downloadPlotPng = () => withPlot(saveItem);

// Vollbild-Ansicht zeigt Grafik oder Bewerbsbericht; „Speichern“ dort richtet sich danach.
// Ausweichweg, falls ein Download blockiert wird: Bild lange drücken → „Bild herunterladen“.
const zoomKind = () => byId('zoomModal').dataset.kind || 'graphic';
function downloadZoom() {
  const kind = zoomKind();
  if (kind === 'report') return downloadReport();
  if (kind === 'plot') return downloadPlotPng();
  return downloadPng();
}

const ZOOM_ALT = { report: 'Bewerbsbericht', plot: 'Trefferbild', graphic: 'Vollbild-Vorschau der Trainingsgrafik' };

// Vollbild-Vorschau der Grafik (Erfassen bzw. Eintrag-Ansicht)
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

let zoomUrl = null;
export function setZoomImage(kind, src, title) {
  const img = byId('zoomPreviewImg');
  if (zoomUrl) URL.revokeObjectURL(zoomUrl);
  zoomUrl = src.startsWith('blob:') ? src : null;
  img.src = src;
  img.alt = ZOOM_ALT[kind] || ZOOM_ALT.graphic;
  byId('zoomTitle').textContent = title;
  byId('zoomModal').dataset.kind = kind;
}

// Bewerbsbericht in der Vollbild-Ansicht öffnen
function openReportView() {
  withReport((item, label) => {
    if (!item || !item.blob) return showToast(`${label} konnte nicht erstellt werden.`);
    closePngModal();
    setZoomImage('report', URL.createObjectURL(item.blob), 'Bewerbsbericht');
    showZoomModal();
  });
}

// Trefferbild in der Vollbild-Ansicht öffnen
export function openPlotView() {
  withPlot((item, label) => {
    if (!item || !item.blob) return showToast(`${label} konnte nicht erstellt werden.`);
    closePngModal();
    setZoomImage('plot', URL.createObjectURL(item.blob), 'Trefferbild');
    showZoomModal();
  });
}

// Dialog "PNG erstellen": Ergebnis-Grafik, (bei Bewerb) Bewerbsbericht und (mit Trefferlage) Trefferbild
export function openPngModal() {
  const { state } = getExportTarget();
  byId('pngReportBlock').classList.toggle('hidden', !isCompetition(state));
  byId('pngPlotBlock').classList.toggle('hidden', !hasShotPlotImage(state));
  prepareExports();
  showModal('pngModal', { dismiss: closePngModal });
}

export function closePngModal() {
  hideModal('pngModal');
}

// Vollbild und PNG-Dialog (Ergebnisgrafik, Bewerbsbericht, Trefferbild)
export function bindExportEvents() {
  // Vollbild & Export
  canvas.addEventListener('click', openZoomModal);
  byId('btnOpenZoom').addEventListener('click', openZoomModal);
  byId('btnCloseZoom').addEventListener('click', closeZoomModal);
  byId('btnZoomDownload').addEventListener('click', downloadZoom);
  enableRepeatDownloads();
  // PNG erstellen (Ergebnis-Grafik / Bewerbsbericht – speichern oder ansehen)
  byId('btnCreatePng').addEventListener('click', openPngModal);
  byId('btnPngClose').addEventListener('click', closePngModal);
  byId('btnPngDownload').addEventListener('click', downloadPng);
  byId('btnReportDownload').addEventListener('click', downloadReport);
  byId('btnPngView').addEventListener('click', () => { closePngModal(); openZoomModal(); });
  byId('btnReportView').addEventListener('click', openReportView);
  byId('btnPlotPngDownload').addEventListener('click', downloadPlotPng);
  byId('btnPlotPngView').addEventListener('click', openPlotView);
}

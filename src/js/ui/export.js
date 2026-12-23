// Bilder eines Eintrags (Ergebnisgrafik, Bewerbsbericht, Trefferbild): speichern, teilen und in der Vollbild-Ansicht zeigen.
import { PLOT_PNG, hasShotPlotImage, layoutCompetitionReport, renderCompetitionReportTo, renderShotPlotTo } from '../core/canvas.js';
import { isCompetition } from '../core/competition.js';
import { buildExportFilename, buildPlotFilename, buildReportFilename } from '../core/format.js';
import { store } from '../store.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { canvasToBlob, enableRepeatDownloads, shareOrDownload } from './download.js';
import { hideModal, showModal } from './modal.js';
import { entryCanvas, renderEntryCanvas } from './entryView.js';
import { canvas, renderCanvas } from './preview.js';

// Was gerade exportiert wird: in der Ansicht der angezeigte Eintrag, sonst der Eintrag im Erfassen-Modus
function getExportTarget() {
  if (store.activeView === 'entry' && store.viewState) {
    renderEntryCanvas();
    return { state: store.viewState, canvas: entryCanvas };
  }
  renderCanvas();
  return { state: store.state, canvas };
}

/* ------------------------------ Bilder erzeugen ------------------------------ */
// Schriften der Grafiken, die auf eigener Zeichenfläche entstehen
async function loadFonts() {
  if (!document.fonts || !document.fonts.load) return;
  await Promise.all(['400 34px Inter', '700 64px "Barlow Condensed"'].map(f => document.fonts.load(f))).catch(() => {});
}

// Bewerbsbericht im gleichen Design, Höhe nach Textlänge
async function drawReport(state) {
  await loadFonts();
  const off = document.createElement('canvas');
  const layout = layoutCompetitionReport(off.getContext('2d'), state);
  Object.assign(off, { width: layout.width, height: layout.height }); // setzt den Kontext zurück -> danach zeichnen
  renderCompetitionReportTo(off.getContext('2d'), state, layout);
  return off;
}

// Trefferbild: Lage der Treffer auf der Scheibe
async function drawPlot(state) {
  await loadFonts();
  const off = Object.assign(document.createElement('canvas'), PLOT_PNG);
  renderShotPlotTo(off.getContext('2d'), state);
  return off;
}

/**
 * Die drei Bilder. available: gibt es das Bild bei diesem Eintrag (sonst Hinweis missing); draw: Zeichenfläche;
 * label: Name in Fehlermeldungen, shareTitle: Titel im Teilen-Menü, shared: Name in „… geteilt“, alt: Bildbeschreibung.
 */
const IMAGES = {
  graphic: {
    label: 'PNG', shareTitle: 'Ergebnisgrafik', shared: 'Grafik', alt: 'Vollbild-Vorschau der Trainingsgrafik',
    available: () => true,
    draw: (target) => target.canvas, // die Vorschau selbst
    filename: buildExportFilename
  },
  report: {
    label: 'Bewerbsbericht', shareTitle: 'Bewerbsbericht', shared: 'Bewerbsbericht', alt: 'Bewerbsbericht',
    available: isCompetition,
    missing: 'Der Bewerbsbericht ist nur bei „Bewerb“ verfügbar.',
    draw: (target) => drawReport(target.state),
    filename: buildReportFilename
  },
  plot: {
    label: 'Trefferbild', shareTitle: 'Trefferbild', shared: 'Trefferbild', alt: 'Trefferbild',
    available: hasShotPlotImage,
    missing: 'Kein Trefferbild vorhanden – erst Treffer auf der Scheibe setzen.',
    draw: (target) => drawPlot(target.state),
    filename: buildPlotFilename
  }
};

// Bild als Datei: { blob, filename } – blob null, wenn das Gerät kein PNG liefert
async function buildImage(kind, target) {
  const drawn = IMAGES[kind].draw(target);
  // Vorschau ohne await umwandeln: Sie kann sich sonst vorher ändern
  const blob = await canvasToBlob(drawn instanceof HTMLCanvasElement ? drawn : await drawn);
  return { blob, filename: IMAGES[kind].filename(target.state) };
}

// Bilder vorab erzeugen (beim Öffnen von PNG-Dialog bzw. Zoom): Das Teilen-Menü startet dann ohne Wartezeit –
// iPhone/Safari erlaubt es nur unmittelbar nach dem Antippen.
// key: Stand des Eintrags; ready: fertige Bilder; running: laufende Erzeugung (je kind)
let prepared = { key: '', ready: {}, running: {} };
const exportKey = (state) => JSON.stringify(state);

function prepareExports() {
  const target = getExportTarget();
  const ready = {};
  const running = {};
  prepared = { key: exportKey(target.state), ready, running };
  Object.keys(IMAGES).filter(kind => IMAGES[kind].available(target.state)).forEach(kind => {
    running[kind] = buildImage(kind, target);
    running[kind].then(item => { ready[kind] = item; }, () => { delete running[kind]; }); // Fehler: beim Antippen neu versuchen
  });
}

// Fertiges Bild oder Promise darauf (vorbereitet, solange sich der Eintrag nicht geändert hat)
function getImage(kind, target) {
  const { key, ready, running } = prepared;
  const current = key === exportKey(target.state);
  return (current && (ready[kind] || running[kind])) || buildImage(kind, target);
}

// fn(Bild) – vorbereitet sofort, noch im Antippen; sonst sobald es fertig ist. Hinweis, wenn es kein Bild gibt
function withImage(kind, fn) {
  const { label, available, missing } = IMAGES[kind];
  const target = getExportTarget();
  if (!available(target.state)) return showToast(missing);
  const use = (item) => (item && item.blob ? fn(item) : showToast(`${label} konnte nicht erstellt werden.`));
  const image = getImage(kind, target);
  if (image instanceof Promise) image.then(use, () => use(null));
  else use(image);
}

/* ------------------------------ Speichern, Ansehen ------------------------------ */
// „Speichern“ wie beim Backup: Handy → Teilen-Menü (dort auch „Bild sichern“), PC → Download-Ordner
function saveImage(kind) {
  const { shareTitle, shared } = IMAGES[kind];
  withImage(kind, ({ blob, filename }) => {
    shareOrDownload(blob, filename, shareTitle).then(result => {
      if (result === 'shared') showToast(`${shared} geteilt`);
      else if (result === 'downloaded') showToast(`Im Download-Ordner gespeichert: ${filename}`);
    });
  });
}

// Bewerbsbericht bzw. Trefferbild in der Vollbild-Ansicht öffnen
function viewImage(kind) {
  withImage(kind, ({ blob }) => {
    closePngModal();
    setZoomImage(kind, URL.createObjectURL(blob), IMAGES[kind].label);
    showZoomModal();
  });
}

// Vollbild-Vorschau der Grafik (Erfassen bzw. Eintrag-Ansicht)
function openZoomModal() {
  setZoomImage('graphic', getExportTarget().canvas.toDataURL('image/png'), 'Vorschau 1920 × 1080 px (16:9)');
  prepareExports();
  showZoomModal();
  showGraphicBlobInZoom();
}

// Vorschau-Grafik als blob:-Bild anzeigen: Nur dafür bietet Android-Chrome beim langen Drücken
// „Bild herunterladen“ an (bei data:-Bildern nur Kopieren/Teilen).
function showGraphicBlobInZoom() {
  Promise.resolve(getImage('graphic', getExportTarget())).then(({ blob }) => {
    if (!blob || byId('zoomModal').classList.contains('hidden') || zoomKind() !== 'graphic') return;
    setZoomImage('graphic', URL.createObjectURL(blob), byId('zoomTitle').textContent);
  }, () => {});
}

// Die Vollbild-Ansicht merkt sich, welches Bild sie zeigt; „Speichern“ dort richtet sich danach.
// Ausweichweg, falls ein Download blockiert wird: Bild lange drücken → „Bild herunterladen“.
const zoomKind = () => byId('zoomModal').dataset.kind || 'graphic';

function showZoomModal() {
  showModal('zoomModal', { dismiss: closeZoomModal });
}

function closeZoomModal() {
  hideModal('zoomModal');
}

let zoomUrl = null;
function setZoomImage(kind, src, title) {
  const img = byId('zoomPreviewImg');
  if (zoomUrl) URL.revokeObjectURL(zoomUrl);
  zoomUrl = src.startsWith('blob:') ? src : null;
  img.src = src;
  img.alt = IMAGES[kind].alt;
  byId('zoomTitle').textContent = title;
  byId('zoomModal').dataset.kind = kind;
}

// Dialog "PNG erstellen": Ergebnis-Grafik, (bei Bewerb) Bewerbsbericht und (mit Trefferlage) Trefferbild
function openPngModal() {
  const { state } = getExportTarget();
  byId('pngReportBlock').classList.toggle('hidden', !IMAGES.report.available(state));
  byId('pngPlotBlock').classList.toggle('hidden', !IMAGES.plot.available(state));
  prepareExports();
  showModal('pngModal', { dismiss: closePngModal });
}

function closePngModal() {
  hideModal('pngModal');
}

// Vollbild und PNG-Dialog, geöffnet aus „Erfassen“ und aus der Ansicht eines Eintrags
export function bindExportEvents() {
  const onClick = (id, fn) => byId(id).addEventListener('click', fn);
  enableRepeatDownloads();
  // Vollbild
  canvas.addEventListener('click', openZoomModal);
  entryCanvas.addEventListener('click', openZoomModal);
  onClick('btnOpenZoom', openZoomModal);
  onClick('btnCloseZoom', closeZoomModal);
  onClick('btnZoomDownload', () => saveImage(zoomKind()));
  // PNG erstellen: speichern oder ansehen
  onClick('btnCreatePng', openPngModal);
  onClick('btnEntryPng', openPngModal);
  onClick('btnPngClose', closePngModal);
  onClick('btnPngDownload', () => saveImage('graphic'));
  onClick('btnPngView', () => { closePngModal(); openZoomModal(); });
  onClick('btnReportDownload', () => saveImage('report'));
  onClick('btnReportView', () => viewImage('report'));
  onClick('btnPlotPngDownload', () => saveImage('plot'));
  onClick('btnPlotPngView', () => viewImage('plot'));
  onClick('btnEntryPlotPng', () => viewImage('plot'));
}

// PNG-Export, Teilen und Datei-Downloads.
import { layoutCompetitionReport, renderCompetitionReportTo } from '../core/canvas.js';
import { hasCompetitionReport, isCompetition } from '../core/competition.js';
import { buildExportFilename, buildReportFilename } from '../core/format.js';
import { getWeaponLabel } from '../core/model.js';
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

const canvasToBlob = (c) => new Promise(resolve => c.toBlob(resolve, 'image/png'));

// Handy/Tablet mit Teilen-Funktion für Bilder (iPhone, Android): Teilen bzw. „In Fotos sichern“ statt Download
export function prefersShare() {
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  if (!coarse || typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
  try {
    return navigator.canShare({ files: [new File([new Blob([''], { type: 'image/png' })], 'test.png', { type: 'image/png' })] });
  } catch {
    return false;
  }
}

async function buildGraphic(state, c) {
  const weapon = getWeaponLabel(state);
  return { blob: await canvasToBlob(c), filename: buildExportFilename(state), title: weapon ? `Schießtraining – ${weapon}` : 'Schießtraining' };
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
  return { blob: await canvasToBlob(off), filename: buildReportFilename(state), title: 'Bewerbsbericht', withText: hasCompetitionReport(state) };
}

// Bilder vorab erzeugen (beim Öffnen von PNG-Dialog bzw. Zoom): Das Teilen-Menü startet dann ohne Wartezeit –
// iPhone/Safari erlaubt es nur unmittelbar nach dem Antippen.
let prepared = { key: '', graphic: null, report: null };
const exportKey = (state) => JSON.stringify(state);

export function prepareExports() {
  const { state, canvas: c } = getExportTarget();
  const key = exportKey(state);
  prepared = { key, graphic: null, report: null };
  buildGraphic(state, c).then(g => { if (prepared.key === key) prepared.graphic = g; }).catch(() => {});
  if (isCompetition(state)) buildReport(state).then(r => { if (prepared.key === key) prepared.report = r; }).catch(() => {});
}

async function getGraphic() {
  const { state, canvas: c } = getExportTarget();
  return (prepared.key === exportKey(state) && prepared.graphic) || buildGraphic(state, c);
}

async function getReport() {
  const { state } = getExportTarget();
  if (!isCompetition(state)) return null;
  return (prepared.key === exportKey(state) && prepared.report) || buildReport(state);
}

// Teilen-Menü (am Handy u. a. „Bild sichern“ → Fotos), ohne Teilen-Funktion Download
async function shareItem(item) {
  if (!item || !item.blob) return showToast('PNG konnte nicht erstellt werden.');
  const file = new File([item.blob], item.filename, { type: 'image/png' });
  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: item.title }); // nur Datei + Titel: so bietet iOS „Bild sichern“ an
      showToast('Geteilt');
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  triggerBlobDownload(item.blob, item.filename);
  showToast(`Gespeichert: ${item.filename}`);
}

export async function sharePng() {
  shareItem(await getGraphic());
}

export async function downloadPng() {
  const item = await getGraphic();
  if (!item || !item.blob) return showToast('PNG-Erzeugung fehlgeschlagen.');
  triggerBlobDownload(item.blob, item.filename);
  showToast(`PNG gespeichert: ${item.filename}`);
}

export async function shareReport() {
  const item = await getReport();
  if (!item) return showToast('Der Bewerbsbericht ist nur bei „Bewerb“ verfügbar.');
  shareItem(item);
}

export async function downloadReport() {
  const item = await getReport();
  if (!item) return showToast('Der Bewerbsbericht ist nur bei „Bewerb“ verfügbar.');
  if (!item.blob) return showToast('Bewerbsbericht konnte nicht erstellt werden.');
  triggerBlobDownload(item.blob, item.filename);
  showToast(item.withText ? `Bewerbsbericht gespeichert: ${item.filename}` : `Bewerbsbericht ohne Text gespeichert: ${item.filename}`);
}

// Am Handy nur „Teilen / In Fotos sichern“, am PC zusätzlich „Speichern“ (Download-Ordner)
export function applyShareMode() {
  const share = prefersShare();
  ['btnPngDownload', 'btnReportDownload', 'btnZoomDownload'].forEach(id => document.getElementById(id).classList.toggle('hidden', share));
  ['pngShareRow', 'reportShareRow'].forEach(id => {
    const row = document.getElementById(id);
    row.classList.toggle('grid-cols-1', share);
    row.classList.toggle('grid-cols-2', !share);
  });
  document.getElementById('btnPngShare').textContent = share ? 'Teilen / In Fotos sichern' : 'Teilen';
  document.getElementById('btnReportShare').textContent = share ? 'Teilen / In Fotos sichern' : 'Teilen';
  document.getElementById('btnZoomShare').textContent = share ? 'Teilen / In Fotos sichern' : 'Teilen';
  document.getElementById('pngHint').textContent = share
    ? 'Im Teilen-Menü „Bild sichern“ (iPhone) bzw. „Fotos“/„Galerie“ (Android) wählen – dann liegt die Grafik in deinen Fotos. Auch WhatsApp, Mail usw. sind möglich.'
    : '„Speichern“ legt die PNG im Download-Ordner ab; „Teilen“ öffnet – falls vorhanden – das Teilen-Menü.';
}

// Dialog "PNG erstellen": Ergebnis-Grafik und (bei Bewerb) Bewerbsbericht
export function openPngModal() {
  document.getElementById('pngReportBlock').classList.toggle('hidden', !isCompetition(getExportTarget().state));
  applyShareMode();
  prepareExports();
  document.getElementById('pngModal').classList.remove('hidden');
}

export function closePngModal() {
  document.getElementById('pngModal').classList.add('hidden');
}

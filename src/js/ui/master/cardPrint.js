// Scheibenkarten drucken: Karten wählen (neue sind vorgewählt), Vorschau aller Bögen, Drucken / PDF oder je Bogen eine PNG-Datei.
// Die Kartengröße 85 × 55 mm passt zu Laminierfolien für Visitenkarten und darf sich nicht ändern (Nutzer 2026-12-26).
import { CARDS_PER_SHEET, drawCardImage, drawCardSheet } from '../../core/canvas/cardSheet.js';
import { buildCardLink, cardKeyBase, describeCard, isCardUnprinted, isPhotoMode, markCardsPrinted } from '../../core/cards.js';
import { describeStanceExtras, stanceOf } from '../../core/keyExtras.js';
import { plural } from '../../core/format.js';
import { getTodayIso } from '../../core/model.js';
import { store } from '../../store.js';
import { cardRefs } from '../cardLink.js';
import { showToast } from '../dialogs.js';
import { byId } from '../dom.js';
import { canvasToBlob, shareOrDownload } from '../download.js';
import { hideModal, showModal } from '../modal.js';
import { persist } from '../persist.js';
import { fitSheetToWidth, printPage } from '../print.js';
import { getAppUrl } from '../shotLink.js';

const CARDS_PER_ROW = 2;
// 11 mm wären der genaue Rest zu 5 × 55 mm; 10 mm lassen Luft, damit durch Rundung keine Karte auf die nächste Seite rutscht
const PAGE_CSS = 'size: A4; margin: 10mm;';

const modeOf = (profileId) => (store.scoringProfiles.find(p => p.id === profileId) || { mode: 'rings' }).mode;
/** Treffer aus dem Foto möglich (Ring- oder Rasterscheibe)? */
export const isPhotoProfile = (profileId) => isPhotoMode(modeOf(profileId));
/** Angaben zum Zeichnen einer Karte (core/canvas/cardSheet.js) */
export const printCard = (card) => ({
  code: cardKeyBase(card.name), link: buildCardLink(getAppUrl(), card.name), photo: isPhotoProfile(card.profileId), grid: modeOf(card.profileId) === 'group', extras: describeStanceExtras(stanceOf(card))
});

const chunk = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

let selected = new Set(); // IDs der angehakten Karten
let previewCards = []; // Karten der offenen Vorschau, so wie sie am Papier stehen
const chosenCards = () => store.targetCards.filter(c => selected.has(c.id));
const fileTitle = () => `Scheibenkarten_${getTodayIso()}`;

/* --------------------------------- Auswahl --------------------------------- */
function cardTile(card) {
  const label = document.createElement('label');
  label.className = 'check-tile min-w-0 text-sm';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.className = 'w-4 h-4 accent-gold-500 shrink-0';
  box.checked = selected.has(card.id);
  box.addEventListener('change', () => {
    if (box.checked) selected.add(card.id); else selected.delete(card.id);
    renderCount();
  });
  const text = document.createElement('span');
  text.className = 'min-w-0 flex-1';
  const [name, sub] = [card.name, describeCard(card, cardRefs())].map((value, i) => {
    const line = document.createElement('span');
    line.className = i ? 'block truncate text-[11px] font-normal text-slate-400' : 'block truncate';
    line.textContent = value;
    return line;
  });
  text.append(name, sub);
  label.append(box, text);
  if (isCardUnprinted(card)) {
    const badge = document.createElement('span');
    badge.className = 'shrink-0 px-2 py-0.5 rounded-full bg-gold-500/15 border border-gold-500/40 text-[11px] font-semibold text-gold-300';
    badge.textContent = 'neu';
    label.append(badge);
  }
  return label;
}

function renderCount() {
  const count = chosenCards().length;
  byId('cardPrintCount').textContent = count
    ? `${plural(count, 'Karte', 'Karten')} · ${plural(Math.ceil(count / CARDS_PER_SHEET), 'Bogen', 'Bögen')}`
    : store.targetCards.some(isCardUnprinted) ? 'Keine Karte ausgewählt' : 'Alle bereits gedruckt';
  byId('btnCardPrintPreview').disabled = !count;
}

function renderSelection() {
  byId('btnCardPrintNew').textContent = `Neue (${store.targetCards.filter(isCardUnprinted).length})`;
  byId('cardPrintList').replaceChildren(...store.targetCards.map(cardTile));
  renderCount();
}

function selectCards(filter) {
  selected = new Set(store.targetCards.filter(filter).map(c => c.id));
  renderSelection();
}

const closeSelection = () => hideModal('cardPrintModal');

function showSelection() {
  renderSelection();
  showModal('cardPrintModal', { dismiss: closeSelection });
}

/* --------------------------------- Vorschau --------------------------------- */
function sheetPage(cards, index, total) {
  const page = document.createElement('div');
  page.className = 'card-sheet-page';
  const sheet = document.createElement('div');
  sheet.className = 'card-sheet';
  chunk(cards, CARDS_PER_ROW).forEach(pair => {
    const row = document.createElement('div');
    row.className = 'card-sheet-row';
    row.append(...pair.map(card => {
      const img = document.createElement('img');
      img.src = drawCardImage(document.createElement('canvas'), printCard(card)).toDataURL('image/png');
      img.alt = `Karte ${card.name}`;
      return img;
    }));
    sheet.append(row);
  });
  // Größe der Schrift gegen die Verkleinerung der Vorschau (fitSheetToWidth): in mm statt px
  const png = document.createElement('button');
  png.type = 'button';
  png.className = 'card-sheet-png block mx-auto rounded-xl bg-tactical-800 hover:bg-tactical-700 border border-white/15 font-semibold text-slate-200 transition';
  png.style.cssText = 'margin-block: 5mm 10mm; padding: 3mm 6mm; font-size: 6mm; line-height: 1.3';
  png.textContent = total > 1 ? `Bogen ${index + 1} als PNG` : 'Als PNG speichern';
  png.addEventListener('click', () => savePng(cards, index, total));
  page.append(sheet, png);
  return page;
}

const fitPreview = () => fitSheetToWidth(byId('cardPrintScroll'), byId('cardPrintSheets'), byId('cardPrintSheets').querySelector('.card-sheet'));

function openPreview() {
  previewCards = chosenCards();
  if (!previewCards.length) return;
  const sheets = chunk(previewCards, CARDS_PER_SHEET);
  byId('cardPrintSheets').replaceChildren(...sheets.map((cards, i) => sheetPage(cards, i, sheets.length)));
  closeSelection();
  showModal('cardPrintPreview', { dismiss: closePreview });
  fitPreview();
}

function closePreview() {
  hideModal('cardPrintPreview');
  byId('cardPrintSheets').replaceChildren();
}

/* --------------------------------- Ausgabe --------------------------------- */
// Als gedruckt merken; ob am Drucker wirklich etwas herauskam, erfährt die App nicht
function rememberPrinted(cards) {
  store.targetCards = markCardsPrinted(store.targetCards, cards.map(c => ({ id: c.id, code: c.name })));
  return persist('targetCards', store.targetCards);
}

function printCards() {
  const cards = previewCards;
  if (printPage({ bodyClass: 'print-cards', title: fileTitle(), pageCss: PAGE_CSS })) rememberPrinted(cards);
}

async function savePng(cards, index, total) {
  const blob = await canvasToBlob(drawCardSheet(document.createElement('canvas'), cards.map(printCard)));
  if (!blob) return showToast('Druckbogen konnte nicht erstellt werden.');
  const result = await shareOrDownload(blob, `${fileTitle()}${total > 1 ? `_${index + 1}` : ''}.png`, 'Scheibenkarten');
  if (result === 'aborted') return undefined;
  showToast(total > 1 ? `Bogen ${index + 1} von ${total} gespeichert` : 'Druckbogen gespeichert. Bitte im Format A4 drucken.');
  return rememberPrinted(cards);
}

export function bindCardPrintEvents() {
  byId('btnPrintCards').addEventListener('click', () => {
    selected = new Set(store.targetCards.filter(isCardUnprinted).map(c => c.id));
    showSelection();
  });
  byId('btnCardPrintClose').addEventListener('click', closeSelection);
  byId('btnCardPrintNew').addEventListener('click', () => selectCards(isCardUnprinted));
  byId('btnCardPrintAll').addEventListener('click', () => selectCards(() => true));
  byId('btnCardPrintNone').addEventListener('click', () => selectCards(() => false));
  byId('btnCardPrintPreview').addEventListener('click', openPreview);
  byId('btnCardPrintBack').addEventListener('click', () => { closePreview(); showSelection(); }); // Häkchen bleiben
  byId('btnCardPrintStart').addEventListener('click', printCards);
  window.addEventListener('resize', () => { if (!byId('cardPrintPreview').classList.contains('hidden')) fitPreview(); });
}

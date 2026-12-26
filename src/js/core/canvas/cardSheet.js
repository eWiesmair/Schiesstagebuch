// Scheibenkarten zum Ausdrucken: Karte 85 × 55 mm mit großem Kürzel (liest die KI am Foto) und QR-Code (öffnet die App);
// Druckbogen A4 mit bis zu 10 Karten und Schnittlinien, 300 dpi.
import { drawQr } from '../qrCode.js';

const MM = 300 / 25.4; // Pixel je mm
const mm = (v) => Math.round(v * MM);
const CARD = { w: mm(85), h: mm(55) };
const SHEET = { w: mm(210), h: mm(297), cols: 2, rows: 5 };
export const CARDS_PER_SHEET = SHEET.cols * SHEET.rows;

// Größte Schrift (px), mit der das Kürzel in die Breite passt
function fitCode(ctx, code, maxWidth, maxSize) {
  ctx.font = `700 ${maxSize}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const width = ctx.measureText(code).width;
  const size = Math.floor(Math.min(maxSize, (maxSize * maxWidth) / width));
  ctx.font = `700 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
}

// photo false (IPSC, Fallscheiben): Treffer kommen nicht aus dem Foto, nur der QR-Code zählt
function drawCard(ctx, { code, link, photo = true }, x, y) {
  const pad = mm(3);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, CARD.w, CARD.h);
  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitCode(ctx, code, CARD.w - pad * 2, mm(22));
  ctx.fillText(code, x + CARD.w / 2, y + mm(13));
  const qr = mm(31);
  drawQr(ctx, link, x + pad, y + CARD.h - qr - mm(1), qr);
  ctx.fillStyle = '#333';
  ctx.textAlign = 'left';
  ctx.font = `500 ${mm(4.6)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  ['Schießtagebuch', ...(photo ? ['Neben die Ringe legen,', 'Kürzel lesbar im Foto'] : ['QR-Code scannen', 'öffnet den Eintrag'])].forEach((line, i) => {
    ctx.fillText(line, x + pad + qr + mm(3), y + mm(33 + i * 6));
  });
}

/** Eine Karte als Zeichenfläche (Vorschau). card: { code, link, photo } */
export function drawCardImage(canvas, card) {
  canvas.width = CARD.w;
  canvas.height = CARD.h;
  drawCard(canvas.getContext('2d'), card, 0, 0);
  return canvas;
}

/** Druckbogen A4 mit höchstens CARDS_PER_SHEET Karten; gestrichelte Schnittlinien um jede Karte. */
export function drawCardSheet(canvas, cards) {
  canvas.width = SHEET.w;
  canvas.height = SHEET.h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, SHEET.w, SHEET.h);
  const left = Math.round((SHEET.w - SHEET.cols * CARD.w) / 2);
  const top = Math.round((SHEET.h - SHEET.rows * CARD.h) / 2);
  cards.slice(0, CARDS_PER_SHEET).forEach((card, i) => {
    const x = left + (i % SHEET.cols) * CARD.w;
    const y = top + Math.floor(i / SHEET.cols) * CARD.h;
    drawCard(ctx, card, x, y);
    ctx.strokeStyle = '#999';
    ctx.lineWidth = 2;
    ctx.setLineDash([18, 14]);
    ctx.strokeRect(x, y, CARD.w, CARD.h);
    ctx.setLineDash([]);
  });
  return canvas;
}

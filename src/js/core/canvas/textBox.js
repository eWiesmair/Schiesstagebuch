// Textkasten für Bericht, Notiz und Durchgänge: Titel, Eckdaten-Zeile, Trennlinie, darunter der Text.
import { COLOR, FONT, PAGE, drawPanel } from './style.js';
import { measureWith, wrapText } from './text.js';

const PAD = 56; // Innenrand links, rechts und unten
const LINE = { title: 70, meta: 44 };

/** Zeilenhöhe des Fließtexts. */
export const BODY_LINE = 52;
/** Text im Kasten: linke und rechte Kante, Breite. */
export const TEXT = { left: PAGE.x + PAD, right: PAGE.x + PAGE.w - PAD, width: PAGE.w - PAD * 2 };

/**
 * Kopf des Kastens ab Oberkante boxY aufteilen: Zeilen von Titel (höchstens titleMax) und Eckdaten (höchstens 2)
 * mit ihren Positionen; bodyTop = Grundlinie der ersten Textzeile.
 */
export function layoutTextBox(c, { boxY, title, titleMax, meta }) {
  const titleLines = wrapText(title, TEXT.width, measureWith(c, FONT.title)).slice(0, titleMax);
  const metaLines = wrapText(meta, TEXT.width, measureWith(c, FONT.meta)).slice(0, 2);
  const titleTop = boxY + 78;
  const metaTop = titleTop + titleLines.length * LINE.title + 6;
  const dividerY = metaTop + metaLines.length * LINE.meta + 18;
  return { boxY, titleLines, metaLines, titleTop, metaTop, dividerY, bodyTop: dividerY + 56 };
}

/** Höhe des Kastens für count Textzeilen (mindestens eine). */
export const textBoxHeight = (layout, count) => layout.bodyTop - layout.boxY + Math.max(1, count) * BODY_LINE + PAD - 20;

/** Anzahl Textzeilen ab der Grundlinie top, wenn der Kasten bei bottom endet. */
export const linesThatFit = (top, bottom) => Math.floor((bottom - PAD + 20 - top) / BODY_LINE) + 1;

/** Zeichnet Kasten, Titel, Eckdaten und Trennlinie; drawBody zeichnet danach den Inhalt (Schrift und Ausrichtung gesetzt). */
export function drawTextBox(c, layout, boxH, label, drawBody) {
  drawPanel(c, { x: PAGE.x, y: layout.boxY, w: PAGE.w, h: boxH, label });
  c.save();
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.font = FONT.title;
  c.fillStyle = COLOR.title;
  layout.titleLines.forEach((line, i) => c.fillText(line, TEXT.left, layout.titleTop + (i + 1) * LINE.title - 14));

  c.font = FONT.meta;
  c.fillStyle = COLOR.meta;
  layout.metaLines.forEach((line, i) => c.fillText(line, TEXT.left, layout.metaTop + (i + 1) * LINE.meta - 10));

  c.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(TEXT.left, layout.dividerY);
  c.lineTo(TEXT.right, layout.dividerY);
  c.stroke();

  c.font = FONT.body;
  drawBody();
  c.restore();
}

/** Textzeilen ab der Grundlinie y. */
export function drawBodyLines(c, lines, y, color = COLOR.text) {
  c.fillStyle = color;
  lines.forEach((line, i) => c.fillText(line, TEXT.left, y + i * BODY_LINE));
}

/** Eckdaten zu einer Zeile verbinden, leere entfallen. */
export const joinMeta = (values) => values.map(v => String(v || '').trim()).filter(Boolean).join('  •  ');

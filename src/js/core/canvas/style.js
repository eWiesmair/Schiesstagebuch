// Gemeinsame Gestaltung aller Grafiken: Maße, Schriften, Farben, Kasten mit Reiter, Kennzahl-Spalte.
// Neue Grafik-Teile nehmen Schrift und Farbe von hier, damit alle PNGs gleich aussehen.
import { roundedRectPath } from './shapes.js';

const COND = '"Barlow Condensed", "Arial Narrow", sans-serif';
export const SANS = 'Inter, "Segoe UI", sans-serif';

/**
 * Aufteilung der Grafik: Größe, linker Rand und Breite der Kästen, Oberkante der Kennzahlen (stats)
 * und des Kastens darunter (box) sowie Abstand des letzten Kastens zum unteren Rand.
 */
export const PAGE = { width: 1920, height: 1080, x: 50, w: 1820, statsY: 192, statsH: 204, boxY: 432, bottom: 50 };

/** Schrift-Angabe für den Canvas, z. B. font(700, 84) → '700 84px "Barlow Condensed", …' */
export const font = (weight, size, family = COND) => `${weight} ${size}px ${family}`;

// Feste Schriften der Kästen (Kennzahlen, Bericht, Eckdaten)
export const FONT = {
  tab: font(700, 32),
  value: font(700, 84),
  valueSmall: font(500, 54),
  label: font(600, 32),
  title: font(700, 64),
  meta: font(500, 34),
  body: font(400, 34, SANS)
};

export const COLOR = {
  white: '#FFFFFF',
  text: '#E3E7EC',        // Fließtext
  muted: '#8E9299',       // Zusatz („/ 150“), leere Angaben
  label: '#C29B63',       // goldene Beschriftung unter Kennzahlen
  labelGrey: '#9A9FA6',   // graue Beschriftung unter Kennzahlen
  score: '#D8B46E',       // Gesamtergebnis
  highlight: '#F0CA7A',   // hervorgehobene Kennzahl
  title: '#E2B862',       // Titel im Kasten, Name des Bewerbs
  meta: '#B89B72',        // Eckdaten-Zeile, Distanz
  penalty: '#E8836F'      // Strafen, Fehler
};

/**
 * Kasten mit Reiter oben in der Mitte (wie „GESAMTSTATISTIK“): Schatten, Verlauf, Rahmen,
 * Glanzkante oben und Reiter mit feinem Rahmen. tabWidth = obere Breite des Reiters.
 */
export function drawPanel(c, { x, y, w, h, label, tabWidth = 460 }) {
  const r = 22;
  c.save();
  c.shadowColor = 'rgba(0, 0, 0, 0.55)';
  c.shadowBlur = 28;
  c.shadowOffsetY = 12;
  roundedRectPath(c, x, y, w, h, r);
  const boxGrad = c.createLinearGradient(0, y, 0, y + h);
  boxGrad.addColorStop(0, 'rgba(46, 51, 60, 0.78)');
  boxGrad.addColorStop(1, 'rgba(22, 25, 30, 0.88)');
  c.fillStyle = boxGrad;
  c.fill();

  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  c.lineWidth = 2;
  c.stroke();

  c.save();
  roundedRectPath(c, x + 1, y + 1, w - 2, h - 2, r - 1);
  c.clip();
  const topHighlight = c.createLinearGradient(0, y, 0, y + 32);
  topHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  topHighlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = topHighlight;
  c.fillRect(x, y, w, 32);

  const tabTopW = tabWidth, tabBotW = tabWidth - 64, tabH = 44, midX = x + w / 2;
  c.beginPath();
  c.moveTo(midX - tabTopW / 2, y);
  c.lineTo(midX + tabTopW / 2, y);
  c.lineTo(midX + tabBotW / 2, y + tabH);
  c.lineTo(midX - tabBotW / 2, y + tabH);
  c.closePath();
  const tabGrad = c.createLinearGradient(0, y, 0, y + tabH);
  tabGrad.addColorStop(0, 'rgba(92, 99, 110, 0.78)');
  tabGrad.addColorStop(1, 'rgba(62, 67, 76, 0.72)');
  c.fillStyle = tabGrad;
  c.fill();
  c.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  c.lineWidth = 1.5;
  c.stroke();
  c.restore();

  c.font = FONT.tab;
  c.fillStyle = COLOR.white;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, midX, y + 24);
  c.restore();
}

/** Kennzahl-Spalte: großer Wert (+ kleiner Zusatz) und Beschriftung, um cx zentriert. */
export function drawValue(c, cx, valY, lblY, { value, suffix = '', color = COLOR.white, label, labelColor = COLOR.label }) {
  c.save();
  c.textBaseline = 'alphabetic';
  c.font = FONT.value;
  const vw = c.measureText(value).width;
  c.font = FONT.valueSmall;
  const sw = suffix ? c.measureText(suffix).width : 0;
  const startX = cx - (vw + sw) / 2;
  c.textAlign = 'left';
  c.font = FONT.value;
  c.fillStyle = color;
  c.fillText(value, startX, valY);
  if (suffix) {
    c.font = FONT.valueSmall;
    c.fillStyle = COLOR.muted;
    c.fillText(suffix, startX + vw, valY);
  }
  c.textAlign = 'center';
  c.font = FONT.label;
  c.fillStyle = labelColor;
  c.fillText(label, cx, lblY);
  c.restore();
}

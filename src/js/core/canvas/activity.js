// Grafik für Aktivitäten ohne Schussdaten (DryFire, Weiterbildung, Siegerehrung):
// gleicher Kopf, bei der Siegerehrung Platzierung & Gesamtergebnis, darunter Name, Eckdaten und Notiz.
import { awardResultUnit, formatPlacement, getAwardResultParts, getCompetitionName, getPlacementColor, getPlacementParts, wrapText, fitText } from '../competition.js';
import { getShotsFired, getWeaponLabel } from '../model.js';
import { describeScoring } from '../scoring.js';
import { getSessionTypeConfig } from '../sessionType.js';
import { computeStatistics } from '../stats.js';
import { drawHeader } from './header.js';
import { drawTargetWatermark } from './icons.js';
import { drawBackground, roundedRectPath } from './shapes.js';

const W = 1920, H = 1080;
const BOX_X = 50, BOX_W = 1820, PAD = 56, BOTTOM = 1030;
const FONT = {
  tab: '700 32px "Barlow Condensed", "Arial Narrow", sans-serif',
  value: '700 84px "Barlow Condensed", "Arial Narrow", sans-serif',
  valueSmall: '500 54px "Barlow Condensed", "Arial Narrow", sans-serif',
  label: '600 32px "Barlow Condensed", "Arial Narrow", sans-serif',
  title: '700 64px "Barlow Condensed", "Arial Narrow", sans-serif',
  meta: '500 34px "Barlow Condensed", "Arial Narrow", sans-serif',
  body: '400 34px Inter, "Segoe UI", sans-serif'
};
const LINE = { title: 70, meta: 44, body: 52 };

// Kasten mit Reiter (wie „GESAMTSTATISTIK“)
function drawPanel(c, y, h, tabLabel) {
  const x = BOX_X, w = BOX_W;
  c.save();
  c.shadowColor = 'rgba(0, 0, 0, 0.55)';
  c.shadowBlur = 28;
  c.shadowOffsetY = 12;
  roundedRectPath(c, x, y, w, h, 22);
  const grad = c.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(46, 51, 60, 0.78)');
  grad.addColorStop(1, 'rgba(22, 25, 30, 0.88)');
  c.fillStyle = grad;
  c.fill();
  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  c.lineWidth = 2;
  c.stroke();

  const tabTopW = 460, tabBotW = 396, tabH = 44, midX = x + w / 2;
  c.save();
  roundedRectPath(c, x + 1, y + 1, w - 2, h - 2, 21);
  c.clip();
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
  c.restore();
  c.font = FONT.tab;
  c.fillStyle = '#FFFFFF';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(tabLabel, midX, y + 24);
  c.restore();
}

// Großer Wert (+ kleiner Zusatz) mit Beschriftung, zentriert
function drawValue(c, cx, valY, lblY, { value, suffix = '', color = '#FFFFFF', label }) {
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
    c.fillStyle = '#8E9299';
    c.fillText(suffix, startX + vw, valY);
  }
  c.textAlign = 'center';
  c.font = FONT.label;
  c.fillStyle = '#C29B63';
  c.fillText(label, cx, lblY);
  c.restore();
}

// Siegerehrung: Platzierung und Gesamtergebnis (Punkte bzw. Hit Factor)
function drawAwardBox(c, state, y) {
  const h = 204;
  drawPanel(c, y, h, 'GESAMTWERTUNG');
  const colW = BOX_W / 2, valY = y + 122, lblY = y + 168;
  const placement = getPlacementParts(state);
  drawValue(c, BOX_X + colW * 0.5, valY, lblY, placement
    ? { value: placement.rank, suffix: placement.of, color: getPlacementColor(placement.rankNumber), label: 'PLATZIERUNG' }
    : { value: '–', label: 'PLATZIERUNG' });
  const result = getAwardResultParts(state);
  const unit = awardResultUnit(state).toUpperCase();
  drawValue(c, BOX_X + colW * 1.5, valY, lblY, {
    value: result ? result.value : '–',
    suffix: result && result.max ? ` / ${result.max}` : '',
    color: result ? '#F0CA7A' : '#FFFFFF',
    label: state.scoringMode === 'ipsc' ? unit : `GESAMT${unit}`
  });
  return h;
}

/**
 * Aufteilung des Textkastens: Titel (Name), Eckdaten, Notiz – die Notiz wird auf den Platz gekürzt.
 * Liefert Zeilen und Positionen (für Zeichnen und Tests).
 */
export function layoutActivityCard(c, state) {
  const type = getSessionTypeConfig(state);
  const boxY = type.result ? 432 : 192;
  const innerW = BOX_W - PAD * 2;
  const measureWith = (font) => (t) => { c.font = font; return c.measureText(t).width; };

  const name = getCompetitionName(state);
  const title = (name || type.label).toUpperCase();
  const titleLines = wrapText(title, innerW, measureWith(FONT.title)).slice(0, 2);

  // Training/Bewerb ohne Ablauf (live): zusätzlich Platz (Bewerb), Wertung und Munition
  const meta = [
    type.live ? formatPlacement(state) : '',
    type.weapon && name ? getWeaponLabel(state) : '',
    type.result || type.live ? describeScoring(state) : '',
    type.live ? state.ammo : '',
    type.shotCount && state.shotCount !== '' ? `${getShotsFired(state, 0)} Schuss` : '',
    state.location
  ].map(v => String(v || '').trim()).filter(Boolean).join('  •  ');
  const metaLines = meta ? wrapText(meta, innerW, measureWith(FONT.meta)).slice(0, 2) : [];

  const titleTop = boxY + 78;
  const metaTop = titleTop + titleLines.length * LINE.title + 6;
  const dividerY = metaTop + metaLines.length * LINE.meta + 18;
  const bodyTop = dividerY + 56;
  const maxBody = Math.max(1, Math.floor((BOTTOM - PAD + 20 - bodyTop) / LINE.body) + 1);
  let bodyLines = wrapText(state.competitionReport, innerW, measureWith(FONT.body));
  if (bodyLines.length > maxBody) {
    bodyLines = bodyLines.slice(0, maxBody);
    bodyLines[maxBody - 1] = fitText(`${bodyLines[maxBody - 1]} …`, innerW, measureWith(FONT.body));
  }
  return { boxY, boxH: BOTTOM - boxY, titleLines, metaLines, bodyLines, titleTop, metaTop, dividerY, bodyTop, truncated: bodyLines.length === maxBody };
}

export function renderActivityCardTo(c, state) {
  const type = getSessionTypeConfig(state);
  c.clearRect(0, 0, W, H);
  drawBackground(c, W, H);
  drawTargetWatermark(c, state);
  drawHeader(c, state);
  if (type.result) drawAwardBox(c, state, 192);

  const layout = layoutActivityCard(c, state);
  drawPanel(c, layout.boxY, layout.boxH, 'NOTIZ');
  const x = BOX_X;
  c.save();
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.font = FONT.title;
  c.fillStyle = '#E2B862';
  layout.titleLines.forEach((line, i) => c.fillText(line, x + PAD, layout.titleTop + (i + 1) * LINE.title - 14));

  c.font = FONT.meta;
  c.fillStyle = '#B89B72';
  layout.metaLines.forEach((line, i) => c.fillText(line, x + PAD, layout.metaTop + (i + 1) * LINE.meta - 10));

  c.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x + PAD, layout.dividerY);
  c.lineTo(x + BOX_W - PAD, layout.dividerY);
  c.stroke();

  c.font = FONT.body;
  if (layout.bodyLines.length) {
    c.fillStyle = '#E3E7EC';
    layout.bodyLines.forEach((line, i) => c.fillText(line, x + PAD, layout.bodyTop + i * LINE.body));
  } else {
    c.fillStyle = '#8E9299';
    c.fillText('Keine Notiz eingetragen.', x + PAD, layout.bodyTop);
  }
  c.restore();
  return computeStatistics(state);
}

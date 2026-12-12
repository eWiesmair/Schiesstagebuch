// Grafik für Aktivitäten ohne Schussdaten (DryFire, Weiterbildung, Siegerehrung):
// gleicher Kopf, bei Siegerehrung und Bewerb ohne Ablauf Platzierung & Gesamtergebnis, bei DryFire mit MantisX die Kennzahlen,
// darunter Name, Eckdaten, Durchgänge (DryFire mit MantisX) und Notiz.
import { awardResultUnit, formatPlacement, getAwardResultParts, getCompetitionName, isCompetition, getPlacementColor, getPlacementParts, wrapText, fitText } from '../competition.js';
import { formatSensorRunTime, formatSensorScore, getSensorKpis, getSensorName, hasSensor, isDryfire, summarizeSensor } from '../sensor.js';
import { summarizeLaserShots } from '../laser.js';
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

// Siegerehrung, Bewerb ohne Ablauf: Platzierung und Gesamtergebnis (Punkte bzw. Hit Factor)
function drawAwardBox(c, state, y) {
  const h = 204;
  drawPanel(c, y, h, isCompetition(state) ? 'ERGEBNIS' : 'GESAMTWERTUNG');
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

// MantisX (DryFire, Training ohne Ablauf): Ø Score, Schuss, Zeit (beste Ziehzeit / Split / Dauer), Durchgänge
function drawSensorBox(c, state, y) {
  const h = 204;
  drawPanel(c, y, h, isDryfire(state) ? 'ERGEBNIS' : getSensorName(state).toUpperCase());
  const kpis = getSensorKpis(summarizeSensor(state));
  const colW = BOX_W / kpis.length;
  kpis.forEach((k, i) => drawValue(c, BOX_X + colW * (i + 0.5), y + 122, y + 168, {
    value: k.value,
    color: i === 0 && k.value !== '–' ? '#F0CA7A' : '#FFFFFF',
    label: k.label.toUpperCase()
  }));
  return h;
}

// Spalten der Durchgänge (rechte Kanten bzw. Balken), relativ zum linken Textrand
const RUN_COL = { nameW: 760, shotsR: 960, scoreR: 1100, barX: 1125, barW: 280 };

// Ein Durchgang als Tabellenzeile: Übung | Schuss | Score + Balken | Zeit
function drawSensorRun(c, run, x, y, right) {
  c.save();
  c.font = FONT.body;
  c.textAlign = 'left';
  c.fillStyle = '#E3E7EC';
  const measure = (t) => c.measureText(t).width;
  c.fillText(fitText(String(run.drill || '').trim() || 'Durchgang', RUN_COL.nameW, measure), x, y);
  c.textAlign = 'right';
  const dash = (text, xr) => {
    c.fillStyle = text ? '#E3E7EC' : '#6B7280';
    c.fillText(text || '–', xr, y);
  };
  dash(run.shots !== '' ? `${run.shots} Schuss` : '', x + RUN_COL.shotsR);
  // Laser Academy (ohne Score 0–100): Ø Ring der Laser-Schüsse, Balken bis 10
  const ring = run.score === '' && run.laserShots ? summarizeLaserShots(run.laserShots).ringAvg : null;
  const pct = run.score !== '' ? run.score : ring !== null ? ring * 10 : null;
  dash(run.score !== '' ? formatSensorScore(run.score) : ring !== null ? `Ø ${formatSensorScore(ring)}` : '', x + RUN_COL.scoreR);
  dash(formatSensorRunTime(run), right);
  if (pct !== null) {
    const by = y - 24, bh = 18;
    roundedRectPath(c, x + RUN_COL.barX, by, RUN_COL.barW, bh, bh / 2);
    c.fillStyle = 'rgba(255, 255, 255, 0.10)';
    c.fill();
    const w = Math.max(bh, RUN_COL.barW * Math.min(100, Math.max(0, pct)) / 100);
    roundedRectPath(c, x + RUN_COL.barX, by, w, bh, bh / 2);
    const grad = c.createLinearGradient(x + RUN_COL.barX, 0, x + RUN_COL.barX + RUN_COL.barW, 0);
    grad.addColorStop(0, '#B5893C');
    grad.addColorStop(1, '#F0CA7A');
    c.fillStyle = grad;
    c.fill();
  }
  c.restore();
}

/**
 * Aufteilung des Textkastens: Titel (Name), Eckdaten, Notiz – die Notiz wird auf den Platz gekürzt.
 * Liefert Zeilen und Positionen (für Zeichnen und Tests).
 */
export function layoutActivityCard(c, state) {
  const type = getSessionTypeConfig(state);
  const sensor = hasSensor(state);
  const boxY = type.result || sensor ? 432 : 192;
  const innerW = BOX_W - PAD * 2;
  const measureWith = (font) => (t) => { c.font = font; return c.measureText(t).width; };

  const name = getCompetitionName(state);
  const title = (name || type.label).toUpperCase();
  const titleLines = wrapText(title, innerW, measureWith(FONT.title)).slice(0, 2);

  // Training/Bewerb ohne Ablauf (live): zusätzlich Wertung und Munition (Platz steht beim Bewerb im Kasten „Ergebnis“)
  const meta = [
    type.live && !type.result ? formatPlacement(state) : '',
    type.weapon && name ? getWeaponLabel(state) : '',
    type.result || type.live ? describeScoring(state) : '',
    type.live ? state.ammo : '',
    type.shotCount && state.shotCount !== '' ? `${getShotsFired(state, 0)} Schuss` : '',
    sensor ? getSensorName(state) : '',
    state.location
  ].map(v => String(v || '').trim()).filter(Boolean).join('  •  ');
  const metaLines = meta ? wrapText(meta, innerW, measureWith(FONT.meta)).slice(0, 2) : [];

  const titleTop = boxY + 78;
  const metaTop = titleTop + titleLines.length * LINE.title + 6;
  const dividerY = metaTop + metaLines.length * LINE.meta + 18;
  const bodyTop = dividerY + 56;
  const linesFrom = (top) => Math.floor((BOTTOM - PAD + 20 - top) / LINE.body) + 1;

  // DryFire mit MantisX: Durchgänge zuerst (zu viele: letzte Zeile „+ N weitere“), die Notiz darunter
  const runs = sensor ? summarizeSensor(state).runs : [];
  const maxRuns = linesFrom(bodyTop);
  const runRows = runs.length > maxRuns ? runs.slice(0, maxRuns - 1) : runs;
  const moreRuns = runs.length - runRows.length;
  const usedLines = runRows.length + (moreRuns ? 1 : 0);
  const notesTop = usedLines ? bodyTop + (usedLines + 0.5) * LINE.body : bodyTop;

  const maxBody = usedLines ? Math.max(0, linesFrom(notesTop)) : Math.max(1, linesFrom(bodyTop));
  let bodyLines = wrapText(state.competitionReport, innerW, measureWith(FONT.body));
  const fullBody = bodyLines.length;
  if (bodyLines.length > maxBody) {
    bodyLines = bodyLines.slice(0, maxBody);
    if (maxBody) bodyLines[maxBody - 1] = fitText(`${bodyLines[maxBody - 1]} …`, innerW, measureWith(FONT.body));
  }
  return {
    boxY, boxH: BOTTOM - boxY, titleLines, metaLines, bodyLines, titleTop, metaTop, dividerY, bodyTop,
    truncated: maxBody ? bodyLines.length === maxBody : fullBody > 0,
    runRows, moreRuns, notesTop
  };
}

export function renderActivityCardTo(c, state) {
  const type = getSessionTypeConfig(state);
  c.clearRect(0, 0, W, H);
  drawBackground(c, W, H);
  drawTargetWatermark(c, state);
  drawHeader(c, state);
  if (type.result) drawAwardBox(c, state, 192);
  else if (hasSensor(state)) drawSensorBox(c, state, 192);

  const layout = layoutActivityCard(c, state);
  drawPanel(c, layout.boxY, layout.boxH, layout.runRows.length ? 'DURCHGÄNGE' : 'NOTIZ');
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

  layout.runRows.forEach((run, i) => drawSensorRun(c, run, x + PAD, layout.bodyTop + i * LINE.body, x + BOX_W - PAD));
  c.font = FONT.body;
  if (layout.moreRuns) {
    c.fillStyle = '#8E9299';
    c.fillText(`+ ${layout.moreRuns} weitere ${layout.moreRuns === 1 ? 'Durchgang' : 'Durchgänge'}`, x + PAD, layout.bodyTop + layout.runRows.length * LINE.body);
  }
  if (layout.bodyLines.length) {
    c.fillStyle = '#E3E7EC';
    layout.bodyLines.forEach((line, i) => c.fillText(line, x + PAD, layout.notesTop + i * LINE.body));
  } else if (!layout.runRows.length) {
    c.fillStyle = '#8E9299';
    c.fillText('Keine Notiz eingetragen.', x + PAD, layout.bodyTop);
  }
  c.restore();
  return computeStatistics(state);
}

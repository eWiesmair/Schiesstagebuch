// Grafik für Einträge ohne Schussdaten (DryFire, Weiterbildung, Siegerehrung):
// gleicher Kopf, bei Siegerehrung und Bewerb ohne Ablauf Platzierung & Gesamtergebnis, bei DryFire mit MantisX die Kennzahlen,
// darunter Name, Eckdaten, Durchgänge (DryFire mit MantisX) und Notiz.
import { formatPlacement, getCompetitionName } from '../competition.js';
import { summarizeLaserShots } from '../laser.js';
import { getShotsFired, getWeaponLabel } from '../model.js';
import { describeScoring } from '../scoring.js';
import { formatSensorRunTime, formatSensorScore, getSensorName, hasSensor, summarizeSensor } from '../sensor.js';
import { getSessionTypeConfig } from '../sessionType.js';
import { computeStatistics } from '../stats.js';
import { drawFrame } from './frame.js';
import { roundedRectPath } from './shapes.js';
import { COLOR, FONT, PAGE } from './style.js';
import { drawAwardBox, drawSensorBox } from './summary.js';
import { fitText, measureWith, wrapText } from './text.js';
import { BODY_LINE, TEXT, drawBodyLines, drawTextBox, joinMeta, layoutTextBox, linesThatFit } from './textBox.js';

const BOTTOM = PAGE.height - PAGE.bottom;

// Spalten der Durchgänge (rechte Kanten bzw. Balken), relativ zum linken Textrand
const RUN_COL = { nameW: 760, shotsR: 960, scoreR: 1100, barX: 1125, barW: 280 };

// Ein Durchgang als Tabellenzeile: Übung | Schuss | Score + Balken | Zeit
function drawSensorRun(c, run, x, y, right) {
  c.save();
  c.font = FONT.body;
  c.textAlign = 'left';
  c.fillStyle = COLOR.text;
  c.fillText(fitText(String(run.drill || '').trim() || 'Durchgang', RUN_COL.nameW, measureWith(c, FONT.body)), x, y);
  c.textAlign = 'right';
  const dash = (text, xr) => {
    c.fillStyle = text ? COLOR.text : '#6B7280';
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
    grad.addColorStop(1, COLOR.highlight);
    c.fillStyle = grad;
    c.fill();
  }
  c.restore();
}

/**
 * Aufteilung des Textkastens: Titel (Name), Eckdaten, Durchgänge und Notiz.
 * Zu viele Durchgänge: letzte Zeile „+ N weitere“; die Notiz wird auf den restlichen Platz gekürzt („…“).
 */
export function layoutActivityCard(c, state) {
  const type = getSessionTypeConfig(state);
  const sensor = hasSensor(state);
  const name = getCompetitionName(state);
  const box = layoutTextBox(c, {
    boxY: type.result || sensor ? PAGE.boxY : PAGE.statsY,
    title: (name || type.label).toUpperCase(),
    titleMax: 2,
    // Training/Bewerb ohne Ablauf (live): zusätzlich Wertung und Munition (Platz steht beim Bewerb im Kasten „Ergebnis“)
    meta: joinMeta([
      type.live && !type.result ? formatPlacement(state) : '',
      type.weapon && name ? getWeaponLabel(state) : '',
      type.result || type.live ? describeScoring(state) : '',
      type.live ? state.ammo : '',
      type.shotCount && state.shotCount !== '' ? `${getShotsFired(state, 0)} Schuss` : '',
      sensor ? getSensorName(state) : '',
      state.location
    ])
  });

  const runs = sensor ? summarizeSensor(state).runs : [];
  const maxRuns = linesThatFit(box.bodyTop, BOTTOM);
  const runRows = runs.length > maxRuns ? runs.slice(0, maxRuns - 1) : runs;
  const moreRuns = runs.length - runRows.length;
  const usedLines = runRows.length + (moreRuns ? 1 : 0);
  const notesTop = usedLines ? box.bodyTop + (usedLines + 0.5) * BODY_LINE : box.bodyTop;

  const maxNotes = Math.max(usedLines ? 0 : 1, linesThatFit(notesTop, BOTTOM));
  const measure = measureWith(c, FONT.body);
  const allLines = wrapText(state.competitionReport, TEXT.width, measure);
  const bodyLines = allLines.slice(0, maxNotes);
  if (maxNotes && allLines.length > maxNotes) bodyLines[maxNotes - 1] = fitText(`${bodyLines[maxNotes - 1]} …`, TEXT.width, measure);
  return { ...box, boxH: BOTTOM - box.boxY, bodyLines, runRows, moreRuns, notesTop };
}

export function renderActivityCardTo(c, state) {
  drawFrame(c, state);
  if (getSessionTypeConfig(state).result) drawAwardBox(c, state);
  else if (hasSensor(state)) drawSensorBox(c, state);

  const layout = layoutActivityCard(c, state);
  const { runRows, moreRuns, bodyLines, bodyTop } = layout;
  drawTextBox(c, layout, layout.boxH, runRows.length ? 'DURCHGÄNGE' : 'NOTIZ', () => {
    runRows.forEach((run, i) => drawSensorRun(c, run, TEXT.left, bodyTop + i * BODY_LINE, TEXT.right));
    if (moreRuns) drawBodyLines(c, [`+ ${moreRuns} weitere ${moreRuns === 1 ? 'Durchgang' : 'Durchgänge'}`], bodyTop + runRows.length * BODY_LINE, COLOR.muted);
    if (bodyLines.length) drawBodyLines(c, bodyLines, layout.notesTop);
    else if (!runRows.length) drawBodyLines(c, ['Keine Notiz eingetragen.'], bodyTop, COLOR.muted);
  });
  return computeStatistics(state);
}

// Kennzahlen-Zeile unter dem Kopf: Spalten je Wertungsart als Liste ({ value, suffix, color, label, labelColor }),
// gezeichnet nebeneinander in einem Kasten mit Reiter.
import { awardResultUnit, formatMatchPercent, getAwardResultParts, getPlacementColor, getPlacementParts, isCompetition } from '../competition.js';
import { formatGermanDecimal, formatHitFactor, formatSeconds } from '../format.js';
import { getScoreUnit, getXLabel, isGroup } from '../scoring.js';
import { formatSensorScore, getSensorKpis, getSensorName, hasSensor, isDryfire, summarizeSensor } from '../sensor.js';
import { formatAvgSpread, formatSpread, formatSpreadMoa } from '../spread.js';
import { getStages, hasTargets } from '../stages.js';
import { COLOR, PAGE, drawPanel, drawValue } from './style.js';

// Zähl- und Durchschnittswerte: graue Beschriftung
const grey = (column) => ({ ...column, labelColor: COLOR.labelGrey });

const placementColumn = (placement, state) => {
  const percent = formatMatchPercent(state); // IPSC-Bewerb
  return {
    value: placement.rank, suffix: placement.of, color: getPlacementColor(placement.rankNumber), label: percent ? `PLATZ  •  ${percent}` : 'PLATZIERUNG'
  };
};

// IPSC: Schusszahl, wenn sie nicht aus dem Bild darunter hervorgeht (mehrere Stages, ohne Ziele, Nachschüsse), Strafen, Zeit und Hit Factor.
// Ohne Treffer und Strafen entfallen Punkte und Strafen (nur Schuss und Zeit erfasst).
function ipscColumns(stats, state, points) {
  const stages = getStages(state);
  const grid = stages.length === 1 && hasTargets(stages[0]);
  const extraShots = stages[0].shots > 0 && stages[0].shots !== stats.scoredShots;
  const shots = !grid || extraShots ? [grey({ value: String(stats.totalShots), label: 'SCHÜSSE' })] : [];
  const scored = grid || stats.stages.some(st => st.scored);
  const [penalties, ...rest] = penaltyColumns(stats);
  return scored ? [points, ...shots, penalties, ...rest] : [...shots, ...rest];
}

function penaltyColumns(stats) {
  const penalties = [
    stats.misses ? `${stats.misses} M` : '', stats.noShoots ? `${stats.noShoots} NS` : '', stats.procedurals ? `${stats.procedurals} VF` : ''
  ].filter(Boolean).join(' • ');
  return [
    grey({
      value: stats.penalties ? `−${stats.penalties}` : '0',
      color: stats.penalties ? COLOR.penalty : COLOR.white,
      label: penalties ? `STRAFEN  •  ${penalties}` : 'STRAFEN'
    }),
    grey({ value: stats.time ? formatSeconds(stats.time) : '–', suffix: stats.time ? ' s' : '', label: 'ZEIT' }),
    { value: formatHitFactor(stats.hitFactor), color: stats.hitFactor ? COLOR.highlight : COLOR.white, label: 'HIT FACTOR' }
  ];
}

// Fallscheiben: Scheiben, Fehler und Trefferquote
function platesColumns(stats) {
  const any = stats.totalShots > 0;
  return [
    grey({ value: String(stats.totalShots), label: 'SCHEIBEN GESAMT' }),
    grey({ value: String(stats.misses), color: stats.misses ? COLOR.penalty : COLOR.white, label: 'FEHLER' }),
    {
      value: any ? String(Math.round(stats.performancePct)) : '–', suffix: any ? ' %' : '',
      color: any ? COLOR.highlight : COLOR.white, label: 'TREFFERQUOTE'
    }
  ];
}

// Streuung: Ø Streukreis und beste Runde (dazu der Winkel, wenn die Distanz bekannt ist), Schusszahl
function spreadColumns(stats, state) {
  const label = (text, mm) => [text, formatSpreadMoa(state, mm)].filter(Boolean).join('  •  ');
  return [
    { value: formatAvgSpread(stats) || '–', color: COLOR.score, label: label('STREUKREIS', stats.avgSpread) },
    grey({ value: formatSpread(stats.bestSpread), label: label('BESTE RUNDE', stats.bestSpread) }),
    grey({ value: String(stats.totalShots), label: 'SCHÜSSE GESAMT' })
  ];
}

// Ringe/Punkte: Schusszahl und Durchschnitte
const ringColumns = (stats, unit) => [
  grey({ value: String(stats.totalShots), label: 'SCHÜSSE GESAMT' }),
  grey({ value: formatGermanDecimal(stats.avgPerSeriesExact), label: `Ø ${unit.canvasLong} / SERIE` }),
  grey({ value: formatGermanDecimal(stats.avgPerShotExact), label: `Ø ${unit.canvasLong} / SCHUSS` })
];

/** Einträge mit Ablauf: Gesamtergebnis, drei Werte je Wertungsart, dazu Platzierung und Ø Score (wenn vorhanden). */
export function getSummaryColumns(stats, state) {
  const mode = state.scoringMode;
  const unit = getScoreUnit(state);
  const withX = mode !== 'ipsc' && state.showXCount && stats.xCount > 0;
  const columns = [{
    value: String(stats.totalScore), suffix: ` / ${stats.maxTotal}`, color: COLOR.score,
    label: withX ? `${unit.canvasTotal}  •  ${stats.xCount}× ${getXLabel(state).short.toUpperCase()}` : unit.canvasTotal
  }];
  if (mode === 'ipsc') columns.push(...ipscColumns(stats, state, columns.pop()));
  else if (mode === 'plates') columns.push(...platesColumns(stats));
  else if (isGroup(state)) columns.splice(0, 1, ...spreadColumns(stats, state));
  else columns.push(...ringColumns(stats, unit));

  const placement = getPlacementParts(state);
  if (placement) columns.push(placementColumn(placement, state));
  else if (formatMatchPercent(state)) columns.push({ value: formatMatchPercent(state).replace(' %', ''), suffix: ' %', label: 'MATCH-PROZENT' });
  const score = hasSensor(state) ? summarizeSensor(state).avgScore : null;
  if (score !== null) {
    columns.push({ value: formatSensorScore(score), color: COLOR.highlight, label: `${getSensorName(state).toUpperCase()} Ø SCORE` });
  }
  return columns;
}

/** Siegerehrung, Bewerb ohne Ablauf: Platzierung und Gesamtergebnis (Punkte bzw. Hit Factor). */
export function getAwardColumns(state) {
  const placement = getPlacementParts(state);
  const result = getAwardResultParts(state);
  const unit = awardResultUnit(state).toUpperCase();
  return [
    placement ? placementColumn(placement) : { value: '–', label: 'PLATZIERUNG' },
    {
      value: result ? result.value : '–',
      suffix: result && result.max ? ` / ${result.max}` : '',
      color: result ? COLOR.highlight : COLOR.white,
      label: state.scoringMode === 'ipsc' ? unit : isGroup(state) ? 'STREUKREIS IN MM' : `GESAMT${unit}`
    }
  ];
}

/** MantisX, Laser Academy (DryFire, Training ohne Ablauf): Ø Score bzw. Ø Ring, Schuss, Zeit, Durchgänge. */
export function getSensorColumns(state) {
  return getSensorKpis(summarizeSensor(state)).map((k, i) => ({
    value: k.value,
    color: i === 0 && k.value !== '–' ? COLOR.highlight : COLOR.white,
    label: k.label.toUpperCase()
  }));
}

function drawStatsBox(c, label, columns) {
  const { x, w, statsY: y, statsH: h } = PAGE;
  drawPanel(c, { x, y, w, h, label });
  const colW = w / columns.length;
  columns.forEach((column, i) => drawValue(c, x + colW * (i + 0.5), y + 122, y + 168, column));
}

export const drawSummaryBox = (c, stats, state) => drawStatsBox(c, 'GESAMTSTATISTIK', getSummaryColumns(stats, state));
export const drawAwardBox = (c, state) => drawStatsBox(c, isCompetition(state) ? 'ERGEBNIS' : 'GESAMTWERTUNG', getAwardColumns(state));
export const drawSensorBox = (c, state) => drawStatsBox(c, isDryfire(state) ? 'ERGEBNIS' : getSensorName(state).toUpperCase(), getSensorColumns(state));

// Wertung und Statistik eines Eintrags (Ringe mit frei wählbarem Höchstwert / IPSC mit Strafen & Hit Factor / Fallscheiben / Streuung).
import { DEFAULT_RING_MAX, IPSC_NOT_SCORED, IPSC_PENALTY_POINTS, IPSC_POINTS, IPSC_SORT_WEIGHT, PLATE_MISS, PLATE_POINTS } from './constants.js';
import { getManualHitFactor } from './competition.js';
import { getRingMax } from './scoring.js';
import { computeSpreadStats } from './spread.js';
import { getStages, getStageShots, isShotCountKnown, stageView } from './stages.js';
import { roundTo } from './util.js';

export function getShotValueForMode(token, mode, ipscFactor, ringMax = DEFAULT_RING_MAX) {
  if (!token) return null;
  if (mode === 'ipsc') {
    const table = IPSC_POINTS[ipscFactor] || IPSC_POINTS.minor;
    return token in table ? table[token] : null;
  }
  if (mode === 'plates') return token in PLATE_POINTS ? PLATE_POINTS[token] : null;
  if (mode === 'group') return null; // Streuung: keine Punkte
  if (token === 'X') return ringMax;
  if (!/^\d+$/.test(token)) return null;
  const num = Number(token);
  return num <= ringMax ? num : null;
}

function ringSortWeight(token) {
  if (token === 'X') return Number.MAX_SAFE_INTEGER;
  if (token === IPSC_NOT_SCORED) return 0.5; // hinter 0, vor leeren Feldern
  if (/^\d+$/.test(token)) return Number(token) + 1;
  return 0;
}

export function getDisplayRow(row, targetState) {
  if (!targetState.sortRoundHitsDesc || targetState.scoringMode === 'group') return [...row];
  const weight = targetState.scoringMode === 'ipsc' || targetState.scoringMode === 'plates'
    ? (t) => IPSC_SORT_WEIGHT[t] || 0
    : ringSortWeight;
  return [...row].sort((a, b) => weight(b) - weight(a));
}

// Ein Raster auswerten: Summen je Zeile und gesamt. IPSC: das Raster einer Stage (stageView)
function computeRounds(targetState) {
  const { rounds } = targetState;
  const mode = targetState.scoringMode || 'rings';
  const factor = targetState.ipscFactor || 'minor';
  const ringMax = getRingMax(targetState);
  const maxPerShot = mode === 'ipsc' ? 5 : (mode === 'plates' ? 1 : ringMax);
  // Nicht gewertete Felder (N/A bei IPSC-Papier und Zielscheiben) zählen nicht zum Maximum
  const shotSlots = rounds.reduce((acc, row) => acc + row.filter(t => !(mode !== 'plates' && t === IPSC_NOT_SCORED)).length, 0);

  let hitPoints = 0; // Summe der Trefferwerte (vor Strafen)
  let totalShots = 0;
  let xCount = 0;
  let activeRoundsCount = 0;

  const roundStats = rounds.map(row => {
    let sum = 0;
    let count = 0;
    for (const token of row) {
      const val = getShotValueForMode(token, mode, factor, ringMax);
      if (val !== null) {
        sum += val;
        count += 1;
        if (token === 'X') xCount += 1;
      }
    }
    if (count > 0) activeRoundsCount += 1;
    hitPoints += sum;
    totalShots += count;
    return { sum, count, isAboveAvg: false };
  });
  const average = activeRoundsCount > 0 ? hitPoints / activeRoundsCount : 0;
  roundStats.forEach(rs => { rs.isAboveAvg = rs.count > 0 && rs.sum > average; });

  return {
    maxTotal: shotSlots * maxPerShot, maxPerShot, hitPoints, scoredShots: totalShots, xCount, activeRoundsCount, roundStats,
    misses: rounds.reduce((acc, row) => acc + row.filter(t => t === (mode === 'plates' ? PLATE_MISS : 'M')).length, 0)
  };
}

const NO_IPSC = { noShoots: 0, procedurals: 0, penalties: 0, time: null, hitFactor: null, hitFactorManual: false, stages: [] };

/**
 * Eine Stage: Strafen je M, No-Shoot und Verfahrensfehler −10, Punkte nicht unter 0, Hit Factor = Punkte / Zeit; ein von Hand
 * eingetragener Hit Factor geht vor. Ohne Treffer und Strafen gibt es keine Punkte (scored: false) und keinen berechneten Hit Factor.
 */
export function computeStageStatistics(state, stage) {
  const base = computeRounds(stageView(state, stage));
  const noShoots = Number(stage.noShoots) || 0;
  const procedurals = Number(stage.procedurals) || 0;
  const penalties = (base.misses + noShoots + procedurals) * IPSC_PENALTY_POINTS;
  const totalScore = Math.max(0, base.hitPoints - penalties);
  const scored = base.scoredShots > 0 || penalties > 0;
  const time = Number(stage.time) > 0 ? Number(stage.time) : null;
  const hitFactorManual = stage.hitFactor !== '' && stage.hitFactor !== undefined;
  const hitFactor = hitFactorManual ? Number(stage.hitFactor) : (scored && time ? totalScore / time : null);
  return { ...base, noShoots, procedurals, penalties, totalScore, scored, time, hitFactor, hitFactorManual, totalShots: getStageShots(stage), shotsKnown: isShotCountKnown(stage) };
}

const sumOf = (list, key) => list.reduce((acc, st) => acc + st[key], 0);

/**
 * Hit Factor des Eintrags: von Hand (Bewerb), bei einer Stage deren Hit Factor, sonst alle Punkte ÷ alle Zeiten der Stages mit
 * Hit Factor und Zeit (bei einem Hit Factor von Hand zählen Hit Factor × Zeit als Punkte).
 */
function combineHitFactor(state, stages) {
  const manual = getManualHitFactor(state);
  if (manual !== null) return { hitFactor: manual, hitFactorManual: true };
  if (stages.length === 1) return { hitFactor: stages[0].hitFactor, hitFactorManual: stages[0].hitFactorManual };
  const timed = stages.filter(st => st.hitFactor !== null && st.time);
  const seconds = sumOf(timed, 'time');
  return { hitFactor: seconds ? timed.reduce((acc, st) => acc + st.hitFactor * st.time, 0) / seconds : null, hitFactorManual: false };
}

// IPSC: Summen über alle Stages. maxTotal bei mehreren Stages nur aus denen mit Treffern oder Strafen
function computeStages(state) {
  const stages = getStages(state).map(stage => computeStageStatistics(state, stage));
  const counted = stages.length === 1 ? stages : stages.filter(st => st.scored);
  const times = stages.filter(st => st.time);
  return {
    maxPerShot: stages[0].maxPerShot,
    maxTotal: sumOf(counted, 'maxTotal'),
    ...Object.fromEntries(['hitPoints', 'scoredShots', 'xCount', 'activeRoundsCount', 'misses', 'noShoots', 'procedurals', 'penalties', 'totalScore', 'totalShots']
      .map(key => [key, sumOf(stages, key)])),
    time: times.length ? roundTo(sumOf(times, 'time'), 2) : null,
    ...combineHitFactor(state, stages),
    roundStats: stages.flatMap(st => st.roundStats),
    stages
  };
}

/**
 * Kennzahlen eines Eintrags. totalShots = abgegebene Schüsse (IPSC: je Stage eingetragene Zahl, sonst laut Zielen),
 * scoredShots = davon mit eingetragenem Treffer; Durchschnitte und Leistung rechnen mit scoredShots. stages: je Stage die Kennzahlen (nur IPSC).
 * Streuung: avgSpread, bestSpread, avgRadius (mm oder null) statt Punkten (core/spread.js).
 */
export function computeStatistics(targetState) {
  let st;
  if (targetState.scoringMode === 'ipsc') st = computeStages(targetState);
  else if (targetState.scoringMode === 'group') {
    const base = computeSpreadStats(targetState);
    st = { ...NO_IPSC, ...base, totalScore: 0, totalShots: base.scoredShots };
  }
  else {
    const base = computeRounds(targetState);
    // Fallscheiben: Fehler zählen nur (kein Abzug)
    st = { ...base, ...NO_IPSC, misses: targetState.scoringMode === 'plates' ? base.misses : 0, totalScore: base.hitPoints, totalShots: base.scoredShots };
  }
  return {
    ...st,
    // Leistung in % vom Höchstwert je gewertetem Schuss – vergleichbar über alle Abläufe (IPSC: nach Strafen)
    performancePct: st.scoredShots > 0 && st.maxPerShot > 0 ? (st.totalScore / (st.scoredShots * st.maxPerShot)) * 100 : 0,
    avgPerSeriesExact: st.activeRoundsCount > 0 ? st.hitPoints / st.activeRoundsCount : 0,
    avgPerShotExact: st.scoredShots > 0 ? st.hitPoints / st.scoredShots : 0
  };
}

// Wertung und Statistik einer Aktivität (Ringe mit frei wählbarem Höchstwert / IPSC mit Strafen & Hit Factor).
import { DEFAULT_RING_MAX, IPSC_NOT_SCORED, IPSC_PENALTY_POINTS, IPSC_POINTS, IPSC_SORT_WEIGHT, PLATE_MISS, PLATE_POINTS } from './constants.js';
import { getManualHitFactor } from './competition.js';
import { getRingMax } from './scoring.js';

export function getCurrentRounds(targetState) {
  return targetState.rounds;
}

export function getShotValueForMode(token, mode, ipscFactor, ringMax = DEFAULT_RING_MAX) {
  if (!token) return null;
  if (mode === 'ipsc') {
    const table = IPSC_POINTS[ipscFactor] || IPSC_POINTS.minor;
    return token in table ? table[token] : null;
  }
  if (mode === 'plates') return token in PLATE_POINTS ? PLATE_POINTS[token] : null;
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
  if (!targetState.sortRoundHitsDesc) return [...row];
  const weight = targetState.scoringMode === 'ipsc' || targetState.scoringMode === 'plates'
    ? (t) => IPSC_SORT_WEIGHT[t] || 0
    : ringSortWeight;
  return [...row].sort((a, b) => weight(b) - weight(a));
}

export function computeStatistics(targetState) {
  const rounds = getCurrentRounds(targetState);
  const mode = targetState.scoringMode || 'rings';
  const factor = targetState.ipscFactor || 'minor';
  const ringMax = getRingMax(targetState);
  const maxPerShot = mode === 'ipsc' ? 5 : (mode === 'plates' ? 1 : ringMax);
  // Nicht gewertete Felder (N/A bei IPSC-Papier und Zielscheiben) zählen nicht zum Maximum
  const shotSlots = rounds.reduce((acc, row) => acc + row.filter(t => !(mode !== 'plates' && t === IPSC_NOT_SCORED)).length, 0);
  const maxTotal = shotSlots * maxPerShot;

  let totalScore = 0;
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
    totalScore += sum;
    totalShots += count;
    return { sum, count, isAboveAvg: false };
  });

  const hitPoints = totalScore; // Summe der Trefferwerte (vor Strafen)
  const avgPerSeriesExact = activeRoundsCount > 0 ? hitPoints / activeRoundsCount : 0;
  const avgPerShotExact = totalShots > 0 ? hitPoints / totalShots : 0;

  // IPSC: Strafen (je M, No-Shoot, Verfahrensfehler -10), Punkte nicht unter 0, Hit Factor = Punkte / Zeit
  // (Bewerb: ein von Hand eingetragener Hit Factor geht der Berechnung vor)
  let misses = 0, noShoots = 0, procedurals = 0, penalties = 0, time = null, hitFactor = null, hitFactorManual = false;
  // Fallscheiben: Fehler zählen nur (kein Abzug)
  if (mode === 'plates') misses = rounds.reduce((acc, row) => acc + row.filter(t => t === PLATE_MISS).length, 0);
  if (mode === 'ipsc') {
    misses = rounds.reduce((acc, row) => acc + row.filter(t => t === 'M').length, 0);
    noShoots = Number(targetState.ipscNoShoots) || 0;
    procedurals = Number(targetState.ipscProcedurals) || 0;
    penalties = (misses + noShoots + procedurals) * IPSC_PENALTY_POINTS;
    totalScore = Math.max(0, hitPoints - penalties);
    time = Number(targetState.ipscTime) > 0 ? Number(targetState.ipscTime) : null;
    hitFactor = time ? totalScore / time : null;
    const manual = getManualHitFactor(targetState);
    if (manual !== null) { hitFactor = manual; hitFactorManual = true; }
  }

  roundStats.forEach(rs => {
    rs.isAboveAvg = rs.count > 0 && activeRoundsCount > 0 && rs.sum > avgPerSeriesExact;
  });

  return {
    totalScore,
    maxTotal,
    maxPerShot,
    // Leistung in % vom Höchstwert je abgegebenem Schuss – vergleichbar über alle Abläufe (IPSC: nach Strafen)
    performancePct: totalShots > 0 ? (totalScore / (totalShots * maxPerShot)) * 100 : 0,
    hitPoints,
    misses,
    noShoots,
    procedurals,
    penalties,
    time,
    hitFactor,
    hitFactorManual,
    totalShots,
    xCount,
    activeRoundsCount,
    avgPerSeriesExact,
    avgPerShotExact,
    roundStats
  };
}

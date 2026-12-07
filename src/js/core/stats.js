// Wertung und Statistik eines Trainings (Ringe mit frei wählbarem Höchstwert / IPSC Minor & Major).
import { DEFAULT_RING_MAX, IPSC_POINTS, IPSC_SORT_WEIGHT } from './constants.js';
import { getRingMax } from './scoring.js';

export function getCurrentRounds(targetState) {
  return targetState.scoringMode === 'ipsc' ? targetState.ipscRounds : targetState.ringRounds;
}

export function getShotValueForMode(token, mode, ipscFactor, ringMax = DEFAULT_RING_MAX) {
  if (!token) return null;
  if (mode === 'ipsc') {
    const table = IPSC_POINTS[ipscFactor] || IPSC_POINTS.minor;
    return token in table ? table[token] : null;
  }
  if (token === 'X') return ringMax;
  if (!/^\d+$/.test(token)) return null;
  const num = Number(token);
  return num <= ringMax ? num : null;
}

function ringSortWeight(token) {
  if (token === 'X') return Number.MAX_SAFE_INTEGER;
  if (/^\d+$/.test(token)) return Number(token) + 1;
  return 0;
}

export function getDisplayRow(row, targetState) {
  if (!targetState.sortRoundHitsDesc) return [...row];
  const weight = targetState.scoringMode === 'ipsc'
    ? (t) => IPSC_SORT_WEIGHT[t] || 0
    : ringSortWeight;
  return [...row].sort((a, b) => weight(b) - weight(a));
}

export function computeStatistics(targetState) {
  const rounds = getCurrentRounds(targetState);
  const mode = targetState.scoringMode || 'rings';
  const factor = targetState.ipscFactor || 'minor';
  const ringMax = getRingMax(targetState);
  const maxPerShot = mode === 'ipsc' ? 5 : ringMax;
  const shotSlots = rounds.reduce((acc, row) => acc + row.length, 0);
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

  const avgPerSeriesExact = activeRoundsCount > 0 ? totalScore / activeRoundsCount : 0;
  const avgPerShotExact = totalShots > 0 ? totalScore / totalShots : 0;

  roundStats.forEach(rs => {
    rs.isAboveAvg = rs.count > 0 && activeRoundsCount > 0 && rs.sum > avgPerSeriesExact;
  });

  return {
    totalScore,
    maxTotal,
    maxPerShot,
    // Leistung in % vom Höchstwert je abgegebenem Schuss – vergleichbar über alle Abläufe
    performancePct: totalShots > 0 ? (totalScore / (totalShots * maxPerShot)) * 100 : 0,
    totalShots,
    xCount,
    activeRoundsCount,
    avgPerSeriesExact,
    avgPerShotExact,
    roundStats
  };
}

// Wertung und Statistik eines Trainings (Ringe / IPSC Minor & Major).
import { IPSC_POINTS, IPSC_SORT_WEIGHT, RING_SORT_WEIGHT, ROUNDS_COUNT, SHOTS_PER_ROUND } from './constants.js';

export function getCurrentRounds(targetState) {
  return targetState.scoringMode === 'ipsc' ? targetState.ipscRounds : targetState.ringRounds;
}

export function getShotValueForMode(token, mode, ipscFactor) {
  if (!token) return null;
  if (mode === 'ipsc') {
    const table = IPSC_POINTS[ipscFactor] || IPSC_POINTS.minor;
    return token in table ? table[token] : null;
  }
  if (token === 'X') return 10;
  const num = Number(token);
  return Number.isFinite(num) && num >= 0 && num <= 10 ? num : null;
}

export function getDisplayRow(row, targetState) {
  if (!targetState.sortRoundHitsDesc) return [...row];
  const weights = targetState.scoringMode === 'ipsc' ? IPSC_SORT_WEIGHT : RING_SORT_WEIGHT;
  return [...row].sort((a, b) => (weights[b] || 0) - (weights[a] || 0));
}

export function computeStatistics(targetState) {
  const rounds = getCurrentRounds(targetState);
  const mode = targetState.scoringMode || 'rings';
  const factor = targetState.ipscFactor || 'minor';
  const maxPerShot = mode === 'ipsc' ? 5 : 10;
  const maxTotal = ROUNDS_COUNT * SHOTS_PER_ROUND * maxPerShot;

  let totalScore = 0;
  let totalShots = 0;
  let xCount = 0;
  let activeRoundsCount = 0;

  const roundStats = rounds.map(row => {
    let sum = 0;
    let count = 0;
    for (const token of row) {
      const val = getShotValueForMode(token, mode, factor);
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
    totalShots,
    xCount,
    activeRoundsCount,
    avgPerSeriesExact,
    avgPerShotExact,
    roundStats
  };
}

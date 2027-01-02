// Wertungsart „Streuung“ (Nutzer 2027-01-02, E1–E4 A): Ergebnis ist der Streukreis je Runde – größter Abstand zweier Treffer von Mitte zu
// Mitte, ab 2 Treffern mit Lage –, für den Eintrag der Durchschnitt aller Runden, dazu die beste (kleinste). Millimeter zuerst, MOA und
// mrad dazu, wenn die Distanz lesbar ist. Ein Fehlschuss zählt als Schuss, aber nicht im Streukreis.
import { formatFixed } from './format.js';
import { computeGroupCenter, computeGroupStats, missText, MISS_TOKEN, MOA_PER_MRAD, normalizeShotPlots, parseDistance } from './shotPlot.js';
import { roundTo } from './util.js';

const MIN_SPREAD_SHOTS = 2;
const roundOrNull = (v) => (v === null ? null : roundTo(v, 1));
const average = (list) => roundOrNull(list.length ? list.reduce((a, v) => a + v, 0) / list.length : null);

/**
 * Kennzahlen eines Eintrags mit Streuung (für core/stats.js). roundStats: je Runde { sum: 0, count (Schüsse samt Fehlschüssen), misses,
 * spread (mm, null unter 2 Treffern), isAboveAvg: besser = kleiner als der Durchschnitt }; avgSpread, bestSpread, avgRadius (wie in der Analyse)
 * (mm oder null). Punkte gibt es keine: Summen und Höchstwert sind 0.
 */
export function computeSpreadStats(state) {
  const plots = normalizeShotPlots(state.shotPlots, state.rounds);
  const roundStats = state.rounds.map((row, r) => {
    const group = computeGroupStats(plots.filter(p => p.r === r));
    const measured = Boolean(group) && group.count >= MIN_SPREAD_SHOTS;
    return {
      sum: 0, count: row.filter(Boolean).length, misses: row.filter(t => t === MISS_TOKEN).length,
      spread: measured ? group.spread : null, isAboveAvg: false
    };
  });
  const measured = roundStats.filter(rs => rs.spread !== null);
  const avgSpread = average(measured.map(rs => rs.spread));
  measured.forEach(rs => { rs.isAboveAvg = rs.spread < avgSpread; });
  const shots = roundStats.reduce((a, rs) => a + rs.count, 0);
  return {
    maxTotal: 0, maxPerShot: 0, hitPoints: 0, xCount: 0, scoredShots: shots, roundStats,
    activeRoundsCount: roundStats.filter(rs => rs.count > 0).length,
    misses: roundStats.reduce((a, rs) => a + rs.misses, 0),
    avgSpread, bestSpread: measured.length ? Math.min(...measured.map(rs => rs.spread)) : null,
    avgRadius: roundOrNull(averageRadius(measureRounds(state)))
  };
}

/**
 * Runden ab 2 Treffern für die Analyse (Nutzer 2027-01-02, E5 A): [{ r, hits, radius, spread }] – radius: mittlerer Abstand zum Treffpunkt
 * der Runde in mm. Wenige Schuss liegen ihrem eigenen Treffpunkt zu nah; der Faktor √(n/(n−1)) rechnet das heraus, damit Runden mit
 * 3 und mit 10 Schuss vergleichbar sind. Ungerundet, spread = Streukreis wie im Eintrag.
 */
export function measureRounds(session) {
  const plots = normalizeShotPlots(session.shotPlots, session.rounds);
  return (session.rounds || []).flatMap((_, r) => {
    const points = plots.filter(p => p.r === r);
    const n = points.length;
    if (n < MIN_SPREAD_SHOTS) return [];
    return [{ r, hits: n, radius: computeGroupCenter(points).meanRadius * Math.sqrt(n / (n - 1)), spread: computeGroupStats(points).spread }];
  });
}

/** Mittlerer Abstand über mehrere Runden (measureRounds), nach Treffern gewichtet; null ohne Runde */
export function averageRadius(rounds) {
  const hits = rounds.reduce((a, r) => a + r.hits, 0);
  return hits ? rounds.reduce((a, r) => a + r.radius * r.hits, 0) / hits : null;
}

/** „17 mm“, ohne Streukreis „–“ */
export const formatSpread = (mm) => (Number.isFinite(mm) ? `${Math.round(mm)} mm` : '–');

/** „Ø 15 mm“ aus Kennzahlen (computeStatistics bzw. gespeicherte summary), ohne Streukreis '' */
export const formatAvgSpread = (stats) => (Number.isFinite(stats.avgSpread) ? `Ø ${formatSpread(stats.avgSpread)}` : '');

/** Winkel zu einer Länge bei der Distanz des Eintrags: { moa: „0,5“, mrad: „0,15“ } oder null (ohne lesbare Distanz bzw. ohne Wert) */
export function spreadAngles(state, mm) {
  const dist = parseDistance(state && state.distance);
  if (!dist || !Number.isFinite(mm)) return null;
  const mrad = mm / dist.meters;
  return { moa: formatFixed(mrad * MOA_PER_MRAD, 1), mrad: formatFixed(mrad, 2) };
}

/** „0,5 MOA“ bei der Distanz des Eintrags, sonst '' */
export function formatSpreadMoa(state, mm) {
  const angles = spreadAngles(state, mm);
  return angles ? `${angles.moa} MOA` : '';
}

/** Eine Runde als Text: { value: „17 mm“ | „–“, note: „0,6 MOA“ | „ab 2 Treffern“ | '', misses: „1 Fehlschuss“ | '' } */
export function describeRoundSpread(state, roundStat) {
  const { spread, count, misses } = roundStat;
  const hits = count - misses;
  return {
    value: formatSpread(spread),
    note: spread !== null ? formatSpreadMoa(state, spread) : hits > 0 ? 'ab 2 Treffern' : '',
    misses: missText(misses)
  };
}

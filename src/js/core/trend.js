// Entwicklung über die Zeit: Einschätzung "besser / gleich / schlechter", kleine Kurve, Jahresmittel.

export const TREND_MIN_ENTRIES = 6;     // ab so vielen Einträgen gibt es eine Einschätzung (3 gegen 3)
const TREND_BLOCK_SIZE = 5;      // Vergleich: letzte 5 gegen die 5 davor

// Mittelwert, gewichtet (weight fehlt = 1)
function average(points) {
  let sum = 0;
  let total = 0;
  points.forEach(({ value, weight = 1 }) => { sum += value * weight; total += weight; });
  return total > 0 ? sum / total : 0;
}

/**
 * points: [{ value, weight? }] in zeitlicher Reihenfolge (weight z. B. Schusszahl; fehlt = alle gleich).
 * stableDelta(previousAvg): Unterschied, der noch als „gleich“ gilt.
 * Vergleicht die letzten Einträge (höchstens 5) mit gleich vielen davor. lowerIsBetter: kleinere Werte sind besser (Streuung).
 */
export function analyzeTrend(points, stableDelta, { lowerIsBetter = false } = {}) {
  const count = points.length;
  const result = {
    count,
    verdict: 'insufficient', // 'better' | 'stable' | 'worse' | 'insufficient'
    blockSize: 0,
    recentAvg: null,
    previousAvg: null,
    delta: null
  };
  if (count < TREND_MIN_ENTRIES) return result;
  const n = Math.min(TREND_BLOCK_SIZE, Math.floor(count / 2));
  result.blockSize = n;
  result.recentAvg = average(points.slice(-n));
  result.previousAvg = average(points.slice(-2 * n, -n));
  result.delta = result.recentAvg - result.previousAvg;
  const limit = stableDelta(result.previousAvg);
  const gain = lowerIsBetter ? -result.delta : result.delta;
  if (gain >= limit) result.verdict = 'better';
  else if (gain <= -limit) result.verdict = 'worse';
  else result.verdict = 'stable';
  return result;
}

// Punkte einer kleinen Kurve (SVG-Polyline) in einem Feld w × h, 2 px Rand oben/unten; gleiche Werte: Mitte
export function sparklinePoints(values, w, h) {
  const min = Math.min(...values);
  const span = Math.max(...values) - min;
  const step = w / Math.max(values.length - 1, 1);
  const y = (v) => (span ? h - 2 - ((v - min) / span) * (h - 4) : h / 2);
  return values.map((v, i) => `${(i * step).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
}

// Ab so vielen Einträgen zeigt das Verlaufsdiagramm der Analyse Jahresmittel statt einzelner Einträge
// (hält das Diagramm bei vielen Einträgen schnell und lesbar; docs/Performance-Konzept.md, Schritt H)
export const TREND_CHART_YEARLY_FROM = 60;

/**
 * Werte je Kalenderjahr mitteln. points = [{ date: 'YYYY-MM-DD', value, weight? }] (Reihenfolge egal).
 * Liefert [{ year: 'YYYY', value (Mittel), count }] chronologisch; Einträge ohne gültiges Datum fallen weg.
 */
export function aggregateYearly(points) {
  const years = new Map();
  (points || []).forEach((p) => {
    const year = String(p.date || '').slice(0, 4);
    if (!/^\d{4}$/.test(year) || !Number.isFinite(p.value)) return;
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(p);
  });
  return [...years]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([year, list]) => ({ year, value: average(list), count: list.length }));
}

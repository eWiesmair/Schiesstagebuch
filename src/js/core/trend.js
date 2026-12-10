// Entwicklung über die Zeit: Trendlinie und Einschätzung "besser / gleich / schlechter".

export const TREND_MIN_ENTRIES = 6;     // ab so vielen Einträgen gibt es eine Einschätzung (3 gegen 3)
export const TREND_BLOCK_SIZE = 5;      // Vergleich: letzte 5 gegen die 5 davor
export const TREND_STABLE_POINTS = 1.5; // Unterschied (in %-Punkten), der noch als "gleich" gilt

const DAY_MS = 24 * 60 * 60 * 1000;

function toDayNumber(isoDate) {
  const t = Date.parse(`${isoDate}T00:00:00Z`);
  return Number.isFinite(t) ? t / DAY_MS : null;
}

// Lineare Regression y = a + b·x
export function linearRegression(xs, ys) {
  const n = xs.length;
  if (n < 2) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (xs[i] - mx) ** 2;
    sxy += (xs[i] - mx) * (ys[i] - my);
  }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx };
}

const average = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

/**
 * points: [{ date: 'YYYY-MM-DD', value: Zahl }] in zeitlicher Reihenfolge (value z. B. Leistung in %).
 * Liefert Vergleich der letzten Einträge mit den vorherigen sowie die Steigung pro 30 Tage.
 */
export function analyzeTrend(points) {
  const values = points.map(p => p.value);
  const count = values.length;
  const result = {
    count,
    verdict: 'insufficient', // 'better' | 'stable' | 'worse' | 'insufficient'
    blockSize: 0,
    recentAvg: null,
    previousAvg: null,
    delta: null,
    slopePerMonth: null,
    regression: null // Regression über den Index (für die Linie im Diagramm)
  };
  if (count >= 2) result.regression = linearRegression(values.map((_, i) => i), values);

  // Betrachtet werden die letzten 2·n Einträge (bei wenigen Einträgen alle)
  const n = Math.min(TREND_BLOCK_SIZE, Math.floor(count / 2));
  const windowPoints = count >= TREND_MIN_ENTRIES ? points.slice(-2 * n) : points;
  const days = windowPoints.map(p => toDayNumber(p.date));
  if (windowPoints.length >= 2 && days.every(d => d !== null)) {
    const reg = linearRegression(days, windowPoints.map(p => p.value));
    if (reg) result.slopePerMonth = reg.slope * 30;
  }

  if (count < TREND_MIN_ENTRIES) return result;
  const recent = values.slice(-n);
  const previous = values.slice(-2 * n, -n);
  result.blockSize = n;
  result.recentAvg = average(recent);
  result.previousAvg = average(previous);
  result.delta = result.recentAvg - result.previousAvg;
  if (result.delta >= TREND_STABLE_POINTS) result.verdict = 'better';
  else if (result.delta <= -TREND_STABLE_POINTS) result.verdict = 'worse';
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
 * Werte je Kalenderjahr mitteln. points = [{ date: 'YYYY-MM-DD', value }] (Reihenfolge egal).
 * Liefert [{ year: 'YYYY', value (Mittel), count }] chronologisch; Einträge ohne gültiges Datum fallen weg.
 */
export function aggregateYearly(points) {
  const years = new Map();
  (points || []).forEach(({ date, value }) => {
    const year = String(date || '').slice(0, 4);
    if (!/^\d{4}$/.test(year) || !Number.isFinite(value)) return;
    const y = years.get(year) || { year, sum: 0, count: 0 };
    y.sum += value;
    y.count += 1;
    years.set(year, y);
  });
  return [...years.values()]
    .sort((a, b) => a.year.localeCompare(b.year))
    .map(({ year, sum, count }) => ({ year, value: sum / count, count }));
}

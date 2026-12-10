import { describe, expect, it } from 'vitest';
import { createNewEditorState } from '../src/js/core/model.js';
import { computeStatistics } from '../src/js/core/stats.js';
import { aggregateYearly, analyzeTrend, linearRegression, sparklinePoints } from '../src/js/core/trend.js';

const series = (values, start = '2026-01-01', stepDays = 7) => values.map((value, i) => {
  const d = new Date(Date.parse(`${start}T00:00:00Z`) + i * stepDays * 86400000);
  return { date: d.toISOString().slice(0, 10), value };
});

describe('Leistung %', () => {
  it('bezieht sich auf abgegebene Schüsse und den Höchstwert', () => {
    const st = createNewEditorState();
    st.rounds[0] = ['10', '9', '', '', ''];
    expect(computeStatistics(st).performancePct).toBeCloseTo(95);
    const st11 = createNewEditorState({ roundsCount: 1, shotsPerRound: 2, ringMax: 11 });
    st11.rounds[0] = ['11', 'X'];
    expect(computeStatistics(st11).performancePct).toBe(100);
    expect(computeStatistics(createNewEditorState()).performancePct).toBe(0);
  });
});

describe('Trend-Analyse', () => {
  it('berechnet eine lineare Regression', () => {
    expect(linearRegression([0, 1, 2], [1, 3, 5])).toEqual({ slope: 2, intercept: 1 });
    expect(linearRegression([1], [1])).toBeNull();
    expect(linearRegression([2, 2], [1, 3])).toBeNull();
  });

  it('braucht mindestens 6 Einträge (3 gegen 3) für eine Einschätzung', () => {
    const t = analyzeTrend(series([80, 82, 84, 86, 88]));
    expect(t.verdict).toBe('insufficient');
    expect(t.slopePerMonth).toBeGreaterThan(0);
  });

  it('erkennt Verbesserung, Verschlechterung und Stabilität', () => {
    expect(analyzeTrend(series([80, 81, 80, 86, 87, 88])).verdict).toBe('better');
    expect(analyzeTrend(series([90, 91, 90, 85, 84, 86])).verdict).toBe('worse');
    expect(analyzeTrend(series([85, 86, 85, 86, 85, 86])).verdict).toBe('stable');
  });

  it('vergleicht höchstens die letzten 5 mit den 5 davor', () => {
    const t = analyzeTrend(series([50, 50, 80, 80, 80, 80, 80, 90, 90, 90, 90, 90]));
    expect(t.blockSize).toBe(5);
    expect(t.slopePerMonth).toBeGreaterThan(0); // nur die letzten 10 Einträge
    expect(t.recentAvg).toBe(90);
    expect(t.previousAvg).toBe(80);
    expect(t.delta).toBe(10);
  });

  it('rechnet die Steigung pro 30 Tage', () => {
    // +1 %-Punkt pro Woche = +30/7 pro Monat
    const t = analyzeTrend(series([80, 81, 82, 83, 84, 85]));
    expect(t.slopePerMonth).toBeCloseTo(30 / 7);
  });
});

describe('Trend-Kurve (Startseite)', () => {
  it('verteilt die Werte über die Breite, höchster Wert oben', () => {
    expect(sparklinePoints([80, 90, 100], 100, 24)).toBe('0.0,22.0 50.0,12.0 100.0,2.0');
  });

  it('gleiche Werte liegen in der Mitte', () => {
    expect(sparklinePoints([85, 85], 112, 28)).toBe('0.0,14.0 112.0,14.0');
  });
});

describe('aggregateYearly (Verlaufsdiagramm bei vielen Einträgen)', () => {
  it('mittelt je Kalenderjahr, chronologisch, mit Anzahl', () => {
    expect(aggregateYearly([
      { date: '2026-03-01', value: 80 },
      { date: '2025-12-31', value: 70 },
      { date: '2026-11-15', value: 90 },
      { date: '2025-01-02', value: 60 }
    ])).toEqual([
      { year: '2025', value: 65, count: 2 },
      { year: '2026', value: 85, count: 2 }
    ]);
  });
  it('ignoriert Einträge ohne gültiges Datum oder Wert', () => {
    expect(aggregateYearly([{ date: '', value: 5 }, { date: '2026-01-01', value: null }, { date: '2026-01-02', value: 4 }]))
      .toEqual([{ year: '2026', value: 4, count: 1 }]);
    expect(aggregateYearly(null)).toEqual([]);
  });
});

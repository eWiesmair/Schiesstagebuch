import { describe, expect, it } from 'vitest';
import { createNewEditorState } from '../src/js/core/model.js';
import { computeStatistics } from '../src/js/core/stats.js';
import { aggregateYearly, analyzeTrend, sparklinePoints } from '../src/js/core/trend.js';

const series = (values) => values.map(value => ({ value }));
const LIMIT = () => 1.5;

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
  it('braucht mindestens 6 Einträge (3 gegen 3) für eine Einschätzung', () => {
    expect(analyzeTrend(series([80, 82, 84, 86, 88]), LIMIT)).toMatchObject({ count: 5, verdict: 'insufficient', blockSize: 0, recentAvg: null });
  });

  it('erkennt Verbesserung, Verschlechterung und Stabilität', () => {
    expect(analyzeTrend(series([80, 81, 80, 86, 87, 88]), LIMIT).verdict).toBe('better');
    expect(analyzeTrend(series([90, 91, 90, 85, 84, 86]), LIMIT).verdict).toBe('worse');
    expect(analyzeTrend(series([85, 86, 85, 86, 85, 86]), LIMIT).verdict).toBe('stable');
  });

  it('kleiner ist besser (Streuung): Urteil umgekehrt, Werte und Unterschied bleiben', () => {
    const low = { lowerIsBetter: true };
    expect(analyzeTrend(series([8, 8, 8, 6, 6, 6]), LIMIT, low)).toMatchObject({ verdict: 'better', previousAvg: 8, recentAvg: 6, delta: -2 });
    expect(analyzeTrend(series([6, 6, 6, 8, 8, 8]), LIMIT, low).verdict).toBe('worse');
    expect(analyzeTrend(series([6, 6, 6, 7, 7, 7]), LIMIT, low).verdict).toBe('stable');
  });

  it('vergleicht höchstens die letzten 5 mit den 5 davor', () => {
    const t = analyzeTrend(series([50, 50, 80, 80, 80, 80, 80, 90, 90, 90, 90, 90]), LIMIT);
    expect(t).toMatchObject({ blockSize: 5, recentAvg: 90, previousAvg: 80, delta: 10 });
  });

  it('gewichtet nach Schusszahl; die Schwelle kann vom früheren Mittel abhängen', () => {
    const points = [...series([8, 8, 8]), { value: 10, weight: 1 }, { value: 8, weight: 30 }, { value: 8, weight: 29 }];
    expect(analyzeTrend(points, () => 0.15).recentAvg).toBeCloseTo(482 / 60);
    expect(analyzeTrend(points, () => 0.15).verdict).toBe('stable');
    expect(analyzeTrend(series([4, 4, 4, 4.3, 4.3, 4.3]), previous => previous * 0.05).verdict).toBe('better');
    expect(analyzeTrend(series([8, 8, 8, 8.3, 8.3, 8.3]), previous => previous * 0.05).verdict).toBe('stable');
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

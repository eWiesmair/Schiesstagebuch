import { describe, expect, it } from 'vitest';
import { createNewEditorState } from '../src/js/core/model.js';
import { computeStatistics, getDisplayRow, getShotValueForMode } from '../src/js/core/stats.js';

const ROWS = [['A', 'A'], ['A', 'C'], ['A', 'A']];
const rings = (...rows) => {
  const r = createNewEditorState().rounds;
  rows.forEach((row, i) => { r[i] = row; });
  return r;
};

describe('getShotValueForMode', () => {
  it('wertet Ringe inkl. X als 10', () => {
    expect(getShotValueForMode('X', 'rings')).toBe(10);
    expect(getShotValueForMode('10', 'rings')).toBe(10);
    expect(getShotValueForMode('0', 'rings')).toBe(0);
    expect(getShotValueForMode('', 'rings')).toBeNull();
    expect(getShotValueForMode('11', 'rings')).toBeNull();
    expect(getShotValueForMode('A', 'rings')).toBeNull();
  });

  it('wertet IPSC nach Minor und Major', () => {
    expect(['A', 'C', 'D', 'M'].map(t => getShotValueForMode(t, 'ipsc', 'minor'))).toEqual([5, 3, 1, 0]);
    expect(['A', 'C', 'D', 'M'].map(t => getShotValueForMode(t, 'ipsc', 'major'))).toEqual([5, 4, 2, 0]);
    expect(getShotValueForMode('C', 'ipsc', 'unbekannt')).toBe(3); // Fallback Minor
    expect(getShotValueForMode('9', 'ipsc', 'minor')).toBeNull();
  });
});

describe('computeStatistics', () => {
  it('liefert Nullwerte für ein leeres Training', () => {
    const st = computeStatistics(createNewEditorState());
    expect(st).toMatchObject({ totalScore: 0, totalShots: 0, xCount: 0, activeRoundsCount: 0, maxTotal: 500 });
    expect(st.avgPerShotExact).toBe(0);
    expect(st.avgPerSeriesExact).toBe(0);
  });

  it('summiert Ringe, zählt X und berechnet Schnitte über aktive Serien', () => {
    const state = createNewEditorState({
      rounds: rings(['X', '10', '9', '8', '7'], ['9', '9', '', '', ''])
    });
    const st = computeStatistics(state);
    expect(st.totalScore).toBe(44 + 18);
    expect(st.totalShots).toBe(7);
    expect(st.xCount).toBe(1);
    expect(st.activeRoundsCount).toBe(2);
    expect(st.avgPerSeriesExact).toBe(31);
    expect(st.avgPerShotExact).toBeCloseTo(62 / 7);
    expect(st.roundStats[0]).toEqual({ sum: 44, count: 5, isAboveAvg: true });
    expect(st.roundStats[1]).toEqual({ sum: 18, count: 2, isAboveAvg: false });
    expect(st.roundStats[2]).toEqual({ sum: 0, count: 0, isAboveAvg: false });
  });

  it('wertet IPSC über Ziele mit je 2 Treffern (10 Ziele = max. 100)', () => {
    const state = createNewEditorState({ scoringMode: 'ipsc', ipscFactor: 'major', stages: [{ paperTargets: 10 }] });
    const { rounds } = state.stages[0];
    expect(rounds).toHaveLength(10);
    rounds[0] = ['A', 'C'];
    rounds[1] = ['D', 'M'];
    rounds[2] = ['10', 'A']; // Ringwert zählt bei IPSC nicht
    const st = computeStatistics(state);
    expect(st.maxTotal).toBe(100);
    expect(st.hitPoints).toBe(5 + 4 + 2 + 0 + 5);
    expect(st.totalScore).toBe(16 - 10); // 1 × M = 10 Strafpunkte
    expect(st.xCount).toBe(0);
  });

  it('zieht IPSC-Strafen ab und berechnet den Hit Factor', () => {
    const state = createNewEditorState({ scoringMode: 'ipsc', stages: [{ paperTargets: 3, time: '12,50', noShoots: 1, procedurals: 1, rounds: ROWS }] }); // 28 Punkte (Minor)
    const st = computeStatistics(state);
    expect(st).toMatchObject({ hitPoints: 28, misses: 0, noShoots: 1, procedurals: 1, penalties: 20, totalScore: 8, time: 12.5 });
    expect(st.hitFactor).toBeCloseTo(0.64);
  });

  it('wertet N/A bei Papierzielen weder als Schuss noch als Fehler und senkt das Maximum', () => {
    const state = createNewEditorState({ scoringMode: 'ipsc', stages: [{ paperTargets: 3, rounds: [['A', 'A'], ['A', 'N/A'], ['C', 'M']] }] });
    const st = computeStatistics(state);
    expect(st).toMatchObject({ maxTotal: 25, hitPoints: 18, totalShots: 5, misses: 1, penalties: 10, totalScore: 8 });
    expect(st.roundStats[1]).toMatchObject({ sum: 5, count: 1 });
  });

  it('wertet N/A bei Zielscheiben weder als Schuss noch als Fehlschuss und senkt das Maximum', () => {
    const state = createNewEditorState({ roundsCount: 2, shotsPerRound: 3 });
    state.rounds = [['10', 'N/A', '9'], ['X', '0', 'N/A']];
    const st = computeStatistics(state);
    expect(st).toMatchObject({ maxTotal: 40, totalScore: 29, totalShots: 4, xCount: 1, activeRoundsCount: 2 });
    expect(st.roundStats[0]).toMatchObject({ sum: 19, count: 2 });
    expect(st.avgPerShotExact).toBeCloseTo(29 / 4);
    expect(st.performancePct).toBeCloseTo(29 / 40 * 100);
  });

  it('sortiert N/A bei Zielscheiben hinter 0', () => {
    expect(getDisplayRow(['N/A', '0', '10', ''], { sortRoundHitsDesc: true, scoringMode: 'rings' })).toEqual(['10', '0', 'N/A', '']);
  });

  it('sortiert N/A hinter echte Treffer', () => {
    expect(getDisplayRow(['N/A', 'M', 'A'], { sortRoundHitsDesc: true, scoringMode: 'ipsc' })).toEqual(['A', 'M', 'N/A']);
  });

  it('IPSC-Bewerb: Hit Factor von Hand geht der Berechnung vor (auch ohne Treffer und Zeit)', () => {
    const state = createNewEditorState({ sessionType: 'competition', scoringMode: 'ipsc', manualHitFactor: '6,25', stages: [{ paperTargets: 3, time: '12,50', rounds: ROWS }] });
    expect(computeStatistics(state)).toMatchObject({ totalScore: 28, hitFactor: 6.25, hitFactorManual: true });
    const empty = createNewEditorState({ sessionType: 'competition', scoringMode: 'ipsc', manualHitFactor: 3.5 });
    expect(computeStatistics(empty)).toMatchObject({ totalShots: 0, hitFactor: 3.5, hitFactorManual: true });
    // Training: nicht von Hand (Feld wird ignoriert)
    const training = { ...state, sessionType: 'training' };
    expect(computeStatistics(training).hitFactorManual).toBe(false);
    expect(computeStatistics(training).hitFactor).toBeCloseTo(28 / 12.5);
  });

  it('hat ohne Zeit keinen Hit Factor; Ringwertung hat keine Strafen', () => {
    const ipsc = createNewEditorState({ scoringMode: 'ipsc', stages: [{ paperTargets: 1, rounds: [['A', 'A']] }] });
    expect(computeStatistics(ipsc).hitFactor).toBeNull();
    const rings = createNewEditorState({ ipscNoShoots: 5 });
    rings.rounds[0] = ['10', 'M', '', '', ''];
    expect(computeStatistics(rings)).toMatchObject({ penalties: 0, totalScore: 10, hitFactor: null });
  });
});

describe('getDisplayRow', () => {
  it('sortiert Treffer absteigend, wenn aktiviert', () => {
    expect(getDisplayRow(['8', 'X', '', '10', '9'], { sortRoundHitsDesc: true, scoringMode: 'rings' }))
      .toEqual(['X', '10', '9', '8', '']);
    expect(getDisplayRow(['D', 'A', 'M', 'C', ''], { sortRoundHitsDesc: true, scoringMode: 'ipsc' }))
      .toEqual(['A', 'C', 'D', 'M', '']);
  });

  it('lässt die Reihenfolge sonst unverändert und kopiert die Zeile', () => {
    const row = ['8', 'X'];
    const out = getDisplayRow(row, { sortRoundHitsDesc: false });
    expect(out).toEqual(row);
    expect(out).not.toBe(row);
  });
});

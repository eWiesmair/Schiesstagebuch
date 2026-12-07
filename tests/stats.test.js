import { describe, expect, it } from 'vitest';
import { createNewEditorState } from '../src/js/core/model.js';
import { computeStatistics, getDisplayRow, getShotValueForMode } from '../src/js/core/stats.js';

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

  it('wertet IPSC über Ziele mit je 2 Treffern (Standard 10 Ziele = max. 100)', () => {
    const state = createNewEditorState({ scoringMode: 'ipsc', ipscFactor: 'major' });
    expect(state.rounds).toHaveLength(10);
    state.rounds[0] = ['A', 'C'];
    state.rounds[1] = ['D', 'M'];
    state.rounds[2] = ['10', 'A']; // Ringwert zählt bei IPSC nicht
    const st = computeStatistics(state);
    expect(st.maxTotal).toBe(100);
    expect(st.totalScore).toBe(5 + 4 + 2 + 0 + 5);
    expect(st.xCount).toBe(0);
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

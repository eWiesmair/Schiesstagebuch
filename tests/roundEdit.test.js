import { describe, expect, it } from 'vitest';
import { MAX_ROUNDS } from '../src/js/core/constants.js';
import { createNewEditorState } from '../src/js/core/model.js';
import { createEmptyRounds, insertRound, removeRound } from '../src/js/core/rounds.js';
import { computeStatistics } from '../src/js/core/stats.js';

const entry = () => ({
  roundsCount: 3,
  rounds: [['10', '9'], ['6', '5'], ['8', '7']],
  shotPlots: [{ r: 0, s: 0, x: 1, y: 2 }, { r: 1, s: 1, x: 3, y: 4 }, { r: 2, s: 0, x: 5, y: 6, ok: true }]
});

describe('Runde löschen', () => {
  it('nimmt die Runde heraus, die folgenden rücken samt Lage nach, der Ablauf wird um 1 kleiner', () => {
    const state = entry();
    const { fields, removed } = removeRound(state, 1);
    expect(fields).toEqual({
      roundsCount: 2,
      rounds: [['10', '9'], ['8', '7']],
      shotPlots: [{ r: 0, s: 0, x: 1, y: 2 }, { r: 1, s: 0, x: 5, y: 6, ok: true }]
    });
    expect(removed).toEqual({ r: 1, row: ['6', '5'], plots: [{ r: 1, s: 1, x: 3, y: 4 }] });
    expect(state).toEqual(entry()); // Ausgangswerte unverändert
  });

  it('die einzige und eine nicht vorhandene Runde lassen sich nicht löschen; ohne Trefferbild geht es auch', () => {
    expect(removeRound({ rounds: [['9']], shotPlots: [] }, 0)).toBeNull();
    expect(removeRound(entry(), 3)).toBeNull();
    expect(removeRound({ rounds: [['9'], ['8']] }, 0).fields).toEqual({ rounds: [['8']], roundsCount: 1, shotPlots: [] });
  });

  it('Rückgängig stellt jede Runde an ihrer Stelle wieder her', () => {
    [0, 1, 2].forEach(r => {
      const { fields, removed } = removeRound(entry(), r);
      expect(insertRound(fields, removed)).toEqual(entry());
    });
  });

  it('Rückgängig behält inzwischen eingetragene Treffer und lehnt einen unpassenden Ablauf ab', () => {
    const { fields, removed } = removeRound(entry(), 0);
    fields.rounds[1] = ['X', 'X'];
    expect(insertRound(fields, removed).rounds).toEqual([['10', '9'], ['6', '5'], ['X', 'X']]);
    expect(insertRound({ rounds: [['1', '2', '3']], shotPlots: [] }, removed)).toBeNull(); // andere Schusszahl
    expect(insertRound({ rounds: createEmptyRounds(MAX_ROUNDS, 2), shotPlots: [] }, removed)).toBeNull(); // Ablauf voll
    expect(insertRound({ rounds: [['1', '2']], shotPlots: [] }, { ...removed, r: 2 })).toBeNull(); // Stelle gibt es nicht mehr
  });

  it('Summe und Schusszahl rechnen ohne die gelöschte Runde', () => {
    const state = createNewEditorState({ scoringMode: 'rings', roundsCount: 3, shotsPerRound: 2, rounds: entry().rounds });
    const next = createNewEditorState({ ...state, ...removeRound(state, 1).fields });
    expect(next.roundsCount).toBe(2);
    expect(next.rounds).toEqual([['10', '9'], ['8', '7']]);
    expect(computeStatistics(next).roundStats.map(r => r.sum)).toEqual([19, 15]);
  });
});

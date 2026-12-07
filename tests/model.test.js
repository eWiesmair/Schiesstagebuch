import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUNDS_COUNT, DEFAULT_SHOTS_PER_ROUND, MAX_TARGETS } from '../src/js/core/constants.js';
import {
  cloneSessionToEditor, countHitsOutside, createEmptyRounds, createNewEditorState, normalizeRounds, resolveFormat
} from '../src/js/core/model.js';

describe('Treffer-Raster', () => {
  it('legt standardmäßig 10 × 5 leere Schüsse an', () => {
    const r = createEmptyRounds();
    expect(r).toHaveLength(DEFAULT_ROUNDS_COUNT);
    r.forEach(row => expect(row).toEqual(Array(DEFAULT_SHOTS_PER_ROUND).fill('')));
  });

  it('normalisiert Werte zu Strings und füllt kurze Zeilen auf', () => {
    const input = createEmptyRounds();
    input[0] = [10, null, undefined, 'X', '9'];
    input[1] = ['1', '2'];
    input[2] = 'kaputt';
    const out = normalizeRounds(input);
    expect(out[0]).toEqual(['10', '', '', 'X', '9']);
    expect(out[1]).toEqual(['1', '2', '', '', '']);
    expect(out[2]).toEqual(['', '', '', '', '']);
  });

  it('behält Treffer beim Vergrößern und schneidet beim Verkleinern ab', () => {
    const r = [['10', '9', '8'], ['7', '6', '5']];
    expect(normalizeRounds(r, 3, 4)).toEqual([['10', '9', '8', ''], ['7', '6', '5', ''], ['', '', '', '']]);
    expect(normalizeRounds(r, 1, 2)).toEqual([['10', '9']]);
  });

  it('zählt Treffer, die beim Verkleinern wegfallen', () => {
    const r = [['10', '', '8'], ['7', '', ''], ['X', '', '']];
    expect(countHitsOutside(r, 3, 3)).toBe(0);
    expect(countHitsOutside(r, 2, 2)).toBe(2);
  });
});

describe('Ablauf je Wertung', () => {
  it('Ringe: Runden × Schuss (1–20), Standard 10 × 5', () => {
    expect(resolveFormat({ scoringMode: 'rings' })).toEqual({ roundsCount: 10, shotsPerRound: 5 });
    expect(resolveFormat({ scoringMode: 'rings', roundsCount: 4, shotsPerRound: 3 })).toEqual({ roundsCount: 4, shotsPerRound: 3 });
    expect(resolveFormat({ scoringMode: 'rings', roundsCount: 99, shotsPerRound: 0 })).toEqual({ roundsCount: 20, shotsPerRound: 1 });
  });

  it('IPSC: nur Ziele (Standard 10, max. 30), je Ziel 2 Treffer', () => {
    expect(resolveFormat({ scoringMode: 'ipsc' })).toEqual({ roundsCount: 10, shotsPerRound: 2 });
    expect(resolveFormat({ scoringMode: 'ipsc', roundsCount: 99, shotsPerRound: 5 })).toEqual({ roundsCount: MAX_TARGETS, shotsPerRound: 2 });
  });
});

describe('Aktivität', () => {
  it('startet leer mit sinnvollen Standardwerten', () => {
    const s = createNewEditorState();
    expect(s).toMatchObject({
      id: null, sessionType: 'training', scoringMode: 'rings', ipscFactor: 'minor', targetType: 'target',
      roundsCount: 10, shotsPerRound: 5, ringMax: 10, weaponName: '', ammo: '', distance: '', location: ''
    });
    expect(s.rounds).toEqual(createEmptyRounds());
    expect(s.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('hat bei IPSC keine Distanz und das IPSC-Ziel als Standard-Icon', () => {
    const s = cloneSessionToEditor({ scoringMode: 'ipsc', distance: '25m' });
    expect(s).toMatchObject({ distance: '', targetType: 'ipsc', showXCount: false });
  });

  it('übernimmt gespeicherte Werte unverändert', () => {
    const src = createNewEditorState({ sessionType: 'competition', roundsCount: 4, shotsPerRound: 3, ringMax: 11, distance: '50m', ammo: 'GGG' });
    src.rounds[0] = ['11', '10', 'X'];
    const ed = cloneSessionToEditor(JSON.parse(JSON.stringify(src)));
    expect(ed).toEqual(src);
  });

  it('erzwingt gültige Werte', () => {
    const ed = cloneSessionToEditor({ scoringMode: 'quatsch', ipscFactor: 'quatsch', sessionType: 'quatsch', ringMax: 'x', weaponIcon: 'evil', date: 'gestern' });
    expect(ed).toMatchObject({ scoringMode: 'rings', ipscFactor: 'minor', sessionType: 'training', ringMax: 10, weaponIcon: 'pistol' });
    expect(ed.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

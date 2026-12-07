import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUNDS_COUNT, DEFAULT_SHOTS_PER_ROUND } from '../src/js/core/constants.js';
import {
  cloneSessionToEditor, countHitsOutside, createEmptyRounds, createNewEditorState, normalizeRounds, resolveFormat
} from '../src/js/core/model.js';

describe('Serien', () => {
  it('legt standardmäßig 10 × 5 leere Schüsse an', () => {
    const r = createEmptyRounds();
    expect(r).toHaveLength(DEFAULT_ROUNDS_COUNT);
    r.forEach(row => expect(row).toEqual(Array(DEFAULT_SHOTS_PER_ROUND).fill('')));
  });

  it('legt beliebige Abläufe an', () => {
    expect(createEmptyRounds(4, 3)).toEqual([['', '', ''], ['', '', ''], ['', '', ''], ['', '', '']]);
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
    expect(normalizeRounds(undefined, 2, 2)).toEqual([['', ''], ['', '']]);
  });

  it('zählt Treffer, die beim Verkleinern wegfallen', () => {
    const r = [['10', '', '8'], ['7', '', ''], ['X', '', '']];
    expect(countHitsOutside(r, 3, 3)).toBe(0);
    expect(countHitsOutside(r, 2, 2)).toBe(2); // '8' (Schuss 3) und 'X' (Runde 3)
    expect(countHitsOutside(null, 1, 1)).toBe(0);
  });
});

describe('Ablauf eines Eintrags', () => {
  it('nimmt gespeicherte Angaben, sonst die Größe der Serien', () => {
    expect(resolveFormat({ roundsCount: 4, shotsPerRound: 3 })).toEqual({ roundsCount: 4, shotsPerRound: 3 });
    expect(resolveFormat({}, createEmptyRounds(6, 10))).toEqual({ roundsCount: 6, shotsPerRound: 10 });
    expect(resolveFormat({})).toEqual({ roundsCount: 10, shotsPerRound: 5 });
  });

  it('begrenzt auf 1–20', () => {
    expect(resolveFormat({ roundsCount: 99, shotsPerRound: 0 })).toEqual({ roundsCount: 20, shotsPerRound: 1 });
  });

  it('übernimmt alte Einträge (vor Version 2) als 10 × 5 Training mit Wertung 0–10', () => {
    const rounds = createEmptyRounds();
    rounds[9][4] = '9';
    const ed = cloneSessionToEditor({ scoringMode: 'rings', ringRounds: rounds, ipscRounds: createEmptyRounds() });
    expect(ed).toMatchObject({ roundsCount: 10, shotsPerRound: 5, ringMax: 10, sessionType: 'training' });
    expect(ed.ringRounds[9][4]).toBe('9');
  });

  it('übernimmt Ablauf, Höchstwert und Art', () => {
    const ed = cloneSessionToEditor({ sessionType: 'competition', roundsCount: 4, shotsPerRound: 3, ringMax: 11 });
    expect(ed).toMatchObject({ sessionType: 'competition', roundsCount: 4, shotsPerRound: 3, ringMax: 11 });
    expect(ed.ringRounds).toEqual(createEmptyRounds(4, 3));
    expect(ed.ipscRounds).toEqual(createEmptyRounds(4, 3));
  });
});

describe('Editor-Zustand', () => {
  it('setzt sinnvolle Standardwerte', () => {
    const s = createNewEditorState();
    expect(s).toMatchObject({
      id: null, scoringMode: 'rings', ipscFactor: 'minor', sortRoundHitsDesc: true, showXCount: true,
      sessionType: 'training', roundsCount: 10, shotsPerRound: 5, ringMax: 10,
      weaponName: '', distance: '', ammo: '', location: ''
    });
    expect(s.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('übernimmt alte Einträge mit "rounds" je nach Modus', () => {
    const rounds = createEmptyRounds();
    rounds[0][0] = 'A';
    const ed = cloneSessionToEditor({ scoringMode: 'ipsc', rounds });
    expect(ed.ipscRounds[0][0]).toBe('A');
    expect(ed.ringRounds[0][0]).toBe('');
  });

  it('erzwingt gültige Werte', () => {
    const ed = cloneSessionToEditor({ scoringMode: 'quatsch', ipscFactor: 'quatsch', sessionType: 'quatsch', ringMax: 'x' });
    expect(ed.scoringMode).toBe('rings');
    expect(ed.ipscFactor).toBe('minor');
    expect(ed.sessionType).toBe('training');
    expect(ed.ringMax).toBe(10);
    expect(ed.weaponName).toBe('Unbenannt');
  });
});

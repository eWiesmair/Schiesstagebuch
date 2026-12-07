import { describe, expect, it } from 'vitest';
import { ROUNDS_COUNT, SHOTS_PER_ROUND } from '../src/js/core/constants.js';
import { cloneSessionToEditor, createEmptyRounds, createNewEditorState, normalizeRounds } from '../src/js/core/model.js';

describe('Serien', () => {
  it('legt 10 × 5 leere Schüsse an', () => {
    const r = createEmptyRounds();
    expect(r).toHaveLength(ROUNDS_COUNT);
    r.forEach(row => expect(row).toEqual(Array(SHOTS_PER_ROUND).fill('')));
  });

  it('normalisiert Werte zu Strings und ersetzt kaputte Zeilen', () => {
    const input = createEmptyRounds();
    input[0] = [10, null, undefined, 'X', '9'];
    input[1] = ['1', '2'];
    const out = normalizeRounds(input);
    expect(out[0]).toEqual(['10', '', '', 'X', '9']);
    expect(out[1]).toEqual(['', '', '', '', '']);
  });

  it('verwirft Serien mit falscher Anzahl (bekannte Einschränkung)', () => {
    expect(normalizeRounds([['10']])).toEqual(createEmptyRounds());
    expect(normalizeRounds(undefined)).toEqual(createEmptyRounds());
  });
});

describe('Editor-Zustand', () => {
  it('setzt sinnvolle Standardwerte', () => {
    const s = createNewEditorState();
    expect(s).toMatchObject({ id: null, scoringMode: 'rings', ipscFactor: 'minor', sortRoundHitsDesc: true, showXCount: true });
    expect(s.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('übernimmt alte Einträge mit "rounds" je nach Modus', () => {
    const rounds = createEmptyRounds();
    rounds[0][0] = 'A';
    const ed = cloneSessionToEditor({ scoringMode: 'ipsc', rounds });
    expect(ed.ipscRounds[0][0]).toBe('A');
    expect(ed.ringRounds[0][0]).toBe('');
  });

  it('erzwingt gültige Modus- und Faktorwerte', () => {
    const ed = cloneSessionToEditor({ scoringMode: 'quatsch', ipscFactor: 'quatsch' });
    expect(ed.scoringMode).toBe('rings');
    expect(ed.ipscFactor).toBe('minor');
    expect(ed.weaponName).toBe('Unbenannt');
  });
});

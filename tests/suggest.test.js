import { describe, expect, it } from 'vitest';
import { filterSuggestions, SUGGEST_LIMIT } from '../src/js/core/suggest.js';

describe('filterSuggestions', () => {
  const makers = ['PMC', 'PPU', 'Prvi Partizan', 'RWS', 'S&B', 'Sellier & Bellot', 'SK', 'Geco', 'Lapua'];

  it('Anfang vor Enthalten, Groß/klein egal', () => {
    expect(filterSuggestions(makers, 'p')).toEqual(['PMC', 'PPU', 'Prvi Partizan', 'Lapua']);
    expect(filterSuggestions(makers, 'ELL')).toEqual(['Sellier & Bellot']);
  });

  it('leerer Text: die ersten Werte, höchstens SUGGEST_LIMIT', () => {
    expect(filterSuggestions(makers, '')).toEqual(makers.slice(0, SUGGEST_LIMIT));
    expect(filterSuggestions(makers, '  ', 2)).toEqual(['PMC', 'PPU']);
  });

  it('genau eingegebener Wert und Doppelte fallen weg, erste Schreibweise gewinnt', () => {
    expect(filterSuggestions(['9×19', '9x19', '9×19 ', 'FMJ', 'fmj'], 'fmj')).toEqual([]);
    expect(filterSuggestions(['Fmj', 'FMJ', 'FMJ-BT'], 'fm')).toEqual(['Fmj', 'FMJ-BT']);
  });

  it('nichts Passendes, leere und ungültige Listen', () => {
    expect(filterSuggestions(makers, 'xyz')).toEqual([]);
    expect(filterSuggestions(null, 'a')).toEqual([]);
    expect(filterSuggestions(['', null, undefined, ' '], '')).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { clampInt, createId, csvNumber, mean, parseDecimal, roundTo } from '../src/js/core/util.js';
import { cleanText, formatDayMonth, plural, toIsoDate } from '../src/js/core/format.js';

describe('util: Zahlen einlesen', () => {
  it('parseDecimal: Komma oder Punkt, leer/ungültig → NaN', () => {
    expect(parseDecimal('85,3')).toBe(85.3);
    expect(parseDecimal(' 12.5 ')).toBe(12.5);
    expect(parseDecimal(7)).toBe(7);
    expect(parseDecimal('')).toBeNaN();
    expect(parseDecimal(null)).toBeNaN();
    expect(parseDecimal('abc')).toBeNaN();
    expect(parseDecimal(Infinity)).toBeNaN();
  });

  it('csvNumber: nur Punkt, leer → NaN', () => {
    expect(csvNumber('3.25')).toBe(3.25);
    expect(csvNumber(' ')).toBeNaN();
    expect(csvNumber(undefined)).toBeNaN();
    expect(csvNumber('3,25')).toBeNaN();
  });

  it('roundTo, mean, clampInt', () => {
    expect(roundTo(1.005, 1)).toBe(1);
    expect(roundTo(2.345, 2)).toBe(2.35);
    expect(mean([1, 2, 3, 4])).toBe(2.5);
    expect(clampInt('7.6', 1, 5, 3)).toBe(5);
    expect(clampInt(-2, 1, 5, 3)).toBe(1);
    expect(clampInt('x', 1, 5, 3)).toBe(3);
  });

  it('createId liefert verschiedene IDs', () => {
    expect(createId()).not.toBe(createId());
  });
});

describe('format: Text und Datum', () => {
  it('cleanText: Leerraum zusammenfassen, kürzen', () => {
    expect(cleanText('  Test   Pistole \n 9 mm ', 100)).toBe('Test Pistole 9 mm');
    expect(cleanText('abcdef', 3)).toBe('abc');
    expect(cleanText(null, 10)).toBe('');
    expect(cleanText(0, 10)).toBe('0');
  });

  it('plural', () => {
    expect(plural(1, 'Eintrag', 'Einträge')).toBe('1 Eintrag');
    expect(plural(0, 'Eintrag', 'Einträge')).toBe('0 Einträge');
    expect(plural(3, 'Eintrag', 'Einträge')).toBe('3 Einträge');
  });

  it('toIsoDate und formatDayMonth', () => {
    expect(toIsoDate(new Date(2026, 11, 8, 23, 59))).toBe('2026-12-08');
    expect(formatDayMonth('2026-12-08')).toBe('08.12.');
    expect(formatDayMonth('')).toBe('');
    expect(formatDayMonth('8.12.2026')).toBe('');
  });
});

import { describe, expect, it } from 'vitest';
import { fitText, measureWith, wrapText } from '../src/js/core/canvas/text.js';

const measure = (t) => t.length; // 1 Zeichen = 1 Einheit

describe('Texte der Grafiken: Umbruch und Kürzen', () => {
  it('bricht nach Wörtern um und erhält Absätze', () => {
    expect(wrapText('eins zwei drei vier', 9, measure)).toEqual(['eins zwei', 'drei vier']);
    expect(wrapText('a b\n\nc', 10, measure)).toEqual(['a b', '', 'c']);
    expect(wrapText('', 10, measure)).toEqual([]);
  });

  it('trennt überlange Wörter hart', () => {
    expect(wrapText('abcdefghij', 4, measure)).toEqual(['abcd', 'efgh', 'ij']);
  });

  it('kürzt einzeilige Texte mit Auslassungszeichen', () => {
    expect(fitText('kurz', 10, measure)).toBe('kurz');
    expect(fitText('Vereinsmeisterschaft', 8, measure)).toBe('Vereins…');
  });

  it('misst mit der angegebenen Schrift', () => {
    const c = { font: '', measureText: (t) => ({ width: t.length * Number.parseInt(c.font, 10) }) };
    expect(measureWith(c, '20px X')('abc')).toBe(60);
    expect(measureWith(c, '10px X')('abc')).toBe(30);
  });
});

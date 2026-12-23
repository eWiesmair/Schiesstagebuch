import { describe, expect, it } from 'vitest';
import { holdTag } from '../src/js/core/ballistics/text.js';

describe('holdTag (Schild am X, Absehen ohne Skala)', () => {
  it('nennt Höhe und Seite mit Richtung, kleine Werte entfallen', () => {
    expect(holdTag({ x: -3.3, y: 4.2 })).toBe('4,2 tief · 3,3 L');
    expect(holdTag({ x: 0.5, y: -1 })).toBe('1,0 hoch · 0,5 R');
    expect(holdTag({ x: 0.04, y: 2 })).toBe('2,0 tief');
    expect(holdTag({ x: 0.04, y: -0.04 })).toBe('auf den Punkt');
  });
});

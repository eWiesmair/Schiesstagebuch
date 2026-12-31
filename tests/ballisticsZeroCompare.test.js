import { describe, expect, it } from 'vitest';
import { normalizeWeather } from '../src/js/core/ballistics/atmosphere.js';
import { computeShots } from '../src/js/core/ballistics/shots.js';
import { signedCmText, targetText, zeroBandText } from '../src/js/core/ballistics/text.js';
import {
  cleanZero, COMPARE_MAX, compareRange, compareTableRanges, hitBands, suggestZeros, TARGET_RANGE, zeroChoices, zeroCurves
} from '../src/js/core/ballistics/zeroCompare.js';

// Erfundene Rechen-Grundlage (Form wie buildSetup): .223, 884 m/s, BC 0,243 G1, Visierhöhe 65 mm, Fleck 100 m
const SETUP = {
  dragModel: 'g1', bc: 0.243, massGr: 55, v0Ref: 884, v0RefTempC: 15, tempCoef: 0, sightHeight: 0.065, zeroRange: 100,
  zeroWeather: normalizeWeather({}), spin: null, optic: { unit: 'mrad', clickValue: 0.1 }
};

describe('Fleck vergleichen: Vorschlag und Auswahl', () => {
  it('eigener Fleck + zwei weitere: kurz 25/50/75, sonst 50/100/200', () => {
    expect(suggestZeros(100)).toEqual([50, 100, 200]);
    expect(suggestZeros(50)).toEqual([25, 50, 75]);
    expect(suggestZeros(200)).toEqual([50, 100, 200]);
    // nicht in der Liste: die zwei nächsten
    expect(suggestZeros(300)).toEqual([100, 200, 300]);
    expect(suggestZeros(35)).toEqual([25, 35, 50]);
    expect(suggestZeros(null)).toEqual([]);
    expect(suggestZeros(100)).toHaveLength(COMPARE_MAX);
  });

  it('Auswahl für „+ Fleck“ und gültige Entfernungen', () => {
    expect(zeroChoices(50)).toContain(35);
    expect(zeroChoices(100)).toEqual([25, 50, 75, 100, 150, 200, 250, 300]);
    expect([cleanZero('120'), cleanZero(4), cleanZero(1001), cleanZero('x'), cleanZero(99.6)]).toEqual([120, null, null, null, 100]);
    expect(TARGET_RANGE).toEqual({ min: 1, max: 15, start: 5 });
  });

  it('Reichweite der Kurve und Zeilen der Tabelle', () => {
    expect(compareRange(50, [25, 50, 75])).toBe(200);
    expect(compareRange(100, [50, 100, 200])).toBe(300);
    expect(compareRange(100, [100, 300])).toBe(450);
    expect(compareRange(100, [100], 520)).toBe(550);
    expect(compareRange(100, [1000])).toBe(1000);
    expect(compareTableRanges(50, 200)).toEqual([10, 25, 50, 75, 100, 150, 200]);
    expect(compareTableRanges(100, 300)).toEqual([25, 50, 100, 150, 200, 250, 300]);
    expect(compareTableRanges(100, 600)).toEqual([25, 50, 100, 200, 300, 400, 500, 600]);
  });
});

describe('Fleck vergleichen: Kurven', () => {
  const [z50, z100, z200] = zeroCurves(SETUP, [50, 100, 200], 300);

  it('Mündung minus Visierhöhe, auf dem Fleck 0, dahinter wie der Rechner', () => {
    [z50, z100, z200].forEach(c => {
      expect(c.ok).toBe(true);
      expect(c.cm).toHaveLength(301);
      expect(c.cm[0]).toBeCloseTo(-6.5, 6);
      expect(Math.abs(c.cm[c.zero])).toBeLessThan(0.05);
    });
    // gleiche Zahl wie computeShots ohne Wind mit Fleck-Wetter
    const [row] = computeShots({ ...SETUP, zeroRange: 50 }, { ranges: [150], weather: SETUP.zeroWeather }).rows;
    expect(z50.cm[150]).toBeCloseTo(row.dropM * 100, 6);
    // Fleck 50: auf 100 m höher als Fleck 100, auf 300 m tiefer als Fleck 200
    expect(z50.cm[100]).toBeGreaterThan(2);
    expect(z200.cm[300]).toBeGreaterThan(z50.cm[300]);
  });

  it('Bereiche im Ziel: zusammenhängend, mit höchstem Punkt', () => {
    const a = hitBands(z50.cm, 5);
    expect(a.bands).toHaveLength(1);
    expect(a.bands[0][0]).toBeGreaterThan(5);
    expect(a.bands[0][1]).toBeGreaterThan(190);
    expect(a.open).toBe(false);
    expect(a.peak).toBeGreaterThan(2.5);
    // Fleck 200 steigt zwischendurch über +5 cm: zwei Bereiche
    expect(hitBands(z200.cm, 5).bands).toHaveLength(2);
    // großes Ziel: bis ans Ende
    expect(hitBands(z200.cm, 40).open).toBe(true);
  });

  it('Bereiche aus erfundenen Werten; null = nicht erreicht', () => {
    expect(hitBands([-6, -4, 0, 3, 6, 4, -2, -9], 5)).toEqual({ bands: [[1, 3], [5, 6]], open: false, peak: 6 });
    expect(hitBands([-2, 0, 1, null], 5)).toEqual({ bands: [[0, 2]], open: true, peak: 1 });
    expect(hitBands([-9, -10], 5)).toEqual({ bands: [], open: false, peak: -9 });
  });

  it('Fleck außer Reichweite: nicht ok', () => {
    const [far] = zeroCurves({ ...SETUP, v0Ref: 60 }, [1000], 50);
    expect(far.ok).toBe(false);
  });
});

describe('Fleck vergleichen: Texte', () => {
  it('cm mit Vorzeichen, Bereiche, Zielgröße', () => {
    expect([signedCmText(2.94), signedCmText(-10.84), signedCmText(-0.04), signedCmText(null)]).toEqual(['+2,9', '−10,8', '0,0', '–']);
    expect(zeroBandText({ bands: [[10, 199]], open: false, peak: 2.9 })).toBe('trifft 10–199 m · höchstens +2,9 cm');
    expect(zeroBandText({ bands: [[9, 92], [154, 226]], open: false, peak: 5.9 })).toBe('trifft 9–92 m und 154–226 m · höchstens +5,9 cm');
    expect(zeroBandText({ bands: [[12, 300]], open: true, peak: 0 })).toBe('trifft ab 12 m bis über 300 m · höchstens 0,0 cm');
    expect(zeroBandText({ bands: [], open: false, peak: null })).toBe('trifft nirgends');
    expect(targetText(5)).toEqual({ tol: '±5 cm', size: 'Ø 10 cm' });
  });
});

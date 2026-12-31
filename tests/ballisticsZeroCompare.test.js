import { describe, expect, it } from 'vitest';
import { normalizeWeather } from '../src/js/core/ballistics/atmosphere.js';
import { buildSetup, computeShots } from '../src/js/core/ballistics/shots.js';
import { geeCheckText, geeMakerText, geePeakText, geeStaleText, signedCmText, targetText, zeroBandText } from '../src/js/core/ballistics/text.js';
import {
  cleanZero, comboGee, COMPARE_MAX, compareRange, compareTableRanges, findGee, GEE_RISE_CM, geeCheckDefault, geeInfo, geeMakerOff, hitBands,
  suggestZeros, TARGET_RANGE, zeroChoices, zeroCurves
} from '../src/js/core/ballistics/zeroCompare.js';
import { sanitizeAmmoBallistics } from '../src/js/core/ammo.js';
import { sanitizeCombo } from '../src/js/core/combos.js';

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

// Scheitel bis zum Fleck (cm über der Visierlinie)
const peakTo = (setup, zero) => Math.max(...zeroCurves(setup, [zero], zero)[0].cm);

describe('GEE (Jagd)', () => {
  it('größter Fleck in ganzen Metern mit Scheitel ≤ 4 cm', () => {
    expect(GEE_RISE_CM).toBe(4);
    const gee = findGee(SETUP);
    expect(gee).toBe(179);
    expect(peakTo(SETUP, gee)).toBeLessThanOrEqual(4);
    expect(peakTo(SETUP, gee + 1)).toBeGreaterThan(4);
    // höherer Scheitel erlaubt → weiter
    expect(findGee(SETUP, 6)).toBeGreaterThan(gee);
  });

  it('Einschießhilfe, Scheitel und Fleckschuss-Bereich', () => {
    const info = geeInfo(SETUP);
    expect(info).toMatchObject({ gee: 179, riseCm: 4, peakAtM: 115, band: [16, 204], checkM: 100, checkClicks: 4 });
    expect(info.checkCm).toBeCloseTo(3.79, 2);
    // Einschieß-Entfernung frei wählbar (G5 B), Klicks in MOA
    expect(geeInfo(SETUP, { checkM: 50 }).checkM).toBe(50);
    expect(geeInfo({ ...SETUP, optic: { unit: 'moa', clickValue: 0.25 } }).checkClicks).toBe(5);
    expect(geeInfo({ ...SETUP, optic: { unit: 'mrad', clickValue: null } }).checkClicks).toBeNull();
    // KK: GEE unter 100 m → auf 50 m einschießen
    const kk = geeInfo({ ...SETUP, bc: 0.12, v0Ref: 327, sightHeight: 0.055 });
    expect(kk).toMatchObject({ gee: 69, checkM: 50 });
    expect([geeCheckDefault(100), geeCheckDefault(99)]).toEqual([100, 50]);
  });

  it('Kombination mit Häkchen: GEE aus den Stammdaten, eingetragener Fleck veraltet, Herstellerangabe', () => {
    const refs = {
      weapons: [{ id: 'w', name: 'Testbüchse', calibers: ['.223 Rem'], barrels: [] }],
      optics: [{ id: 'o', name: 'Testoptik', unit: 'mrad', clickValue: 0.1 }],
      ammo: [{ id: 'a', name: 'Testmunition', caliber: '.223 Rem', bulletWeight: '55', velocity: '884', velocityUnit: 'm/s', ballistics: { dragModel: 'g1', bc: 0.243, geeM: 195 } }]
    };
    const combo = sanitizeCombo({ weaponId: 'w', caliber: '.223 Rem', opticId: 'o', ammoId: 'a', sightHeightMm: 65, zeroDistanceM: 179, zeroGee: true });
    expect(comboGee({ ...combo, zeroGee: undefined }, refs, buildSetup)).toBeNull();
    const g = comboGee(combo, refs, buildSetup);
    expect(g).toMatchObject({ ok: true, gee: 179, stale: false, makerM: 195 });
    expect(geeMakerOff(g.gee, g.makerM)).toBe(true);
    expect(geeMakerOff(179, 185)).toBe(false);
    expect(comboGee({ ...combo, zeroDistanceM: 170 }, refs, buildSetup).stale).toBe(true);
    expect(comboGee({ ...combo, sightHeightMm: null }, refs, buildSetup)).toEqual({ ok: false, missing: ['Visierhöhe'] });
  });

  it('Datenfelder: nur gespeichert, wenn gesetzt', () => {
    const base = { weaponId: 'w', caliber: '.223 Rem', opticId: 'o', ammoId: 'a' };
    const plain = sanitizeCombo(base);
    expect('zeroGee' in plain || 'geeCheckM' in plain).toBe(false);
    expect(sanitizeCombo({ ...base, zeroGee: true, geeCheckM: '100' })).toMatchObject({ zeroGee: true, geeCheckM: 100 });
    expect('geeCheckM' in sanitizeCombo({ ...base, zeroGee: false, geeCheckM: 100 })).toBe(false);
    expect(sanitizeAmmoBallistics({ bc: 0.3 })).not.toHaveProperty('geeM');
    expect(sanitizeAmmoBallistics({ geeM: '175' })).toMatchObject({ geeM: 175 });
    expect(sanitizeAmmoBallistics({ geeM: 5 })).toBeNull();
  });

  it('Texte', () => {
    const info = geeInfo(SETUP);
    expect(geeCheckText(info, 4)).toBe('auf 100 m 3,8 cm hoch treffen (▲ 4 Klicks gegenüber Fleck 100 m)');
    expect(geeCheckText(info)).toBe('auf 100 m 3,8 cm hoch treffen');
    expect(geeCheckText({ checkM: 200, checkCm: -1.24 }, -1)).toBe('auf 200 m 1,2 cm tief treffen (▼ 1 Klick gegenüber Fleck 200 m)');
    expect(geePeakText(info)).toBe('höchstens +4,0 cm bei 115 m · Fleckschuss-Bereich ±4 cm: 16–204 m');
    expect(geeMakerText(179, 175, false)).toEqual({ text: 'Hersteller: 175 m · gerechnet 179 m', hint: '' });
    expect(geeMakerText(179, null, false).text).toBe('');
    expect(geeMakerText(179, 195, true).hint).toMatch(/BC, V0 und Visierhöhe prüfen/);
    expect(geeStaleText(165, 169)).toBe('GEE jetzt 165 m, eingetragen 169 m.');
  });
});

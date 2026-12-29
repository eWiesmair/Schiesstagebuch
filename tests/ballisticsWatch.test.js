// „Für Uhr kopieren“: Text für die Uhr-App (Format STB1), Rundreise Text → Rechnung, Rückmeldung. Nur erfundene Testdaten.
import { describe, expect, it } from 'vitest';
import { buildSetup, computeShots } from '../src/js/core/ballistics/shots.js';
import { watchCopyText } from '../src/js/core/ballistics/text.js';
import { buildWatchText, parseWatchText, watchDistance, WATCH_FORMAT } from '../src/js/core/ballistics/watchExport.js';
import { sanitizeCombo } from '../src/js/core/combos.js';
import { OPTIC_CATALOG, sanitizeOptic } from '../src/js/core/optics.js';

const fromCatalog = (catalogId, id) => sanitizeOptic({ ...OPTIC_CATALOG.find(c => c.catalogId === catalogId), id });
const weapons = [
  { id: 'w1', name: 'Testbüchse KK', calibers: ['.22 lr'], barrels: [{ caliber: '.22 lr', lengthMm: 457, twistIn: 16, twistDir: 'right' }] },
  { id: 'w2', name: 'Testgewehr; AR|15', calibers: ['.223 Rem'], barrels: [] }
];
const optics = [fromCatalog('vo-paragon-3-15x50', 'o1'), fromCatalog('vo-constantine-1-8x24', 'o2'), { id: 'o3', name: 'Testoptik MOA', unit: 'moa', clickValue: 0.25, focalPlane: 'ffp' }];
const ammo = [
  {
    id: 'a1', name: 'Testmarke Match 40gr', caliber: '.22 lr', bulletWeight: '40', velocity: '327', velocityUnit: 'm/s',
    ballistics: { dragModel: 'kk', bc: 0.12, bulletLengthMm: 12.7, bulletDiameterMm: 5.7, tempCoef: 0.8 }
  },
  { id: 'a2', name: 'Testmarke 55gr', caliber: '.223 Rem', bulletWeight: '55', velocity: '3000', velocityUnit: 'fps', ballistics: { dragModel: 'g1', bc: 0.243 } }
];
const refs = { weapons, optics, ammo };
const kk = sanitizeCombo({ id: 'c1', name: 'KK Test', weaponId: 'w1', caliber: '.22 lr', opticId: 'o1', ammoId: 'a1', sightHeightMm: 55, zeroDistanceM: 50, zeroTempC: 8, zeroPressureHpa: 978 });
const ar = sanitizeCombo({ id: 'c2', weaponId: 'w2', caliber: '.223 Rem', opticId: 'o2', ammoId: 'a2', sightHeightMm: 65, zeroDistanceM: 100, measuredV0: 905, truing: { kind: 'bc', bcFactor: 0.95 } });
const moa = sanitizeCombo({ id: 'c3', name: 'MOA Test', weaponId: 'w2', caliber: '.223 Rem', opticId: 'o3', ammoId: 'a2', sightHeightMm: 50, zeroDistanceM: 100 });
const broken = sanitizeCombo({ id: 'c4', name: 'Unvollständig', weaponId: 'w1', caliber: '.22 lr', opticId: 'o1', ammoId: 'a1', zeroDistanceM: 50 });

describe('Für Uhr kopieren: Text', () => {
  it('kopiert alle rechenbaren Kombinationen, nennt die anderen mit Grund', () => {
    const out = buildWatchText([kk, broken, ar], refs, { date: '2026-12-29' });
    expect(out.included).toEqual(['KK Test', 'Testgewehr; AR|15']);
    expect(out.skipped).toEqual([{ name: 'Unvollständig', missing: ['Visierhöhe'] }]);
    expect(out.text.startsWith(`${WATCH_FORMAT};2026-12-29;2|`)).toBe(true);
    expect(out.text.split('|')).toHaveLength(3);
    expect(out.bytes).toBe(new TextEncoder().encode(out.text).length);
    expect(out.bytes).toBeLessThan(800);
  });

  it('Trennzeichen in Namen werden entfernt, Namen gekürzt', () => {
    const { text } = buildWatchText([ar], refs);
    const name = text.split('|')[1].split(';')[0];
    expect(name).toBe('Testgewehr AR 15');
    expect(text.split('|')[1].split(';')).toHaveLength(24);
    const sub = buildWatchText([kk], refs).text.split('|')[1].split(';')[1];
    expect(sub).toBe('Vector Optics Paragon 3-15x50');
  });

  it('ohne rechenbare Kombination kein Text', () => {
    expect(buildWatchText([broken], refs)).toEqual({ text: '', included: [], skipped: [{ name: 'Unvollständig', missing: ['Visierhöhe'] }], bytes: 0 });
    expect(buildWatchText([], refs).text).toBe('');
  });

  it('Entfernungen auf der Uhr: 5 m bei kurzem Fleck, sonst 10 m; Bereich aus dem Tafel-Raster', () => {
    expect(watchDistance(kk)).toEqual({ step: 5, min: 25, max: 200 });
    expect(watchDistance(ar)).toEqual({ step: 10, min: 100, max: 600 });
    expect(watchDistance(ar, { from: 50, to: 800, step: 25 })).toEqual({ step: 10, min: 50, max: 800 });
  });

  it('Optik: Ausgabe, Bildebene, Vergrößerung, Fallpunkte', () => {
    const [a, b, c] = parseWatchText(buildWatchText([kk, ar, moa], refs, { calc: { modes: { c1: 'combined' } } }).text).combos;
    expect(a).toMatchObject({ mode: 'combined', modes: ['turret', 'reticle', 'combined'], bdc: [], optic: { focalPlane: 'sfp', calibrationMag: 10, magMin: 3, magMax: 15, unit: 'mrad', clickValue: 0.1 } });
    expect(b.optic.focalPlane).toBe('ffp');
    expect(b.bdc.map(x => x.label)).toEqual(['Querstrich', '4', '5', '6', '7', '8']);
    expect(b.bdc[2].mrad).toBe(2.76);
    expect(c).toMatchObject({ mode: 'turret', optic: { unit: 'moa', clickValue: 0.25 } });
  });

  it('kein STB1 oder falsche Anzahl → null', () => {
    expect(parseWatchText('')).toBeNull();
    expect(parseWatchText('STB2;2026-12-29;0')).toBeNull();
    expect(parseWatchText('STB1;2026-12-29;2|x')).toBeNull();
  });
});

describe('Für Uhr kopieren: Rundreise', () => {
  const conditions = { ranges: [25, 50, 100, 200, 300, 500], weather: { tempC: 3, pressureHpa: 960, humidity: 70 }, wind: { speed: 4, clock: 3 }, lookAngleDeg: 5 };

  it('aus dem Text gelesen rechnet die Uhr wie die App (samt Abgleich und Drall)', () => {
    const parsed = parseWatchText(buildWatchText([kk, ar, moa], refs).text);
    [kk, ar, moa].forEach((combo, i) => {
      const app = computeShots(buildSetup(combo, refs).setup, conditions);
      const watch = computeShots(parsed.combos[i].setup, conditions);
      expect(watch.ok).toBe(true);
      app.rows.forEach((row, j) => {
        if (!row) return expect(watch.rows[j]).toBeNull();
        expect(Math.abs(watch.rows[j].upMrad - row.upMrad)).toBeLessThan(0.005);
        expect(Math.abs(watch.rows[j].rightMrad - row.rightMrad)).toBeLessThan(0.005);
      });
    });
    expect(parsed.combos[0].setup.spin).toMatchObject({ twistIn: 16, twistDir: 'right' });
    expect(parsed.combos[1].setup.bc).toBeCloseTo(0.243 * 0.95, 4);
  });
});

describe('Für Uhr kopieren: Rückmeldung', () => {
  it('Anzahl, Größe, Namen, fehlende Angaben', () => {
    expect(watchCopyText({ included: ['A', 'B'], skipped: [{ name: 'C', missing: ['V0 (Munition oder gemessen)'] }, { name: 'D', missing: ['Visierhöhe', 'Optik'] }], bytes: 512 }))
      .toEqual({ title: 'Kopiert: 2 Kombinationen · 0,5 KB', names: 'A · B', skipped: 'Nicht dabei: C: V0 (Munition oder gemessen) fehlt; D: Visierhöhe, Optik fehlen' });
    expect(watchCopyText({ included: ['A'], skipped: [], bytes: 20 })).toEqual({ title: 'Kopiert: 1 Kombination · 0,1 KB', names: 'A', skipped: '' });
    expect(watchCopyText({ included: [], skipped: [], bytes: 0 }).title).toBe('Nichts kopiert: keine Kombination vollständig');
  });
});

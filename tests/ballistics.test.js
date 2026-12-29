import { describe, expect, it } from 'vitest';
import { airDensity, normalizeWeather, speedOfSound, STANDARD_WEATHER } from '../src/js/core/ballistics/atmosphere.js';
import { dragCoefficient, dragTableFor, G1, G7 } from '../src/js/core/ballistics/dragTables.js';
import { buildSetup, checkRanges, computeShots, muzzleVelocity, resultNotes } from '../src/js/core/ballistics/shots.js';
import { aerodynamicJump, millerStability, spinDrift, stabilityRating } from '../src/js/core/ballistics/stability.js';
import {
  EARTH_OMEGA, earthRotation, findZeroElevation, flyTrajectory, GRAVITY, sonicCrossing, windVector
} from '../src/js/core/ballistics/trajectory.js';
import {
  comboLabel, comboRowText, countCombosUsing, describeCombo, parseVelocityText, resolveCombo, sanitizeCombo, sanitizeComboList
} from '../src/js/core/combos.js';

// Erfundene Beispieldaten (keine echten Messwerte)
const KK = { v0: 327, bc: 0.12, dragModel: 'g1', sightHeight: 0.055 };
const BIG = { v0: 792, bc: 0.462, dragModel: 'g1', sightHeight: 0.04 };

describe('Widerstands-Normtabellen', () => {
  it('G1 und G7: aufsteigende Machzahlen, Werte im üblichen Bereich', () => {
    [G1, G7].forEach(t => {
      t.slice(1).forEach(([m], i) => expect(m).toBeGreaterThan(t[i][0]));
      t.forEach(([, cd]) => { expect(cd).toBeGreaterThan(0.1); expect(cd).toBeLessThan(0.7); });
    });
    expect(G1).toHaveLength(79);
    expect(G7).toHaveLength(84);
  });

  it('Cd linear zwischen Stützstellen, außerhalb der Randwert; KK rechnet wie G1', () => {
    expect(dragCoefficient(G1, 1)).toBe(0.4805);
    expect(dragCoefficient(G1, 0.9875)).toBeCloseTo((0.4448 + 0.4805) / 2, 10);
    expect(dragCoefficient(G7, -1)).toBe(0.1198);
    expect(dragCoefficient(G7, 9)).toBe(0.1618);
    expect(dragTableFor('kk')).toBe(G1);
    expect(dragTableFor('g7')).toBe(G7);
    expect(dragTableFor('')).toBe(G1);
  });
});

describe('Atmosphäre', () => {
  it('Standardwetter: Dichte 1,225 kg/m³, Schall 340 m/s', () => {
    expect(airDensity(STANDARD_WEATHER)).toBeCloseTo(1.225, 3);
    expect(speedOfSound(STANDARD_WEATHER)).toBeCloseTo(340.3, 1);
  });

  it('kalt und hoher Druck → dichter; feucht → leichter; fehlende Werte → Standard', () => {
    expect(airDensity({ tempC: -10, pressureHpa: 1030 })).toBeGreaterThan(airDensity(STANDARD_WEATHER));
    expect(airDensity({ tempC: 25, pressureHpa: 1013.25, humidity: 80 })).toBeLessThan(airDensity({ tempC: 25, pressureHpa: 1013.25 }));
    expect(normalizeWeather({ tempC: 5 })).toEqual({ tempC: 5, pressureHpa: 1013.25, humidity: 0 });
    expect(normalizeWeather({ humidity: 140 }).humidity).toBe(100);
  });
});

describe('Flugbahn', () => {
  it('ohne Luftwiderstand (riesiger BC) genau die Wurfparabel', () => {
    const v0 = 300;
    const elevation = 0.01;
    const ranges = [100, 300, 600];
    const pts = flyTrajectory({ v0, bc: 1e9, dragModel: 'g1', elevation, sightHeight: 0, weather: {}, ranges });
    pts.forEach((p, i) => {
      const x = ranges[i];
      const y = x * Math.tan(elevation) - (GRAVITY * x * x) / (2 * v0 * v0 * Math.cos(elevation) ** 2);
      expect(p.up).toBeCloseTo(y, 5);
      expect(p.time).toBeCloseTo(x / (v0 * Math.cos(elevation)), 5);
    });
  });

  it('Fleck: auf der Fleck-Entfernung liegt das Geschoss auf der Visierlinie', () => {
    const elevation = findZeroElevation({ ...KK, zeroRange: 50, weather: {} });
    const [p] = flyTrajectory({ ...KK, elevation, weather: {}, ranges: [50] });
    expect(Math.abs(p.up)).toBeLessThan(1e-5);
    // davor über der Visierlinie (Bogen), weit dahinter darunter
    const [near, far] = flyTrajectory({ ...KK, elevation, weather: {}, ranges: [5, 100] });
    expect(near.up).toBeLessThan(0); // Mündung liegt unter der Visierlinie
    expect(far.up).toBeLessThan(-0.1);
  });

  it('Schrittweite: halbe Schrittweite ändert 300 m um weniger als 0,002 mrad', () => {
    const elevation = findZeroElevation({ ...BIG, zeroRange: 100, weather: {} });
    const [a] = flyTrajectory({ ...BIG, elevation, weather: {}, ranges: [300] });
    const [b] = flyTrajectory({ ...BIG, elevation, weather: {}, ranges: [300], step: 0.00025 });
    expect(Math.abs((a.up - b.up) / 300) * 1000).toBeLessThan(0.002);
  });

  it('Wind: 3 Uhr drückt nach links, 9 Uhr gleich weit nach rechts, 12 Uhr nicht zur Seite', () => {
    expect(windVector({ speed: 4, clock: 3 })[2]).toBeCloseTo(-4, 10);
    expect(windVector({ speed: 4, clock: 12 })[0]).toBeCloseTo(-4, 10);
    const elevation = findZeroElevation({ ...BIG, zeroRange: 100, weather: {} });
    const fly = (wind) => flyTrajectory({ ...BIG, elevation, weather: {}, wind, ranges: [500] })[0];
    const right = fly({ speed: 4, clock: 3 }).right;
    expect(right).toBeLessThan(-0.3);
    expect(fly({ speed: 4, clock: 9 }).right).toBeCloseTo(-right, 6);
    expect(Math.abs(fly({ speed: 4, clock: 12 }).right)).toBeLessThan(1e-9);
    // Gegenwind bremst → mehr Fall als Rückenwind
    expect(fly({ speed: 4, clock: 12 }).up).toBeLessThan(fly({ speed: 4, clock: 6 }).up);
  });

  it('Schusswinkel bergauf: weniger Korrektur als waagrecht', () => {
    const elevation = findZeroElevation({ ...BIG, zeroRange: 100, weather: {} });
    const [flat] = flyTrajectory({ ...BIG, elevation, weather: {}, ranges: [400] });
    const [up] = flyTrajectory({ ...BIG, elevation, weather: {}, ranges: [400], lookAngle: Math.PI / 6 });
    expect(up.up).toBeLessThan(0);
    expect(up.up).toBeGreaterThan(flat.up);
  });

  it('Luftwiderstand: das Geschoss wird langsamer, Unterschall wird erkannt', () => {
    const elevation = findZeroElevation({ ...BIG, zeroRange: 100, weather: {} });
    const ranges = Array.from({ length: 200 }, (_, i) => (i + 1) * 5);
    const pts = flyTrajectory({ ...BIG, elevation, weather: {}, ranges });
    pts.slice(1).forEach((p, i) => expect(p.velocity).toBeLessThan(pts[i].velocity));
    const at = sonicCrossing(pts);
    expect(at).toBeGreaterThan(600);
    expect(pts[at / 5 - 1].mach).toBeLessThan(1);
    expect(sonicCrossing(flyTrajectory({ ...KK, elevation: 0.004, weather: {}, ranges: [50, 100] }))).toBeNull();
  });
});

// Unabhängige Referenz: py-ballisticcalc 2.1.0 (Fleck bei 15 °C / 1013,25 hPa / 0 % Feuchte, ohne Drall-Abdrift;
// Wind 4,4704 m/s von rechts). Werte: [Entfernung m, Korrektur in NATO-Strich (6400), Seite m, v m/s, Zeit s].
describe('Flugbahn gegen Referenzrechnung (py-ballisticcalc)', () => {
  const MIL_TO_MRAD = ((2 * Math.PI) / 6400) * 1000;
  const CASES = [
    ['KK G1 0,12 · 327 m/s · Fleck 50 m', { bc: 0.12, dragModel: 'g1', v0: 327, sightHeight: 0.055, zero: 50 }, {},
      [[25, 0.187, 0, 309.5, 0.0787], [50, 0.004, 0, 295.3, 0.1614], [100, -2.297, 0, 272.8, 0.3378], [150, -5.301, 0, 254.7, 0.5277]]],
    ['G1 0,462 · 792 m/s · Wind 3 Uhr', { bc: 0.462, dragModel: 'g1', v0: 792, sightHeight: 0.04, zero: 100 }, { wind: { speed: 4.4704, clock: 3 } },
      [[100, 0.001, -0.0242, 728.4, 0.1317], [300, -1.736, -0.2367, 610.1, 0.4317], [600, -5.819, -1.0876, 457.3, 1.0009], [900, -12.082, -2.7839, 348.5, 1.7591]]],
    ['G7 0,223 · 838 m/s', { bc: 0.223, dragModel: 'g7', v0: 838, sightHeight: 0.05, zero: 100 }, {},
      [[100, 0, 0, 769.6, 0.1245], [300, -1.461, 0, 642.6, 0.409], [600, -5.126, 0, 474.7, 0.952], [1000, -13.721, 0, 312.8, 2.0202]]],
    ['G7 0,223 · 838 m/s · −5 °C / 950 hPa', { bc: 0.223, dragModel: 'g7', v0: 838, sightHeight: 0.05, zero: 100 }, { weather: { tempC: -5, pressureHpa: 950, humidity: 0 } },
      [[100, 0.001, 0, 770.3, 0.1245], [300, -1.457, 0, 644.1, 0.4085], [600, -5.1, 0, 477.7, 0.9492], [1000, -13.595, 0, 307.4, 2.0136]]]
  ];
  it.each(CASES)('%s: Korrektur ±0,01 mrad, v ±0,3 m/s, Zeit ±1 ms, Seite ±3 mm', (_, g, c, rows) => {
    const { zero, ...gun } = g;
    const elevation = findZeroElevation({ ...gun, zeroRange: zero, weather: STANDARD_WEATHER });
    const pts = flyTrajectory({ ...gun, elevation, weather: c.weather || STANDARD_WEATHER, wind: c.wind, ranges: rows.map((r) => r[0]) });
    rows.forEach(([range, mil, side, v, t], i) => {
      const p = pts[i];
      expect(Math.abs(Math.atan2(p.up, range) * 1000 - mil * MIL_TO_MRAD)).toBeLessThan(0.01);
      expect(Math.abs(p.velocity - v)).toBeLessThan(0.3);
      expect(Math.abs(p.time - t)).toBeLessThan(0.001);
      expect(Math.abs(p.right - side)).toBeLessThan(0.003);
    });
  });
});

describe('Drall', () => {
  it('Miller: gewohnter Bereich, Formel mit Umrechnung, Bewertung', () => {
    // .308, 168 gr, 30,9 mm lang, Drall 1:12″, 2800 fps, Standardwetter
    const spin = { massGr: 168, diameterMm: 7.8232, lengthMm: 30.861, twistIn: 12 };
    const sg = millerStability(spin, 2800 * 0.3048, { tempC: 15, pressureHpa: 1013.25 });
    const d = 0.308;
    const l = 1.215 / d;
    const t = 12 / d;
    expect(sg).toBeCloseTo((30 * 168) / (t * t * d ** 3 * l * (1 + l * l)), 2);
    expect(sg).toBeGreaterThan(1.5);
    expect(sg).toBeLessThan(2);
    expect(millerStability({ ...spin, twistIn: 16 }, 2800 * 0.3048, {})).toBeLessThan(1.4);
    expect(millerStability({ ...spin, lengthMm: null }, 800, {})).toBeNull();
    expect(stabilityRating(0.9)).toBe('instabil');
    expect(stabilityRating(1.2)).toBe('grenzwertig');
    expect(stabilityRating(1.8)).toBe('stabil');
    expect(stabilityRating(null)).toBe('');
  });

  it('Abdrift: Rechtsdrall nach rechts, Linksdrall nach links, wächst mit der Zeit', () => {
    expect(spinDrift(1.8, 1)).toBeCloseTo(1.25 * 3 * 0.0254, 10);
    expect(spinDrift(1.8, 1, 'left')).toBeCloseTo(-spinDrift(1.8, 1), 10);
    expect(spinDrift(1.8, 2)).toBeGreaterThan(spinDrift(1.8, 1));
    expect(spinDrift(null, 1)).toBe(0);
  });
});

/* ------------------------------ Kombination ------------------------------ */
const weapons = [{ id: 'w1', name: 'Testbüchse KK', calibers: ['.22 lr'], barrels: [{ caliber: '.22 lr', lengthMm: 457, twistIn: 16, twistDir: 'right' }] }];
const optics = [
  { id: 'o1', name: 'Testoptik', unit: 'mrad', clickValue: 0.1 },
  { id: 'o2', name: 'Testoptik MOA', unit: 'moa', clickValue: 0.25 }
];
const ammo = [{
  id: 'a1', name: 'Testmarke Match .22 lr 40gr', caliber: '.22 lr', bulletWeight: '40', velocity: '327', velocityUnit: 'm/s',
  ballistics: { dragModel: 'kk', bc: 0.12, bulletLengthMm: 12.7, bulletDiameterMm: 5.7, testBarrelMm: 610, tempCoef: 0.8 }
}];
const refs = { weapons, optics, ammo };
const combo = (extra = {}) => sanitizeCombo({ weaponId: 'w1', caliber: '.22 lr', opticId: 'o1', ammoId: 'a1', sightHeightMm: 55, zeroDistanceM: 50, ...extra });

describe('Kombination: Datensatz', () => {
  it('Pflicht sind Waffe, Optik und Munition; Zahlen im Bereich, sonst null', () => {
    expect(sanitizeCombo({ weaponId: 'w1', opticId: 'o1' })).toBeNull();
    expect(combo({ sightHeightMm: '55,5', zeroDistanceM: 'viel', zeroTempC: -60, measuredV0: '330' })).toMatchObject({
      sightHeightMm: 55.5, zeroDistanceM: null, zeroTempC: null, measuredV0: 330, name: '', remark: ''
    });
    expect(combo().id).toMatch(/^cmb_/);
    const list = sanitizeComboList([combo({ id: 'x' }), combo({ id: 'x' }), null, {}]);
    expect(list).toHaveLength(2);
    expect(new Set(list.map(c => c.id)).size).toBe(2);
  });

  it('V0-Eingabe: m/s oder fps', () => {
    expect(parseVelocityText('327')).toEqual({ value: 327 });
    expect(parseVelocityText('1073 fps')).toEqual({ value: 327.1 });
    expect(parseVelocityText('')).toEqual({ value: null });
    expect(parseVelocityText('schnell')).toBeNull();
    expect(parseVelocityText('5')).toBeNull();
  });

  it('Name, Untertitel und fehlende Stammdaten', () => {
    expect(comboLabel(combo(), refs)).toBe('Testbüchse KK · Testoptik · Testmarke Match .22 lr 40gr');
    expect(comboLabel(combo({ name: 'Meine KK' }), refs)).toBe('Meine KK');
    expect(describeCombo(combo({ measuredV0: 330 }), refs)).toBe('.22 lr · Fleck 50 m · Visierhöhe 55 mm · V0 330 m/s (gemessen)');
    expect(comboLabel(combo({ opticId: 'weg' }), refs)).toBe('Testbüchse KK · Optik fehlt · Testmarke Match .22 lr 40gr');
    expect(describeCombo(combo({ opticId: 'weg' }), refs)).toContain('fehlt: Optik');
    expect(describeCombo(combo({ caliber: '9x19' }), refs)).toContain('Kaliber fehlt an der Waffe');
    expect(resolveCombo(combo(), refs).caliberOk).toBe(true);
    expect(comboRowText(combo(), refs)).toEqual({ title: 'Testbüchse KK', gear: 'Testoptik · Testmarke Match .22 lr 40gr' });
    expect(comboRowText(combo({ name: 'Meine KK', ammoId: 'weg' }), refs)).toEqual({ title: 'Meine KK', gear: 'Testbüchse KK · Testoptik · Munition fehlt' });
    expect(countCombosUsing([combo(), combo({ opticId: 'o2' })], 'opticId', 'o1')).toBe(1);
  });
});

describe('Kombination: Rechnung', () => {
  it('fehlende Angaben werden genannt', () => {
    const r = buildSetup(combo({ sightHeightMm: null, opticId: 'weg' }), { ...refs, ammo: [{ ...ammo[0], ballistics: null }] });
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(['Optik', 'BC der Munition', 'Visierhöhe']);
  });

  it('Hinweise: KK-Modell, kurzer Lauf ohne gemessene V0, fehlendes Widerstandsmodell', () => {
    expect(buildSetup(combo(), refs).hints).toEqual([
      'Das KK-Modell rechnet wie G1 mit dem BC der Packung. Mit deinen Treffern gleichst du es später ab.',
      'Lauf (457 mm) kürzer als der Testlauf (610 mm): V0 möglichst messen.'
    ]);
    expect(buildSetup(combo({ measuredV0: 320 }), refs).hints).toHaveLength(1);
    const noModel = { ...refs, ammo: [{ ...ammo[0], ballistics: { ...ammo[0].ballistics, dragModel: '' } }] };
    expect(buildSetup(combo(), noModel).hints[0]).toBe('Widerstandsmodell nicht angegeben, G1 wird verwendet.');
  });

  it('V0: Packung bei 15 °C, gemessene V0 bei der Fleck-Temperatur, Temperatur-Einfluss', () => {
    const pack = buildSetup(combo(), refs).setup;
    expect(muzzleVelocity(pack, 15)).toBe(327);
    expect(muzzleVelocity(pack, 5)).toBeCloseTo(319, 10);
    const measured = buildSetup(combo({ measuredV0: 320, zeroTempC: 20 }), refs).setup;
    expect(muzzleVelocity(measured, 20)).toBe(320);
    const fps = buildSetup(combo(), { ...refs, ammo: [{ ...ammo[0], velocity: '1073', velocityUnit: 'fps' }] }).setup;
    expect(fps.v0Ref).toBeCloseTo(327.05, 2);
  });

  it('Korrekturen: Fleck 0, darüber hinaus hoch, Klicks in der Einheit der Optik', () => {
    const { setup } = buildSetup(combo(), refs);
    const r = computeShots(setup, { ranges: [25, 50, 100] });
    expect(r.ok).toBe(true);
    const [near, zero, far] = r.rows;
    expect(Math.abs(zero.upMrad)).toBeLessThan(0.001);
    expect(zero.upClicks).toBe(0);
    expect(far.upMrad).toBeGreaterThan(1.5);
    expect(far.upMrad).toBeLessThan(3.5);
    expect(far.upClicks).toBe(Math.round(far.upMrad / 0.1));
    expect(Math.abs(near.upMrad)).toBeLessThan(0.5);
    expect(far.velocity).toBeLessThan(zero.velocity);
    expect(far.energyJ).toBeCloseTo(0.5 * 40 * 0.06479891e-3 * far.velocity ** 2, 6);
    expect(r.sg).toBeGreaterThan(0.8);
    expect(r.startMach).toBeLessThan(1);
    expect(r.sonicAt).toBeNull();
    // MOA-Optik mit 1/4 MOA je Klick
    const moa = computeShots(buildSetup(combo({ opticId: 'o2' }), refs).setup, { ranges: [100] }).rows[0];
    expect(moa.upClicks).toBe(Math.round((moa.upMrad * 10.8 / Math.PI) / 0.25));
  });

  it('Kälte (langsamere V0) → mehr Höhe; Seitenwind → Korrektur gegen den Wind', () => {
    const { setup } = buildSetup(combo(), refs);
    const warm = computeShots(setup, { ranges: [100] }).rows[0];
    const cold = computeShots(setup, { ranges: [100], weather: { tempC: -5 } }).rows[0];
    expect(cold.upMrad).toBeGreaterThan(warm.upMrad);
    const windy = computeShots(setup, { ranges: [100], wind: { speed: 3, clock: 3 } }).rows[0];
    expect(windy.rightMrad).toBeGreaterThan(0.5); // Wind von rechts → nach rechts korrigieren
    expect(windy.rightClicks).toBeGreaterThan(0);
  });

  it('Seite getrennt nach Wind und Drall: Summe = Lage des Treffers, Wind von hinten schiebt nicht, am Fleck kein Drall', () => {
    const { setup } = buildSetup(combo(), refs);
    const at = (wind, s = setup) => computeShots(s, { ranges: [50, 200], wind }).rows;
    const [zero, far] = at({ speed: 2, clock: 6 });
    expect(Math.abs(zero.spinM)).toBeLessThan(0.0005);
    expect(Math.abs(far.windM)).toBeLessThan(1e-9);
    expect(far.spinM).toBeGreaterThan(0.01); // Rechtsdrall → Treffer rechts
    expect(far.rightMrad).toBeLessThan(0); // → Korrektur nach links
    const side = at({ speed: 2, clock: 3 })[1];
    expect(side.windM).toBeLessThan(-0.1); // Wind von rechts → Treffer links
    expect(side.windM + side.spinM).toBeCloseTo(side.driftM, 12);
    expect(at({ speed: 2, clock: 3 }, { ...setup, spin: null })[1].spinM).toBeNull();
  });

  it('Fleck nicht erreichbar → Fehlermeldung; Kontroll-Entfernungen nach Fleck', () => {
    const { setup } = buildSetup(combo({ zeroDistanceM: 2000 }), { ...refs, ammo: [{ ...ammo[0], velocity: '60' }] });
    expect(computeShots(setup, { ranges: [100] })).toMatchObject({ ok: false });
    expect(checkRanges(50)).toEqual([25, 50, 100]);
    expect(checkRanges(100)).toEqual([100, 200, 300]);
    expect(checkRanges(null)).toEqual([100, 200, 300]);
  });
});

/* ---------------------- Erddrehung und Sprung (Phase 4) ---------------------- */
// Unabhängige Referenz: py-ballisticcalc 3.1.1 (Shot mit latitude/azimuth gegen ohne, gleicher Abgangswinkel,
// G7 0,223 · 838 m/s · Visierhöhe 50 mm · Fleck 100 m · ICAO-Standardatmosphäre). Werte: [Entfernung m, Höhe cm, Seite cm].
describe('Erddrehung (Coriolis)', () => {
  const GUN = { bc: 0.223, dragModel: 'g7', v0: 838, sightHeight: 0.05 };
  const RANGES = [300, 600, 1000];
  const elevation = findZeroElevation({ ...GUN, zeroRange: 100, weather: STANDARD_WEATHER });
  const base = flyTrajectory({ ...GUN, elevation, weather: STANDARD_WEATHER, ranges: RANGES });
  const REF = [
    ['48° N, nach Ost', 48, 90, [[300, 0.57, 0.64], [600, 2.52, 2.8], [1000, 8.17, 9.08]]],
    ['48° N, nach Nord', 48, 0, [[300, 0, 0.64], [600, 0, 2.81], [1000, 0, 9.15]]],
    ['48° N, nach West', 48, 270, [[300, -0.57, 0.64], [600, -2.52, 2.8], [1000, -8.17, 9.08]]],
    ['30° S, nach Nordost', -30, 45, [[300, 0.52, -0.43], [600, 2.31, -1.88], [1000, 7.48, -6.04]]]
  ];
  it.each(REF)('%s: Abweichung wie die Referenz (±0,05 cm)', (_, latitudeDeg, azimuthDeg, rows) => {
    const turned = flyTrajectory({ ...GUN, elevation, weather: STANDARD_WEATHER, ranges: RANGES, coriolis: { latitudeDeg, azimuthDeg } });
    rows.forEach(([, up, right], i) => {
      expect(Math.abs((turned[i].up - base[i].up) * 100 - up)).toBeLessThan(0.05);
      expect(Math.abs((turned[i].right - base[i].right) * 100 - right)).toBeLessThan(0.05);
    });
  });

  it('Drehvektor: Pol nur senkrecht, Äquator nach Nord ohne Wirkung; ohne Richtung nur seitlich; ohne Breite aus', () => {
    expect(earthRotation({ latitudeDeg: 90, azimuthDeg: 0 })[1]).toBeCloseTo(EARTH_OMEGA, 12);
    const eq = earthRotation({ latitudeDeg: 0, azimuthDeg: 0 });
    expect(eq[0]).toBeCloseTo(EARTH_OMEGA, 12);
    expect(Math.abs(eq[1]) + Math.abs(eq[2])).toBeLessThan(1e-12);
    expect(earthRotation({ latitudeDeg: 48, azimuthDeg: null })).toEqual([0, EARTH_OMEGA * Math.sin((48 * Math.PI) / 180), 0]);
    expect(earthRotation({ latitudeDeg: null, azimuthDeg: 90 })).toBeNull();
    expect(earthRotation(null)).toBeNull();
  });

  it('Rechner: auf dem Fleck 0, Treffer nach Ost höher und rechts; ohne Breitengrad wie bisher', () => {
    const { setup } = buildSetup(combo({ zeroDistanceM: 50 }), refs);
    const plain = computeShots(setup, { ranges: [50, 200] });
    const east = computeShots(setup, { ranges: [50, 200], coriolis: { latitudeDeg: 48, azimuthDeg: 90 } });
    expect(plain.rows[1].coriolisUpM).toBeNull();
    expect(plain.rows[1].coriolisRightM).toBeNull();
    const [zero, far] = east.rows;
    expect(Math.abs(zero.coriolisUpM)).toBeLessThan(1e-9);
    expect(Math.abs(zero.coriolisRightM)).toBeLessThan(1e-9);
    expect(far.coriolisUpM).toBeGreaterThan(0.002);
    expect(far.coriolisRightM).toBeGreaterThan(0.002);
    // Summe der Gründe = Lage des Treffers; die Höhe ändert sich um den Coriolis-Anteil
    expect(far.windM + far.spinM + far.coriolisRightM).toBeCloseTo(far.driftM, 12);
    expect(far.dropM - plain.rows[1].dropM).toBeCloseTo(far.coriolisUpM, 12);
    expect(far.upMrad).toBeLessThan(plain.rows[1].upMrad);
    // ohne Schussrichtung: nur seitlich, mit Hinweis
    const blind = computeShots(setup, { ranges: [200], coriolis: { latitudeDeg: 48, azimuthDeg: null } });
    expect(Math.abs(blind.rows[0].coriolisUpM)).toBeLessThan(1e-5); // nur über die winzige Längs-Ablenkung
    expect(blind.rows[0].coriolisRightM).toBeCloseTo(far.coriolisRightM, 3);
    expect(resultNotes(blind, setup)).toContain('Erddrehung ohne Schussrichtung: nur seitlich gerechnet');
    expect(computeShots(setup, { ranges: [200], coriolis: { latitudeDeg: null, azimuthDeg: 90 } }).rows[0]).toEqual(plain.rows[1]);
  });
});

describe('Aerodynamischer Sprung', () => {
  const SPIN = { lengthMm: 31, diameterMm: 7.82, twistDir: 'right' };
  it('Litz: Formel, Rechtsdrall + Wind von links → höher, Linksdrall umgekehrt, ohne Angaben 0', () => {
    const perMs = (0.01 * 2 - 0.0024 * (31 / 7.82) + 0.032) * (Math.PI / 10.8) / 0.44704; // mrad je m/s
    expect(aerodynamicJump(2, SPIN, 1) * 1000).toBeCloseTo(perMs, 10);
    expect(aerodynamicJump(2, SPIN, 3)).toBeCloseTo(3 * aerodynamicJump(2, SPIN, 1), 12);
    expect(aerodynamicJump(2, SPIN, -2)).toBeLessThan(0);
    expect(aerodynamicJump(2, { ...SPIN, twistDir: 'left' }, 2)).toBeCloseTo(-aerodynamicJump(2, SPIN, 2), 12);
    expect(aerodynamicJump(null, SPIN, 2)).toBe(0);
    expect(aerodynamicJump(2, { ...SPIN, lengthMm: null }, 2)).toBe(0);
    expect(aerodynamicJump(2, SPIN, 0)).toBe(0);
  });

  it('Rechner: Wind von rechts → Treffer tiefer (Winkel gleich auf jeder Entfernung), ohne Wind 0, KK mit Hinweis', () => {
    const { setup } = buildSetup(combo(), refs);
    const ranges = [100, 200];
    const calm = computeShots(setup, { ranges });
    const right = computeShots(setup, { ranges, wind: { speed: 3, clock: 3 } });
    const left = computeShots(setup, { ranges, wind: { speed: 3, clock: 9 } });
    calm.rows.forEach(r => expect(r.jumpM).toBe(0));
    const [a, b] = right.rows;
    expect(a.jumpM).toBeLessThan(0);
    expect(b.jumpM / b.range).toBeCloseTo(a.jumpM / a.range, 12);
    expect(left.rows[1].jumpM).toBeCloseTo(-b.jumpM, 12);
    const noSpinRight = computeShots({ ...setup, spin: null }, { ranges, wind: { speed: 3, clock: 3 } }).rows[1];
    expect(b.dropM - noSpinRight.dropM).toBeCloseTo(b.jumpM, 10);
    expect(right.jumpMradPerMs).toBeGreaterThan(0.01);
    expect(right.jumpMradPerMs).toBeLessThan(0.05);
    const kkNote = 'Sprung bei Seitenwind für KK bzw. unter Schall nur genähert – deine Treffer zeigen, wie viel es wirklich ist';
    expect(resultNotes(right, setup)).toContain(kkNote);
    expect(resultNotes(calm, setup)).not.toContain(kkNote);
    const noSpin = computeShots({ ...setup, spin: null }, { ranges, wind: { speed: 3, clock: 3 } });
    expect(noSpin.rows[1].jumpM).toBeNull();
    expect(noSpin.jumpMradPerMs).toBeNull();
  });
});

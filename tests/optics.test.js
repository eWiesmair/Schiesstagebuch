import { describe, expect, it } from 'vitest';
import { describeOptic, findCatalogOptic, OPTIC_CATALOG, opticUnit, parseAngleText, sanitizeOptic, sanitizeOpticList, unitMrad } from '../src/js/core/optics.js';
import { toNumberOrNull } from '../src/js/core/util.js';
import { findReticle, RETICLES, reticleLabel } from '../src/js/core/reticles.js';
import { describeBarrel, getBarrel, parseBarrelLength, parseTwist, sanitizeBarrels, sanitizeWeapon } from '../src/js/core/weapons.js';
import { describeAmmoBallistics, sanitizeAmmoBallistics, sanitizeAmmoRecord } from '../src/js/core/ammo.js';

// Nur erfundene Testdaten
const optic = (over = {}) => ({ name: 'Testoptik 4-16x44', focalPlane: 'ffp', unit: 'mrad', clickValue: '0,1', magMin: '4', magMax: '16', ...over });

describe('Optik: Zahlen und Winkel lesen', () => {
  it('toNumberOrNull: Komma, Bereich, leer', () => {
    expect(toNumberOrNull('0,1', 0, 1)).toBe(0.1);
    expect(toNumberOrNull(3, 0, 10)).toBe(3);
    expect(toNumberOrNull('', 0, 1)).toBeNull();
    expect(toNumberOrNull('abc', 0, 1)).toBeNull();
    expect(toNumberOrNull('11', 0, 10)).toBeNull();
  });

  it('parseAngleText: Einheiten, Brüche, cm auf 100 m', () => {
    expect(parseAngleText('0,1')).toEqual({ value: 0.1 });
    expect(parseAngleText('1/10 MIL')).toEqual({ value: 0.1 });
    expect(parseAngleText('1 cm/100 m')).toEqual({ value: 0.1 });
    expect(parseAngleText('170 cm')).toEqual({ value: 17 });
    expect(parseAngleText('>35 mil')).toEqual({ value: 35 });
    expect(parseAngleText('0,25 MOA', 'moa')).toEqual({ value: 0.25 });
    expect(parseAngleText('1/4 moa', 'moa')).toEqual({ value: 0.25 });
    expect(parseAngleText('1 mrad', 'moa').value).toBeCloseTo(3.4377, 3);
    expect(parseAngleText('1 moa', 'mrad').value).toBeCloseTo(0.2909, 3);
    expect(parseAngleText('')).toEqual({ value: null });
    expect(parseAngleText('viel')).toBeNull();
  });
});

describe('Optik: Datensatz', () => {
  it('bereinigt Felder und vergibt eine ID', () => {
    const o = sanitizeOptic(optic({ calibrationMag: '10', travelElevation: '25', remark: '  Test  ' }));
    expect(o.id).toMatch(/^opt_/);
    expect(o).toMatchObject({
      name: 'Testoptik 4-16x44', focalPlane: 'ffp', unit: 'mrad', clickValue: 0.1, magMin: 4, magMax: 16,
      calibrationMag: null, travelElevation: 25, travelWindage: null, zeroStop: false, travelAboveZero: null,
      turretCaps: false, reticleId: '', reticleName: '', catalogId: '', remark: 'Test'
    });
  });

  it('ohne Namen kein Datensatz; unbekannte Werte → Standard', () => {
    expect(sanitizeOptic({ name: '  ' })).toBeNull();
    expect(sanitizeOptic(null)).toBeNull();
    const o = sanitizeOptic({ name: 'X', focalPlane: 'xx', unit: 'grad', reticleId: 'gibtsnicht', catalogId: 'nein' });
    expect(o).toMatchObject({ focalPlane: 'sfp', unit: 'mrad', reticleId: '', catalogId: '' });
  });

  it('SFP behält die Kalibrier-Vergrößerung, Zero-Stop den Weg über Null; Vergrößerung wird sortiert', () => {
    const o = sanitizeOptic(optic({ focalPlane: 'sfp', calibrationMag: '12', zeroStop: true, travelAboveZero: '8', magMin: '16', magMax: '4' }));
    expect(o).toMatchObject({ calibrationMag: 12, zeroStop: true, travelAboveZero: 8, magMin: 4, magMax: 16 });
    expect(sanitizeOptic(optic({ zeroStop: false, travelAboveZero: '8' })).travelAboveZero).toBeNull();
  });

  it('Katalog-Absehen statt eigenem Namen', () => {
    expect(sanitizeOptic(optic({ reticleId: 'vpa2', reticleName: 'egal' }))).toMatchObject({ reticleId: 'vpa2', reticleName: '' });
    expect(sanitizeOptic(optic({ reticleName: 'Eigenes Absehen' }))).toMatchObject({ reticleId: '', reticleName: 'Eigenes Absehen' });
  });

  it('Liste: doppelte Namen und IDs, Sortierung', () => {
    const list = sanitizeOpticList([optic({ id: 'a', name: 'Zeta' }), optic({ id: 'a', name: 'Alpha' }), optic({ name: 'zeta' }), null]);
    expect(list.map(o => o.name)).toEqual(['Alpha', 'Zeta']);
    expect(new Set(list.map(o => o.id)).size).toBe(2);
  });

  it('Beschreibung für die Liste', () => {
    expect(describeOptic(sanitizeOptic(optic({ focalPlane: 'sfp', reticleId: 'vpa2', zeroStop: true }))))
      .toBe('SFP · 0,1 mrad/Klick · 4–16× · VPA-2 MIL · Zero-Stop');
    expect(describeOptic(sanitizeOptic({ name: 'Nur Name', unit: 'moa' }))).toBe('SFP · MOA');
    // feste Vergrößerung: „1×“ statt „1–1×“
    expect(describeOptic(sanitizeOptic(findCatalogOptic('vo-paragon-1x18-prism')))).toBe('FFP · 1 MOA/Klick · 1× · VEP-CDR MOA');
  });

  it('Prisma 1x18 (SCPS-M10) nach Anleitung und Shop-Tabelle', () => {
    expect(sanitizeOptic(findCatalogOptic('vo-paragon-1x18-prism'))).toMatchObject({
      focalPlane: 'ffp', magMin: 1, magMax: 1, unit: 'moa', clickValue: 1, travelElevation: 100, travelWindage: 100,
      zeroStop: false, reticleId: 'vep-cdr'
    });
    expect(findReticle('vep-cdr')).toMatchObject({ unit: 'moa', focalPlane: 'ffp', holdMarks: true, holdOnly: true, dot: 2 });
  });
});

describe('Optik- und Absehen-Katalog', () => {
  it('jede Katalog-Optik ergibt einen gültigen Datensatz mit Katalog-Absehen', () => {
    OPTIC_CATALOG.forEach(c => {
      const o = sanitizeOptic(c);
      expect(o.catalogId).toBe(c.catalogId);
      expect(findReticle(o.reticleId)).not.toBeNull();
      expect(o.focalPlane).toBe(findReticle(o.reticleId).focalPlane);
    });
  });

  it('Zero-Stop und Verstellweg der Steiner, SFP-Kalibrierung der Paragon', () => {
    expect(sanitizeOptic(findCatalogOptic('steiner-ranger6-3-18x56'))).toMatchObject({ zeroStop: true, travelAboveZero: 7.4, travelElevation: 17, turretCaps: true });
    expect(sanitizeOptic(findCatalogOptic('vo-paragon-3-15x50'))).toMatchObject({
      focalPlane: 'sfp', calibrationMag: 10, travelElevation: 26, travelWindage: 26, turretCaps: false, reticleId: 'vpa2'
    });
    expect(findCatalogOptic('gibtsnicht')).toBeNull();
  });

  it('Absehen: eindeutige IDs, Haltemarken, Bezeichnung', () => {
    expect(new Set(RETICLES.map(r => r.id)).size).toBe(RETICLES.length);
    expect(findReticle('4a-i').holdMarks).toBe(false);
    // VCO-1 laut Maßzeichnung: 0,7 = Querstrich ohne Zahl, dann Fallpunkte 4–8 (8 gemessen, Zeichnung nennt 5,56 doppelt)
    const vco = findReticle('vco1-mil');
    expect(vco.bdc.map(p => p.mrad)).toEqual([0.7, 1.63, 2.76, 4.25, 5.56, 7.33]);
    expect(vco.bdc.map(p => p.label)).toEqual(['', '4', '5', '6', '7', '8']);
    expect(vco.bdc[0].name).toBe('Querstrich');
    expect(vco.ranging.map(r => r.label)).toEqual(['3', '4', '5', '6']);
    expect(findCatalogOptic('vo-constantine-1-8x24').fovAtMaxMag).toBe(4.7);
    expect(reticleLabel('vpa2')).toBe('VPA-2 MIL (Vector Optics)');
    // VPA-2: Wind-Punktreihen bei 1, 3, 5, 7, 9 mrad, je Reihe ein Punkt mehr; Skala unten bis 10
    const vpa = findReticle('vpa2');
    expect(vpa.windRows.map(r => r.drop)).toEqual([1, 3, 5, 7, 9]);
    expect(vpa.windRows.map(r => r.max)).toEqual([1, 2, 3, 4, 5]);
    expect(vpa.scale.down).toBe(10);
    // Jeder Katalog-Eintrag verweist auf ein vorhandenes Absehen
    OPTIC_CATALOG.forEach(o => expect(findReticle(o.reticleId)).not.toBeNull());
    expect(reticleLabel('')).toBe('');
  });
});

describe('Waffe: Laufdaten je Kaliber', () => {
  it('nur für vorhandene Kaliber, ohne Leere und Doppelte', () => {
    const barrels = sanitizeBarrels([
      { caliber: '.22 LR', lengthMm: '500', twistIn: '16' },
      { caliber: '.22lr', lengthMm: '600' },
      { caliber: '9x19', lengthMm: '100' },
      { caliber: '.17 HMR' },
      { caliber: '.17 HMR', lengthMm: 'x', twistIn: '' }
    ], ['.22 lr', '.17 HMR']);
    expect(barrels).toEqual([{ caliber: '.22 lr', lengthMm: 500, twistIn: 16, twistDir: 'right' }]);
  });

  it('Waffe ohne Laufdaten bleibt wie bisher (kein Feld barrels)', () => {
    expect(sanitizeWeapon({ name: 'Testwaffe', calibers: ['9x19'] })).not.toHaveProperty('barrels');
    const w = sanitizeWeapon({ name: 'Testwaffe', calibers: ['5,56×45'], barrels: [{ caliber: '5,56×45', twistIn: 7, twistDir: 'left' }] });
    expect(w.barrels).toEqual([{ caliber: '5,56×45', lengthMm: null, twistIn: 7, twistDir: 'left' }]);
    expect(getBarrel(w, '5,56×45').twistIn).toBe(7);
    expect(getBarrel(w, '9x19')).toBeNull();
    expect(getBarrel(null, '9x19')).toBeNull();
  });

  it('Lauflänge und Drall aus der Eingabe (mm, cm, Zoll)', () => {
    expect(parseBarrelLength('457')).toEqual({ value: 457 });
    expect(parseBarrelLength('45,7 cm')).toEqual({ value: 457 });
    expect(parseBarrelLength('18"')).toEqual({ value: 457.2 });
    expect(parseBarrelLength('18 Zoll')).toEqual({ value: 457.2 });
    expect(parseBarrelLength('')).toEqual({ value: null });
    expect(parseBarrelLength('lang')).toBeNull();
    expect(parseBarrelLength('5')).toBeNull(); // unter 50 mm
    expect(parseTwist('1:16')).toEqual({ value: 16 });
    expect(parseTwist('1:7″')).toEqual({ value: 7 });
    expect(parseTwist('1/9 in')).toEqual({ value: 9 });
    expect(parseTwist('1:254 mm')).toEqual({ value: 10 });
    expect(parseTwist('')).toEqual({ value: null });
    expect(parseTwist('schnell')).toBeNull();
  });

  it('Beschreibung der Laufdaten', () => {
    expect(describeBarrel({ lengthMm: 457.2, twistIn: 16, twistDir: 'right' })).toBe('457,2 mm · 1:16″');
    expect(describeBarrel({ lengthMm: null, twistIn: 7, twistDir: 'left' })).toBe('1:7″ links');
    expect(describeBarrel(null)).toBe('');
  });

  it('Kaliber entfernt → seine Laufdaten fallen weg', () => {
    const w = sanitizeWeapon({ name: 'Testwaffe', calibers: ['9x19'], barrels: [{ caliber: '.22 lr', lengthMm: 500 }] });
    expect(w).not.toHaveProperty('barrels');
  });
});

describe('Einheit der Optik', () => {
  it('ohne Optik oder Angabe mrad; 1 Einheit in mrad', () => {
    expect([null, {}, { unit: 'mrad' }, { unit: 'moa' }].map(opticUnit)).toEqual(['mrad', 'mrad', 'mrad', 'moa']);
    expect(unitMrad('mrad')).toBe(1);
    expect(unitMrad('moa')).toBeCloseTo(0.2909, 4);
  });
});

describe('Munition: Ballistik-Angaben', () => {
  it('bereinigt und beschreibt', () => {
    const b = sanitizeAmmoBallistics({ dragModel: 'g7', bc: '0,25', bulletLengthMm: '30', bulletDiameterMm: '7,8', testBarrelMm: '600', tempCoef: '1,2' });
    expect(b).toEqual({ dragModel: 'g7', bc: 0.25, bulletLengthMm: 30, bulletDiameterMm: 7.8, testBarrelMm: 600, tempCoef: 1.2 });
    expect(describeAmmoBallistics(b)).toBe('G7 BC 0,25 · Geschoss 30 mm · Ø 7,8 mm · Testlauf 600 mm · 1,2 m/s je °C');
    expect(describeAmmoBallistics(sanitizeAmmoBallistics({ dragModel: 'kk' }))).toBe('KK-Modell');
  });

  it('leer oder ungültig → keine Angaben', () => {
    expect(sanitizeAmmoBallistics({ dragModel: 'x', bc: '5' })).toBeNull();
    expect(sanitizeAmmoBallistics(null)).toBeNull();
    expect(describeAmmoBallistics(null)).toBe('');
  });

  it('Munition behält die Angaben; ohne Angaben kein Feld', () => {
    const base = { manufacturer: 'Testmarke', caliber: '.22 lr' };
    expect(sanitizeAmmoRecord(base)).not.toHaveProperty('ballistics');
    expect(sanitizeAmmoRecord({ ...base, ballistics: { dragModel: 'g1', bc: 0.12 } }).ballistics)
      .toEqual({ dragModel: 'g1', bc: 0.12, bulletLengthMm: null, bulletDiameterMm: null, testBarrelMm: null, tempCoef: null });
  });
});

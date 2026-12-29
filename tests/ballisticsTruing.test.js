import { describe, expect, it } from 'vitest';
import { buildSetup, computeShots } from '../src/js/core/ballistics/shots.js';
import {
  applyTruing, fitTruing, predictUpMrad, sameTruing, setupWith, truingKind, truingRecord, usablePoints
} from '../src/js/core/ballistics/truing.js';
import { sanitizeCombo, sanitizeTruing } from '../src/js/core/combos.js';

// Erfundene Beispieldaten (keine echten Messwerte)
const weapons = [{ id: 'w1', name: 'Testbüchse KK', calibers: ['.22 lr'], barrels: [{ caliber: '.22 lr', lengthMm: 457, twistIn: 16, twistDir: 'right' }] }];
const optics = [{ id: 'o1', name: 'Testoptik', unit: 'mrad', clickValue: 0.1 }];
const ammo = [{
  id: 'a1', name: 'Testmarke Match .22 lr 40gr', caliber: '.22 lr', bulletWeight: '40', velocity: '327', velocityUnit: 'm/s',
  ballistics: { dragModel: 'kk', bc: 0.12, bulletLengthMm: 12.7, bulletDiameterMm: 5.7, testBarrelMm: 610, tempCoef: 0.8 }
}];
const refs = { weapons, optics, ammo };
const combo = (extra = {}) => sanitizeCombo({ weaponId: 'w1', caliber: '.22 lr', opticId: 'o1', ammoId: 'a1', sightHeightMm: 55, zeroDistanceM: 50, ...extra });

// Messpunkt, wie ihn eine Waffe mit der Rechen-Grundlage `truth` liefern würde
const pointFrom = (truth, id, distanceM, weather = {}) => {
  const p = { id, distanceM, tempC: weather.tempC ?? 15, pressureHpa: weather.pressureHpa ?? 1013.25, humidity: null, lookAngleDeg: 0, use: true };
  return { ...p, upMrad: Number(predictUpMrad(truth, p).toFixed(3)) };
};

describe('Abgleich: welcher Wert, Anwenden', () => {
  it('ohne gemessene V0 die V0, sonst ein Faktor auf den BC', () => {
    expect(truingKind(combo())).toBe('v0');
    expect(truingKind(combo({ measuredV0: 315 }))).toBe('bc');
  });

  it('buildSetup rechnet mit dem passenden Abgleich, unpassender gilt nicht (Hinweis)', () => {
    const plain = buildSetup(combo(), refs);
    expect(plain.truing).toBeNull();
    expect(plain.setup).toBe(plain.baseSetup);
    const trued = buildSetup(combo({ truing: { kind: 'v0', v0: 312.4, at: '2026-11-08', points: 2 } }), refs);
    expect(trued.setup.v0Ref).toBe(312.4);
    expect(trued.baseSetup.v0Ref).toBe(327);
    expect(trued.truing).toMatchObject({ kind: 'v0', v0: 312.4 });
    expect(trued.hints).toEqual([]); // KK-Hinweis und „V0 messen“ entfallen
    const stale = buildSetup(combo({ measuredV0: 315, truing: { kind: 'v0', v0: 312.4, at: '2026-11-08', points: 2 } }), refs);
    expect(stale.setup.v0Ref).toBe(315);
    expect(stale.truing).toBeNull();
    expect(stale.hints).toContain('Der Abgleich passt nicht mehr, da sich die gemessene V0 geändert hat. Bitte gleiche neu ab.');
    const bc = buildSetup(combo({ measuredV0: 315, truing: { kind: 'bc', bcFactor: 0.9, at: '2026-11-08', points: 1 } }), refs);
    expect(bc.setup.bc).toBeCloseTo(0.108, 10);
    expect(applyTruing(bc.baseSetup, null, 'bc')).toBe(bc.baseSetup);
  });
});

describe('Abgleich: Ein-Wert-Fit', () => {
  const { baseSetup } = buildSetup(combo(), refs);

  it('findet die wirksame V0 aus Punkten einer langsameren Munition – Fleck bleibt 0', () => {
    const truth = setupWith(baseSetup, 'v0', 312);
    const points = [pointFrom(truth, 'a', 100), pointFrom(truth, 'b', 150, { tempC: 5, pressureHpa: 980 })];
    const t0 = Date.now();
    const fit = fitTruing(baseSetup, points, 'v0');
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(fit.ok).toBe(true);
    expect(fit.value).toBeCloseTo(312, 0);
    expect(fit.deviation).toBeCloseTo(312 / 327 - 1, 2);
    expect(fit.warn).toBe(false);
    expect(fit.used).toBe(2);
    expect(fit.maxRest).toBeLessThan(0.01);
    fit.residuals.forEach(r => expect(r.before).toBeLessThan(-0.1)); // Packungs-V0 rechnet zu wenig Höhe
    const zero = computeShots(setupWith(baseSetup, 'v0', fit.value), { ranges: [50] });
    expect(Math.abs(zero.rows[0].upMrad)).toBeLessThan(0.001);
  });

  it('BC-Faktor bei gemessener V0; Punkte ohne Haken oder auf der Fleck-Entfernung zählen nicht', () => {
    const measured = buildSetup(combo({ measuredV0: 320 }), refs).baseSetup;
    const truth = setupWith(measured, 'bc', 0.85);
    const outlier = { ...pointFrom(truth, 'x', 120), upMrad: 9, use: false };
    const atZero = { ...pointFrom(truth, 'z', 50) };
    const points = [pointFrom(truth, 'a', 100), pointFrom(truth, 'b', 175), outlier, atZero];
    expect(usablePoints(points, 50).map(p => p.id)).toEqual(['a', 'b']);
    const fit = fitTruing(measured, points, 'bc');
    expect(fit.kind).toBe('bc');
    expect(fit.value).toBeCloseTo(0.85, 2);
    expect(fit.residuals.find(r => r.id === 'x')).toMatchObject({ used: false });
    expect(fit.warn).toBe(false);
  });

  it('große Abweichung warnt; ohne brauchbare Punkte kein Abgleich', () => {
    const truth = setupWith(baseSetup, 'v0', 280);
    const fit = fitTruing(baseSetup, [pointFrom(truth, 'a', 150)], 'v0');
    expect(fit.value).toBeCloseTo(280, 0);
    expect(fit.warn).toBe(true);
    expect(fitTruing(baseSetup, [{ ...pointFrom(truth, 'a', 150), use: false }], 'v0')).toEqual({ ok: false, reason: 'none' });
    expect(fitTruing(baseSetup, [], 'v0').ok).toBe(false);
  });

  it('„bisher“ rechnet mit dem gespeicherten Abgleich', () => {
    const truth = setupWith(baseSetup, 'v0', 312);
    const points = [pointFrom(truth, 'a', 150)];
    const fit = fitTruing(baseSetup, points, 'v0', setupWith(baseSetup, 'v0', 312));
    expect(Math.abs(fit.residuals[0].before)).toBeLessThan(0.01);
  });
});

describe('Abgleich: Datensatz', () => {
  it('merkt den bisherigen für Rückgängig (ohne Kette), übersteht die Bereinigung', () => {
    const first = truingRecord({ kind: 'v0', value: 312.4, used: 2 }, null, '2026-11-08');
    expect(first).toEqual({ kind: 'v0', v0: 312.4, bcFactor: null, at: '2026-11-08', points: 2, prev: null });
    const second = truingRecord({ kind: 'v0', value: 314, used: 3 }, first, '2026-11-20');
    expect(second.prev).toEqual({ kind: 'v0', v0: 312.4, bcFactor: null, at: '2026-11-08', points: 2 });
    expect(sanitizeTruing(second)).toEqual(second);
    const third = truingRecord({ kind: 'bc', value: 0.91, used: 1 }, second, '2026-12-01');
    expect(third.prev).not.toHaveProperty('prev');
    expect(sanitizeTruing(third)).toEqual(third);
    expect(sameTruing(second, { ...second, prev: null })).toBe(true);
    expect(sameTruing(second, first)).toBe(false);
    expect(sameTruing(null, first)).toBe(false);
  });
});

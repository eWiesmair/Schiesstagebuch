import { describe, expect, it } from 'vitest';
import {
  addDopePoint, dopeNeededMrad, MAX_DOPE_POINTS, mergeComboDope, removeDopePoint, sanitizeCombo, sanitizeDope, sanitizeDopePoint, sanitizeTruing
} from '../src/js/core/combos.js';

// Erfundene Kombination und Messpunkte
const COMBO = sanitizeCombo({ id: 'cmb_1', weaponId: 'w_1', caliber: '.22 lr', opticId: 'opt_1', ammoId: 'ammo_1', zeroDistanceM: 50 });
const pt = (over = {}) => ({ id: 'dp_1', date: '2026-05-01', distanceM: 150, upMrad: 5.6, clicks: 56, tempC: 6, pressureHpa: 968, ...over });

describe('Messpunkte an der Kombination', () => {
  it('Kombination hat ohne Angabe keine Messpunkte und keinen Abgleich', () => {
    expect(COMBO.dope).toEqual([]);
    expect(COMBO.truing).toBeNull();
  });

  it('Messpunkt: Pflicht sind Datum, Entfernung, nötige Höhe; Rest wird begrenzt und gerundet', () => {
    expect(sanitizeDopePoint(pt({ upMrad: 5.61234, offsetCm: -2.04, humidity: 82.4, lookAngleDeg: undefined }))).toEqual({
      id: 'dp_1', date: '2026-05-01', distanceM: 150, upMrad: 5.612, clicks: 56, offsetCm: -2, tempC: 6, pressureHpa: 968,
      humidity: 82, lookAngleDeg: 0, use: true, sessionId: ''
    });
    expect(sanitizeDopePoint(pt({ date: '1.5.2026' }))).toBeNull();
    expect(sanitizeDopePoint(pt({ distanceM: 3 }))).toBeNull();
    expect(sanitizeDopePoint(pt({ upMrad: 'viel' }))).toBeNull();
    expect(sanitizeDopePoint(pt({ tempC: 99, use: false })).tempC).toBeNull();
    expect(sanitizeDopePoint(pt({ use: false })).use).toBe(false);
    expect(sanitizeDopePoint(pt({ id: '' })).id).toMatch(/^dp_/);
  });

  it('Liste: doppelte IDs neu, sortiert nach Datum und Entfernung, höchstens 60 (älteste fallen weg)', () => {
    const list = sanitizeDope([pt({ date: '2026-05-02', distanceM: 100 }), pt({ distanceM: 200 }), pt({ id: 'dp_2', distanceM: 100 }), null]);
    expect(list.map(p => [p.date, p.distanceM])).toEqual([['2026-05-01', 100], ['2026-05-01', 200], ['2026-05-02', 100]]);
    expect(new Set(list.map(p => p.id)).size).toBe(3);
    const many = Array.from({ length: MAX_DOPE_POINTS + 5 }, (_, i) => pt({ id: `dp_${i}`, date: `2026-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}` }));
    const kept = sanitizeDope(many);
    expect(kept).toHaveLength(MAX_DOPE_POINTS);
    expect(kept[0].id).toBe('dp_5');
  });

  it('Nötige Höhe: Klicks × Klickwert, Gruppe tief → mehr, hoch → weniger (1 cm auf 100 m = 0,1 mrad)', () => {
    expect(dopeNeededMrad({ clicks: 56, clickMrad: 0.1, distanceM: 150 })).toBeCloseTo(5.6, 9);
    expect(dopeNeededMrad({ clicks: 20, clickMrad: 0.1, offsetCm: -4, distanceM: 100 })).toBeCloseTo(2.4, 9);
    expect(dopeNeededMrad({ clicks: 20, clickMrad: 0.1, offsetCm: 3, distanceM: 100 })).toBeCloseTo(1.7, 9);
    // MOA-Optik, 1/4 MOA je Klick
    expect(dopeNeededMrad({ clicks: 8, clickMrad: 0.25 / 3.43774677, distanceM: 100 })).toBeCloseTo(0.5818, 4);
    expect(dopeNeededMrad({ clicks: Number.NaN, clickMrad: 0.1, distanceM: 100 })).toBeNull();
    expect(dopeNeededMrad({ clicks: 5, clickMrad: 0.1, distanceM: 0 })).toBeNull();
  });

  it('Hinzufügen und Löschen lassen die übrige Kombination unverändert', () => {
    const one = addDopePoint(COMBO, pt());
    expect(one.dope).toHaveLength(1);
    expect({ ...one, dope: [] }).toEqual(COMBO);
    expect(addDopePoint(COMBO, pt({ distanceM: null }))).toBeNull();
    expect(removeDopePoint(one, 'dp_1').dope).toEqual([]);
    expect(removeDopePoint(one, 'weg').dope).toHaveLength(1);
  });

  it('Backup-Import: nur fehlende Messpunkte (nach ID) kommen zu vorhandenen Kombinationen', () => {
    const local = [addDopePoint(COMBO, pt())];
    const incoming = [{ id: 'cmb_1', dope: [pt(), pt({ id: 'dp_2', distanceM: 200, upMrad: 9.3 })] }, { id: 'cmb_neu', dope: [pt()] }];
    const merged = mergeComboDope(local, incoming);
    expect(merged).toHaveLength(1);
    expect(merged[0].dope.map(p => p.id)).toEqual(['dp_1', 'dp_2']);
    expect(mergeComboDope(local, [{ id: 'cmb_1', dope: [pt()] }])[0]).toBe(local[0]);
    expect(mergeComboDope(local, null)).toEqual(local);
  });
});

describe('Abgleich an der Kombination', () => {
  it('wirksame V0 oder BC-Faktor, mit einem Schritt zum Rückgängigmachen', () => {
    expect(sanitizeTruing({ kind: 'v0', v0: 311.24, bcFactor: 0.9, at: '2026-05-01', points: 3 }))
      .toEqual({ kind: 'v0', v0: 311.2, bcFactor: null, at: '2026-05-01', points: 3, prev: null });
    expect(sanitizeTruing({ kind: 'bc', bcFactor: 0.87654, at: '2026-05-01', points: 1, prev: { kind: 'v0', v0: 320, prev: { kind: 'v0', v0: 1 } } }))
      .toEqual({ kind: 'bc', v0: null, bcFactor: 0.8765, at: '2026-05-01', points: 1, prev: { kind: 'v0', v0: 320, bcFactor: null, at: '', points: 0 } });
    expect(sanitizeTruing({ kind: 'v0' })).toBeNull();
    expect(sanitizeTruing({ kind: 'bc', bcFactor: 9 })).toBeNull();
    expect(sanitizeTruing({ kind: 'x', v0: 300 })).toBeNull();
    expect(sanitizeTruing(null)).toBeNull();
  });
});

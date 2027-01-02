// Kontrolle nach dem Drehen (Nutzer 2027-01-01, F1–F4 A): auf 25 m eingeschossen, Klicks für 100 m gedreht,
// Kontrollschüsse auf 25 m. Erfundene Rechen-Grundlagen (Form wie buildSetup).
import { describe, expect, it } from 'vitest';
import { normalizeWeather } from '../src/js/core/ballistics/atmosphere.js';
import { computeShots } from '../src/js/core/ballistics/shots.js';
import { checkAimText, checkDeviationText, zeroSwitchDopeText } from '../src/js/core/ballistics/text.js';
import { checkAim, checkDeviation, clickMradOf, clickShiftCm } from '../src/js/core/ballistics/zeroCheck.js';

const MRAD = { unit: 'mrad', clickValue: 0.1 };
const base = { dragModel: 'g1', v0RefTempC: 15, tempCoef: 0, zeroRange: 25, zeroWeather: normalizeWeather({}), spin: null, optic: MRAD };
// KK .22 lr: 327 m/s, BC 0,12, Visierhöhe 55 mm
const KK = { ...base, massGr: 40, bc: 0.12, v0Ref: 327, sightHeight: 0.055 };

describe('Klicks als Weg', () => {
  it('0,1 mrad je Klick: 0,25 cm auf 25 m; MOA umgerechnet; ohne Klickwert null', () => {
    expect(clickShiftCm(24, MRAD, 25)).toBeCloseTo(6, 6);
    expect(clickShiftCm(-14, MRAD, 25)).toBeCloseTo(-3.5, 6);
    expect(clickShiftCm(4, { unit: 'moa', clickValue: 0.25 }, 100)).toBeCloseTo(2.909, 3);
    expect(clickMradOf({ unit: 'mrad', clickValue: null })).toBeNull();
    expect(clickShiftCm(4, null, 25)).toBeNull();
  });
});

describe('Sollpunkt im Trefferbild (F3 A, F4 A)', () => {
  it('auf dem Fleck geschossen: Soll = gedrehte Klicks × 0,25 cm', () => {
    const aim = checkAim(KK, { atM: 25, dialM: 100 });
    expect(aim).toMatchObject({ atM: 25, dialM: 100, upClicks: 24, rightClicks: 0 });
    expect(aim.upCm).toBeCloseTo(6, 1);
    expect(checkAimText(aim)).toBe('Gedreht für 100 m: ▲ 24 Klicks · Soll auf 25 m 6,0 cm hoch');
  });

  it('außerhalb des Flecks geschossen: die Flugbahn dort zählt mit', () => {
    const aim = checkAim(KK, { atM: 50, dialM: 100 });
    const [at] = computeShots(KK, { ranges: [50], weather: KK.zeroWeather }).rows;
    expect(aim.upCm).toBeCloseTo((24 * 0.1 - at.upMrad) * 5, 6);
    // für die Fleck-Entfernung gedreht: Soll im Haltepunkt
    expect(checkAimText(checkAim(KK, { atM: 25, dialM: 25 }))).toBe('Gedreht für 25 m: 0 Klicks · Soll auf 25 m im Haltepunkt');
  });

  it('ohne Klickwert oder unerreichbar: null', () => {
    expect(checkAim({ ...KK, optic: { unit: 'mrad', clickValue: null } }, { atM: 25, dialM: 100 })).toBeNull();
    expect(checkAim(KK, { atM: 25, dialM: 0 })).toBeNull();
  });

  it('Gruppe 0,7 cm unter dem Soll → auf 100 m 2,8 cm tief, ▲ 3 Klicks nachdrehen', () => {
    const aim = { atM: 25, dialM: 100, upClicks: 24, rightClicks: 0, upCm: 6, rightCm: 0 };
    const dev = checkDeviation(aim, { meanX: 0.4, meanY: 53 }, MRAD);
    expect(dev.upCm).toBeCloseTo(-0.7, 6);
    expect(dev.dialUpCm).toBeCloseTo(-2.8, 6);
    expect(dev).toMatchObject({ upClicks: 3, rightClicks: 0 });
    expect(checkDeviationText(dev, aim)).toEqual({ where: 'Gruppe 0,7 cm unter dem Soll → auf 100 m etwa 2,8 cm tief.', fix: 'Nachdrehen: ▲ 3 Klicks.' });
  });

  it('Höhe und Seite daneben; im Soll ohne Nachdrehen', () => {
    const aim = { atM: 25, dialM: 100, upClicks: 24, rightClicks: 0, upCm: 6, rightCm: 0 };
    const dev = checkDeviation(aim, { meanX: 5, meanY: 65 }, MRAD);
    expect(dev).toMatchObject({ upClicks: -2, rightClicks: -2 });
    expect(checkDeviationText(dev, aim)).toEqual({
      where: 'Gruppe 0,5 cm über, 0,5 cm rechts vom Soll → auf 100 m etwa 2,0 cm hoch und 2,0 cm rechts.',
      fix: 'Nachdrehen: ▼ 2 Klicks · L 2 Klicks.'
    });
    const ok = checkDeviation(aim, { meanX: 1, meanY: 61 }, MRAD);
    expect(checkDeviationText(ok, aim)).toEqual({ where: 'Gruppe im Soll (weniger als ein halber Klick daneben) – auf 100 m rechnerisch im Fleck.', fix: '' });
    expect(checkDeviation(null, { meanX: 0, meanY: 0 }, MRAD)).toBeNull();
  });
});

describe('Fleck umstellen (F2 A)', () => {
  it('Hinweis auf Messpunkte des alten Flecks', () => {
    expect(zeroSwitchDopeText(25, 0)).toBe('');
    expect(zeroSwitchDopeText(25, 2)).toBe('Die 2 Messpunkte gehören zum Fleck 25 m: Der Abgleich nutzt sie danach nicht mehr (unter „Messpunkte“ wieder einschaltbar).');
    expect(zeroSwitchDopeText(25, 1)).toContain('Der Messpunkt gehört zum Fleck 25 m: Der Abgleich nutzt ihn');
  });
});

describe('Fleck umstellen: Kombination', () => {
  it('neuer Fleck, Messpunkte aus, Rest bleibt', async () => {
    const { comboWithZero, usedDopeCount } = await import('../src/js/core/ballistics/zeroCheck.js');
    const combo = { id: 'c', zeroDistanceM: 25, truing: { kind: 'v0' }, dope: [{ id: 'a', use: true }, { id: 'b', use: false }] };
    expect(usedDopeCount(combo)).toBe(1);
    const next = comboWithZero(combo, 100);
    expect(next).toEqual({ id: 'c', zeroDistanceM: 100, truing: { kind: 'v0' }, dope: [{ id: 'a', use: false }, { id: 'b', use: false }] });
    expect(usedDopeCount(next)).toBe(0);
    expect(combo.zeroDistanceM).toBe(25);
    expect(comboWithZero({ id: 'x', zeroDistanceM: 25 }, 50).dope).toEqual([]);
  });
});

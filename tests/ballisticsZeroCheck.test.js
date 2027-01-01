// Kontrolle nach dem Drehen (Nutzer 2027-01-01, F1–F4 A): auf 25 m eingeschossen, Klicks für 100 m gedreht,
// Kontrollschüsse auf 25 m. Erfundene Rechen-Grundlagen (Form wie buildSetup).
import { describe, expect, it } from 'vitest';
import { normalizeWeather } from '../src/js/core/ballistics/atmosphere.js';
import { computeShots } from '../src/js/core/ballistics/shots.js';
import { checkAimText, checkDeviationText, zeroControlText, zeroSwitchText } from '../src/js/core/ballistics/text.js';
import { checkAim, checkDeviation, clickMradOf, clickShiftCm, zeroControl } from '../src/js/core/ballistics/zeroCheck.js';

const MRAD = { unit: 'mrad', clickValue: 0.1 };
const base = { dragModel: 'g1', v0RefTempC: 15, tempCoef: 0, zeroRange: 25, zeroWeather: normalizeWeather({}), spin: null, optic: MRAD };
// KK .22 lr: 327 m/s, BC 0,12, Visierhöhe 55 mm; .223: 884 m/s, BC 0,243, Visierhöhe 65 mm
const KK = { ...base, massGr: 40, bc: 0.12, v0Ref: 327, sightHeight: 0.055 };
const AR = { ...base, massGr: 55, bc: 0.243, v0Ref: 884, sightHeight: 0.065 };

describe('Klicks als Weg', () => {
  it('0,1 mrad je Klick: 0,25 cm auf 25 m; MOA umgerechnet; ohne Klickwert null', () => {
    expect(clickShiftCm(24, MRAD, 25)).toBeCloseTo(6, 6);
    expect(clickShiftCm(-14, MRAD, 25)).toBeCloseTo(-3.5, 6);
    expect(clickShiftCm(4, { unit: 'moa', clickValue: 0.25 }, 100)).toBeCloseTo(2.909, 3);
    expect(clickMradOf({ unit: 'mrad', clickValue: null })).toBeNull();
    expect(clickShiftCm(4, null, 25)).toBeNull();
  });
});

describe('Kontrollzeile im Rechner (F1 A)', () => {
  it('KK: Fleck 25 m, 100 m ▲ 24 Klicks → auf 25 m 6,0 cm hoch', () => {
    const [row] = computeShots(KK, { ranges: [100], weather: KK.zeroWeather }).rows;
    expect(row.upClicks).toBe(24);
    const c = zeroControl({ upClicks: row.upClicks, rightClicks: 0 }, MRAD, 25);
    expect(c.upCm).toBeCloseTo(6, 6);
    expect(zeroControlText(c)).toBe('Kontrolle auf 25 m: nach ▲ 24 Klicks 6,0 cm hoch treffen');
  });

  it('.223: 100 m ▼ 14 Klicks → 3,5 cm tief; Seite nur, wenn gedreht', () => {
    const [row] = computeShots(AR, { ranges: [100], weather: AR.zeroWeather }).rows;
    expect(row.upClicks).toBe(-14);
    expect(zeroControlText(zeroControl({ upClicks: -14, rightClicks: 0 }, MRAD, 25))).toBe('Kontrolle auf 25 m: nach ▼ 14 Klicks 3,5 cm tief treffen');
    expect(zeroControlText(zeroControl({ upClicks: -14, rightClicks: -1 }, MRAD, 25)))
      .toBe('Kontrolle auf 25 m: nach ▼ 14 Klicks und L 1 Klick 3,5 cm tief und 0,3 cm links treffen');
  });

  it('nichts gedreht, ohne Fleck oder ohne Klickwert: keine Zeile', () => {
    expect(zeroControl({ upClicks: 0, rightClicks: 0 }, MRAD, 25)).toBeNull();
    expect(zeroControl({ upClicks: 5, rightClicks: 0 }, MRAD, null)).toBeNull();
    expect(zeroControl({ upClicks: 5, rightClicks: 0 }, { unit: 'moa', clickValue: 1, reticle: { holdOnly: true } }, 25)).toBeNull();
    expect(zeroControlText(null)).toBe('');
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
  it('Rückfrage mit Turm auf 0 und Hinweis auf Messpunkte', () => {
    expect(zeroSwitchText({ fromM: 25, toM: 100 })).toEqual({
      title: 'Fleck auf 100 m umstellen?',
      message: 'Erst umstellen, wenn die Klicks für 100 m gedreht sind und die Kontrolle auf 25 m passt. Setz dann die Türme auf 0 (Zero Re-set), ohne die Einstellung zu verdrehen. Danach rechnet der Rechner ab Fleck 100 m.'
    });
    expect(zeroSwitchText({ fromM: 25, toM: 100, points: 2 }).message)
      .toContain('Die 2 Messpunkte gehören zum Fleck 25 m: Der Abgleich nutzt sie danach nicht mehr (unter „Messpunkte“ wieder einschaltbar).');
    expect(zeroSwitchText({ fromM: 25, toM: 100, points: 1 }).message).toContain('Der Messpunkt gehört zum Fleck 25 m: Der Abgleich nutzt ihn');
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

describe('Texte im Rechner', () => {
  it('Hinweis und Knopf', async () => {
    const { zeroControlHint, zeroSwitchLabel } = await import('../src/js/core/ballistics/text.js');
    expect(zeroControlHint(25)).toBe('Prüf das mit Kontrollschüssen auf 25 m: Im Eintrag zeigt „Kontrolle nach dem Drehen“ den Sollpunkt im Trefferbild.');
    expect(zeroSwitchLabel(100)).toBe('Fleck auf 100 m umstellen');
  });
});

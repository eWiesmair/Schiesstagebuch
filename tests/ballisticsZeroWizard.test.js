// Fleck-Assistent (Nutzer 2027-01-02, E1–E8 A): Fleck 25 m → 100 m in vier Schritten. Erfundene Rechen-Grundlagen
// (Form wie buildSetup).
import { describe, expect, it } from 'vitest';
import { normalizeWeather } from '../src/js/core/ballistics/atmosphere.js';
import {
  aimLabel, aimOffsetText, checkDeviationText, WIZARD_BLOCKED, wizardShotHint, wizardStepTitle, wizardSwitchText, wizardTotalText,
  wizardTurn, wizardTurnHint
} from '../src/js/core/ballistics/text.js';
import { addFix, wizardAim, wizardBlocker, wizardDeviation, wizardStartDistance, wizardTotal } from '../src/js/core/ballistics/zeroWizard.js';

const MRAD = { unit: 'mrad', clickValue: 0.1 };
const KK = {
  dragModel: 'g1', v0RefTempC: 15, tempCoef: 0, zeroRange: 25, zeroWeather: normalizeWeather({}), spin: null, optic: MRAD,
  massGr: 40, bc: 0.12, v0Ref: 327, sightHeight: 0.055
};

describe('Start', () => {
  it('startet nicht bei GEE, ohne Fleck oder ohne Klickwert', () => {
    expect(wizardBlocker({ zeroDistanceM: 25 }, MRAD)).toBeNull();
    expect(wizardBlocker({ zeroDistanceM: 100, zeroGee: true }, MRAD)).toBe('gee');
    expect(wizardBlocker({ zeroDistanceM: null }, MRAD)).toBe('zero');
    expect(wizardBlocker(null, MRAD)).toBe('zero');
    expect(wizardBlocker({ zeroDistanceM: 25 }, { unit: 'mrad', clickValue: null })).toBe('clicks');
    expect(wizardBlocker({ zeroDistanceM: 25 }, null)).toBe('clicks');
    expect(WIZARD_BLOCKED.gee).toContain('GEE');
  });

  it('Ziel-Entfernung: Rechner-Entfernung, auf dem Fleck ein Vorschlag (E7 A, E8 A)', () => {
    expect(wizardStartDistance(25, 100)).toBe(100);
    expect(wizardStartDistance(25, 50)).toBe(50);
    expect(wizardStartDistance(25, 25)).toBe(100);
    expect(wizardStartDistance(100, 100)).toBe(300);
    expect(wizardStartDistance(300, 300)).toBe(100);
    expect(wizardStartDistance(50, null)).toBe(100);
  });
});

describe('Schritt 1 und 2: Türme', () => {
  it('KK 25 → 100 m: ▲ 24 Klicks, Sollpunkt 6,0 cm hoch', () => {
    const aim = wizardAim(KK, 25, 100);
    expect(aim).toMatchObject({ atM: 25, dialM: 100, upClicks: 24, rightClicks: 0 });
    expect(aim.upCm).toBeCloseTo(6, 4);
    expect(wizardAim(KK, 25, 25)).toBeNull();
    expect(aimLabel(aim)).toEqual(['Soll (Fleck 100 m)', '6,0 cm hoch']);
    expect(aimLabel(null)).toBeNull();
  });

  it('Texte je Richtung, 0 = nichts drehen', () => {
    expect(wizardStepTitle(1, 25)).toBe('Schritt 1 von 4 · Höhe');
    expect(wizardStepTitle(3, 25)).toBe('Schritt 3 von 4 · Kontrolle auf 25 m');
    expect(wizardTurn(24)).toEqual({ big: '▲ 24 Klicks', sub: 'nach oben' });
    expect(wizardTurn(-14)).toEqual({ big: '▼ 14 Klicks', sub: 'nach unten' });
    expect(wizardTurn(1, true)).toEqual({ big: 'R 1 Klick', sub: 'nach rechts' });
    expect(wizardTurn(-2, true)).toEqual({ big: 'L 2 Klicks', sub: 'nach links' });
    expect(wizardTurn(0, true)).toEqual({ big: '0 Klicks', sub: 'nichts drehen' });
    expect(wizardTurnHint(24, false, 100)).toBe('Dreh den Höhenturm 24 Klicks nach oben. Zähl die Klicks langsam mit.');
    expect(wizardTurnHint(0, true, 100)).toBe('Die Seite bleibt, wie sie ist (gerechnet ohne Wind, der Drall auf 100 m macht weniger als einen halben Klick aus).');
    expect(wizardTurnHint(-1, true, 100)).toBe('Dreh den Seitenturm 1 Klick nach links (Drall auf 100 m, gerechnet ohne Wind).');
    expect(aimOffsetText({ upCm: -3.5, rightCm: -0.3 })).toBe('3,5 cm tief, 0,3 cm links');
    expect(aimOffsetText({ upCm: 0, rightCm: 0.01 })).toBe('im Haltepunkt');
  });
});

describe('Schritt 3: Kontrollschüsse', () => {
  const aim = { atM: 25, dialM: 100, upClicks: 24, rightClicks: 0, upCm: 6, rightCm: 0 };
  const shots = [{ x: -3, y: 55 }, { x: 5, y: 51 }, { x: 1, y: 56 }, { x: -4, y: 50 }, { x: 1, y: 53 }];

  it('ab 3 Treffern: Lage zum Soll und Klicks zum Nachdrehen', () => {
    expect(wizardDeviation(aim, shots.slice(0, 2), MRAD)).toBeNull();
    const dev = wizardDeviation(aim, shots, MRAD);
    expect(dev.mean).toEqual({ x: 0, y: 53 });
    expect(dev).toMatchObject({ upClicks: 3, rightClicks: 0 });
    expect(checkDeviationText(dev, aim)).toEqual({ where: 'Gruppe 0,7 cm unter dem Soll → auf 100 m etwa 2,8 cm tief.', fix: 'Nachdrehen: ▲ 3 Klicks.' });
    expect(wizardShotHint(25, 2)).toBe('Schieß auf 25 m auf den Haltepunkt in der Mitte und tippe die Treffer an (2 gesetzt). Ab 3 Treffern zeigt der Assistent die Lage zum Soll.');
  });

  it('Nachgedreht zählt mit (E2 A)', () => {
    const extra = addFix({ up: 0, right: 0 }, { upClicks: 3, rightClicks: -1 });
    expect(extra).toEqual({ up: 3, right: -1 });
    expect(addFix(extra, null)).toEqual(extra);
    expect(wizardTotal(aim, extra)).toEqual({ upClicks: 27, rightClicks: -1 });
  });
});

describe('Schritt 4: Umstellen', () => {
  const aim = { atM: 25, dialM: 100, upClicks: 24, rightClicks: 0, upCm: 6, rightCm: 0 };
  it('Summe der Klicks, nachgedreht einzeln genannt', () => {
    expect(wizardTotalText(wizardTotal(aim, { up: 0, right: 0 }), aim, { up: 0, right: 0 })).toEqual({ up: '▲ 24 Klicks', side: 'Seite: 0 Klicks', detail: '' });
    expect(wizardTotalText(wizardTotal(aim, { up: 3, right: -1 }), aim, { up: 3, right: -1 })).toEqual({
      up: '▲ 27 Klicks',
      side: 'Seite: L 1 Klick',
      detail: 'Höhe: ▲ 24 Klicks aus dem Rechner, ▲ 3 Klicks nachgedreht · Seite: 0 Klicks aus dem Rechner, L 1 Klick nachgedreht'
    });
    expect(wizardSwitchText(100)).toBe('Setz jetzt beide Türme auf 0 (Zero Re-set), ohne die Einstellung zu verdrehen. Danach rechnet der Rechner ab Fleck 100 m.');
  });
});

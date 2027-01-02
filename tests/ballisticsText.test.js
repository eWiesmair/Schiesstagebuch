import { describe, expect, it } from 'vitest';
import { dopeTableRow } from '../src/js/core/ballistics/dopeCard.js';
import { holdOutput } from '../src/js/core/ballistics/hold.js';
import { drawableReticle, markScale } from '../src/js/core/ballistics/reticleDraw.js';
import {
  baseValueText, bdcText, causeText, clickText, combinedHoldText, combinedTurretPart, dirMark, dopeCalcText, dopePointText, heightCauses, holdBoxText, holdOnlyText, holdTag,
  combinedTurretTag, holdLimitText, holdText, magText, markTag, pointsText, sideCauses, signed, truingValueText, turretBoxText, turretTag, weatherRows, huntMagText
} from '../src/js/core/ballistics/text.js';
import { OPTIC_CATALOG, sanitizeOptic } from '../src/js/core/optics.js';

// Erfundene Zeilen (Form wie computeShots); Optiken aus dem Katalog bzw. ohne Klickwert
const fromCatalog = (catalogId) => sanitizeOptic({ ...OPTIC_CATALOG.find(c => c.catalogId === catalogId), id: catalogId });
const PARAGON = fromCatalog('vo-paragon-3-15x50'); // SFP, Absehen stimmt bei 10×
const VCO1 = fromCatalog('vo-constantine-1-8x24'); // FFP, Fallpunkte
const RANGER = fromCatalog('steiner-ranger6-3-18x56'); // Zero-Stop 7,4 mrad
const PRISM = fromCatalog('vo-paragon-1x18-prism'); // MOA, nur halten
const NO_CLICK = sanitizeOptic({ id: 'x', name: 'Testoptik', focalPlane: 'ffp', unit: 'mrad' });
const row = (upMrad, rightMrad = 0, range = 100) => ({ range, upMrad, rightMrad, velocity: 300.4, energyJ: 118.2 });
const turret = (r, optic = PARAGON) => holdOutput(r, optic, { mode: 'turret' });

describe('Formatierer: Richtung, Klicks, Haltewert, Vorzeichen', () => {
  it('Klicks: Höhe ▲/▼, Seite R/L, 0 ohne Zeichen, ohne Klickwert –', () => {
    expect([30, -3, 0, null, undefined].map(n => clickText(n))).toEqual(['▲30', '▼3', '0', '–', '–']);
    expect([2, -2, 0].map(n => clickText(n, true))).toEqual(['R2', 'L2', '0']);
    expect([dirMark(0), dirMark(0, true)]).toEqual(['▲', 'R']);
  });

  it('Haltewert: unter 0,05 ohne Richtung', () => {
    expect([4.21, -0.3, 0.04, -0.04].map(v => holdText(v))).toEqual(['▲4,2', '▼0,3', '0', '0']);
    expect([3.3, -3.3].map(v => holdText(v, true))).toEqual(['R3,3', 'L3,3']);
  });

  it('Vorzeichen: gerundete Null ohne Zeichen', () => {
    expect([signed(0.123), signed(-1, 1), signed(-0.004), signed(5, 0), signed(-5, 0), signed(0, 0)])
      .toEqual(['+0,12', '−1,0', '0,00', '+5', '−5', '0']);
  });

  it('Vergrößerung', () => expect([magText(10), magText(12.5)]).toEqual(['10×', '12,5×']));

  it('Haltemarke: genau, unter, über', () => {
    expect(bdcText({ name: 'Fallpunkt 5', rest: 0.04 })).toBe('Fallpunkt 5 genau');
    expect(bdcText({ name: 'Fallpunkt 5', rest: 0.3 })).toBe('Fallpunkt 5, Ziel 0,3 unter den Punkt');
    expect(bdcText({ name: 'Fallpunkt 5', rest: -0.3 })).toBe('Fallpunkt 5, Ziel 0,3 über den Punkt');
    expect(bdcText(null)).toBeNull();
  });
});

describe('Schilder am X', () => {
  it('Absehen ohne Skala: Höhe und Seite mit Richtung, kleine Werte entfallen', () => {
    expect(holdTag({ x: -3.3, y: 4.2 })).toBe('4,2 tief · 3,3 L');
    expect(holdTag({ x: 0.5, y: -1 })).toBe('1,0 hoch · 0,5 R');
    expect(holdTag({ x: 0.04, y: 2 })).toBe('2,0 tief');
    expect(holdTag({ x: 0.04, y: -0.04 })).toBe('auf den Punkt');
  });

  it('Marke folgt dem Maßstab (echte mrad bzw. Aufdruck)', () => {
    expect(markTag({ x: -0.9, y: 3 }, { div: 1 })).toBe('Marke 3,0 · 0,9 L');
    expect(markTag({ x: 0, y: 3 }, { div: 1.5 })).toBe('Marke 2,0');
  });

  it('Turm: Klicks, ohne Klickwert Winkel, am Zero-Stop der Anschlag', () => {
    expect(turretTag(turret(row(3, -0.2)))).toBe('Turm ▲ 30 · L 2');
    expect(turretTag(turret(row(3, 0.2), NO_CLICK))).toBe('Turm 3,0 ▲ · 0,2 R');
    expect(turretTag(turret(row(9), RANGER))).toBe('Turm ▲ 74 · R 0');
  });
});

describe('Ergebnis-Kästen', () => {
  it('Turm: Klicks mit Winkel und cm, bleibt auf Null', () => {
    const o = turret(row(3, -0.2));
    // „Klicks“ in der großen Zeile, weil die Details zugeklappt sein können (Nutzer 2026-12-29, E1 A)
    expect(turretBoxText('Höhe', o.elevation)).toEqual({ title: 'Höhe · Turm', big: '▲ 30 Klicks', sub: 'hoch · 3,0 mrad · 30 cm', bdc: null, keep: false });
    expect(turretBoxText('Seite', o.windage, true)).toMatchObject({ title: 'Seite · Turm', big: 'L 2 Klicks', sub: 'links · 0,2 mrad · 2 cm' });
    expect(turretBoxText('Höhe', turret(row(0)).elevation)).toMatchObject({ big: '0 Klicks', sub: 'bleibt auf Null' });
  });

  it('Turm ohne Klickwert: nur Winkel', () => {
    const o = turret(row(-1.2, 0), NO_CLICK);
    expect(turretBoxText('Höhe', o.elevation)).toMatchObject({ big: '1,2 mrad', sub: 'tief · 12 cm' });
    expect(turretBoxText('Seite', o.windage, true)).toMatchObject({ big: '0 mrad', sub: 'bleibt auf Null' });
  });

  it('Turm am Zero-Stop: Anschlag und Rest', () => {
    expect(turretBoxText('Höhe', turret(row(9), RANGER).elevation))
      .toMatchObject({ big: '▲ 74 Klicks', sub: 'bis zum Anschlag (Zero-Stop) · Rest 1,6 mrad ≈ 16 cm höher halten', keep: true });
  });

  it('Jagdabsehen: Vergrößerung zeigt, wo die Balkenspitzen liegen', () => {
    expect(huntMagText({ line: 0.042, post: 0.2, gap: 8, dot: 0.037 }))
      .toBe('Balkenspitzen bei 4,0 mrad (40 cm/100 m) · Haltewerte gelten bei jeder Vergrößerung');
  });

  it('Absehen: Marke und Treffer ohne Korrektur liegen auf derselben Seite', () => {
    const o = holdOutput(row(3, 0.9), PARAGON, { mode: 'reticle', mag: 10 });
    expect(holdBoxText(o, 10)).toEqual({ title: 'Absehen bei 10×', big: 'Marke 3,0 · 0,9 links', sub: 'Ohne Korrektur: 30 cm zu tief, 9 cm zu weit links', bdc: null });
    const text = (up, right) => holdBoxText(holdOutput(row(up, right), PARAGON, { mode: 'reticle', mag: 10 }), 10);
    expect(text(5.6, -0.1)).toMatchObject({ big: 'Marke 5,6 · 0,1 rechts', sub: 'Ohne Korrektur: 56 cm zu tief, 1 cm zu weit rechts' });
    expect(text(-0.06, -0.06)).toMatchObject({ sub: 'Ohne Korrektur: 0,6 cm zu hoch, 0,6 cm zu weit rechts' });
    expect(text(3, 0)).toMatchObject({ big: 'Marke 3,0', sub: 'Ohne Korrektur: 30 cm zu tief' });
    expect(text(0, 0)).toMatchObject({ big: 'Marke 0,0', sub: 'Ohne Korrektur: Treffer passt' });
  });

  it('Absehen SFP mit echten mrad: Marke in mrad, Strich-Ablesung darunter', () => {
    const o = holdOutput(row(2, -1), PARAGON, { mode: 'reticle', mag: 15 });
    const scale = markScale({ sfp: true, labels: 'real', factor: o.factor, unit: 'mrad' });
    expect(holdBoxText(o, 15, scale)).toMatchObject({ big: 'Marke 2,0 mrad · 1,0 rechts', sub: 'Strich 3,0 · 1,5 R auf der Strichplatte · 20 cm' });
    expect(holdBoxText(o, 15)).toMatchObject({ big: 'Marke 3,0 · 1,5 rechts', sub: 'Ohne Korrektur: 20 cm zu tief, 10 cm zu weit rechts · wahr 2,0 mrad tief, 1,0 rechts' });
  });

  it('Grund Seite: Wind und Drall als Lage des Treffers, ohne Versatz keine Gruppe', () => {
    // Korrektur wie im Rechenkern: Gegenrichtung zum Treffer
    const group = (windM, spinM, range = 200, mode = 'reticle') => {
      const r = { ...row(5.6, -((windM + (spinM || 0)) / range) * 1000, range), windM, spinM };
      return sideCauses(r, holdOutput(r, PARAGON, { mode, mag: 10 }));
    };
    const cause = (...args) => { const g = group(...args); return g && causeText(g); };
    expect(group(-0.2215, 0.0223)).toEqual({
      title: 'Grund Seite',
      items: [
        { name: 'Wind', value: '22 cm', dir: 'left', arrow: '◀', label: 'Wind 22 cm links' },
        { name: 'Drall', value: '2 cm', dir: 'right', arrow: '▶', label: 'Drall 2 cm rechts' }
      ]
    });
    expect(group(0, 0.022).items[0]).toEqual({ name: 'Wind', value: '0 cm', dir: null, arrow: '', label: 'Wind 0 cm' });
    expect(cause(0, 0.022)).toBe('Grund Seite: Wind 0 cm, Drall 2 cm rechts');
    expect(cause(0, -0.022, 200, 'turret')).toBe('Grund Seite: Wind 0 cm, Drall 2 cm links');
    expect(cause(0.0042, -0.0019, 25)).toBe('Grund Seite: Wind 0,4 cm rechts, Drall 0,2 cm links');
    expect(cause(0.1, null)).toBe('Grund Seite: Wind 10 cm rechts');
    expect(cause(0.02, -0.02)).toBe('Grund Seite: Wind 2 cm rechts, Drall 2 cm links');
    expect(group(0, 0.005)).toBeNull();
    expect(group(0, null)).toBeNull();
  });

  it('Wetter-Tabelle: Wind, Temperatur, Luftdruck immer; Luftfeuchte, Winkel, Richtung, Breite nur mit Wert', () => {
    const weather = { tempC: 8, pressureHpa: 983, humidity: 71, humiditySet: false };
    expect(weatherRows({ weather, windSpeed: 0 })).toEqual([['Wind', '0'], ['Temperatur', '8 °C'], ['Luftdruck', '983 hPa']]);
    expect(weatherRows({ weather: { ...weather, humiditySet: true }, windSpeed: 3, windClock: 9, lookAngleDeg: -5, azimuthDeg: 278, latitudeDeg: 48 }))
      .toEqual([['Wind', '3,0 m/s von 9 Uhr'], ['Temperatur', '8 °C'], ['Luftdruck', '983 hPa'], ['Luftfeuchte', '71 %'], ['Winkel', '−5°'],
        ['Richtung', 'W 278°'], ['Breite', '48° N']]);
    expect(weatherRows({ weather, windSpeed: null, latitudeDeg: -33 }).at(-1)).toEqual(['Breite', '33° S']);
  });

  it('Grund Seite mit Erddrehung; Grund Höhe immer: Flugbahn, Sprung und Coriolis mit ▲/▼, zusammen = Treffer ohne Korrektur', () => {
    const r = { ...row(5.8, 1.07, 600), windM: -0.758, spinM: 0.09, coriolisRightM: 0.026 };
    expect(causeText(sideCauses(r, holdOutput(r, PARAGON, { mode: 'turret' })))).toBe('Grund Seite: Wind 76 cm links, Drall 9 cm rechts, Coriolis 3 cm rechts');
    // dropM enthält Sprung und Coriolis → Flugbahn = Rest
    const height = heightCauses({ range: 600, dropM: -3.53, jumpM: -0.05, coriolisUpM: 0.023 });
    expect(height.items.map(i => [i.name, i.value, i.arrow])).toEqual([['Flugbahn', '350 cm', '▼'], ['Sprung', '5 cm', '▼'], ['Coriolis', '2 cm', '▲']]);
    expect(causeText(height)).toBe('Grund Höhe: Flugbahn 350 cm tief, Sprung 5 cm tief, Coriolis 2 cm hoch');
    // ohne Schwelle: auch kleine Werte, 0 als „0 cm“; ohne Angaben nur die Flugbahn
    expect(causeText(heightCauses({ range: 200, dropM: -1.547, jumpM: 0, coriolisUpM: -0.007 }))).toBe('Grund Höhe: Flugbahn 154 cm tief, Sprung 0 cm, Coriolis 0,7 cm tief');
    expect(causeText(heightCauses({ range: 25, dropM: 0.004, jumpM: null, coriolisUpM: null }))).toBe('Grund Höhe: Flugbahn 0,4 cm hoch');
    expect(heightCauses({ range: 600, dropM: null, jumpM: null, coriolisUpM: null })).toBeNull();
  });

  it('Kombiniert in drei Kästen: Höhe und Seite wie „Turm“, Rest der Höhe im Absehen wie „Absehen“', () => {
    const o = holdOutput(row(4.37, 0.6, 150), PARAGON, { mode: 'combined', mag: 10 });
    expect(turretBoxText('Höhe', combinedTurretPart(o))).toMatchObject({ title: 'Höhe · Turm', big: '▲ 4 Klicks', sub: 'hoch · 0,4 mrad · 6 cm' });
    expect(turretBoxText('Seite', o.windage, true)).toMatchObject({ title: 'Seite · Turm', big: 'R 6 Klicks' });
    expect(combinedHoldText(o, 10)).toEqual({ title: 'Absehen bei 10× · Rest der Höhe', big: 'Marke 4,0', sub: '60 cm höher halten', bdc: null });
    expect(combinedTurretTag(o)).toBe('Turm ▲ 4 · R 6');
    // nur Turm-Rest unter dem ersten Strich → Mitte; genau auf dem Strich → am Turm nichts zu drehen
    expect(combinedHoldText(holdOutput(row(0.2), PARAGON, { mode: 'combined', mag: 10 }), 10)).toMatchObject({ big: 'Mitte', sub: 'Höhe ganz am Turm' });
    const on = holdOutput(row(4), PARAGON, { mode: 'combined', mag: 10 });
    expect(combinedHoldText(on, 10).big).toBe('Marke 4,0');
    expect(turretBoxText('Höhe', combinedTurretPart(on))).toMatchObject({ big: '0 Klicks', sub: 'bleibt auf Null' });
    expect(combinedTurretTag(on)).toBeNull();
    // echte mrad bei 15×: Marke in echten mrad, Strich auf der Strichplatte; Aufdruck abseits der Kalibrierung: wahr
    const real = holdOutput(row(2.6, 0, 150), PARAGON, { mode: 'combined', mag: 15 });
    expect(combinedHoldText(real, 15, { div: 1.5, real: true })).toMatchObject({ big: 'Marke 2,3 mrad', sub: 'Strich 3,5 auf der Strichplatte · 35 cm höher halten' });
    expect(combinedHoldText(real, 15)).toMatchObject({ big: 'Marke 3,5', sub: 'wahr 2,3 mrad · 35 cm höher halten' });
    expect(holdLimitText(6)).toBe('Strich 6,0');
    expect(holdLimitText(20, 1)).toBe('Strich 20');
    expect(holdLimitText(0)).toBe('0 – alles am Turm');
  });

  it('Kombiniert mit Fallpunkten: Zeile zum Fallpunkt', () => {
    const o = holdOutput(row(3, 0, 500), VCO1, { mode: 'combined' });
    expect(combinedHoldText(o)).toMatchObject({ big: 'Marke 2,8', bdc: 'Fallpunkt 5 genau' });
    expect(turretBoxText('Höhe', combinedTurretPart(o)).big).toBe('▲ 2 Klicks');
  });

  it('Absehen mit Fallpunkten (FFP): Zeile zur Haltemarke', () => {
    expect(holdBoxText(holdOutput(row(2.76, 0, 500), VCO1, { mode: 'reticle' }))).toMatchObject({ title: 'Absehen', bdc: 'Fallpunkt 5 genau' });
  });

  it('nur halten (Prisma): X mit Einheit am ersten Wert, darunter cm und Punktgröße', () => {
    const o = holdOutput(row(1.2, 0.5), PRISM, { mode: 'reticle' });
    const text = holdOnlyText(o, drawableReticle(PRISM));
    expect(text.title).toMatch(/^Absehen · VEP-CDR/);
    expect(text.big).toBe('X 4,1 MOA tief · 1,7 L');
    expect(text.sub).toMatch(/^X aufs Ziel · ≈ 12 cm höher \/ 5 cm rechts halten · Punkt = \d+ MOA$/);
    expect(holdOnlyText(holdOutput(row(0), PRISM, { mode: 'reticle' }))).toMatchObject({ title: 'Absehen', big: 'X auf den Punkt', sub: 'X aufs Ziel' });
    expect(holdOnlyText(holdOutput(row(0, -0.5), PRISM, { mode: 'reticle' })).big).toBe('X 1,7 MOA R');
  });
});

describe('Schusstafel: eine Zeile für Bildschirm und Bild/Druck', () => {
  it('Klicks, Winkel, Haltewerte, m/s und J', () => {
    expect(dopeTableRow(row(3, -0.2, 200), PARAGON)).toEqual({
      stopped: false, range: '200', up: '3,0', upClicks: '▲30', upHold: '▲3,0', side: '−0,2', sideClicks: 'L2', sideHold: 'L0,2', velocity: '300', energy: '118'
    });
  });

  it('Zero-Stop „+“, ohne Klickwert und ohne Energie –', () => {
    expect(dopeTableRow(row(9), RANGER)).toMatchObject({ stopped: true, upClicks: '▲74+' });
    expect(dopeTableRow({ ...row(1), energyJ: null }, NO_CLICK)).toMatchObject({ upClicks: '–', sideClicks: '–', energy: '–' });
  });
});

describe('Messpunkte und Abgleich', () => {
  const point = { distanceM: 100, date: '2026-11-08', upMrad: 2.4, clicks: 24, offsetCm: -1.5, tempC: 12, pressureHpa: 990, lookAngleDeg: 0, use: true, sessionId: '' };

  it('Zeile eines Messpunkts', () => {
    expect(dopePointText(point, () => true)).toEqual({ main: '100 m · nötig 2,40 mrad (▲24 Kl. gedreht)', sub: '08.11.2026 · Gruppe 1,5 cm tief · 12 °C · 990 hPa' });
    expect(dopePointText({ ...point, clicks: 0, offsetCm: 0, use: false, sessionId: 's1', lookAngleDeg: 5, tempC: null }, () => false))
      .toEqual({ main: '100 m · nötig 2,40 mrad (0 Kl. gedreht)', sub: '08.11.2026 · 990 hPa · Winkel 5° · aus gelöschtem Eintrag · nicht verwendet' });
    expect(dopePointText({ ...point, clicks: null }, () => true).main).toBe('100 m · nötig 2,40 mrad');
  });

  it('Rechnerwert im Dialog', () => {
    expect(dopeCalcText(turret(row(3)).elevation)).toBe('▲ 30 Klicks (3,0 mrad)');
    expect(dopeCalcText(turret(row(-0.3), NO_CLICK).elevation)).toBe('▼ 0,3 mrad');
  });

  it('Wert mit und ohne Abgleich', () => {
    const base = { bc: 0.12, v0Ref: 327 };
    expect(truingValueText({ kind: 'v0', v0: 312.4 }, base)).toBe('V0 312 m/s');
    expect(truingValueText({ kind: 'bc', bcFactor: 0.85 }, base)).toBe('BC 0,102 (× 0,85)');
    expect(truingValueText({ kind: 'bc', bcFactor: 0.85 }, null)).toBe('BC × 0,85');
    expect([baseValueText('bc', base), baseValueText('v0', base)]).toEqual(['BC 0,120', 'V0 327 m/s']);
    expect([pointsText(1), pointsText(3)]).toEqual(['1 Messpunkt', '3 Messpunkten']);
  });
});

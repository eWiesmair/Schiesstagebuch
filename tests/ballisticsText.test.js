import { describe, expect, it } from 'vitest';
import { dopeTableRow } from '../src/js/core/ballistics/dopeCard.js';
import { holdOutput } from '../src/js/core/ballistics/hold.js';
import { drawableReticle, markScale } from '../src/js/core/ballistics/reticleDraw.js';
import {
  baseValueText, bdcText, clickText, dirMark, dopeCalcText, dopePointText, holdBoxText, holdOnlyText, holdTag, holdText,
  magText, markTag, pointsText, signed, truingValueText, turretBoxText, turretClicksText, turretTag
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
    expect(turretClicksText({ clicks: -4 })).toBe('▼ 4 Kl.');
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
    expect(turretBoxText('Höhe', o.elevation)).toEqual({ title: 'Höhe · Turm', big: '▲ 30', sub: 'Klicks hoch · 3,0 mrad · 30 cm', bdc: null });
    expect(turretBoxText('Seite', o.windage, true)).toMatchObject({ title: 'Seite · Turm', big: 'L 2', sub: 'Klicks links · 0,2 mrad · 2 cm' });
    expect(turretBoxText('Höhe', turret(row(0)).elevation)).toMatchObject({ big: '0', sub: 'Klicks · bleibt auf Null' });
  });

  it('Turm ohne Klickwert: nur Winkel', () => {
    const o = turret(row(-1.2, 0), NO_CLICK);
    expect(turretBoxText('Höhe', o.elevation)).toMatchObject({ big: '1,2', sub: 'mrad tief · 12 cm' });
    expect(turretBoxText('Seite', o.windage, true)).toMatchObject({ big: '0', sub: 'mrad · bleibt auf Null' });
  });

  it('Turm am Zero-Stop: Anschlag und Rest', () => {
    expect(turretBoxText('Höhe', turret(row(9), RANGER).elevation))
      .toMatchObject({ big: '▲ 74', sub: 'Klicks hoch bis zum Anschlag (Zero-Stop) · Rest 1,6 mrad ≈ 16 cm höher halten' });
  });

  it('Absehen: Marke mit Seite, wahrer Winkel; nach rechts halten = Marke links', () => {
    const o = holdOutput(row(3, 0.9), PARAGON, { mode: 'reticle', mag: 10 });
    expect(holdBoxText(o, 10)).toEqual({ title: 'Absehen bei 10×', big: 'Marke 3,0 · 0,9 links', sub: 'wahr 3,0 mrad hoch, 0,9 rechts · 30 cm', bdc: null });
  });

  it('Absehen SFP mit echten mrad: Marke in mrad, Strich-Ablesung darunter', () => {
    const o = holdOutput(row(2, -1), PARAGON, { mode: 'reticle', mag: 15 });
    const scale = markScale({ sfp: true, labels: 'real', factor: o.factor, unit: 'mrad' });
    expect(holdBoxText(o, 15, scale)).toMatchObject({ big: 'Marke 2,0 mrad · 1,0 rechts', sub: 'Strich 3,0 · 1,5 R auf der Strichplatte · 20 cm' });
    expect(holdBoxText(o, 15)).toMatchObject({ big: 'Marke 3,0 · 1,5 rechts', sub: 'wahr 2,0 mrad hoch, 1,0 links · 20 cm' });
  });

  it('Kombiniert: Klicks am Turm, Rest im Absehen', () => {
    const o = holdOutput(row(5.1, 0.9), PARAGON, { mode: 'combined', mag: 10, turretClicks: 30 });
    expect(holdBoxText(o, 10)).toMatchObject({
      title: 'Turm + Absehen bei 10×', big: '▲ 30 Kl. + Marke 2,1 · 0,9 L', sub: 'Turm 3,0 mrad · Rest 2,1 mrad im Absehen · wahr 5,1 mrad hoch'
    });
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

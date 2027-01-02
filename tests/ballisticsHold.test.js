import { describe, expect, it } from 'vitest';
import {
  availableModes, cleanAzimuth, cleanHoldLimit, defaultGrid, elevationMarks, defaultMode, fieldOfView, gridRanges, holdLimitRange, holdOutput, magRange, MAX_TABLE_ROWS, nearestBdc,
  opticReticle, reticleFactor, sanitizeCalcState, sanitizeGrid, sessionStartState, sfpMags, sfpTable, usableClick, viewMags, windText
} from '../src/js/core/ballistics/hold.js';
import { OPTIC_CATALOG, sanitizeOptic } from '../src/js/core/optics.js';
import { MOA_PER_MRAD } from '../src/js/core/shotPlot.js';

// Optiken aus dem Katalog (Herstellerangaben), dazu erfundene eigene
const fromCatalog = (id) => sanitizeOptic({ ...OPTIC_CATALOG.find(c => c.catalogId === id), id: `opt_${id}` });
const PARAGON = fromCatalog('vo-paragon-3-15x50'); // SFP, 10×, offene Türme, VPA-2
const CONSTANTINE = fromCatalog('vo-constantine-1-8x24'); // FFP, Kappen, VCO-1 mit Fallpunkten
const PRISM = fromCatalog('vo-paragon-1x18-prism'); // 1×, MOA, VEP-CDR „nur halten“
const RANGER = fromCatalog('steiner-ranger6-3-18x56'); // SFP, Kappen, 4A-I ohne Haltemarken, Zero-Stop 7,4
const CUSTOM_MOA = sanitizeOptic({ id: 'opt_moa', name: 'Testoptik MOA', focalPlane: 'ffp', unit: 'moa', clickValue: 0.25, reticleName: 'Eigenes' });
// erfunden: Ranger mit Zero-Stop, aber eigenem Absehen (damit „Kombiniert“ möglich ist)
const RANGER_HOLD = sanitizeOptic({ ...RANGER, id: 'opt_rh', reticleId: '', reticleName: 'Eigenes', focalPlane: 'ffp' });

describe('Absehen und Ausgabe-Art', () => {
  it('Katalog-Absehen liefern Haltemarken, eigenes ist unbekannt', () => {
    expect(opticReticle(PARAGON)).toMatchObject({ name: 'VPA-2 MIL', focalPlane: 'sfp', calibrationMag: 10, holdMarks: true });
    expect(opticReticle(CONSTANTINE).bdc).toHaveLength(6);
    expect(opticReticle(RANGER).holdMarks).toBe(false);
    expect(opticReticle(CUSTOM_MOA)).toMatchObject({ name: 'Eigenes', unit: 'moa', holdMarks: null });
  });

  it('Entscheidung 2A: Kappe + Haltemarken → Absehen, sonst Turm; 4A-I (ohne Marken, frei halten) Turm oder Absehen', () => {
    expect(defaultMode(CONSTANTINE)).toBe('reticle');
    expect(defaultMode(PARAGON)).toBe('turret');
    expect(defaultMode(RANGER)).toBe('turret');
    expect(defaultMode(CUSTOM_MOA)).toBe('turret');
    expect(availableModes(RANGER)).toEqual(['turret', 'reticle']);
    expect(availableModes(PARAGON)).toEqual(['turret', 'reticle', 'combined']);
    expect(availableModes(CUSTOM_MOA)).toEqual(['turret', 'reticle', 'combined']);
  });

  it('usableClick: Klickwert nur bei Optiken mit Klicks – Prisma (nur halten) und fehlender Klickwert → null', () => {
    expect(usableClick(PARAGON)).toBe(0.1);
    expect(usableClick(PRISM)).toBeNull();
    expect(usableClick({ ...PARAGON, clickValue: null })).toBeNull();
    expect(usableClick(null)).toBeNull();
    // Turm-Ausgabe beim Prisma (Messpunkt-Dialog): nur Winkel, keine Klicks
    const t = holdOutput({ range: 100, upMrad: 1, rightMrad: 0 }, PRISM, { mode: 'turret' }).elevation;
    expect(t.clicks).toBeNull();
    expect(t.value).toBeCloseTo(MOA_PER_MRAD, 6);
  });

  it('Prisma mit VEP-CDR: nur halten – nur Absehen, keine Klicks im Ergebnis', () => {
    expect(opticReticle(PRISM)).toMatchObject({ unit: 'moa', holdMarks: true, holdOnly: true });
    expect(opticReticle(PARAGON).holdOnly).toBe(false);
    expect(availableModes(PRISM)).toEqual(['reticle']);
    expect(defaultMode(PRISM)).toBe('reticle');
    const o = holdOutput({ range: 300, upMrad: 1.2, rightMrad: -0.8 }, PRISM, { mode: 'reticle' });
    expect(o.elevation).toMatchObject({ kind: 'reticle', unit: 'moa' });
    expect(o.elevation.value).toBeCloseTo(1.2 * MOA_PER_MRAD, 6);
    expect(o.windage.value).toBeCloseTo(-0.8 * MOA_PER_MRAD, 6);
  });

  it('Vergrößerung: Bereich der Optik, Start bei der Kalibrier-Vergrößerung', () => {
    expect(magRange(PARAGON)).toEqual({ min: 3, max: 15, start: 10 });
    expect(magRange(RANGER)).toEqual({ min: 3, max: 18, start: 18 });
  });
});

describe('SFP-Umrechnung', () => {
  it('FFP immer 1; SFP Vergrößerung / Kalibrier-Vergrößerung; ohne Kalibrier-Vergrößerung ungenau', () => {
    expect(reticleFactor(CONSTANTINE, 4)).toEqual({ factor: 1, exact: true });
    expect(reticleFactor(PARAGON, 10)).toEqual({ factor: 1, exact: true });
    expect(reticleFactor(PARAGON, 5)).toEqual({ factor: 0.5, exact: true });
    expect(reticleFactor(PARAGON, 15).factor).toBeCloseTo(1.5);
    // 4A-I frei halten: echter Winkel bei jeder Vergrößerung; eigenes SFP-Absehen ohne Kalibrier-Vergrößerung ungenau
    expect(reticleFactor(RANGER, 6)).toEqual({ factor: 1, exact: true });
    expect(reticleFactor({ ...PARAGON, reticleId: null, calibrationMag: null }, 6)).toEqual({ factor: 1, exact: false });
  });

  it('Paragon bei 5×: 2,0 mrad wahre Korrektur → Ablesung 1,0 Strich', () => {
    const out = holdOutput({ range: 100, upMrad: 2, rightMrad: 0.6 }, PARAGON, { mode: 'reticle', mag: 5 });
    expect(out.elevation).toMatchObject({ kind: 'reticle', unit: 'mrad' });
    expect(out.elevation.value).toBeCloseTo(1);
    expect(out.windage.value).toBeCloseTo(0.3);
    expect(out.elevation.cm).toBeCloseTo(20);
    expect(out.warnings).toEqual([]);
  });
});

describe('Turm, kombiniert, Richtungen', () => {
  it('Klicks aus dem Klickwert, Vorzeichen bleibt (+ = hoch/rechts)', () => {
    const out = holdOutput({ range: 300, upMrad: 2.34, rightMrad: -0.86 }, PARAGON, { mode: 'turret' });
    expect(out.elevation).toMatchObject({ kind: 'turret', clicks: 23 });
    expect(out.windage).toMatchObject({ kind: 'turret', clicks: -9 });
    expect(out.windage.cm).toBeCloseTo(25.8);
  });

  it('MOA-Optik: Winkel und Klicks in MOA', () => {
    const out = holdOutput({ range: 100, upMrad: 1, rightMrad: 0 }, CUSTOM_MOA, { mode: 'turret' });
    expect(out.elevation.unit).toBe('moa');
    expect(out.elevation.value).toBeCloseTo(MOA_PER_MRAD);
    expect(out.elevation.clicks).toBe(Math.round(MOA_PER_MRAD / 0.25));
  });

  it('kombiniert (Nutzer 2026-12-29): Höhe auf dem Strich darunter, Rest ▲ am Turm, Seite ganz am Turm', () => {
    const out = holdOutput({ range: 150, upMrad: 4.37, rightMrad: 0.6 }, PARAGON, { mode: 'combined', mag: 10 });
    expect(out.elevation).toMatchObject({ kind: 'reticle', value: 4 });
    expect(out.elevation.cm).toBeCloseTo(60);
    expect(out.elevation.turret).toMatchObject({ clicks: 4, need: 44, limit: 6, onMark: true, unit: 'mrad' });
    expect(out.elevation.turret.value).toBeCloseTo(0.4);
    expect(out.windage).toMatchObject({ kind: 'turret', clicks: 6 });
    // knapp unter einem Strich (weniger als ein halber Klick) → genau der Strich, nichts drehen
    expect(holdOutput({ range: 150, upMrad: 3.98, rightMrad: 0 }, PARAGON, { mode: 'combined', mag: 10 }).elevation)
      .toMatchObject({ value: 4, turret: { clicks: 0 } });
  });

  it('kombiniert: über der Grenze auf dem Grenz-Strich halten, Rest drehen; Grenze je Kombination', () => {
    const row = { range: 200, upMrad: 7.33, rightMrad: 0 };
    expect(holdOutput(row, PARAGON, { mode: 'combined', mag: 10 }).elevation).toMatchObject({ value: 6, turret: { clicks: 13, limit: 6 } });
    expect(holdOutput(row, PARAGON, { mode: 'combined', mag: 10, holdLimit: 2.5 }).elevation).toMatchObject({ value: 2.5, turret: { clicks: 48 } });
    // Grenze 0 = alles am Turm, X in der Mitte
    expect(holdOutput(row, PARAGON, { mode: 'combined', mag: 10, holdLimit: 0 }).elevation).toMatchObject({ value: 0, turret: { clicks: 73 } });
  });

  it('kombiniert SFP: Grenze und Striche im Glas, Klicks für den echten Rest', () => {
    // 15× (Faktor 1,5): 2,6 mrad → Ablesung 3,9 → Strich 3,5 (= 2,33 echt), Rest 0,27 mrad = 3 Klicks
    const a = holdOutput({ range: 150, upMrad: 2.6, rightMrad: 0 }, PARAGON, { mode: 'combined', mag: 15 });
    expect(a.elevation).toMatchObject({ value: 3.5, turret: { clicks: 3 } });
    expect(a.elevation.cm).toBeCloseTo(35);
    // 3,45 liegt weniger als einen halben Klick (0,075 im Glas) unter Strich 3,5 → genau dort, nichts drehen
    expect(holdOutput({ range: 150, upMrad: 2.3, rightMrad: 0 }, PARAGON, { mode: 'combined', mag: 15 }).elevation)
      .toMatchObject({ value: 3.5, turret: { clicks: 0 } });
    // 15×: 5,0 mrad → Ablesung 7,5 über der Grenze 6 → Strich 6 (= 4,0 echt), Rest 10 Klicks
    expect(holdOutput({ range: 200, upMrad: 5, rightMrad: 0 }, PARAGON, { mode: 'combined', mag: 15 }).elevation)
      .toMatchObject({ value: 6, turret: { clicks: 10 } });
  });

  it('kombiniert unter dem Fleck: Strich über der Mitte, Rest ▼ am Turm', () => {
    const low = holdOutput({ range: 25, upMrad: -0.62, rightMrad: 0 }, PARAGON, { mode: 'combined', mag: 10 });
    expect(low.elevation).toMatchObject({ value: -0.5, turret: { clicks: -1 } });
    expect(low.elevation.turret.value).toBeCloseTo(-0.1);
  });

  it('kombiniert mit Fallpunkten (VCO-1): auf dem Fallpunkt darunter halten', () => {
    const o = holdOutput({ range: 500, upMrad: 3, rightMrad: 0 }, CONSTANTINE, { mode: 'combined' });
    expect(o.elevation).toMatchObject({ value: 2.76, turret: { clicks: 2 }, bdc: { name: 'Fallpunkt 5', rest: 0 } });
    // Grenze 6 → höchstens Fallpunkt 7 (5,56)
    expect(holdOutput({ range: 700, upMrad: 7.3, rightMrad: 0 }, CONSTANTINE, { mode: 'combined' }).elevation)
      .toMatchObject({ value: 5.56, turret: { clicks: 17 } });
  });

  it('kombiniert mit Zero-Stop (Striche unbekannt): bis zur Grenze halten, höchstens bis zum Anschlag drehen, unter den Fleck gar nicht', () => {
    const mid = holdOutput({ range: 400, upMrad: 9, rightMrad: 0 }, RANGER_HOLD, { mode: 'combined', mag: 18 });
    expect(mid.elevation).toMatchObject({ value: 6, turret: { clicks: 30, need: 90, onMark: false } });
    const high = holdOutput({ range: 600, upMrad: 14, rightMrad: 0 }, RANGER_HOLD, { mode: 'combined', mag: 18 });
    expect(high.elevation.turret.clicks).toBe(74);
    expect(high.elevation.value).toBeCloseTo(6.6);
    const low = holdOutput({ range: 30, upMrad: -0.5, rightMrad: 0 }, RANGER_HOLD, { mode: 'combined', mag: 18 });
    expect(low.elevation.turret.clicks).toBe(0);
    expect(low.elevation.value).toBeCloseTo(-0.5);
    expect(low.warnings.join(' ')).not.toContain('Zero-Stop');
  });

  it('Grenze „Absehen bis“: Schritt, Bereich und Startwert je Absehen', () => {
    expect(holdLimitRange(PARAGON)).toEqual({ min: 0, max: 10, step: 0.5, start: 6 });
    expect(holdLimitRange(CONSTANTINE)).toEqual({ min: 0, max: 7.5, step: 0.5, start: 6 });
    expect(holdLimitRange(CUSTOM_MOA)).toEqual({ min: 0, max: 60, step: 1, start: 20 });
    expect(cleanHoldLimit(PARAGON, 6.3)).toBe(6.5);
    expect(cleanHoldLimit(PARAGON, 99)).toBe(10);
    expect(cleanHoldLimit(PARAGON, null)).toBe(6);
    expect(elevationMarks(PARAGON).below).toHaveLength(20);
    expect(elevationMarks(PARAGON).above.at(-1)).toBe(5);
    expect(elevationMarks(CONSTANTINE)).toEqual({ below: [0.7, 1.63, 2.76, 4.25, 5.56, 7.33], above: [] });
    expect(elevationMarks(CUSTOM_MOA)).toBeNull();
  });

  it('4A-I ohne Marken: Wunsch „Kombiniert“ wird Turm; „Absehen“ hält frei im echten Winkel ohne Warnung', () => {
    expect(holdOutput({ range: 100, upMrad: 1, rightMrad: 0 }, RANGER, { mode: 'combined' }).mode).toBe('turret');
    const o = holdOutput({ range: 300, upMrad: 1.6, rightMrad: 0.2 }, RANGER, { mode: 'reticle', mag: 6 });
    expect(o).toMatchObject({ mode: 'reticle', factor: 1, warnings: [] });
    expect(o.elevation).toMatchObject({ kind: 'reticle', value: 1.6, bdc: null });
    expect(o.elevation.cm).toBeCloseTo(48);
  });
});

describe('SFP-Schnellwahl und Tabelle', () => {
  it('Paragon 3–15×: kleinste, übliche Stufen, 10× (Kalibrierung), größte', () => {
    expect(sfpMags(PARAGON)).toEqual([3, 4, 5, 6, 8, 10, 12, 15]);
  });

  it('Tabelle: echter Wert der ganzen Striche (Strich × 10 / Vergrößerung)', () => {
    const t = sfpTable(PARAGON, [5, 10, 15]);
    expect(t).toHaveLength(10);
    expect(t[0]).toEqual({ line: 1, values: [2, 1, 10 / 15] });
    expect(t[9].values[0]).toBe(20);
    expect(sfpTable(CONSTANTINE, [1, 8])).toBeNull();
  });
});

describe('Fallpunkte (VCO-1)', () => {
  it('nächster Punkt und Rest', () => {
    const bdc = opticReticle(CONSTANTINE).bdc;
    // Herstellerzeichnung: 4 = 1,63 · 5 = 2,76 · 6 = 4,25 (früher um eine Reihe verschoben)
    expect(nearestBdc(bdc, 1.7)).toMatchObject({ label: '4', name: 'Fallpunkt 4' });
    expect(nearestBdc(bdc, 1.7).rest).toBeCloseTo(0.07);
    expect(nearestBdc(bdc, 2.5).label).toBe('5');
    expect(nearestBdc(bdc, 2.5).rest).toBeLessThan(0);
    expect(nearestBdc(bdc, 3.7)).toMatchObject({ label: '6', name: 'Fallpunkt 6' });
    expect(nearestBdc(bdc, 7.2).label).toBe('8');
    // Querstrich am Stamm-Anfang hat keine Zahl
    expect(nearestBdc(bdc, 0.75)).toMatchObject({ label: '', name: 'Querstrich' });
    expect(nearestBdc(bdc, 0)).toBeNull();
    expect(nearestBdc(bdc, -1)).toBeNull();
    const out = holdOutput({ range: 400, upMrad: 2.8, rightMrad: 0.5 }, CONSTANTINE, { mode: 'reticle' });
    expect(out.elevation.bdc.label).toBe('5');
    expect(out.windage.bdc).toBeNull();
  });
});

describe('FFP-Ansicht (Sehfeld)', () => {
  const cat = (id) => OPTIC_CATALOG.find(c => c.catalogId === id);
  it('Constantine: Sehfeld ~ 1 / Vergrößerung, 45 mrad bei 8×', () => {
    const c = cat('vo-constantine-1-8x24');
    expect(fieldOfView(CONSTANTINE, 8, c)).toBeCloseTo(45, 6);
    expect(fieldOfView(CONSTANTINE, 1, c)).toBeCloseTo(360, 6);
    expect(fieldOfView(CONSTANTINE, 4, c)).toBeCloseTo(90, 6);
    expect(viewMags(CONSTANTINE)).toEqual([1, 2, 4, 6, 8]);
  });
  it('ohne Sehfeld-Angabe oder SFP: keine Ansicht', () => {
    expect(fieldOfView(PARAGON, 10, cat('vo-paragon-3-15x50'))).toBeNull();
    expect(fieldOfView(CUSTOM_MOA, 4, null)).toBeNull();
    expect(fieldOfView({ ...CONSTANTINE, focalPlane: 'sfp' }, 4, cat('vo-constantine-1-8x24'))).toBeNull();
    expect(fieldOfView(CONSTANTINE, 0, cat('vo-constantine-1-8x24'))).toBeNull();
  });
  it('Stufen zwischen kleinster und größter Vergrößerung', () => {
    expect(viewMags({ ...CONSTANTINE, magMin: 1.5, magMax: 10 })).toEqual([1.5, 2, 4, 6, 8, 10]);
  });
});

describe('Verstellweg und Zero-Stop', () => {
  it('Ranger 6: über 7,4 mrad → Anschlag + Rest halten; unter dem Fleck → tiefer halten', () => {
    const over = holdOutput({ range: 600, upMrad: 9, rightMrad: 0 }, RANGER, { mode: 'turret' });
    expect(over.elevation.clicks).toBe(90);
    expect(over.elevation.stop).toMatchObject({ value: 7.4, clicks: 74 });
    expect(over.elevation.stop.rest).toBeCloseTo(1.6);
    expect(over.elevation.stop.restCm).toBeCloseTo(96);
    expect(over.warnings).toEqual([]);
    expect(holdOutput({ range: 300, upMrad: 3, rightMrad: 0 }, RANGER, { mode: 'turret' }).elevation.stop).toBeUndefined();
    const below = holdOutput({ range: 50, upMrad: -0.6, rightMrad: 0 }, RANGER, { mode: 'turret' });
    expect(below.warnings[0]).toBe('Zero-Stop: unter den Fleck nicht drehbar – 3 cm tiefer halten.');
    expect(holdOutput({ range: 300, upMrad: 3, rightMrad: 0 }, RANGER, { mode: 'turret' }).warnings).toEqual([]);
  });

  it('ohne Zero-Stop: Hinweis ab der Hälfte des Verstellwegs; im Absehen keine Turm-Warnung', () => {
    const w = holdOutput({ range: 300, upMrad: 14, rightMrad: 14 }, PARAGON, { mode: 'turret' }).warnings;
    expect(w).toEqual([
      'Höhe über der Hälfte des Verstellwegs (26 mrad) – Restweg der Optik prüfen.',
      'Seite über der Hälfte des Verstellwegs (26 mrad).'
    ]);
    expect(holdOutput({ range: 300, upMrad: 14, rightMrad: 0 }, PARAGON, { mode: 'reticle', mag: 10 }).warnings).toEqual([]);
  });

  it('SFP ohne Kalibrier-Vergrößerung im Absehen → Hinweis; fehlender Klickwert → Hinweis', () => {
    const sfp = sanitizeOptic({ id: 'o1', name: 'SFP ohne Angabe', focalPlane: 'sfp', unit: 'mrad', reticleName: 'Mil-Dot' });
    const w = holdOutput({ range: 100, upMrad: 1, rightMrad: 0 }, sfp, { mode: 'combined', mag: 6 }).warnings;
    expect(w).toContain('Klickwert der Optik fehlt – Turm nur als Winkel.');
    expect(w.some(t => t.startsWith('Kalibrier-Vergrößerung der Optik fehlt'))).toBe(true);
    expect(holdOutput({ range: 100, upMrad: 1, rightMrad: 0 }, sfp, { mode: 'turret' }).elevation.clicks).toBeNull();
  });
});

describe('Schusstafel-Raster', () => {
  it('Entscheidung 2A: nach Fleck; änderbar, Grenzen und Höchstzahl', () => {
    expect(defaultGrid(50)).toEqual({ from: 25, to: 200, step: 25 });
    expect(defaultGrid(100)).toEqual({ from: 100, to: 600, step: 50 });
    expect(defaultGrid(null)).toEqual({ from: 100, to: 600, step: 50 });
    expect(gridRanges(defaultGrid(50))).toEqual([25, 50, 75, 100, 125, 150, 175, 200]);
    expect(sanitizeGrid({ from: 300, to: 100, step: 0 }, 100)).toEqual({ from: 300, to: 300, step: 50 });
    expect(sanitizeGrid('x', 50)).toEqual({ from: 25, to: 200, step: 25 });
    expect(gridRanges({ from: 5, to: 2000, step: 5 })).toHaveLength(MAX_TABLE_ROWS);
  });
});

describe('gemerkte Eingaben', () => {
  it('Standard ohne Daten; Werte im Bereich, Unbekanntes fällt weg', () => {
    expect(sanitizeCalcState(null)).toEqual({
      comboId: '', distanceM: null, windSpeed: 0, windClock: 3, tempC: null, pressureHpa: null, humidity: null,
      weatherAt: null, weatherConsent: false, lookAngleDeg: 0, azimuthDeg: null, latitudeDeg: null, modes: {}, mags: {}, holdLimits: {}, retLabels: 'real', retNight: true, grids: {}, wizardTargetId: ''
    });
    const s = sanitizeCalcState({
      comboId: 'cmb_1', distanceM: 150, windSpeed: 4.5, windClock: 9, tempC: -5, pressureHpa: 960, lookAngleDeg: 99,
      humidity: 82, weatherAt: '2026-05-01T14:30', weatherConsent: true, azimuthDeg: 359.6, latitudeDeg: 47.6,
      modes: { cmb_1: 'reticle', cmb_2: 'quatsch' }, mags: { cmb_1: 6, cmb_2: 0 }, grids: { cmb_1: { from: 50, to: 300, step: 50 } },
      holdLimits: { cmb_1: 4.5, cmb_2: -4, cmb_3: 'x' }, clicks: { cmb_1: 30 }, retLabels: 'print', retNight: true,
      wizardTargetId: 'tg_1', extra: 1
    });
    // Nacht im Vollbild ist Standard (Nutzer 2026-12-29, E3 A): nur ausdrücklich false schaltet sie aus
    expect(sanitizeCalcState({ retLabels: 'quatsch', retNight: 'ja' })).toMatchObject({ retLabels: 'real', retNight: true });
    expect(sanitizeCalcState({ retNight: false })).toMatchObject({ retNight: false });
    expect(sanitizeCalcState({ humidity: 120, weatherAt: '14:30', weatherConsent: 'ja' })).toMatchObject({ humidity: null, weatherAt: null, weatherConsent: false });
    expect(s).toEqual({
      comboId: 'cmb_1', distanceM: 150, windSpeed: 4.5, windClock: 9, tempC: -5, pressureHpa: 960, humidity: 82,
      weatherAt: '2026-05-01T14:30', weatherConsent: true, lookAngleDeg: 0, azimuthDeg: 0, latitudeDeg: 48,
      modes: { cmb_1: 'reticle' }, mags: { cmb_1: 6 }, holdLimits: { cmb_1: 4.5 }, retLabels: 'print', retNight: true,
      grids: { cmb_1: { from: 50, to: 300, step: 50 } }, wizardTargetId: 'tg_1'
    });
  });

  it('Schussrichtung und Breitengrad: ganze Grad, ungültig bzw. leer = null', () => {
    expect(sanitizeCalcState({ azimuthDeg: 92.4, latitudeDeg: -33 })).toMatchObject({ azimuthDeg: 92, latitudeDeg: -33 });
    expect(sanitizeCalcState({ azimuthDeg: 361, latitudeDeg: 91 })).toMatchObject({ azimuthDeg: null, latitudeDeg: null });
    expect(sanitizeCalcState({ azimuthDeg: '90', latitudeDeg: null })).toMatchObject({ azimuthDeg: null, latitudeDeg: null });
    expect(sanitizeCalcState({ azimuthDeg: 0, latitudeDeg: 0 })).toMatchObject({ azimuthDeg: 0, latitudeDeg: 0 });
    expect(cleanAzimuth(360)).toBe(0);
    expect(cleanAzimuth(-1)).toBeNull();
  });

  it('App-Start: Wind 0 aus 12 Uhr und Winkel 0, der Rest bleibt gemerkt', () => {
    const saved = sanitizeCalcState({ distanceM: 450, windSpeed: 4, windClock: 9, lookAngleDeg: 12, tempC: 3, azimuthDeg: 90, latitudeDeg: 48 });
    expect(sessionStartState(saved)).toEqual({ ...saved, windSpeed: 0, windClock: 12, lookAngleDeg: 0 });
    expect(saved.windSpeed).toBe(4); // gemerkter Stand unverändert
  });

  it('Wind als Text', () => {
    expect(windText(3, 3)).toBe('3,0 m/s voll von rechts (3 Uhr)');
    expect(windText(0, 9)).toBe('kein Wind');
  });
});

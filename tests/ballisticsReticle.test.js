import { describe, expect, it } from 'vitest';
import { holdOutput } from '../src/js/core/ballistics/hold.js';
import {
  autoHalf, drawableReticle, markCaption, markOutside, reticleExtent, reticleMark, reticleSvg
} from '../src/js/core/ballistics/reticleDraw.js';
import { OPTIC_CATALOG, sanitizeOptic } from '../src/js/core/optics.js';
import { MOA_PER_MRAD } from '../src/js/core/shotPlot.js';

// Optiken aus dem Katalog (Herstellerangaben), dazu erfundene eigene
const fromCatalog = (id) => sanitizeOptic({ ...OPTIC_CATALOG.find(c => c.catalogId === id), id: `opt_${id}` });
const PARAGON = fromCatalog('vo-paragon-3-15x50'); // SFP, 10×, VPA-2
const CONSTANTINE = fromCatalog('vo-constantine-1-8x24'); // FFP, VCO-1 mit Fallpunkten
const RANGER = fromCatalog('steiner-ranger6-3-18x56'); // 4A-I ohne Haltemarken
const CUSTOM_MIL = sanitizeOptic({ id: 'opt_mil', name: 'Testoptik', focalPlane: 'ffp', unit: 'mrad', clickValue: 0.1, reticleName: 'Eigenes' });
const CUSTOM_MOA = sanitizeOptic({ id: 'opt_moa', name: 'Testoptik MOA', focalPlane: 'ffp', unit: 'moa', clickValue: 0.25, reticleName: 'Eigenes' });

// Zeile des Rechenkerns (erfunden): 1,5 mrad höher, 0,6 mrad nach rechts (Wind von rechts) auf 200 m
const ROW = { range: 200, upMrad: 1.5, rightMrad: 0.6 };

describe('Was gezeichnet wird', () => {
  it('Katalog-Absehen mit Haltemarken, eigenes als Hilfsraster, 4A-I gar nicht', () => {
    expect(drawableReticle(PARAGON)).toMatchObject({ kind: 'vpa2', unit: 'mrad', name: 'VPA-2 MIL' });
    expect(drawableReticle(CONSTANTINE)).toMatchObject({ kind: 'vco1', unit: 'mrad' });
    expect(drawableReticle(RANGER)).toBeNull();
    expect(drawableReticle(CUSTOM_MIL)).toMatchObject({ kind: 'grid', unit: 'mrad' });
    expect(drawableReticle(CUSTOM_MOA)).toMatchObject({ kind: 'grid', unit: 'moa' });
    expect(drawableReticle(null)).toBeNull();
  });

  it('Teilung: VPA-2 bis 10 unten und ±5 seitlich, VCO-1 bis Fallpunkt 8 und Seitenskala ±10', () => {
    expect(reticleExtent(drawableReticle(PARAGON))).toEqual({ up: 5, down: 10, side: 5 });
    expect(reticleExtent(drawableReticle(CONSTANTINE))).toEqual({ up: null, down: 7.33, side: 10 });
    expect(reticleExtent(drawableReticle(CUSTOM_MIL))).toBeNull();
  });
});

describe('X = Stelle des Absehens, die aufs Ziel kommt', () => {
  it('Fall → X unter der Mitte, Wind von rechts → X links der Mitte', () => {
    const o = holdOutput(ROW, CONSTANTINE, { mode: 'reticle' });
    const m = reticleMark(o);
    expect(m.y).toBeCloseTo(1.5, 6);
    expect(m.x).toBeCloseTo(-0.6, 6);
    expect(markCaption(m, 'mrad')).toBe('X aufs Ziel legen: 1,5 mrad unter der Mitte, 0,6 links');
  });

  it('Kombiniert: Höhe ist am Turm gedreht → X nur seitlich', () => {
    const o = holdOutput(ROW, CONSTANTINE, { mode: 'combined' });
    const m = reticleMark(o);
    expect(m.y).toBe(0);
    expect(m.x).toBeCloseTo(-0.6, 6);
    expect(markCaption(m, 'mrad', { combined: true })).toBe('X aufs Ziel legen: 0,6 links · Höhe am Turm gedreht');
  });

  it('Turm: nichts im Absehen → Mitte', () => {
    const m = reticleMark(holdOutput(ROW, CONSTANTINE, { mode: 'turret' }));
    expect(m).toEqual({ x: 0, y: 0 });
    expect(markCaption(m, 'mrad')).toBe('X aufs Ziel legen: Mitte');
  });

  it('Hochschuss (negativer Fall) → X über der Mitte, Wind von links → X rechts', () => {
    const m = reticleMark(holdOutput({ range: 30, upMrad: -0.8, rightMrad: -0.3 }, CONSTANTINE, { mode: 'reticle' }));
    expect(m.y).toBeCloseTo(-0.8, 6);
    expect(m.x).toBeCloseTo(0.3, 6);
    expect(markCaption(m, 'mrad')).toBe('X aufs Ziel legen: 0,8 mrad über der Mitte, 0,3 rechts');
  });

  it('SFP: X folgt der Vergrößerung (bei 5× halbe Ablesung des wahren Winkels)', () => {
    const at10 = reticleMark(holdOutput(ROW, PARAGON, { mode: 'reticle', mag: 10 }));
    const at5 = reticleMark(holdOutput(ROW, PARAGON, { mode: 'reticle', mag: 5 }));
    expect(at10.y).toBeCloseTo(1.5, 6);
    expect(at5.y).toBeCloseTo(0.75, 6);
    expect(at5.x).toBeCloseTo(-0.3, 6);
  });

  it('MOA-Optik: X in MOA', () => {
    const m = reticleMark(holdOutput(ROW, CUSTOM_MOA, { mode: 'reticle' }));
    expect(m.y).toBeCloseTo(1.5 * MOA_PER_MRAD, 2);
    expect(markCaption(m, 'moa')).toMatch(/^X aufs Ziel legen: 5,2 MOA unter der Mitte, 2,1 links$/);
  });

  it('Außerhalb der Teilung: VPA-2 unter 10 mrad bzw. seitlich über 5, Hilfsraster nie', () => {
    const vpa = drawableReticle(PARAGON);
    expect(markOutside(vpa, { x: 0, y: 9.9 })).toBe(false);
    expect(markOutside(vpa, { x: 0, y: 10.6 })).toBe(true);
    expect(markOutside(vpa, { x: -5.6, y: 3 })).toBe(true);
    expect(markOutside(drawableReticle(CONSTANTINE), { x: 0, y: 7.4 })).toBe(false);
    expect(markOutside(drawableReticle(CONSTANTINE), { x: 0, y: 7.7 })).toBe(true);
    expect(markOutside(drawableReticle(CONSTANTINE), { x: -10.5, y: 0 })).toBe(true);
    expect(markOutside(drawableReticle(CUSTOM_MIL), { x: 30, y: 30 })).toBe(false);
    expect(markCaption({ x: 0, y: 11 }, 'mrad', { outside: true })).toMatch(/außerhalb der Teilung – Turm benutzen$/);
  });
});

describe('SVG', () => {
  it('Ausschnitt passt sich dem X an (mrad 4–14, MOA entsprechend größer)', () => {
    expect(autoHalf({ x: 0, y: 0 })).toBe(4);
    expect(autoHalf({ x: 0, y: 6 })).toBeCloseTo(8.8, 6);
    expect(autoHalf({ x: 0, y: 40 })).toBe(14);
    expect(autoHalf({ x: 0, y: 0 }, 'moa')).toBeCloseTo(4 * MOA_PER_MRAD, 6);
  });

  it('enthält Absehen, X an der richtigen Stelle und den Ausschnitt', () => {
    const svg = reticleSvg(drawableReticle(PARAGON), { mark: { x: -0.6, y: 1.5 }, half: 6, id: 't1' });
    expect(svg).toMatch(/^<svg [^>]*viewBox="-6 -6 12 12"/);
    expect(svg).toContain('data-kind="vpa2"');
    expect(svg).toContain('data-mark="x" data-x="-0.6" data-y="1.5"');
    expect(svg).toContain('aria-label="Absehen VPA-2 MIL mit Haltepunkt"');
    expect(svg).toContain('clipPath id="t1-clip"');
  });

  it('Verschobener Ausschnitt (Zoom im Vollbild)', () => {
    const svg = reticleSvg(drawableReticle(CONSTANTINE), { half: 2, cx: 0, cy: 3 });
    expect(svg).toMatch(/viewBox="-2 1 4 4"/);
    expect(svg).not.toContain('data-mark');
  });

  it('VCO-1 komplett: Hufeisen, Stamm, Fallpunkte 4–8 mit Wind-Punkten, Seitenskala, Entfernungsmesser, 1×-Ring', () => {
    const svg = reticleSvg(drawableReticle(CONSTANTINE), { half: 40, id: 'v' });
    // Stamm vom Querstrich (0,7) bis Fallpunkt 8 (7,33)
    expect(svg).toContain('x1="0" y1="0.7" x2="0" y2="7.33"');
    // Fallpunkt 6 bei 4,25 mit Wind-Punkten bei ±1,16 und ±2,32
    expect(svg).toContain('cx="2.32" cy="4.25"');
    expect(svg).toContain('cx="-1.16" cy="4.25"');
    // Seitenskala bis ±10, Entfernungsmesser-Balken „3“ 1,76 breit bei 9,33 über der Mitte
    expect(svg).toContain('x1="-3" y1="0" x2="-10" y2="0"');
    expect(svg).toContain('x1="-0.88" y1="-9.33" x2="0.88" y2="-9.33"');
    // Hufeisen (Außen-Ø 3,5, Strich 0,44) und drei Bögen des 1×-Rings (r 33,2)
    expect(svg).toContain('A 1.53 1.53 0 1 1');
    expect((svg.match(/A 33\.2 33\.2/g) || []).length).toBe(3);
    // keine Zahl am Querstrich: Ziffern 4–8 je zweimal an den Reihen
    for (const n of ['4', '5', '6', '7', '8']) expect(svg).toContain(`>${n}</text>`);
  });

  it('kleines X für die Ansicht mit ganzem Sehfeld', () => {
    const big = reticleSvg(drawableReticle(CONSTANTINE), { mark: { x: 0, y: 2 }, half: 26, id: 'a' });
    const small = reticleSvg(drawableReticle(CONSTANTINE), { mark: { x: 0, y: 2 }, half: 26, id: 'b', smallMark: true });
    const r = (svg) => Number(svg.match(/<g data-mark="x"[^>]*><line[^>]*\/><circle cx="[^"]*" cy="[^"]*" r="([^"]*)"/)[1]);
    expect(r(small)).toBeCloseTo(r(big) / 2, 3);
  });

  it('Hilfsraster trägt die Beschriftung, ohne Absehen nichts', () => {
    const svg = reticleSvg(drawableReticle(CUSTOM_MIL), { mark: { x: 0, y: 1 }, label: 'Hilfsraster – nicht dein Absehen' });
    expect(svg).toContain('data-kind="grid"');
    expect(svg).toContain('Hilfsraster – nicht dein Absehen');
    expect(reticleSvg(null)).toBe('');
  });
});

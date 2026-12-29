import { describe, expect, it } from 'vitest';
import { holdOutput } from '../src/js/core/ballistics/hold.js';
import {
  autoHalf, drawableReticle, huntSubtensions, markCaption, markOutside, markScale, outsideAdvice, reticleExtent, reticleMark, reticleSvg, reticleViews, viewFrame
} from '../src/js/core/ballistics/reticleDraw.js';
import { OPTIC_CATALOG, sanitizeOptic } from '../src/js/core/optics.js';
import { MOA_PER_MRAD } from '../src/js/core/shotPlot.js';

// Optiken aus dem Katalog (Herstellerangaben), dazu erfundene eigene
const fromCatalog = (id) => sanitizeOptic({ ...OPTIC_CATALOG.find(c => c.catalogId === id), id: `opt_${id}` });
const PARAGON = fromCatalog('vo-paragon-3-15x50'); // SFP, 10×, VPA-2
const CONSTANTINE = fromCatalog('vo-constantine-1-8x24'); // FFP, VCO-1 mit Fallpunkten
const RANGER = fromCatalog('steiner-ranger6-3-18x56'); // 4A-I ohne Haltemarken
const PRISM = fromCatalog('vo-paragon-1x18-prism'); // VEP-CDR, MOA, nur halten
const CUSTOM_MIL = sanitizeOptic({ id: 'opt_mil', name: 'Testoptik', focalPlane: 'ffp', unit: 'mrad', clickValue: 0.1, reticleName: 'Eigenes' });
const CUSTOM_MOA = sanitizeOptic({ id: 'opt_moa', name: 'Testoptik MOA', focalPlane: 'ffp', unit: 'moa', clickValue: 0.25, reticleName: 'Eigenes' });

// Zeile des Rechenkerns (erfunden): 1,5 mrad höher, 0,6 mrad nach rechts (Wind von rechts) auf 200 m
const ROW = { range: 200, upMrad: 1.5, rightMrad: 0.6 };

describe('Was gezeichnet wird', () => {
  it('Katalog-Absehen mit Haltemarken, 4A-I nach Abdeckmaßen, eigenes als Hilfsraster', () => {
    expect(drawableReticle(PARAGON)).toMatchObject({ kind: 'vpa2', unit: 'mrad', name: 'VPA-2 MIL' });
    expect(drawableReticle(CONSTANTINE)).toMatchObject({ kind: 'vco1', unit: 'mrad' });
    // 4A-I (SFP): Abdeckmaße ~ 1 / Vergrößerung, ohne Angabe bei der größten (18×)
    expect(drawableReticle(RANGER)).toMatchObject({ kind: 'hunt', unit: 'mrad', name: '4A-I', mag: 18 });
    expect(drawableReticle(RANGER).sub).toEqual({ line: 0.042, post: 0.2, gap: 8, dot: 0.037 });
    expect(drawableReticle(RANGER, 3).sub).toEqual({ line: 0.25, post: 1.2, gap: 48, dot: 0.22 });
    expect(huntSubtensions(drawableReticle(RANGER).reticle, 6).gap).toBe(24);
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

describe('Beschriftung folgt dem Zahlen-Schalter (SFP)', () => {
  // Fall des Nutzers: VPA-2 bei 15× (kalibriert 10×) → Ablesung 3,2 Striche = 2,13 mrad echt
  const mark = { x: 0, y: 3.2 };

  it('echte mrad: Werte ÷ Faktor, Strich-Ablesung in Klammern', () => {
    const sc = markScale({ sfp: true, labels: 'real', factor: 1.5, unit: 'mrad' });
    expect(sc).toEqual({ div: 1.5, unit: 'mrad', real: true, strokes: false });
    expect(markCaption(mark, 'mrad', { scale: sc, turret: 'Turm ▲ 0 Kl.' }))
      .toBe('X aufs Ziel legen: 2,1 mrad unter der Mitte (Strich 3,2) · Turm ▲ 0 Kl.');
    expect(markCaption({ x: -0.75, y: 3.2 }, 'mrad', { scale: sc })).toBe('X aufs Ziel legen: 2,1 mrad unter der Mitte (Strich 3,2), 0,5 links');
  });

  it('Aufdruck: Striche statt mrad (vorher fälschlich „3,2 mrad“)', () => {
    const sc = markScale({ sfp: true, labels: 'print', factor: 1.5, unit: 'mrad' });
    expect(sc.strokes).toBe(true);
    expect(markCaption(mark, 'mrad', { scale: sc })).toBe('X aufs Ziel legen: 3,2 Striche unter der Mitte');
  });

  it('Kalibrier-Vergrößerung und FFP: Ablesung = echter Wert, Text wie bisher', () => {
    expect(markScale({ sfp: true, labels: 'real', factor: 1, unit: 'mrad' })).toEqual({ div: 1, unit: 'mrad', real: false, strokes: false });
    expect(markScale({ sfp: false, labels: 'print', factor: 1.5, unit: 'moa' })).toEqual({ div: 1, unit: 'MOA', real: false, strokes: false });
    expect(markCaption(mark, 'mrad', { scale: markScale({ sfp: false, factor: 1 }) })).toBe('X aufs Ziel legen: 3,2 mrad unter der Mitte');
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

  it('Kombiniert: X auf dem Strich darunter, Rest der Höhe und Seite am Turm', () => {
    const o = holdOutput(ROW, CONSTANTINE, { mode: 'combined' });
    const m = reticleMark(o);
    // 1,5 mrad → Querstrich 0,7, Rest 8 Klicks; Wind am Turm → X mittig
    expect(m).toEqual({ x: 0, y: 0.7 });
    expect(o.elevation.turret.clicks).toBe(8);
    expect(markCaption(m, 'mrad', { turret: 'Turm ▲ 8 · R 6' })).toBe('X aufs Ziel legen: 0,7 mrad unter der Mitte · Turm ▲ 8 · R 6');
    // Grenze 0 → alles am Turm, X in der Mitte
    expect(reticleMark(holdOutput(ROW, CONSTANTINE, { mode: 'combined', holdLimit: 0 }))).toEqual({ x: 0, y: 0 });
  });

  it('Turm: nichts im Absehen → Mitte', () => {
    const m = reticleMark(holdOutput(ROW, CONSTANTINE, { mode: 'turret' }));
    expect(m).toEqual({ x: 0, y: 0 });
    expect(markCaption(m, 'mrad')).toBe('X aufs Ziel legen: Mitte');
    expect(markCaption(m, 'mrad', { turret: true })).toBe('Absehen-Mitte aufs Ziel legen – Höhe und Seite sind am Turm gedreht');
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
    expect(markCaption({ x: 0, y: 11 }, 'mrad', { outside: true })).toMatch(/ · außerhalb der Teilung$/);
  });

  it('Außerhalb (Entscheidung 5A): bis welche Vergrößerung es passt bzw. ab wie vielen Turm-Klicks', () => {
    const vpa = drawableReticle(PARAGON);
    const row = { range: 200, upMrad: 8.6, rightMrad: 1.2 };
    // bei 15× 12,9 abgelesen → passt bis 11,5× (10 × 10 / 8,6 = 11,6); Turm ab 20 Klicks ((8,6 − 10 / 1,5) / 0,1 = 19,3)
    const r = holdOutput(row, PARAGON, { mode: 'reticle', mag: 15 });
    expect(outsideAdvice(vpa, r, PARAGON)).toBe('Haltepunkt außerhalb der Teilung – passt bis 11,5× · oder „Kombiniert“ ab 20 Klicks am Turm');
    // Kombiniert hält höchstens bis zur Grenze auf einem Strich der Teilung → nie außerhalb
    expect(outsideAdvice(vpa, holdOutput(row, PARAGON, { mode: 'combined', mag: 15 }), PARAGON)).toBeNull();
    expect(outsideAdvice(vpa, holdOutput(row, PARAGON, { mode: 'reticle', mag: 10 }), PARAGON)).toBeNull();
    expect(outsideAdvice(vpa, holdOutput(row, PARAGON, { mode: 'turret' }), PARAGON)).toBeNull();
    // seitlich: 7 mrad Wind bei 10× → passt bis 7×
    const side = holdOutput({ range: 200, upMrad: 1, rightMrad: 7 }, PARAGON, { mode: 'reticle', mag: 10 });
    expect(outsideAdvice(vpa, side, PARAGON)).toBe('Haltepunkt außerhalb der Teilung – passt bis 7×');
  });
});

describe('Ansichten', () => {
  it('VPA-2: Haltebereich zeigt den ganzen Baum (wie die Vorlage), dazu Strichplatte/Gesamt/Mitte', () => {
    const vpa = drawableReticle(PARAGON);
    expect(reticleViews(vpa).map(v => v.label)).toEqual(['Haltebereich', 'Strichplatte', 'Gesamt', 'Mitte']);
    expect(reticleViews(drawableReticle(CONSTANTINE))).toBeNull();
    expect(viewFrame(vpa, 'auto', { x: -0.5, y: 2 })).toEqual({ cx: 0, cy: 5.05, half: 6.35, glass: 12.4 });
    // Haltepunkt über der Mitte bleibt im Bild
    const up = viewFrame(vpa, 'auto', { x: 0, y: -3 });
    expect(up.cy - up.half).toBeLessThan(-4.19);
    expect(viewFrame(vpa, 'all')).toMatchObject({ cx: 0, cy: 0, half: 12.6 });
    expect(viewFrame(vpa, 'mid')).toMatchObject({ half: 3.2 });
    // andere Absehen: Ausschnitt um das X
    expect(viewFrame(drawableReticle(CONSTANTINE), 'auto', { x: 0, y: 6 })).toEqual({ cx: 0, cy: 0, half: autoHalf({ x: 0, y: 6 }), glass: null });
  });

  it('4A-I: Balkenspitzen und X im Bild – bei 18× eng, bei 3× weit (höchstens 40 mrad)', () => {
    expect(viewFrame(drawableReticle(RANGER, 18), 'auto', { x: 0, y: 1.6 })).toEqual({ cx: 0, cy: 0, half: 5.2, glass: null });
    expect(viewFrame(drawableReticle(RANGER, 3), 'auto', { x: 0, y: 1.6 }).half).toBe(30);
    expect(viewFrame(drawableReticle(RANGER, 18), 'auto', { x: 0, y: 9 }).half).toBeCloseTo(autoHalf({ x: 0, y: 9 }), 6);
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

  it('4A-I: Kreuz, drei Balken ab den Balkenspitzen, Leuchtpunkt, X „frei halten“', () => {
    const o = holdOutput({ range: 300, upMrad: 1.6, rightMrad: 0 }, RANGER, { mode: 'reticle' });
    const svg = reticleSvg(drawableReticle(RANGER, 18), { mark: reticleMark(o), half: 6, id: 't4' });
    expect(svg).toContain('data-kind="hunt"');
    expect(svg).toContain('aria-label="Absehen 4A-I mit Haltepunkt"');
    expect(svg).toContain('data-mark="x" data-x="0" data-y="1.6"');
    // rechter und unterer Balken beginnen an der Spitze (4 mrad bei 18×)
    expect(svg).toContain('<rect x="4" y="-0.1"');
    expect(svg).toContain('<rect x="-0.1" y="4"');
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

  it('VPA-2 wie Vorlage: Mitte offen, 0,2-Striche zwischen den Wind-Punkten, Zahlen rechts, Lücke vor dem Balken', () => {
    const svg = reticleSvg(drawableReticle(PARAGON), { half: 12.6, id: 'p', labels: { mode: 'print', factor: 1 } });
    expect(svg).toContain('x1="0" y1="0.25" x2="0" y2="10"');
    // Reihe 5 mrad (3 Punkte): Striche 1,4–1,6 und 2,4–2,6, keiner zwischen Mitte und erstem Punkt
    expect(svg).toContain('x1="1.4" y1="5" x2="1.6" y2="5"');
    expect(svg).toContain('x1="-2.4" y1="5" x2="-2.6" y2="5"');
    expect(svg).not.toContain('x1="0.4" y1="5"');
    expect(svg).not.toContain('x1="2.4" y1="1"');
    // Aufdruck rechts der Achse
    expect(svg).toMatch(/<text x="0.5" y="10"[^>]*>10<\/text>/);
    // kein Strich von 10 bis zum Balken (Balken ab 11)
    expect(svg).not.toContain('y1="10" x2="0" y2="11"');
  });

  it('VPA-2 echte mrad bei 5×: ganze Striche zeigen 2, 4 … 20; Nacht mit dunklem Glas', () => {
    const svg = reticleSvg(drawableReticle(PARAGON), { half: 12.6, id: 'r', labels: { mode: 'real', factor: 0.5 }, night: true });
    expect(svg).toContain('>20</text>');
    expect(svg).toContain('>2</text>');
    expect(svg).toContain('data-night="true"');
    expect(svg).toContain('#0b111b');
    const at6 = reticleSvg(drawableReticle(PARAGON), { half: 12.6, id: 's', labels: { mode: 'real', factor: 0.6 } });
    expect(at6).toContain('>1,67</text>');
  });

  it('Schilder: Marke am X, „ohne Korrektur“, Turm-Klicks in der Mitte, Pfeil außerhalb', () => {
    const svg = reticleSvg(drawableReticle(PARAGON), {
      mark: { x: -0.5, y: 2 }, half: 6.35, cy: 5.05, glass: 12.4, id: 'm',
      marks: { ghost: { x: -0.9, y: 5 }, tag: 'Marke 2,0 · 0,5 L', turretTag: 'Turm ▲ 30 Kl.', line: 'ghost' }
    });
    expect(svg).toContain('data-tag="Marke 2,0 · 0,5 L"');
    expect(svg).toContain('data-tag="ohne Korrektur"');
    expect(svg).toContain('data-tag="Turm ▲ 30 Kl."');
    expect(svg).toContain('data-ghost="x" data-x="-0.9" data-y="5"');
    expect(svg).toContain('data-turret="center"');
    expect(svg).not.toContain('data-arrow');
    // X in der Mitte (Turm) am Rand des Ausschnitts bleibt normal
    const turret = reticleSvg(drawableReticle(PARAGON), { mark: { x: 0, y: 0 }, half: 6.35, cy: 5.05, id: 't', marks: { tag: 'Turm ▲ 52 · R 9' } });
    expect(turret).not.toContain('data-arrow');
    expect(turret).toContain('data-tag="Turm ▲ 52 · R 9"');
    const out = reticleSvg(drawableReticle(PARAGON), { mark: { x: 0, y: 16 }, half: 6.35, cy: 5.05, glass: 12.4, id: 'o', marks: { tag: 'Marke 16,0', outside: true } });
    expect(out).toContain('data-arrow="out"');
    expect(out).toContain('data-tag="→ Marke 16,0"');
  });

  it('VPA-2: Zahlen über dem X (mit Rand) mittig am Strich, X hinter den Strichen, Schild am X wahlweise links', () => {
    const svg = reticleSvg(drawableReticle(PARAGON), {
      mark: { x: 0, y: 3.2 }, half: 6.35, cy: 5.05, glass: 12.4, id: 'z', labels: { mode: 'real', factor: 1.5 },
      marks: { tag: 'Marke 2,1', tagSide: -1, line: 'center' }
    });
    // „2“ = Strich 3 bei 15× steht nach dem X im Bild, also darüber, mit Rand in Glasfarbe
    const two = svg.indexOf('>2</text>');
    expect(two).toBeGreaterThan(svg.indexOf('data-mark="x"'));
    expect(svg).toMatch(/<text x="0.33" y="3"[^>]*stroke="#eef0ea"[^>]*paint-order="stroke">2<\/text>/);
    // alle Zahlen mittig neben ihrem Strich, das X liegt hinter den Strichen
    expect(svg).toMatch(/<text x="0.33" y="1"[^>]*>0,67<\/text>/);
    expect(svg.indexOf('data-mark="x"')).toBeLessThan(svg.indexOf('<line'));
    // Schild links des X (endet vor der Achse, wo rechts die Zahlen stehen)
    const rect = svg.match(/<g data-tag="Marke 2,1"><rect x="([-\d.]+)" y="[-\d.]+" width="([\d.]+)"/);
    expect(Number(rect[1]) + Number(rect[2])).toBeLessThan(0);
  });

  it('VEP-CDR (Prisma): Ring, vier Marken, Punkt 2 MOA; Ausschnitt immer mit ganzem Absehen (3A)', () => {
    const d = drawableReticle(PRISM);
    expect(d).toMatchObject({ kind: 'cdr', unit: 'moa', name: 'VEP-CDR MOA' });
    expect(reticleExtent(d)).toBeNull();
    expect(reticleViews(d)).toBeNull();
    // ganzes Absehen (Pfeile bis 44 MOA) im Bild, auch wenn das X nah an der Mitte liegt; weit weg → größer
    expect(viewFrame(d, 'auto', { x: -2.8, y: 4 })).toEqual({ cx: 0, cy: 0, half: 48, glass: null });
    expect(viewFrame(d, 'auto', { x: 0, y: 60 }).half).toBe(68);
    const svg = reticleSvg(d, { mark: { x: -2.8, y: 4 }, half: 48, id: 'c', smallMark: true, marks: { tag: '4,0 tief · 2,8 L', line: 'center' } });
    expect(svg.match(/<path /g)).toHaveLength(4); // Ring-Bögen zwischen den Marken
    expect(svg.match(/<polygon /g)).toHaveLength(4); // Pfeile links/rechts/oben, Marke unten
    expect(svg).toContain('points="0,37.5'); // untere Marke 7 yd
    expect(svg).toMatch(/<circle cx="0" cy="0" r="1" fill="#d32f2f"\/>/); // Punkt 2 MOA
    expect(svg).toContain('data-tag="4,0 tief · 2,8 L"');
  });

  it('Hilfsraster trägt die Beschriftung, ohne Absehen nichts', () => {
    const svg = reticleSvg(drawableReticle(CUSTOM_MIL), { mark: { x: 0, y: 1 }, label: 'Hilfsraster – nicht dein Absehen' });
    expect(svg).toContain('data-kind="grid"');
    expect(svg).toContain('Hilfsraster – nicht dein Absehen');
    expect(reticleSvg(null)).toBe('');
  });
});

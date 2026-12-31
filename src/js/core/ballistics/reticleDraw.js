// Absehen als Grafik (Phase 2): eingebaute Absehen mit Haltemarken (VPA-2, VCO-1, VEP-CDR), Jagdabsehen nach Abdeckmaßen
// (4A-I), eigene Absehen aus Bausteinen (core/ownReticles.js) bzw. ein Hilfsraster, wenn nur der Name bekannt ist, dazu das X = die Stelle des Absehens, die aufs Ziel gelegt wird.
//
// Koordinaten in Absehen-Einheiten (mrad bzw. MOA, wie im Glas abgelesen), x nach rechts, y nach unten.
// Vorzeichen aus holdOutput: Höhe + = höher halten → X unter der Mitte (y > 0);
// Seite + = nach rechts halten (Wind von rechts) → X links der Mitte (x < 0).
import { hasReticleDrawing, toCatalogReticle } from '../ownReticles.js';
import { MOA_PER_MRAD } from '../shotPlot.js';
import { knownReticle, magRange, opticReticle } from './hold.js';
import { formatFixed } from '../format.js';
import { unitShort } from '../optics.js';

const finite = (n) => typeof n === 'number' && Number.isFinite(n);
const unitScale = (unit) => (unit === 'moa' ? MOA_PER_MRAD : 1);
const r3 = (n) => Math.round(n * 1000) / 1000;

// Farben je Darstellung (Tag: helles Glas, Nacht: dunkles Glas, helle Striche); reticleSvg setzt die Palette
const DAY = { ink: '#16191f', muted: '#6b7280', illum: '#d32f2f', mark: '#c27c00', bg0: '#eef0ea', bg1: '#c7cbc1', label: '#0b5c8c', ghost: '#7b8494', turret: '#0f8a5f', out: '#c62828' };
const NIGHT = { ink: '#dfe6ee', muted: '#8b97a8', illum: '#ff4d4d', mark: '#f5b53d', bg0: '#0b111b', bg1: '#05080f', label: '#5fd3f5', ghost: '#8b97a8', turret: '#3ddc97', out: '#ff6b6b' };
let pal = DAY;

/**
 * Was sich zeichnen lässt: { kind: 'vpa2' | 'vco1' | 'cdr' | 'hunt' | 'own' | 'grid', unit, name, reticle } oder null
 * (Katalog-Absehen ohne Haltemarken und ohne Abdeckmaße → keine Grafik). own: eigenes Absehen mit Maßen (withReticle);
 * nur ein Name bzw. ohne Maße → Hilfsraster in der Einheit des Absehens (sonst der Optik).
 * hunt (Jagdabsehen wie 4A-I, SFP ohne Marken): Abdeckmaße bei der Vergrößerung mag (fehlt = größte), dazu sub in mrad.
 */
export function drawableReticle(optic, mag = null) {
  if (!optic) return null;
  const r = knownReticle(optic);
  if (r && r.own) {
    return hasReticleDrawing(r.own) ? { kind: 'own', unit: r.unit, name: r.name, reticle: r } : { kind: 'grid', unit: r.unit, name: r.name, reticle: null };
  }
  if (r) {
    if (r.subtensions) return huntDrawable(r, optic, mag);
    if (r.holdMarks !== true) return null;
    if (r.id === 'vpa2') return { kind: 'vpa2', unit: r.unit, name: r.name, reticle: r };
    if (r.id === 'vco1-mil') return { kind: 'vco1', unit: r.unit, name: r.name, reticle: r };
    if (r.id === 'vep-cdr') return { kind: 'cdr', unit: r.unit, name: r.name, reticle: r };
    return null;
  }
  const unit = opticReticle(optic).unit === 'moa' ? 'moa' : 'mrad';
  return { kind: 'grid', unit, name: optic.reticleName || 'Hilfsraster', reticle: null };
}

/** Eigenes Absehen (Datensatz aus core/ownReticles.js) ohne Optik zeichnen: Liste, Formular, Detailseite; null ohne Maße */
export const ownDrawable = (rec) => (hasReticleDrawing(rec) ? { kind: 'own', unit: rec.unit, name: rec.name, reticle: toCatalogReticle(rec) } : null);

/**
 * Abdeckmaße eines SFP-Jagdabsehens bei Vergrößerung mag in mrad (Strich, Balken, Abstand der Balkenspitzen, Punkt):
 * Herstellerangabe in cm/100 m bei der kleinsten Vergrößerung, umgerechnet ~ 1 / Vergrößerung (1 cm/100 m = 0,1 mrad).
 */
export function huntSubtensions(reticle, mag) {
  const { mags, cm100 } = reticle.subtensions;
  const m = finite(mag) && mag > 0 ? mag : mags[mags.length - 1];
  const at = (key) => r3((cm100[key][0] / 10) * (mags[0] / m));
  return { line: at('A'), post: at('B'), gap: at('W'), dot: at('D') };
}

function huntDrawable(r, optic, mag) {
  const max = finite(optic.magMax) ? optic.magMax : r.subtensions.mags[r.subtensions.mags.length - 1];
  const m = finite(mag) && mag > 0 ? mag : max;
  return { kind: 'hunt', unit: r.unit, name: r.name, reticle: r, mag: m, sub: huntSubtensions(r, m) };
}

// X aus der Ausgabe von holdOutput: nur Teile, die im Absehen gehalten werden (Turm-Teile sind gedreht → 0)
export function reticleMark(output) {
  if (!output) return { x: 0, y: 0 };
  const up = output.elevation && output.elevation.kind === 'reticle' && finite(output.elevation.value) ? output.elevation.value : 0;
  const right = output.windage && output.windage.kind === 'reticle' && finite(output.windage.value) ? output.windage.value : 0;
  return { x: r3(-right) || 0, y: r3(up) || 0 };
}

// Reichweite der Teilung (Absehen-Einheit); null = keine bekannte Grenze (Hilfsraster)
export function reticleExtent(drawable) {
  if (!drawable) return null;
  const r = drawable.reticle;
  if (drawable.kind === 'vpa2') return { up: r.scale.up, down: r.scale.down, side: r.scale.left };
  if (drawable.kind === 'vco1') return { up: null, down: r.bdc[r.bdc.length - 1].mrad, side: r.sideScale.to };
  if (drawable.kind === 'own') return ownExtent(r.own);
  return null;
}

// Eigenes Absehen: so weit reichen Skala, Fallpunkte und Windpunkte (null = dort keine Marken)
const largest = (values) => { const v = Math.max(0, ...values.filter(finite)); return v > 0 ? v : null; };
function ownExtent(r) {
  return {
    up: r.step !== null ? r.up : null,
    down: largest([r.step !== null ? r.down : null, ...r.drops.map(d => d.value), ...r.windRows.map(w => w.drop)]),
    side: largest([r.sideStep !== null ? r.side : null, ...r.windRows.flatMap(w => w.dots)])
  };
}

// … und so weit das ganze Absehen samt Balkenspitzen und Kreis (halbe Kantenlänge für „Gesamt“ und die Vorschau)
function ownHalf(r) {
  const k = unitScale(r.unit);
  const ext = ownExtent(r);
  const marks = largest([ext.up, ext.down, ext.side, r.postSide, r.postDown, r.postUp]);
  // ein großer Kreis (1×-Ring) soll eine feine Skala nicht verkleinern
  const ring = r.ring !== null ? r.ring / 2 : null;
  const far = marks !== null && ring !== null && ring > marks * 2.5 ? marks : largest([marks, ring]);
  return r3(Math.max(k, (far || 3 * k) * 1.12));
}

// Haltepunkt jenseits der Teilung (mit etwas Spielraum)?
export function markOutside(drawable, mark) {
  const ext = reticleExtent(drawable);
  if (!ext || !mark) return false;
  const tol = 0.25;
  if (finite(ext.down) && mark.y > ext.down + tol) return true;
  if (finite(ext.up) && mark.y < -(ext.up + tol)) return true;
  if (finite(ext.side) && Math.abs(mark.x) > ext.side + tol) return true;
  return false;
}

// Ausschnitt (halbe Kantenlänge) so, dass X und die Mitte gut zu sehen sind
export function autoHalf(mark, unit = 'mrad') {
  const k = unitScale(unit);
  const far = mark ? Math.max(Math.abs(mark.x), Math.abs(mark.y)) : 0;
  return Math.min(14 * k, Math.max(4 * k, far * 1.3 + k));
}

/**
 * Wie Haltewerte beschriftet werden – folgt dem Zahlen-Schalter am Absehen. SFP abseits der Kalibrier-Vergrößerung:
 * labels 'real' → echte Einheit (Ablesung ÷ Faktor, wie die Zahlen an den Strichen), sonst Striche (Aufdruck).
 * FFP bzw. Faktor 1: Ablesung = echter Wert. Liefert { div, unit, real, strokes }.
 */
export function markScale({ sfp = false, labels = 'print', factor = 1, unit = 'mrad' } = {}) {
  const f = sfp && finite(factor) && factor > 0 && Math.abs(factor - 1) > 1e-6 ? factor : 1;
  if (f === 1) return { div: 1, unit: unitShort(unit), real: false, strokes: false };
  if (labels === 'real') return { div: f, unit: unitShort(unit), real: true, strokes: false };
  return { div: 1, unit: 'Striche', real: false, strokes: true };
}

/**
 * Beschriftung unter der Grafik, z. B. „X aufs Ziel legen: 1,2 mrad unter der Mitte, 0,8 links“.
 * mark in Absehen-Strichen (Ablesung); scale aus markScale: echte Werte mit „= Strich …“ bzw. „… Striche“.
 * opts: { turret: Text der Turm-Klicks (Kombiniert) bzw. true im Modus Turm, outside: Hinweis-Text bzw. true, scale }
 */
export function markCaption(mark, unit, { turret = null, outside = false, scale = null } = {}) {
  if (turret === true) return 'Absehen-Mitte aufs Ziel legen – Höhe und Seite sind am Turm gedreht';
  const sc = scale || markScale({ unit });
  const parts = [];
  if (Math.abs(mark.y) >= 0.05) {
    parts.push(`${formatFixed(Math.abs(mark.y) / sc.div)} ${sc.unit} ${mark.y > 0 ? 'unter' : 'über'} der Mitte${sc.real ? ` (Strich ${formatFixed(Math.abs(mark.y))})` : ''}`);
  }
  if (Math.abs(mark.x) >= 0.05) parts.push(`${formatFixed(Math.abs(mark.x) / sc.div)} ${mark.x < 0 ? 'links' : 'rechts'}`);
  let text = `X aufs Ziel legen: ${parts.length ? parts.join(', ') : 'Mitte'}`;
  if (turret) text += ` · ${turret}`;
  if (outside) text += ` · ${typeof outside === 'string' ? outside : 'außerhalb der Teilung'}`;
  return text;
}

// Ansicht-Knöpfe (Entscheidung 4A) für Absehen mit fester Zeichnung; FFP mit Sehfeld hat eigene Knöpfe (1×–8×)
const VPA2_VIEWS = [['auto', 'Haltebereich'], ['ret', 'Strichplatte'], ['all', 'Gesamt'], ['mid', 'Mitte']];
const OWN_VIEWS = [['auto', 'Haltebereich'], ['all', 'Gesamt']];
export function reticleViews(drawable) {
  const views = drawable ? { vpa2: VPA2_VIEWS, own: OWN_VIEWS }[drawable.kind] : null;
  return views ? views.map(([key, label]) => ({ key, label })) : null;
}

/**
 * Ausschnitt { cx, cy, half, glass } für eine Ansicht. focus = Punkt, der sicher im Bild sein soll (X bzw. im Modus
 * Turm die Stelle „ohne Korrektur“). VPA-2 „Haltebereich“ zeigt den ganzen Vorhalte-Baum (wie die Vorlage) und den
 * Punkt; glass = Radius des Sehfelds um die Absehen-Mitte (null = Kreis um den Ausschnitt).
 */
export function viewFrame(drawable, view = 'auto', focus = null) {
  const unit = drawable ? drawable.unit : 'mrad';
  // VEP-CDR (Entscheidung 3A): immer das ganze Absehen mit Ring, das X darin
  if (drawable && drawable.kind === 'cdr') {
    const f = focus && finite(focus.x) && finite(focus.y) ? focus : { x: 0, y: 0 };
    return { cx: 0, cy: 0, half: r3(Math.max(drawable.reticle.tipOuter + 4, Math.abs(f.x) + 8, Math.abs(f.y) + 8)), glass: null };
  }
  // Jagdabsehen: X bzw. „ohne Korrektur“ und die Balkenspitzen im Bild (bei kleiner Vergrößerung weit draußen)
  if (drawable && drawable.kind === 'hunt') {
    const tips = drawable.sub.gap / 2;
    return { cx: 0, cy: 0, half: r3(Math.max(autoHalf(focus, unit), Math.min(tips + Math.max(1.2, tips * 0.25), 40))), glass: null };
  }
  if (drawable && drawable.kind === 'own' && view === 'all') return { cx: 0, cy: 0, half: ownHalf(drawable.reticle.own), glass: null };
  if (!drawable || drawable.kind !== 'vpa2') return { cx: 0, cy: 0, half: autoHalf(focus, unit), glass: null };
  const glass = 12.4;
  if (view === 'ret') return { cx: 0, cy: 0, half: 8, glass };
  if (view === 'all') return { cx: 0, cy: 0, half: 12.6, glass };
  if (view === 'mid') return { cx: 0, cy: 0, half: 3.2, glass };
  const f = focus && finite(focus.x) && finite(focus.y) ? focus : { x: 0, y: 0 };
  const fy = Math.max(-12, Math.min(12, f.y));
  const y0 = Math.min(-1.3, fy - 1.2);
  const y1 = Math.max(11.4, fy + 1.2);
  const half = Math.min(12.6, Math.max((y1 - y0) / 2, 5.6, Math.abs(f.x) + 1.2));
  return { cx: 0, cy: r3(Math.max(-12.6 + half, Math.min(12.6 - half, (y0 + y1) / 2))), half: r3(half), glass };
}

/**
 * Hinweis, wenn der Haltepunkt außerhalb der Teilung liegt (Entscheidung 5A): bis zu welcher Vergrößerung er passt
 * (SFP) bzw. ab wie vielen Turm-Klicks (Absehen) bzw. Grenze kleiner (Kombiniert). o = holdOutput, null = passt.
 */
export function outsideAdvice(drawable, o, optic) {
  if (!drawable || !o || o.mode === 'turret') return null;
  const ext = reticleExtent(drawable);
  const mark = reticleMark(o);
  if (!ext || !markOutside(drawable, mark)) return null;
  const ret = opticReticle(optic);
  const f = finite(o.factor) && o.factor > 0 ? o.factor : 1;
  const parts = [];
  const highOut = finite(ext.down) && mark.y > ext.down + 0.25;
  const lowOut = finite(ext.up) && mark.y < -(ext.up + 0.25);
  const sideOut = finite(ext.side) && Math.abs(mark.x) > ext.side + 0.25;
  if (ret.focalPlane === 'sfp' && finite(ret.calibrationMag)) {
    const mag = f * ret.calibrationMag;
    const limits = [];
    if (highOut) limits.push(ext.down / mark.y);
    if (lowOut) limits.push(ext.up / -mark.y);
    if (sideOut) limits.push(ext.side / Math.abs(mark.x));
    const fit = Math.floor(mag * Math.min(...limits) * 2) / 2;
    parts.push(fit >= magRange(optic).min ? `passt bis ${formatFixed(fit, fit % 1 ? 1 : 0)}×` : 'passt bei keiner Vergrößerung');
  }
  if (highOut && optic && finite(optic.clickValue) && optic.clickValue > 0) {
    const click = (optic.unit || 'mrad') === ret.unit ? optic.clickValue
      : ret.unit === 'moa' ? optic.clickValue * MOA_PER_MRAD : optic.clickValue / MOA_PER_MRAD;
    const n = Math.ceil((o.full.up - ext.down) / f / click - 1e-9);
    parts.push(o.mode === 'combined' ? '„Absehen bis“ kleiner stellen' : `${parts.length ? 'oder ' : ''}„Kombiniert“ ab ${n} Klicks am Turm`);
  }
  if (!parts.length) parts.push(sideOut ? 'Seite am Turm drehen' : 'Höhe am Turm drehen');
  return `Haltepunkt außerhalb der Teilung – ${parts.join(' · ')}`;
}

/* --------------------------------- Zeichnung --------------------------------- */
function line(x1, y1, x2, y2, width = 1.2, color = pal.ink) {
  return `<line x1="${r3(x1)}" y1="${r3(y1)}" x2="${r3(x2)}" y2="${r3(y2)}" stroke="${color}" stroke-width="${width}" vector-effect="non-scaling-stroke"/>`;
}
function dot(x, y, r, color = pal.ink) {
  return `<circle cx="${r3(x)}" cy="${r3(y)}" r="${r3(r)}" fill="${color}"/>`;
}
function rect(x, y, w, h, color = pal.ink) {
  return `<rect x="${r3(x)}" y="${r3(y)}" width="${r3(w)}" height="${r3(h)}" fill="${color}"/>`;
}
function text(x, y, s, size, color = pal.ink, anchor = 'start') {
  return `<text x="${r3(x)}" y="${r3(y)}" font-size="${r3(size)}" fill="${color}" font-family="Inter,system-ui,sans-serif" font-weight="600" text-anchor="${anchor}" dominant-baseline="central">${s}</text>`;
}

/**
 * VPA-2 nach Werkszeichnung (wie die Vorlage des Nutzers): Mitte offen (0,25) mit Leuchtpunkt, Skala 0,5er-Teilung,
 * Zahlen rechts der Achse, Wind-Punktreihen mit waagrechten 0,2-Strichen zwischen den Punkten (ab dem 2. Punkt),
 * Balken mit 1 mil Abstand zur Skala. labels: { mode: 'real' | 'print', factor } – „real“ schreibt an jeden ganzen
 * Strich den echten Wert bei der eingestellten Vergrößerung (Strich ÷ Faktor), „print“ den Aufdruck 2, 4 … 10.
 */
function drawVpa2(r, half, labels) {
  const out = [];
  const { up, down, left, right, step } = r.scale;
  const minDot = half / 110;
  const gap = 0.25;
  out.push(line(-left, 0, -gap, 0), line(gap, 0, right, 0), line(0, -up, 0, -gap), line(0, gap, 0, down));
  const isWhole = (v) => Math.abs(v - Math.round(v)) < 1e-9;
  for (let v = step; v <= Math.max(up, down, left, right) + 1e-9; v += step) {
    const t = isWhole(v) ? 0.25 : 0.125;
    if (v <= right) out.push(line(v, -t, v, t));
    if (v <= left) out.push(line(-v, -t, -v, t));
    if (v <= up) out.push(line(-t, -v, t, -v));
    if (v <= down) out.push(line(-t, v, t, v));
  }
  r.windRows.forEach(({ drop, max }) => {
    for (let i = 1; i <= max; i++) {
      out.push(dot(i, drop, Math.max(0.05, minDot)), dot(-i, drop, Math.max(0.05, minDot)));
      if (i < max) out.push(line(i + 0.4, drop, i + 0.6, drop), line(-(i + 0.4), drop, -(i + 0.6), drop));
    }
  });
  // Zahlen über dem X (mit Rand in Glasfarbe), damit der Haltepunkt sie nicht verdeckt
  const top = [];
  const fs = Math.max(0.27, half / 23);
  const num = (x, y, s, size, color, anchor) => top.push(text(x, y, s, size, color, anchor)
    .replace('>', ` stroke="${pal.bg0}" stroke-width="${r3(size * 0.4)}" stroke-linejoin="round" paint-order="stroke">`));
  if (labels && labels.mode === 'real' && finite(labels.factor) && labels.factor > 0) {
    const v = (i) => realText(i / labels.factor);
    // alle Zahlen gleich (Nutzer 2026-12-29; vorher die ungeraden versetzt): mittig neben ihrem Strich, so klein, dass die
    // längste Zahl vor dem ersten Wind-Punkt (1 Strich neben der Achse) endet
    const lengths = Array.from({ length: Math.max(up, down) }, (_, i) => labelWidth(v(i + 1)));
    const size = Math.min(fs, 0.5 / Math.max(1, ...lengths));
    for (let i = 1; i <= down; i++) num(0.33, i, v(i), size, pal.label);
    for (let i = 1; i <= up; i++) num(0.33, -i, v(i), size, pal.label);
    for (let i = 1; i <= Math.min(left, right); i++) {
      num(i, -0.5, v(i), size, pal.label, 'middle');
      num(-i, -0.5, v(i), size, pal.label, 'middle');
    }
  } else {
    for (let n = 2; n <= down; n += 2) num(0.5, n, String(n), fs * 1.25, pal.ink);
  }
  const w = r.postWidth;
  const far = 60;
  out.push(rect(r.postsFrom, -w / 2, far, w), rect(-r.postsFrom - far, -w / 2, far, w));
  out.push(rect(-w / 2, -r.postsFrom - far, w, far), rect(-w / 2, r.postsBottomFrom, w, far));
  out.push(dot(0, 0, Math.max(r.centerDot / 2, minDot * 1.2), pal.illum));
  return { body: out, top };
}

// Breite einer Zahl in Schriftgrößen (Ziffern ~0,6, Komma ~0,3)
const labelWidth = (t) => [...t].reduce((w, c) => w + (c === ',' ? 0.3 : 0.6), 0);

// echter Strichwert: ganze Zahl ohne, sonst mit bis zu zwei Nachkommastellen (2 · 1,5 · 1,25 · 0,83)
function realText(n) {
  if (Math.abs(n - Math.round(n)) < 0.005) return String(Math.round(n));
  return formatFixed(n, Math.abs(n * 10 - Math.round(n * 10)) < 0.05 ? 1 : 2);
}

// Kreisbogen (Winkel in Grad, 0 = rechts, im Uhrzeigersinn, weil y nach unten zeigt) von a0 bis a1
function arc(rad, a0, a1, color, width) {
  const p = (a) => [rad * Math.cos((a * Math.PI) / 180), rad * Math.sin((a * Math.PI) / 180)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  const sweep = (((a1 - a0) % 360) + 360) % 360;
  return `<path d="M ${r3(x0)} ${r3(y0)} A ${r3(rad)} ${r3(rad)} 0 ${sweep > 180 ? 1 : 0} 1 ${r3(x1)} ${r3(y1)}" fill="none" stroke="${color}" stroke-width="${r3(width)}"/>`;
}

// Ring mit Lücken: gaps = [[von, bis], …] in Grad (aufsteigend), gezeichnet wird alles dazwischen
function gappedRing(rad, gaps, color, width) {
  return gaps.map(([, end], i) => arc(rad, end, gaps[(i + 1) % gaps.length][0], color, width));
}

function drawVco1(r, half) {
  const out = [];
  const minDot = half / 150;
  // Schrift wie im Glas: wächst nicht mit dem Ausschnitt mit (sonst überdecken die Zahlen bei 1× alles)
  const fs = Math.min(half / 18, 0.5);
  const ink = (w) => line(...w, 1.3);
  // 1×-Ring (nur bei kleiner Vergrößerung im Bild)
  if (r.ring) out.push(...gappedRing(r.ring.r, r.ring.gaps, pal.illum, Math.max(r.ring.stroke, half / 90)));
  // Hufeisen: Außen-Ø, Strichstärke, unten offen
  const w = Math.max(r.horseshoeStroke, half / 120);
  const g = r.horseshoeGap / 2;
  out.push(arc(r.horseshoe / 2 - r.horseshoeStroke / 2, 90 + g, 90 - g, pal.illum, w));
  // Seitenskala
  const { from, to } = r.sideScale;
  [-1, 1].forEach((s) => {
    out.push(ink([from * s, 0, to * s, 0]));
    for (let v = from + 0.5; v <= to + 1e-9; v += 0.5) {
      const whole = Math.abs(v - Math.round(v)) < 1e-9;
      if (whole && Math.round(v) % 2 === 0) {
        out.push(ink([v * s, -0.25, v * s, 0.25]));
        out.push(text(v * s, -0.25 - fs * 0.9, String(Math.round(v)), fs * 0.8, pal.ink, 'middle'));
      } else out.push(ink([v * s, 0, v * s, whole ? 0.25 : 0.125]));
    }
  });
  // Stamm mit Querstrichen, Wind-Punkten und Zahlen der Fallpunkte
  const first = r.bdc[0].mrad;
  const last = r.bdc[r.bdc.length - 1].mrad;
  out.push(ink([0, first, 0, last]));
  r.bdc.forEach(({ label, mrad, width, wind, labelAt }) => {
    out.push(ink([-width / 2, mrad, width / 2, mrad]));
    (wind || []).forEach(d => out.push(dot(d, mrad, Math.max(r.windDot / 2, minDot)), dot(-d, mrad, Math.max(r.windDot / 2, minDot))));
    if (label && labelAt !== null) out.push(text(labelAt, mrad, label, fs, pal.ink, 'middle'), text(-labelAt, mrad, label, fs, pal.ink, 'middle'));
  });
  // Entfernungsmesser oben (Schulterbreite 45 cm) und Strich darunter
  const top = r.ranging[0].up;
  const bottom = r.ranging[r.ranging.length - 1].up;
  out.push(ink([0, -top, 0, -bottom]));
  r.ranging.forEach(({ label, up, width, side }) => {
    out.push(ink([-width / 2, -up, width / 2, -up]));
    out.push(text(side * (width / 2 + fs * 0.7), -up - fs * 0.15, label, fs * 0.8, pal.ink, 'middle'));
  });
  out.push(line(-r.topDash.width / 2, -r.topDash.up, r.topDash.width / 2, -r.topDash.up, 2.4));
  out.push(dot(0, 0, Math.max(r.centerDot / 2, half / 90), pal.illum));
  return out;
}

// VEP-CDR (MOA): Leuchtpunkt, Ring mit Lücken an den vier Marken, Pfeile oben/seitlich, Bogen-Marke unten (7 yd)
function drawCdr(r, half) {
  const c = pal.illum;
  const ri = r.ring.inner / 2;
  const ro = r.ring.outer / 2;
  const mid = (ri + ro) / 2;
  const out = [];
  [0, 90, 180, 270].forEach(a => out.push(arc(mid, a + 12, a + 78, c, ro - ri)));
  const poly = (pts) => `<polygon points="${pts.map(([x, y]) => `${r3(x)},${r3(y)}`).join(' ')}" fill="${c}"/>`;
  const tip = r.tipOuter;
  const w = 2.2;
  [-1, 1].forEach(s => out.push(poly([
    [s * r.tipInnerSide, 0], [s * ri, -w], [s * ri, -9], [s * ro, -w], [s * tip, 0], [s * ro, w], [s * ri, 9], [s * ri, w]
  ])));
  out.push(poly([[0, -tip], [w, -ro], [9, -ri], [w, -ri], [0, -ri + 4], [-w, -ri], [-9, -ri], [-w, -ro]]));
  const b = r.bottomMark;
  out.push(poly([[0, b], [-3, ro - 1], [-12, ri], [-12, ri - 2], [-3, ri - 0.5], [0, ri + 1], [3, ri - 0.5], [12, ri - 2], [12, ri], [3, ro - 1]]));
  out.push(dot(0, 0, Math.max(r.dot / 2, half / 120), c));
  return out;
}

// Jagdabsehen (4A-I): feines Kreuz, dicke Balken links/rechts/unten ab den Balkenspitzen, Leuchtpunkt in der Mitte
function drawHunt(d, half) {
  const { line: thin, post, gap, dot: dotD } = d.sub;
  const tip = gap / 2;
  const far = Math.max(half * 3, tip + 60);
  const minW = half / 160; // im Bild nie dünner als ein Haarstrich
  const t = Math.max(thin, minW);
  const p = Math.max(post, minW * 2.5);
  return [
    rect(-far, -t / 2, 2 * far, t),
    rect(-t / 2, -far, t, 2 * far),
    rect(-far, -p / 2, far - tip, p),
    rect(tip, -p / 2, far - tip, p),
    rect(-p / 2, tip, p, far - tip),
    dot(0, 0, Math.max(dotD / 2, half / 110), pal.illum)
  ];
}

// Eigenes Absehen aus Bausteinen. Strichlängen und Schrift sind Vorgaben der Zeichnung (nicht gemessen); Lage und Durchmesser
// kommen aus dem Datensatz. Ohne Skala läuft die feine Linie („postLine“) wie beim Jagdabsehen durch das ganze Bild.
function drawOwn(r, half) {
  const out = [];
  const k = unitScale(r.unit);
  const minDot = half / 150;
  const fs = Math.min(half / 17, 0.55 * k);
  const ink = (...w) => out.push(line(...w, 1.3));
  const far = Math.max(half * 3, 60 * k);
  const gap = r.gap || 0;
  const near = (a, b) => Math.abs(a / b - Math.round(a / b)) < 1e-6;
  const ext = ownExtent(r);
  // Balken und feine Linie dorthin
  const w = Math.max(r.postWidth || 0.5 * k, half / 60);
  if (r.postSide !== null) out.push(rect(r.postSide, -w / 2, far, w), rect(-r.postSide - far, -w / 2, far, w));
  if (r.postDown !== null) out.push(rect(-w / 2, r.postDown, w, far));
  if (r.postUp !== null) out.push(rect(-w / 2, -r.postUp - far, w, far));
  const scaleless = ext.down === null && ext.side === null;
  const reach = (marks, post) => largest([marks, r.postLine ? (post !== null ? post : scaleless ? far : null) : null]);
  const down = reach(largest([r.step !== null ? r.down : null, ...r.drops.map(d => d.value)]), r.postDown);
  const side = reach(r.sideStep !== null ? r.side : null, r.postSide);
  const up = reach(ext.up, r.postUp);
  if (down) ink(0, gap, 0, down);
  if (up) ink(0, -up, 0, -gap);
  if (side) { const from = Math.max(gap, r.sideFrom || 0); ink(from, 0, side, 0); ink(-side, 0, -from, 0); }
  // Teilstriche: beschriftete und jeder zweite lang (halber Abstand je Seite), die übrigen halb so lang
  const long = (v, step) => near(v, 2 * step) || (r.labelStep !== null && near(v, r.labelStep));
  const strokes = (from, to, step, draw) => { for (let i = 1; i * step <= to + 1e-9; i += 1) if (i * step >= from - 1e-9) draw(i * step); };
  const labelled = (v) => r.labelStep !== null && near(v, r.labelStep);
  const num = (x, y, v, anchor = 'middle') => out.push(text(x, y, realText(v), fs, pal.ink, anchor));
  const rowAt = (v) => r.windRows.find(row => Math.abs(row.drop - v) < 1e-6);
  if (r.step !== null) {
    const t = (v) => (long(v, r.step) ? 0.5 : 0.25) * r.step;
    if (r.down !== null) strokes(gap, r.down, r.step, v => {
      ink(-t(v), v, t(v), v);
      if (!labelled(v)) return;
      // neben der Windpunkt-Reihe außen, sonst rechts neben der Achse
      const row = rowAt(v);
      const x = row ? row.dots[row.dots.length - 1] + Math.max(fs * 1.3, 0.5 * k) : t(v) + fs * 0.7;
      num(x, v, v);
      if (row) num(-x, v, v);
    });
    if (r.up !== null) strokes(gap, r.up, r.step, v => {
      ink(-t(v), -v, t(v), -v);
      if (labelled(v)) num(t(v) + fs * 0.7, -v, v);
    });
  }
  if (r.sideStep !== null && r.side !== null) {
    const from = Math.max(gap, r.sideFrom || 0);
    const both = (v, up1, down1) => [-1, 1].forEach(s => ink(v * s, -up1, v * s, down1));
    strokes(from, r.side, r.sideStep, v => {
      const t = (long(v, r.sideStep) ? 0.5 : 0.25) * r.sideStep;
      both(v, t, t);
      if (labelled(v)) [-1, 1].forEach(s => num(v * s, -t - fs * 0.75, v));
    });
    if (r.sideFine !== null) strokes(Math.max(from, r.sideFineFrom || 0), r.side, r.sideFine, v => { if (!near(v, r.sideStep)) both(v, 0.25 * r.sideStep, 0); });
  }
  r.windRows.forEach(({ drop, dots }) => dots.forEach(d => {
    const size = r.windDotEven !== null && near(d, 2) ? r.windDotEven : r.windDot || 0.1 * k;
    const rad = Math.max(size / 2, minDot * (r.windDotEven !== null && near(d, 2) ? 1.5 : 1));
    out.push(dot(d, drop, rad), dot(-d, drop, rad));
  }));
  // Fallpunkte: Querstrich, Zahl außerhalb der Windpunkte
  r.drops.forEach(({ label, value }) => {
    const t = 0.35 * k;
    ink(-t, value, t, value);
    if (!label) return;
    const row = rowAt(value);
    const x = (row ? row.dots[row.dots.length - 1] : t) + Math.max(fs * 1.3, 0.45 * k);
    [-x, x].forEach(at => out.push(text(at, value, escapeText(label), fs, pal.ink, 'middle')));
  });
  if (r.ring !== null) {
    const width = Math.max(r.ringWidth || 0.1 * k, half / 120);
    const rad = r.ring / 2 - (r.ringWidth || 0) / 2; // Ø = Außenmaß
    if (r.ringShape === 'full') out.push(`<circle cx="0" cy="0" r="${r3(rad)}" fill="none" stroke="${pal.illum}" stroke-width="${r3(width)}"/>`);
    else if (r.ringShape === 'open') out.push(arc(rad, 150, 30, pal.illum, width));
    else [0, 90, 180, 270].forEach(a => out.push(arc(rad, a + 12, a + 78, pal.illum, width)));
  }
  if (r.dot !== null) out.push(dot(0, 0, Math.max(r.dot / 2, minDot * 1.2), pal.illum));
  return out;
}

// Namen und Fallpunkt-Zahlen kommen vom Nutzer (auch aus Backup und Link) → im SVG maskieren
const escapeText = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function drawGrid(unit, view) {
  const out = [];
  const k = unitScale(unit);
  const minor = unit === 'moa' ? 2 : 1;
  const major = unit === 'moa' ? 10 : 5;
  const label = unit === 'moa' ? 10 : 2;
  const lo = Math.floor(Math.min(view.x0, view.y0) / minor) * minor;
  const hi = Math.ceil(Math.max(view.x1, view.y1) / minor) * minor;
  for (let v = lo; v <= hi; v += minor) {
    if (!v) continue;
    const c = v % major === 0 ? '#8a93a3' : '#b9c0cc';
    out.push(line(v, lo, v, hi, 1, c), line(lo, v, hi, v, 1, c));
  }
  out.push(line(lo, 0, hi, 0, 1.6), line(0, lo, 0, hi, 1.6));
  const size = Math.max(0.3 * k, (view.x1 - view.x0) / 34);
  for (let v = label; v <= hi; v += label) {
    out.push(text(size * 0.6, v, String(v), size, pal.muted));
    out.push(text(v, -size * 0.9, String(v), size, pal.muted, 'middle'));
    out.push(text(-v, -size * 0.9, String(v), size, pal.muted, 'middle'));
  }
  return out;
}

// Schild (Text mit Kasten) neben einem Punkt; side 1 = rechts, -1 = links; bleibt im Ausschnitt
function tag(x, y, label, color, fs, view, side = 1) {
  const w = label.length * fs * 0.58 + fs * 0.8;
  const h = fs * 1.55;
  const gap = fs * 1.1;
  let x0 = side > 0 ? x + gap : x - gap - w;
  if (x0 + w > view.x1 - fs * 0.3) x0 = x - gap - w;
  if (x0 < view.x0 + fs * 0.3) x0 = Math.min(view.x1 - fs * 0.3 - w, x + gap);
  const y0 = Math.min(view.y1 - h - fs * 0.3, Math.max(view.y0 + fs * 0.3, y - h / 2));
  return `<g data-tag="${label.replace(/"/g, '')}"><rect x="${r3(x0)}" y="${r3(y0)}" width="${r3(w)}" height="${r3(h)}" rx="${r3(fs * 0.3)}" fill="#0f172a" fill-opacity="0.9" stroke="${color}" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`
    + `${text(x0 + fs * 0.4, y0 + h / 2, label, fs, color)}</g>`;
}

function xShape(x, y, s, color, width = 4, opacity = 1) {
  const op = opacity < 1 ? ` opacity="${opacity}"` : '';
  return [
    line(x - s, y - s, x + s, y + s, width, color).replace('/>', ` stroke-linecap="round"${op}/>`),
    line(x - s, y + s, x + s, y - s, width, color).replace('/>', ` stroke-linecap="round"${op}/>`)
  ].join('');
}

/**
 * X samt Schildern. o: { ghost: {x,y} | null (Stelle ohne Korrektur), tag (Text am X), turretTag (Kreis + Text in
 * der Mitte, Kombiniert), outside (rot + Pfeil), line: 'center' | 'ghost' | null, tagSide: 1 | -1 (Schild am X
 * rechts/links; fehlt = weg von der Mitte) }.
 * Liefert { clip, over }: clip im Sehfeld, over (Schilder) darüber, damit sie am Rand nicht abgeschnitten werden.
 */
function drawMark(mark, view, size, o = {}) {
  const half = (view.x1 - view.x0) / 2;
  const s = half / size;
  const fs = half / (size > 13 ? 22 : 16);
  const inset = s * 1.9;
  const keep = (p) => ({
    x: Math.min(view.x1 - inset, Math.max(view.x0 + inset, p.x)),
    y: Math.min(view.y1 - inset, Math.max(view.y0 + inset, p.y))
  });
  // nur an den Rand setzen (rot, mit Pfeil), wenn der Punkt wirklich außerhalb des Ausschnitts liegt
  const cut = mark.x < view.x0 || mark.x > view.x1 || mark.y < view.y0 || mark.y > view.y1;
  const { x, y } = cut ? keep(mark) : mark;
  const color = o.outside || cut ? pal.out : pal.mark;
  const clip = [];
  const over = [];
  const ghost = o.ghost && Math.hypot(o.ghost.x - mark.x, o.ghost.y - mark.y) > 0.05 ? keep(o.ghost) : null;
  const inside = (p) => p.x >= view.x0 && p.x <= view.x1 && p.y >= view.y0 && p.y <= view.y1;
  if (ghost) {
    clip.push(`<g data-ghost="x" data-x="${r3(o.ghost.x)}" data-y="${r3(o.ghost.y)}">${xShape(ghost.x, ghost.y, s * 0.7, pal.ghost, 3, 0.7)}</g>`);
    over.push(tag(ghost.x, ghost.y, `${inside(o.ghost) ? '' : '→ '}ohne Korrektur`, pal.ghost, fs * 0.9, view, ghost.x > 0.3 ? -1 : 1));
  }
  const from = o.line === 'ghost' && ghost ? ghost : o.line === 'center' ? { x: 0, y: 0 } : null;
  clip.push(`<g data-mark="x" data-x="${r3(mark.x)}" data-y="${r3(mark.y)}">`);
  clip.push(from ? line(from.x, from.y, x, y, 1.6, color).replace('/>', ' stroke-dasharray="5 4"/>') : line(x, y, x, y, 1.6, color));
  clip.push(`<circle cx="${r3(x)}" cy="${r3(y)}" r="${r3(s * 1.6)}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/>`);
  clip.push(xShape(x, y, s, color));
  if (cut) {
    // Pfeil vom Rand in Richtung des echten Haltepunkts
    const a = Math.atan2(mark.y - y, mark.x - x);
    const tip = [x + Math.cos(a) * s * 2.6, y + Math.sin(a) * s * 2.6];
    const b1 = [x + Math.cos(a + 0.5) * s * 1.7, y + Math.sin(a + 0.5) * s * 1.7];
    const b2 = [x + Math.cos(a - 0.5) * s * 1.7, y + Math.sin(a - 0.5) * s * 1.7];
    clip.push(`<path data-arrow="out" d="M ${r3(tip[0])} ${r3(tip[1])} L ${r3(b1[0])} ${r3(b1[1])} L ${r3(b2[0])} ${r3(b2[1])} Z" fill="${color}"/>`);
  }
  clip.push('</g>');
  if (o.turretTag) {
    clip.push(`<circle data-turret="center" cx="0" cy="0" r="${r3(s * 1.2)}" fill="none" stroke="${pal.turret}" stroke-width="2.4" vector-effect="non-scaling-stroke"/>`);
    over.push(tag(0, 0, o.turretTag, pal.turret, fs, view, x > 0.3 ? -1 : 1));
  }
  if (o.tag) {
    // nicht auf das Schild in der Mitte legen
    const dy = o.turretTag && Math.abs(y) < fs * 1.8 ? fs * 1.8 - y : 0;
    over.push(tag(x, y + dy, `${cut ? '→ ' : ''}${o.tag}`, color, fs, view, o.tagSide || (x > 0.3 ? -1 : 1)));
  }
  return { clip, over };
}

/**
 * SVG als Text. opts: { mark: {x,y} | null, half, cx, cy, id, label, smallMark, glass, night, labels, marks }
 * half = halbe Kantenlänge des Ausschnitts, cx/cy = Mitte des Ausschnitts (Verschieben im Vollbild).
 * smallMark: X kleiner zeichnen (Ansicht mit ganzem Sehfeld, in der das Absehen selbst klein ist).
 * glass: Radius des Sehfelds um die Absehen-Mitte (sonst Kreis um den Ausschnitt); night: dunkles Glas;
 * labels: Zahlen im VPA-2 ({ mode, factor }); marks: Schilder/„ohne Korrektur“ für drawMark.
 */
// Kleine Vorschau eines Katalog-Absehens (Optik-Formular, Detailseite): Ausschnitt in mrad je Absehen-Art
const PREVIEW_HALF = { vpa2: 11, cdr: 48, hunt: 7 };
export function reticlePreviewSvg(drawable, id) {
  const half = drawable.kind === 'own' ? ownHalf(drawable.reticle.own) : PREVIEW_HALF[drawable.kind] ?? 7;
  return reticleSvg(drawable, { half, id });
}

export function reticleSvg(drawable, {
  mark = null, half = null, cx = 0, cy = 0, id = 'ret', label = '', smallMark = false, glass = null, night = false, labels = null, marks = {}
} = {}) {
  if (!drawable) return '';
  pal = night ? NIGHT : DAY;
  const h = finite(half) && half > 0 ? half : autoHalf(mark, drawable.unit);
  const view = { x0: cx - h, x1: cx + h, y0: cy - h, y1: cy + h };
  let body;
  let top = [];
  if (drawable.kind === 'vpa2') ({ body, top } = drawVpa2(drawable.reticle, h, labels));
  else if (drawable.kind === 'vco1') body = drawVco1(drawable.reticle, h);
  else if (drawable.kind === 'cdr') body = drawCdr(drawable.reticle, h);
  else if (drawable.kind === 'hunt') body = drawHunt(drawable, h);
  else if (drawable.kind === 'own') body = drawOwn(drawable.reticle.own, h);
  else body = drawGrid(drawable.unit, view);
  const clip = `${id}-clip`;
  const aria = drawable.kind === 'grid' ? 'Hilfsraster' : `Absehen ${escapeText(drawable.name)}`;
  const [gx, gy, gr] = finite(glass) && glass > 0 ? [0, 0, glass] : [cx, cy, h * 0.985];
  const m = mark ? drawMark(mark, view, smallMark ? (h > 60 ? 40 : 26) : 13, marks) : { clip: [], over: [] };
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r3(view.x0)} ${r3(view.y0)} ${r3(2 * h)} ${r3(2 * h)}" role="img" aria-label="${aria}${mark ? ' mit Haltepunkt' : ''}" data-kind="${drawable.kind}" data-half="${r3(h)}" data-night="${night}">`,
    `<defs><clipPath id="${clip}"><circle cx="${r3(gx)}" cy="${r3(gy)}" r="${r3(gr)}"/></clipPath>`,
    `<radialGradient id="${id}-bg" cx="${r3(gx)}" cy="${r3(gy)}" r="${r3(gr)}" gradientUnits="userSpaceOnUse"><stop offset="0.82" stop-color="${pal.bg0}"/><stop offset="1" stop-color="${pal.bg1}"/></radialGradient></defs>`,
    `<rect x="${r3(view.x0)}" y="${r3(view.y0)}" width="${r3(2 * h)}" height="${r3(2 * h)}" fill="${night ? '#020409' : '#1b2029'}"/>`,
    `<circle cx="${r3(gx)}" cy="${r3(gy)}" r="${r3(gr)}" fill="url(#${id}-bg)"/>`,
    `<g clip-path="url(#${clip})">`,
    // X und Linie hinter den Strichen des Absehens: man sieht, an welchem Strich man anhält (Nutzer 2026-12-29)
    ...m.clip,
    ...body,
    ...top,
    '</g>',
    ...m.over,
    label ? text(cx, cy + h * 0.78, label, h / 13, '#8b1d1d', 'middle').replace('font-weight="600"', 'font-weight="700"') : '',
    '</svg>'
  ];
  return parts.join('');
}

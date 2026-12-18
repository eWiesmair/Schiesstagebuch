// Absehen als Grafik (Phase 2): Katalog-Absehen mit Haltemarken (VPA-2, VCO-1) bzw. ein Hilfsraster für eigene
// Absehen, dazu das X = die Stelle des Absehens, die aufs Ziel gelegt wird.
//
// Koordinaten in Absehen-Einheiten (mrad bzw. MOA, wie im Glas abgelesen), x nach rechts, y nach unten.
// Vorzeichen aus holdOutput: Höhe + = höher halten → X unter der Mitte (y > 0);
// Seite + = nach rechts halten (Wind von rechts) → X links der Mitte (x < 0).
import { findReticle } from '../reticles.js';
import { MOA_PER_MRAD } from '../shotPlot.js';
import { opticReticle } from './hold.js';

const finite = (n) => typeof n === 'number' && Number.isFinite(n);
const unitScale = (unit) => (unit === 'moa' ? MOA_PER_MRAD : 1);
const de = (n, digits = 1) => {
  const s = n.toFixed(digits);
  return (Number(s) === 0 ? s.replace('-', '') : s).replace('.', ',').replace(/^-/, '−');
};
const unitShort = (unit) => (unit === 'moa' ? 'MOA' : 'mrad');
const r3 = (n) => Math.round(n * 1000) / 1000;

const INK = '#16191f';
const MUTED = '#6b7280';
const ILLUM = '#d32f2f';
const MARK = '#c27c00';

/**
 * Was sich zeichnen lässt: { kind: 'vpa2' | 'vco1' | 'grid', unit, name, reticle } oder null
 * (Absehen ohne Haltemarken wie 4A-I → nur Turm, keine Grafik). Eigene Absehen → Hilfsraster in der Optik-Einheit.
 */
export function drawableReticle(optic) {
  if (!optic) return null;
  const r = findReticle(optic.reticleId);
  if (r) {
    if (r.holdMarks !== true) return null;
    if (r.id === 'vpa2') return { kind: 'vpa2', unit: r.unit, name: r.name, reticle: r };
    if (r.id === 'vco1-mil') return { kind: 'vco1', unit: r.unit, name: r.name, reticle: r };
    return null;
  }
  const unit = opticReticle(optic).unit === 'moa' ? 'moa' : 'mrad';
  return { kind: 'grid', unit, name: optic.reticleName || 'Hilfsraster', reticle: null };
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
  return null;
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
 * Beschriftung unter der Grafik, z. B. „X aufs Ziel legen: 1,2 mrad unter der Mitte, 0,8 links“.
 * opts: { combined, outside }
 */
export function markCaption(mark, unit, { combined = false, outside = false } = {}) {
  const u = unitShort(unit);
  const parts = [];
  if (Math.abs(mark.y) >= 0.05) parts.push(`${de(Math.abs(mark.y))} ${u} ${mark.y > 0 ? 'unter' : 'über'} der Mitte`);
  if (Math.abs(mark.x) >= 0.05) parts.push(`${de(Math.abs(mark.x))} ${mark.x < 0 ? 'links' : 'rechts'}`);
  let text = `X aufs Ziel legen: ${parts.length ? parts.join(', ') : 'Mitte'}`;
  if (combined) text += ' · Höhe am Turm gedreht';
  if (outside) text += ' · außerhalb der Teilung – Turm benutzen';
  return text;
}

/* --------------------------------- Zeichnung --------------------------------- */
function line(x1, y1, x2, y2, width = 1.2, color = INK) {
  return `<line x1="${r3(x1)}" y1="${r3(y1)}" x2="${r3(x2)}" y2="${r3(y2)}" stroke="${color}" stroke-width="${width}" vector-effect="non-scaling-stroke"/>`;
}
function dot(x, y, r, color = INK) {
  return `<circle cx="${r3(x)}" cy="${r3(y)}" r="${r3(r)}" fill="${color}"/>`;
}
function rect(x, y, w, h, color = INK) {
  return `<rect x="${r3(x)}" y="${r3(y)}" width="${r3(w)}" height="${r3(h)}" fill="${color}"/>`;
}
function text(x, y, s, size, color = INK, anchor = 'start') {
  return `<text x="${r3(x)}" y="${r3(y)}" font-size="${r3(size)}" fill="${color}" font-family="Inter,system-ui,sans-serif" font-weight="600" text-anchor="${anchor}" dominant-baseline="central">${s}</text>`;
}

function drawVpa2(r, half) {
  const out = [];
  const { up, down, left, right, step } = r.scale;
  const minDot = half / 110;
  out.push(line(-left, 0, right, 0), line(0, -up, 0, down), line(0, down, 0, r.postsBottomFrom));
  const isWhole = (v) => Math.abs(v - Math.round(v)) < 1e-9;
  for (let v = step; v <= Math.max(up, down, left, right) + 1e-9; v += step) {
    const t = isWhole(v) ? 0.25 : 0.12;
    if (v <= right) out.push(line(v, -t, v, t));
    if (v <= left) out.push(line(-v, -t, -v, t));
    if (v <= up) out.push(line(-t, -v, t, -v));
    if (v <= down) out.push(line(-t, v, t, v));
  }
  for (let n = 2; n <= down; n += 2) out.push(text(-0.5, n, String(n), half / 18, INK, 'end'));
  r.windRows.forEach(({ drop, max }) => {
    for (let i = 1; i <= max; i++) {
      out.push(dot(i, drop, Math.max(0.06, minDot)), dot(-i, drop, Math.max(0.06, minDot)));
      out.push(line(i - 0.5, drop - 0.08, i - 0.5, drop + 0.08), line(-(i - 0.5), drop - 0.08, -(i - 0.5), drop + 0.08));
    }
  });
  const w = r.postWidth;
  const far = 60;
  out.push(rect(r.postsFrom, -w / 2, far, w), rect(-r.postsFrom - far, -w / 2, far, w));
  out.push(rect(-w / 2, -r.postsFrom - far, w, far), rect(-w / 2, r.postsBottomFrom, w, far));
  out.push(dot(0, 0, Math.max(r.centerDot / 2, minDot * 1.2), ILLUM));
  return out;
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
  if (r.ring) out.push(...gappedRing(r.ring.r, r.ring.gaps, ILLUM, Math.max(r.ring.stroke, half / 90)));
  // Hufeisen: Außen-Ø, Strichstärke, unten offen
  const w = Math.max(r.horseshoeStroke, half / 120);
  const g = r.horseshoeGap / 2;
  out.push(arc(r.horseshoe / 2 - r.horseshoeStroke / 2, 90 + g, 90 - g, ILLUM, w));
  // Seitenskala
  const { from, to } = r.sideScale;
  [-1, 1].forEach((s) => {
    out.push(ink([from * s, 0, to * s, 0]));
    for (let v = from + 0.5; v <= to + 1e-9; v += 0.5) {
      const whole = Math.abs(v - Math.round(v)) < 1e-9;
      if (whole && Math.round(v) % 2 === 0) {
        out.push(ink([v * s, -0.25, v * s, 0.25]));
        out.push(text(v * s, -0.25 - fs * 0.9, String(Math.round(v)), fs * 0.8, INK, 'middle'));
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
    if (label && labelAt !== null) out.push(text(labelAt, mrad, label, fs, INK, 'middle'), text(-labelAt, mrad, label, fs, INK, 'middle'));
  });
  // Entfernungsmesser oben (Schulterbreite 45 cm) und Strich darunter
  const top = r.ranging[0].up;
  const bottom = r.ranging[r.ranging.length - 1].up;
  out.push(ink([0, -top, 0, -bottom]));
  r.ranging.forEach(({ label, up, width, side }) => {
    out.push(ink([-width / 2, -up, width / 2, -up]));
    out.push(text(side * (width / 2 + fs * 0.7), -up - fs * 0.15, label, fs * 0.8, INK, 'middle'));
  });
  out.push(line(-r.topDash.width / 2, -r.topDash.up, r.topDash.width / 2, -r.topDash.up, 2.4));
  out.push(dot(0, 0, Math.max(r.centerDot / 2, half / 90), ILLUM));
  return out;
}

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
    out.push(text(size * 0.6, v, String(v), size, MUTED));
    out.push(text(v, -size * 0.9, String(v), size, MUTED, 'middle'));
    out.push(text(-v, -size * 0.9, String(v), size, MUTED, 'middle'));
  }
  return out;
}

function drawMark(mark, view, size) {
  const half = (view.x1 - view.x0) / 2;
  const s = half / size;
  const inset = s * 1.9;
  const x = Math.min(view.x1 - inset, Math.max(view.x0 + inset, mark.x));
  const y = Math.min(view.y1 - inset, Math.max(view.y0 + inset, mark.y));
  return [
    `<g data-mark="x" data-x="${r3(mark.x)}" data-y="${r3(mark.y)}">`,
    line(0, 0, x, y, 1.6, MARK).replace('/>', ' stroke-dasharray="5 4"/>'),
    `<circle cx="${r3(x)}" cy="${r3(y)}" r="${r3(s * 1.6)}" fill="none" stroke="${MARK}" stroke-width="2" vector-effect="non-scaling-stroke"/>`,
    line(x - s, y - s, x + s, y + s, 4, MARK).replace('/>', ' stroke-linecap="round"/>'),
    line(x - s, y + s, x + s, y - s, 4, MARK).replace('/>', ' stroke-linecap="round"/>'),
    '</g>'
  ].join('');
}

/**
 * SVG als Text. opts: { mark: {x,y} | null, half, cx, cy, id, label, smallMark }
 * half = halbe Kantenlänge des Ausschnitts, cx/cy = Mitte des Ausschnitts (Verschieben im Vollbild).
 * smallMark: X kleiner zeichnen (Ansicht mit ganzem Sehfeld, in der das Absehen selbst klein ist).
 */
export function reticleSvg(drawable, { mark = null, half = null, cx = 0, cy = 0, id = 'ret', label = '', smallMark = false } = {}) {
  if (!drawable) return '';
  const h = finite(half) && half > 0 ? half : autoHalf(mark, drawable.unit);
  const view = { x0: cx - h, x1: cx + h, y0: cy - h, y1: cy + h };
  let body;
  if (drawable.kind === 'vpa2') body = drawVpa2(drawable.reticle, h);
  else if (drawable.kind === 'vco1') body = drawVco1(drawable.reticle, h);
  else body = drawGrid(drawable.unit, view);
  const clip = `${id}-clip`;
  const aria = drawable.kind === 'grid' ? 'Hilfsraster' : `Absehen ${drawable.name}`;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r3(view.x0)} ${r3(view.y0)} ${r3(2 * h)} ${r3(2 * h)}" role="img" aria-label="${aria}${mark ? ' mit Haltepunkt' : ''}" data-kind="${drawable.kind}" data-half="${r3(h)}">`,
    `<defs><clipPath id="${clip}"><circle cx="${r3(cx)}" cy="${r3(cy)}" r="${r3(h * 0.985)}"/></clipPath>`,
    `<radialGradient id="${id}-bg"><stop offset="0.82" stop-color="#eef0ea"/><stop offset="1" stop-color="#c7cbc1"/></radialGradient></defs>`,
    `<circle cx="${r3(cx)}" cy="${r3(cy)}" r="${r3(h * 0.985)}" fill="url(#${id}-bg)"/>`,
    `<g clip-path="url(#${clip})">`,
    ...body,
    mark ? drawMark(mark, view, smallMark ? (h > 60 ? 40 : 26) : 13) : '',
    '</g>',
    label ? text(cx, cy + h * 0.78, label, h / 13, '#8b1d1d', 'middle').replace('font-weight="600"', 'font-weight="700"') : '',
    '</svg>'
  ];
  return parts.join('');
}

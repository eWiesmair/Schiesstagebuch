// Zielscheibe als SVG (Maße in mm, Mitte = 0/0, y nach oben) mit Treffern und mittlerem Treffpunkt.
import { TARGET_COLORS, describeTargetFace, getViewRadius } from '../core/shotPlot.js';
import { getFaceOf } from '../core/targets.js';

export const SHOT_COLORS = {
  active: '#38bdf8',   // Treffer der gewählten Runde
  border: '#facc15',   // Grenzfall (nahe an einer Ringlinie)
  other: '#94a3b8',    // Treffer anderer Runden
  before: '#f0ca7a',   // Treffpunkt davor (Analyse)
  mean: '#ef4444',     // mittlerer Treffpunkt
  aim: '#D8B46E'       // Sollpunkt „Kontrolle nach dem Drehen“
};

const n1 = (v) => Math.round(v * 10) / 10;
const n3 = (v) => Math.round(v * 1000) / 1000; // Ausschnitt beim Verschieben ohne Sprünge

/**
 * face: Scheibenmaße (getTargetGeometry), R: sichtbarer Radius (mm),
 * shots: [{ x, y, kind: 'active' | 'border' | 'other', selected, label }], caliberMm, mean: { x, y } | null
 * cx, cy: Mitte des Ausschnitts in mm (Zoom im Trefferbild-Dialog, sonst die Scheibenmitte)
 * meanScale: Kreuz größer und mit hellem Rand (viele Treffer); thumbnail: sehr kleines Bild (kräftiges Kreuz, ohne Ringzahlen); before: früherer Treffpunkt { x, y } als Ring
 * aim: Sollpunkt { x, y } (goldener Ring mit Kreuz), aimLabel: zwei Zeilen daneben, z. B. [„Soll (Fleck 100 m)“, „6,0 cm hoch“]
 */
export function renderTargetSvg(face, { R, cx = 0, cy = 0, shots = [], caliberMm = 9, mean = null, meanScale = 1, thumbnail = false, before = null, aim = null, aimLabel = null, id = '', className = '' } = {}) {
  const parts = [];
  const fs = n1(face.step * 0.42);
  const [left, top, size] = cx || cy ? [cx - R, -cy - R, 2 * R].map(n3) : [n1(-R), n1(-R), n1(2 * R)];
  if (face.kind === 'grid') {
    parts.push(...gridParts(face, { left, top, size, thumbnail }));
  } else {
    const { black, rings, numbers } = describeTargetFace(face, { R: R + Math.max(Math.abs(cx), Math.abs(cy)), numberSize: fs });
    parts.push(`<rect x="${left}" y="${top}" width="${size}" height="${size}" fill="${TARGET_COLORS.paper}"/>`);
    if (black !== null) parts.push(`<circle cx="0" cy="0" r="${black}" fill="${TARGET_COLORS.black}"/>`);
    const lineW = Math.max(face.step * 0.024, R / 260); // Präzision mind. 0,6 mm, Luftpistole dünner
    rings.forEach(({ r, color, inner }) => {
      parts.push(`<circle cx="0" cy="0" r="${r}" fill="none" stroke="${color}" stroke-width="${n1(inner ? lineW * 0.8 : lineW)}"/>`);
    });
    // Ringzahlen links und rechts
    if (!thumbnail) numbers.forEach(({ text, r, color }) => {
      [r, -r].forEach(x => parts.push(`<text x="${n1(x)}" y="${n1(fs * 0.36)}" font-size="${fs}" text-anchor="middle" fill="${color}" font-family="Barlow Condensed, sans-serif" font-weight="600">${text}</text>`));
    });
  }
  // Sollpunkt (Kontrolle nach dem Drehen): goldener Ring mit Kreuz unter den Treffern, dunkel umrandet für Papier und Spiegel
  if (aim) {
    const r = n1(R * 0.06);
    const arm = n1(R * 0.09);
    const mark = (w, color) => `<g fill="none" stroke="${color}" stroke-width="${n1(R * w)}" pointer-events="none"><circle cx="${n1(aim.x)}" cy="${n1(-aim.y)}" r="${r}"/>`
      + `<line x1="${n1(aim.x - arm)}" y1="${n1(-aim.y)}" x2="${n1(aim.x + arm)}" y2="${n1(-aim.y)}"/><line x1="${n1(aim.x)}" y1="${n1(-aim.y - arm)}" x2="${n1(aim.x)}" y2="${n1(-aim.y + arm)}"/></g>`;
    parts.push(mark(0.03, '#0b0d10'), mark(0.014, SHOT_COLORS.aim));
    if (aimLabel) parts.push(aimLabelSvg(aim, aimLabel, { R, cx, arm }));
  }
  // Treffer: Kreis in Geschossgröße (mindestens gut sichtbar)
  const shotR = Math.max(caliberMm / 2, R * 0.018);
  const ordered = [...shots].sort((a, b) => (a.kind === 'other' ? 0 : 1) - (b.kind === 'other' ? 0 : 1) || (a.selected ? 1 : 0) - (b.selected ? 1 : 0));
  ordered.forEach(s => {
    const color = SHOT_COLORS[s.kind] || SHOT_COLORS.active;
    const opacity = s.kind === 'other' ? 0.6 : 0.95;
    const stroke = s.selected ? '#ffffff' : '#0b0d10';
    const sw = s.selected ? n1(shotR * 0.45) : n1(shotR * 0.18);
    parts.push(`<circle cx="${n1(s.x)}" cy="${n1(-s.y)}" r="${n1(shotR)}" fill="${color}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}"${s.slot !== undefined ? ` data-slot="${s.slot}"` : ''}/>`);
    if (s.label && s.kind !== 'other') {
      parts.push(`<text x="${n1(s.x)}" y="${n1(-s.y + shotR * 0.42)}" font-size="${n1(shotR * 1.15)}" text-anchor="middle" fill="#0b0d10" font-family="Barlow Condensed, sans-serif" font-weight="700" pointer-events="none">${s.label}</text>`);
    }
  });
  if (before) {
    const ring = (width, color) => `<circle cx="${n1(before.x)}" cy="${n1(-before.y)}" r="${n1(R * 0.042)}" fill="none" stroke="${color}" stroke-width="${n1(R * width)}"/>`;
    parts.push(ring(0.036, '#0b0d10'), ring(0.018, SHOT_COLORS.before));
  }
  if (mean) {
    const c = n1(Math.max(R * 0.035, face.step * 0.16) * meanScale);
    const w = n1(Math.max(R * 0.008, 0.8) * meanScale * (thumbnail ? 2 : 1));
    const cross = (width, color) => `<g stroke="${color}" stroke-width="${width}" stroke-linecap="round" pointer-events="none"><line x1="${n1(mean.x - c)}" y1="${n1(-mean.y)}" x2="${n1(mean.x + c)}" y2="${n1(-mean.y)}"/><line x1="${n1(mean.x)}" y1="${n1(-mean.y - c)}" x2="${n1(mean.x)}" y2="${n1(-mean.y + c)}"/></g>`;
    if (meanScale > 1) parts.push(cross(n1(w * 1.7), '#ffffff'));
    parts.push(cross(w, SHOT_COLORS.mean));
  }
  const attrs = [id ? `id="${id}"` : '', className ? `class="${className}"` : ''].filter(Boolean).join(' ');
  return `<svg ${attrs} viewBox="${left} ${top} ${size} ${size}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${aim ? 'Trefferbild mit Sollpunkt' : 'Trefferbild'}">${parts.join('')}</svg>`;
}

// Rasterscheibe (core/targets.js getGridGeometry): weißes Papier, Raster mit dicken Linien (alle face.bold Felder) und Mittelkreuz,
// Zahlen je Feld am Rand, Rahmen; Mittelmarke: schwarze Raute mit weißer Innenraute und weißem Ring, das Raster läuft weiß hindurch
let gridClip = 0;
function gridParts(face, { left, top, size, thumbnail }) {
  const { half, step, bold, diamond, inner, ring } = face;
  const n = Math.floor(half / step + 1e-9);
  const out = [`<rect x="${left}" y="${top}" width="${size}" height="${size}" fill="#f6f4ef"/>`];
  const lines = (color, scale = 1) => {
    const g = [];
    for (let i = -n; i <= n; i++) {
      const w = i === 0 ? 0.9 : bold && i % bold === 0 ? 0.6 : 0.25;
      const p = n1(i * step);
      g.push(`<line x1="${p}" y1="${-half}" x2="${p}" y2="${half}" stroke-width="${n1(w * scale)}"/><line x1="${-half}" y1="${p}" x2="${half}" y2="${p}" stroke-width="${n1(w * scale)}"/>`);
    }
    return `<g stroke="${color}" pointer-events="none">${g.join('')}</g>`;
  };
  out.push(lines('#16181c'));
  if (diamond > 0) {
    const rhomb = (r) => `M0 ${n1(-r)} L${n1(r)} 0 L0 ${n1(r)} L${n1(-r)} 0Z`;
    const id = `gridClip${++gridClip}`;
    out.push(`<path d="${rhomb(diamond)}" fill="#16181c"/>`);
    if (inner > 0) out.push(`<path d="${rhomb(inner)}" fill="#f6f4ef"/>`);
    if (ring > 0) out.push(`<circle cx="0" cy="0" r="${n1(ring)}" fill="none" stroke="#f6f4ef" stroke-width="0.6"/>`);
    out.push(`<clipPath id="${id}"><path d="${rhomb(diamond)}"/></clipPath><g clip-path="url(#${id})">${lines('#f6f4ef', 0.8)}</g>`);
  }
  const edge = half + step;
  out.push(`<rect x="${n1(-edge)}" y="${n1(-edge)}" width="${n1(2 * edge)}" height="${n1(2 * edge)}" fill="none" stroke="#16181c" stroke-width="${n1(step * 0.12)}"/>`);
  if (!thumbnail) {
    const fs = n1(step * 0.5);
    const at = n1(half + step * 0.5);
    const t = [];
    for (let i = -n; i <= n; i++) {
      const p = n1(i * step);
      const label = Math.abs(i);
      t.push(`<text x="${p}" y="${n1(-at + fs * 0.36)}">${label}</text><text x="${p}" y="${n1(at + fs * 0.36)}">${label}</text>`);
      t.push(`<text x="${-at}" y="${n1(p + fs * 0.36)}">${label}</text><text x="${at}" y="${n1(p + fs * 0.36)}">${label}</text>`);
    }
    out.push(`<g font-size="${fs}" text-anchor="middle" fill="#16181c" font-family="Barlow Condensed, sans-serif" font-weight="600" pointer-events="none">${t.join('')}</g>`);
  }
  return out;
}

// Schild am Sollpunkt: rechts daneben, am rechten Rand links daneben; dunkle Schrift mit hellem Rand (Papier und Spiegel)
function aimLabelSvg(aim, [title, sub], { R, cx, arm }) {
  const fs = n1(R * 0.055);
  const gap = arm + R * 0.02;
  const left = aim.x + gap + R * 0.5 > cx + R;
  const x = n1(left ? aim.x - gap : aim.x + gap);
  const y = n1(-aim.y);
  const attrs = `x="${x}" text-anchor="${left ? 'end' : 'start'}" font-family="Inter, sans-serif" font-weight="700" fill="#7a5810" paint-order="stroke" stroke="#f5efe0" stroke-width="${n1(fs * 0.3)}" pointer-events="none"`;
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<text ${attrs} y="${n1(y - fs * 0.25)}" font-size="${fs}">${esc(title)}</text>`
    + `<text ${attrs} y="${n1(y + fs * 0.95)}" font-size="${n1(fs * 0.9)}" font-weight="600">${esc(sub)}</text>`;
}

/** Scheibe aus den Stammdaten als Bild: ganze Scheibe (maßstabsgetreu); ohne Scheibe (null) ein Symbol „0–N“ mit dem Höchstwert. */
export function renderTargetPreview(target, { ringMax = 10, className = 'w-full h-full block' } = {}) {
  const geo = getFaceOf(target);
  if (!geo) {
    return `<svg class="${className}" viewBox="0 0 64 64" role="img" aria-label="Ohne Scheibe"><rect width="64" height="64" fill="#1b1e24"/><circle cx="32" cy="32" r="24" fill="none" stroke="#C2A478" stroke-width="2" stroke-dasharray="4 3"/><text x="32" y="37" font-size="13" text-anchor="middle" fill="#C2A478" font-family="Barlow Condensed, sans-serif" font-weight="700">0–${ringMax}</text></svg>`;
  }
  return renderTargetSvg(geo, { R: getViewRadius(geo, [], { full: true }), className });
}

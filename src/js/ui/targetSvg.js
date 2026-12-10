// Zielscheibe als SVG (Maße in mm, Mitte = 0/0, y nach oben) mit Treffern und mittlerem Treffpunkt.
import { getViewRadius, ringRadius } from '../core/shotPlot.js';
import { getTargetGeometry } from '../core/targets.js';

const PAPER = '#e9dfc7';
const BLACK = '#15171b';
export const SHOT_COLORS = {
  active: '#38bdf8',   // Treffer der gewählten Runde
  border: '#facc15',   // Grenzfall (nahe an einer Ringlinie)
  other: '#94a3b8',    // Treffer anderer Runden
  mean: '#ef4444'      // mittlerer Treffpunkt
};

const n1 = (v) => Math.round(v * 10) / 10;

/**
 * face: Scheibenmaße (getTargetGeometry), R: sichtbarer Radius (mm),
 * shots: [{ x, y, kind: 'active' | 'border' | 'other', selected, label }], caliberMm, mean: { x, y } | null
 */
export function renderTargetSvg(face, { R, shots = [], caliberMm = 9, mean = null, id = '', className = '' } = {}) {
  const parts = [];
  const black = ringRadius(face, face.blackFrom);
  parts.push(`<rect x="${n1(-R)}" y="${n1(-R)}" width="${n1(2 * R)}" height="${n1(2 * R)}" fill="${PAPER}"/>`);
  if (face.blackFrom <= face.top) parts.push(`<circle cx="0" cy="0" r="${black}" fill="${BLACK}"/>`);
  const lineW = Math.max(face.step * 0.024, R / 260); // Präzision mind. 0,6 mm, Luftpistole dünner
  for (let n = 1; n <= face.top; n++) {
    const r = ringRadius(face, n);
    if (r > R * 1.5) continue;
    const onBlack = n > face.blackFrom;
    parts.push(`<circle cx="0" cy="0" r="${r}" fill="none" stroke="${onBlack ? '#f1ece0' : '#3a3a3a'}" stroke-width="${n1(lineW)}"/>`);
  }
  if (face.rX > 0) parts.push(`<circle cx="0" cy="0" r="${face.rX}" fill="none" stroke="${face.blackFrom <= face.top ? '#f1ece0' : '#3a3a3a'}" stroke-width="${n1(lineW * 0.8)}"/>`);
  // Ringzahlen links und rechts in der Mitte jedes Rings (1 … vorletzter)
  const fs = n1(face.step * 0.42);
  for (let n = 1; n < face.top; n++) {
    const mid = (ringRadius(face, n) + ringRadius(face, n + 1)) / 2;
    if (mid + fs > R) continue;
    const fill = n >= face.blackFrom ? '#f1ece0' : '#3a3a3a';
    [mid, -mid].forEach(x => parts.push(`<text x="${n1(x)}" y="${n1(fs * 0.36)}" font-size="${fs}" text-anchor="middle" fill="${fill}" font-family="Barlow Condensed, sans-serif" font-weight="600">${n}</text>`));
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
  if (mean) {
    const c = n1(Math.max(R * 0.035, face.step * 0.16));
    const w = n1(Math.max(R * 0.008, 0.8));
    parts.push(`<g stroke="${SHOT_COLORS.mean}" stroke-width="${w}" stroke-linecap="round" pointer-events="none"><line x1="${n1(mean.x - c)}" y1="${n1(-mean.y)}" x2="${n1(mean.x + c)}" y2="${n1(-mean.y)}"/><line x1="${n1(mean.x)}" y1="${n1(-mean.y - c)}" x2="${n1(mean.x)}" y2="${n1(-mean.y + c)}"/></g>`);
  }
  const attrs = [id ? `id="${id}"` : '', className ? `class="${className}"` : ''].filter(Boolean).join(' ');
  return `<svg ${attrs} viewBox="${n1(-R)} ${n1(-R)} ${n1(2 * R)} ${n1(2 * R)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Trefferbild">${parts.join('')}</svg>`;
}

/** Scheibe aus den Stammdaten als Bild: ganze Scheibe (maßstabsgetreu) bzw. Symbol „0–N“ ohne Maße. */
export function renderTargetPreview(target, className = 'w-full h-full block') {
  const geo = getTargetGeometry(target);
  if (!geo) {
    return `<svg class="${className}" viewBox="0 0 64 64" role="img" aria-label="Scheibe ohne Maße"><rect width="64" height="64" fill="#1b1e24"/><circle cx="32" cy="32" r="24" fill="none" stroke="#C2A478" stroke-width="2" stroke-dasharray="4 3"/><text x="32" y="37" font-size="13" text-anchor="middle" fill="#C2A478" font-family="Barlow Condensed, sans-serif" font-weight="700">0–${target.ringMax}</text></svg>`;
  }
  return renderTargetSvg(geo, { R: getViewRadius(geo, [], { full: true }), className });
}

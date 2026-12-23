// Zeichnung der Laser-Academy-Scheiben als SVG (Eintragsansicht und Übersicht in den Stammdaten).
// Ringscheiben der Stammdaten zeichnet ui/targetSvg.js.
import { escapeHtml } from '../core/format.js';
import { LASER_IMAGE, getLaserTarget, laserTargetSize } from '../core/laser.js';
import { LASER_NUMBERS, LASER_NUMBER_R, LASER_SHAPES, LASER_SHAPE_HALF } from '../core/laserWall.js';
import { SHOT_COLORS } from './targetSvg.js';

// Farben je Art (Legende, Wand, Zeitbalken)
export const LASER_COLORS = {
  ring: SHOT_COLORS.active,
  hit: '#E2B862',
  unclear: '#8a8f99',
  miss: '#ef4444',
  unseen: '#444b57'
};

export const f1 = (v) => Math.round(v * 10) / 10;

const W = LASER_IMAGE.width;
const H = LASER_IMAGE.height;

function dots(shots, r, w = W, h = H) {
  return shots.map(p => `<circle cx="${f1(p.x * w)}" cy="${f1(p.y * h)}" r="${r}" fill="${LASER_COLORS[p.kind]}" stroke="#0b0d10" stroke-width="1.4"/>`).join('');
}

function ringSheet(target) {
  const t = getLaserTarget(target.id);
  const r = (n) => t.ringPx * (t.rings + 1 - n);
  let g = `<rect width="${W}" height="${H}" fill="#e9dfc7"/>`;
  for (let n = 1; n <= t.rings; n++) {
    const dark = n >= t.blackFrom;
    g += `<circle cx="${t.cx}" cy="${t.cy}" r="${r(n)}" fill="${dark ? '#15171b' : '#e9dfc7'}" stroke="${dark && n > t.blackFrom ? '#e9dfc7' : '#3a3a3a'}" stroke-width="1.2"/>`;
  }
  g += `<circle cx="${t.cx}" cy="${t.cy}" r="${t.innerPx}" fill="none" stroke="#e9dfc7" stroke-width="1"/>`;
  return g;
}

function shapesSheet() {
  const hex = (x, y) => `${x - 40.5},${y} ${x - 20},${y - 35.5} ${x + 20},${y - 35.5} ${x + 40.5},${y} ${x + 20},${y + 35.5} ${x - 20},${y + 35.5}`;
  const a = LASER_SHAPE_HALF;
  return `<rect width="${W}" height="${H}" fill="#f4f1ea"/>` + LASER_SHAPES.map(([x, y, t, dark, n]) => {
    const fill = dark ? '#4a4f57' : '#dfe2e6';
    const shape = t === 's' ? `<rect x="${x - a}" y="${y - a}" width="${2 * a}" height="${2 * a}" fill="${fill}" stroke="#333"/>`
      : t === 'c' ? `<circle cx="${x}" cy="${y}" r="${a}" fill="${fill}" stroke="#333"/>`
        : `<polygon points="${hex(x, y)}" fill="${fill}" stroke="#333"/>`;
    return `${shape}<text x="${x}" y="${y + 12}" font-size="34" text-anchor="middle" fill="${dark ? '#fff' : '#222'}" font-family="Barlow Condensed, sans-serif" font-weight="600">${n}</text>`;
  }).join('');
}

function numbersSheet() {
  return `<rect width="${W}" height="${H}" fill="#f4f1ea"/>` + LASER_NUMBERS.map(([x, y], i) =>
    `<circle cx="${x}" cy="${y}" r="${LASER_NUMBER_R}" fill="#c9cbce" stroke="#333" stroke-width="2"/><text x="${x}" y="${y + 16}" font-size="46" text-anchor="middle" fill="none" stroke="#555" stroke-width="1.4" font-family="Barlow Condensed, sans-serif">${i + 1}</text>`).join('');
}

// Weitere Scheiben (core/laserCatalog.js): Formen in Grau, Umrisse, Beschriftung
const grey = (v) => `rgb(${v},${v},${v})`;
const flat = (a) => a.map(Math.round).reduce((out, v, i) => out + (i % 2 ? `,${v}` : `${i ? ' ' : ''}${v}`), '');

function zoneElement(shape, attrs) {
  const [k] = shape;
  if (k === 'c') return `<circle cx="${shape[1]}" cy="${shape[2]}" r="${shape[3]}" ${attrs}/>`;
  if (k === 'e') {
    const rot = shape.length > 5 ? ` transform="rotate(${shape[5]} ${shape[1]} ${shape[2]})"` : '';
    return `<ellipse cx="${shape[1]}" cy="${shape[2]}" rx="${shape[3]}" ry="${shape[4]}"${rot} ${attrs}/>`;
  }
  if (k === 'r') return `<rect x="${shape[1]}" y="${shape[2]}" width="${shape[3]}" height="${shape[4]}" ${attrs}/>`;
  const rings = Array.isArray(shape[1][0]) ? shape[1] : [shape[1]];
  return `<path d="${rings.map(r => `M${flat(r)}Z`).join('')}" fill-rule="evenodd" ${attrs}/>`;
}

/** Zeichnung einer weiteren Scheibe (ohne Treffer) als SVG-Inhalt in ihren Bildmaßen. */
function zonesSheet(target) {
  const t = getLaserTarget(target.id);
  const { w, h } = laserTargetSize(t);
  return `<rect width="${w}" height="${h}" fill="${grey(t.bg)}"/>` + t.draw.map(e => {
    if (e[0] === 't') return `<text x="${e[3]}" y="${e[4]}" font-size="${e[2]}" text-anchor="middle" fill="${grey(e[1])}" font-family="Barlow Condensed, sans-serif" font-weight="600">${escapeHtml(e[5])}</text>`;
    if (e[0] === 's') return zoneElement(e.slice(3), `fill="none" stroke="${grey(e[1])}" stroke-width="${e[2]}"`);
    return zoneElement([e[0], ...e.slice(2)], `fill="${grey(e[1])}" stroke="rgba(0,0,0,.25)" stroke-width="0.8"`);
  }).join('');
}

function unknownSheet(target) {
  return `<rect width="${W}" height="${H}" fill="#1b1e24"/><rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="18" fill="none" stroke="#C2A478" stroke-width="4" stroke-dasharray="16 12"/>`
    + `<text x="${W / 2}" y="${H / 2 - 10}" font-size="44" text-anchor="middle" fill="#C2A478" font-family="Barlow Condensed, sans-serif" font-weight="700">${escapeHtml(target.id)}</text>`
    + `<text x="${W / 2}" y="${H / 2 + 40}" font-size="30" text-anchor="middle" fill="#94a3b8" font-family="Barlow Condensed, sans-serif">unbekannt</text>`;
}

/** Eine Scheibe der Wand als SVG (Bildmaße der Laser Academy) mit ihren Treffern. */
export function renderLaserSheet(target) {
  const sheet = { ring: ringSheet, shapes: shapesSheet, numbers: numbersSheet, zones: zonesSheet }[target.kind] || unknownSheet;
  const w = target.w || W;
  const h = target.h || H;
  const body = sheet(target) + (target.known ? dots(target.shots, 9, w, h) : '');
  return `<svg viewBox="0 0 ${w} ${h}" class="w-full h-auto block rounded-lg" role="img" aria-label="${escapeHtml(target.name)} mit ${target.shots.length} Treffern" data-laser-target="${escapeHtml(target.id)}" data-shots="${target.shots.length}">${body}</svg>`;
}

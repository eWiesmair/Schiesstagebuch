// Eintragsansicht: Laser Academy – Scheibenwand (alle Scheiben mit Treffern) und Zeit je Schuss.
// Nur lesen; die Zuordnung der Schüsse kommt aus core/laserWall.js.
import { escapeHtml } from '../core/format.js';
import { formatSensorScore } from '../core/sensor.js';
import { LASER_IMAGE, getLaserTarget, laserTargetSize } from '../core/laser.js';
import { LASER_NUMBERS, LASER_NUMBER_R, LASER_SHAPES, LASER_SHAPE_HALF, buildLaserWall, getLaserRuns } from '../core/laserWall.js';
import { byId } from './dom.js';
import { SHOT_COLORS } from './targetSvg.js';

// Farben je Art (Legende, Wand, Zeitbalken)
export const LASER_COLORS = {
  ring: SHOT_COLORS.active,
  hit: '#E2B862',
  unclear: '#8a8f99',
  miss: '#ef4444',
  unseen: '#444b57'
};
const KIND_LABELS = { ring: 'Ringtreffer', hit: 'Treffer', unclear: 'Scheibe unklar', miss: 'daneben', unseen: 'nicht erkannt' };

const W = LASER_IMAGE.width;
const H = LASER_IMAGE.height;
const f1 = (v) => Math.round(v * 10) / 10;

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
export function zonesSheet(target) {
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

/** Zeit zum vorigen Schuss als Balken, Farbe je Art. */
export function renderLaserTimes(sequence) {
  const withTime = sequence.filter(p => p.d !== undefined);
  if (!withTime.length) return '';
  const max = Math.max(...withTime.map(p => p.d), 0.1);
  const n = sequence.length;
  const w = 340 / n;
  const bars = sequence.map((p, i) => {
    const h = p.d === undefined ? 0 : Math.max(2, (p.d / max) * 92);
    const tip = `Schuss ${p.n}: ${p.d === undefined ? '–' : `${formatSensorScore(p.d)} s`} · ${p.s} P. · ${KIND_LABELS[p.kind]}`;
    return `<rect x="${f1(i * w + Math.min(1, w * 0.15))}" y="${f1(100 - h)}" width="${f1(Math.max(0.6, w - Math.min(2, w * 0.3)))}" height="${f1(h)}" rx="${w > 6 ? 2 : 0.5}" fill="${LASER_COLORS[p.kind]}"><title>${escapeHtml(tip)}</title></rect>`;
  }).join('');
  return `<svg viewBox="0 0 340 100" class="w-full h-24 block" preserveAspectRatio="none" role="img" aria-label="Zeit je Schuss">${bars}</svg>`
    + `<div class="flex justify-between text-[11px] text-slate-400 font-condensed"><span>Schuss 1</span><span>längste Pause ${formatSensorScore(max)} s</span><span>${n}</span></div>`;
}

function renderWall(wall) {
  const grid = byId('entryLaserWallTargets');
  grid.style.gridTemplateColumns = `repeat(${Math.min(3, Math.max(1, wall.targets.length))}, minmax(0, 1fr))`;
  grid.innerHTML = wall.targets.map(t => `<figure class="space-y-1 min-w-0">${renderLaserSheet(t)}<figcaption class="text-[11px] text-center text-slate-400 truncate">${escapeHtml(t.name)}</figcaption></figure>`).join('');
  byId('entryLaserLegend').innerHTML = Object.keys(KIND_LABELS)
    .filter(k => wall.counts[k] > 0)
    .map(k => `<span class="inline-flex items-center gap-1.5" data-laser-count="${k}"><i class="inline-block w-2.5 h-2.5 rounded-full" style="background:${LASER_COLORS[k]}"></i>${wall.counts[k]}× ${KIND_LABELS[k]}</span>`)
    .join('');
  const unknown = wall.targets.filter(t => !t.known);
  const hint = byId('entryLaserWallHint');
  hint.classList.toggle('hidden', !unknown.length);
  hint.textContent = unknown.length
    ? `${unknown.map(t => `${t.id} (${t.shots.length} ${t.shots.length === 1 ? 'Schuss' : 'Schüsse'})`).join(', ')}: neue Scheibe der Laser Academy, der App noch nicht bekannt – die Schüsse sind gespeichert und erscheinen, sobald sie eingebaut ist (Kennung bitte melden).`
    : '';
}

/** Laser-Bereich der Eintragsansicht zeichnen (ausgeblendet ohne Laser-Schüsse): alle Durchgänge zusammen. */
export function renderLaserView(state) {
  const laserRuns = getLaserRuns(state);
  byId('entryLaserSection').classList.toggle('hidden', !laserRuns.length);
  if (!laserRuns.length) return;
  const wall = buildLaserWall(laserRuns);
  renderWall(wall);
  const times = renderLaserTimes(wall.sequence);
  byId('entryLaserTimes').classList.toggle('hidden', !times);
  byId('entryLaserTimesSvg').innerHTML = times;
}

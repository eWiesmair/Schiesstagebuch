// Eintragsansicht: Laser Academy – Trefferbild der Ringscheibe (mm), Scheibenwand und Zeit je Schuss.
// Nur lesen; die Zuordnung der Schüsse kommt aus core/laserWall.js.
import { escapeHtml } from '../core/format.js';
import { formatSensorScore } from '../core/sensor.js';
import { LASER_IMAGE, getLaserTarget } from '../core/laser.js';
import { LASER_NUMBERS, LASER_NUMBER_R, LASER_SHAPES, LASER_SHAPE_HALF, buildLaserWall, getLaserRuns } from '../core/laserWall.js';
import { computeGroupStats, describeOffset, getViewRadius } from '../core/shotPlot.js';
import { byId } from './dom.js';
import { SHOT_COLORS, renderTargetSvg } from './targetSvg.js';

// Farben je Art (Legende, Wand, Zeitbalken)
export const LASER_COLORS = {
  ring: SHOT_COLORS.active,
  hit: '#E2B862',
  unclear: '#8a8f99',
  miss: '#ef4444',
  unseen: '#444b57'
};
const KIND_LABELS = { ring: 'Ringtreffer', hit: 'Formen/Zahlen', unclear: 'Scheibe unklar', miss: 'daneben', unseen: 'nicht erkannt' };

// Gewählter Durchgang: 'all' oder Index in state.sensorRuns; gilt für den angezeigten Eintrag
let selection = { entry: null, value: 'all' };

const W = LASER_IMAGE.width;
const H = LASER_IMAGE.height;
const f1 = (v) => Math.round(v * 10) / 10;

function dots(shots, r) {
  return shots.map(p => `<circle cx="${f1(p.x * W)}" cy="${f1(p.y * H)}" r="${r}" fill="${LASER_COLORS[p.kind]}" stroke="#0b0d10" stroke-width="1.4"/>`).join('');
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

function unknownSheet(target) {
  return `<rect width="${W}" height="${H}" fill="#1b1e24"/><rect x="24" y="24" width="${W - 48}" height="${H - 48}" rx="18" fill="none" stroke="#C2A478" stroke-width="4" stroke-dasharray="16 12"/>`
    + `<text x="${W / 2}" y="${H / 2 - 10}" font-size="44" text-anchor="middle" fill="#C2A478" font-family="Barlow Condensed, sans-serif" font-weight="700">${escapeHtml(target.id)}</text>`
    + `<text x="${W / 2}" y="${H / 2 + 40}" font-size="30" text-anchor="middle" fill="#94a3b8" font-family="Barlow Condensed, sans-serif">unbekannt</text>`;
}

/** Eine Scheibe der Wand als SVG (Bildmaße der Laser Academy) mit ihren Treffern. */
export function renderLaserSheet(target) {
  const sheet = { ring: ringSheet, shapes: shapesSheet, numbers: numbersSheet }[target.kind] || unknownSheet;
  const body = sheet(target) + (target.known ? dots(target.shots, 9) : '');
  return `<svg viewBox="0 0 ${W} ${H}" class="w-full h-auto block rounded-lg" role="img" aria-label="${escapeHtml(target.name)} mit ${target.shots.length} Treffern" data-laser-target="${escapeHtml(target.id)}" data-shots="${target.shots.length}">${body}</svg>`;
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

function renderChips(laserRuns) {
  const wrap = byId('entryLaserRuns');
  wrap.classList.toggle('hidden', laserRuns.length < 2);
  if (laserRuns.length < 2) { wrap.innerHTML = ''; return; }
  const chip = (value, label) => {
    const on = String(selection.value) === String(value);
    return `<button type="button" data-laser-run="${value}" aria-pressed="${on}" class="px-3 py-1.5 rounded-xl border text-xs font-bold transition active:scale-95 ${on ? 'bg-gold-500/15 border-gold-500/35 text-gold-300' : 'bg-tactical-800 border-white/15 text-slate-300 hover:bg-tactical-700'}">${escapeHtml(label)}</button>`;
  };
  wrap.innerHTML = chip('all', 'Alle') + laserRuns.map((r, i) => chip(r.index, `${i + 1} · ${r.label}`)).join('');
}

function renderRingPlot(wall) {
  const box = byId('entryLaserPlot');
  box.classList.toggle('hidden', !wall.ring);
  if (!wall.ring) return;
  const { face, points } = wall.ring;
  const g = computeGroupStats(points);
  byId('entryLaserPlotSvg').innerHTML = renderTargetSvg(face, {
    R: getViewRadius(face, points),
    shots: points.map(p => ({ x: p.x, y: p.y, kind: 'active' })),
    caliberMm: face.caliber,
    mean: g.count >= 2 ? { x: g.meanX, y: g.meanY } : null,
    id: 'entryLaserPlotTarget',
    className: 'w-full h-full block'
  });
  const avg = points.reduce((a, p) => a + p.s, 0) / points.length;
  byId('entryLaserPlotStats').textContent = [
    `${g.count} Ringtreffer`,
    `Ø ${formatSensorScore(avg)}`,
    g.count >= 2 ? `Treffpunkt ${describeOffset(g.meanX, g.meanY)}` : '',
    g.count >= 2 ? `Streuung ${Math.round(g.spread)} mm` : ''
  ].filter(Boolean).join(' · ');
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
    ? `${unknown.map(t => `${t.id} (${t.shots.length} ${t.shots.length === 1 ? 'Schuss' : 'Schüsse'})`).join(', ')}: Scheibe noch nicht bekannt – die Schüsse sind gespeichert und erscheinen, sobald die App sie kennt.`
    : '';
}

/** Laser-Bereich der Eintragsansicht zeichnen (ausgeblendet ohne Laser-Schüsse). */
export function renderLaserView(state, entryId) {
  const laserRuns = getLaserRuns(state);
  byId('entryLaserSection').classList.toggle('hidden', !laserRuns.length);
  if (!laserRuns.length) return;
  if (selection.entry !== entryId || (selection.value !== 'all' && !laserRuns.some(r => r.index === selection.value))) {
    selection = { entry: entryId, value: 'all' };
  }
  const chosen = selection.value === 'all' ? laserRuns : laserRuns.filter(r => r.index === selection.value);
  const wall = buildLaserWall(chosen);
  renderChips(laserRuns);
  renderRingPlot(wall);
  renderWall(wall);
  const times = renderLaserTimes(wall.sequence);
  byId('entryLaserTimes').classList.toggle('hidden', !times);
  byId('entryLaserTimesSvg').innerHTML = times;
}

export function bindLaserViewEvents(rerender) {
  byId('entryLaserRuns').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-laser-run]');
    if (!btn) return;
    const v = btn.dataset.laserRun;
    selection.value = v === 'all' ? 'all' : Number(v);
    rerender();
  });
}

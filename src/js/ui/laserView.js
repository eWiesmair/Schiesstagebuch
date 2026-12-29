// Eintragsansicht: Laser Academy – Scheibenwand (alle Scheiben mit Treffern) und Zeit je Schuss.
// Nur lesen; die Zuordnung der Schüsse kommt aus core/laserWall.js.
import { escapeHtml, plural } from '../core/format.js';
import { formatSensorScore } from '../core/sensor.js';
import { buildLaserWall, getLaserRuns } from '../core/laserWall.js';
import { byId } from './dom.js';
import { f1, LASER_COLORS, renderLaserSheet } from './laserSheet.js';

const KIND_LABELS = { ring: 'Ringtreffer', hit: 'Treffer', unclear: 'Scheibe unklar', miss: 'daneben', unseen: 'nicht erkannt' };

/** Zeit zum vorigen Schuss als Balken, Farbe je Art. */
function renderLaserTimes(sequence) {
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
    ? `${unknown.map(t => `${t.id} (${plural(t.shots.length, 'Schuss', 'Schüsse')})`).join(', ')}: Diese Scheibe der Laser Academy ist der App noch nicht bekannt. Die Schüsse sind gespeichert und werden angezeigt, sobald die Scheibe ergänzt ist. Bitte melde die Kennung.`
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

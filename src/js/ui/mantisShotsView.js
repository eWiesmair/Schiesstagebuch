// Eintragsansicht: MantisX-Einzelschüsse – je importiertem Durchgang eine aufklappbare Tabelle
// (Nr., Score, Fehlerbild, Split, Ziehzeit, Winkel, Rückstoß-Werte; nur Spalten mit Werten). Nur lesen.
import { SENSOR_GOOD_PROBLEM } from '../core/constants.js';
import { escapeHtml } from '../core/format.js';
import { mantisShotColumns } from '../core/mantisShots.js';
import { formatSensorScore, hasSensor, isLaserRun, normalizeSensorRuns, sensorProblemLabel } from '../core/sensor.js';
import { byId } from './dom.js';

const CHEVRON = '<svg class="w-4 h-4 shrink-0 text-gold-400 transition-transform" data-mantis-chevron viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

// Zahl mit Komma, höchstens 2 Nachkommastellen ohne überflüssige Nullen
const plain = (v) => String(Math.round(v * 100) / 100).replace('.', ',');

function cell(shot, col) {
  const v = shot[col.key];
  if (v === undefined) return '<td class="py-1 px-1.5 text-slate-500">–</td>';
  if (col.key === 'p') {
    const tone = v === SENSOR_GOOD_PROBLEM ? 'text-emerald-400' : 'text-gold-300';
    return `<td class="py-1 px-1.5 ${tone} whitespace-nowrap">${escapeHtml(sensorProblemLabel(v))}</td>`;
  }
  const text = col.key === 's' ? formatSensorScore(v) : `${plain(v)}${col.unit === 's' ? ' s' : col.unit}`;
  return `<td class="py-1 px-1.5 tabular-nums whitespace-nowrap">${text}</td>`;
}

/** Tabelle der Einzelschüsse eines Durchgangs (HTML). */
export function renderMantisShotTable(shots) {
  const cols = mantisShotColumns(shots);
  const head = `<tr><th class="py-1 px-1.5 font-medium">#</th>${cols.map(c => `<th class="py-1 px-1.5 font-medium whitespace-nowrap">${c.label}</th>`).join('')}</tr>`;
  const rows = shots.map((shot, i) => `<tr class="border-t border-white/5" data-mantis-shot><td class="py-1 px-1.5 text-slate-400 tabular-nums">${i + 1}</td>${cols.map(c => cell(shot, c)).join('')}</tr>`).join('');
  return `<table class="w-full text-left text-xs text-slate-200"><thead class="text-slate-400">${head}</thead><tbody>${rows}</tbody></table>`;
}

// Kopfzeile eines Durchgangs: "2 Schuss · Ø 81,5 · 1× Guter Schuss"
function describeRun(shots) {
  const scores = shots.map(s => s.s).filter(v => v !== undefined);
  const good = shots.filter(s => s.p === SENSOR_GOOD_PROBLEM).length;
  return [
    `${shots.length} Schuss`,
    scores.length ? `Ø ${formatSensorScore(scores.reduce((a, b) => a + b, 0) / scores.length)}` : '',
    good ? `${good}× ${sensorProblemLabel(SENSOR_GOOD_PROBLEM)}` : ''
  ].filter(Boolean).join(' · ');
}

// Importierte MantisX-Durchgänge mit Einzelschüssen (Laser Academy hat eine eigene Ansicht)
export function getMantisShotRuns(state) {
  if (!state || !hasSensor(state)) return [];
  return normalizeSensorRuns(state.sensorRuns).filter(r => r.mantisShots && !isLaserRun(r));
}

function setRunOpen(box, open) {
  box.querySelector('[data-mantis-toggle]').setAttribute('aria-expanded', String(open));
  box.querySelector('[data-mantis-chevron]').classList.toggle('rotate-90', open);
  box.querySelector('[data-mantis-body]').classList.toggle('hidden', !open);
}

/** MantisX-Bereich der Eintragsansicht zeichnen (ausgeblendet ohne Einzelschüsse); ein Durchgang → offen. */
export function renderMantisShotsView(state) {
  const runs = getMantisShotRuns(state);
  byId('entryMantisSection').classList.toggle('hidden', !runs.length);
  const container = byId('entryMantisRuns');
  if (!runs.length) { container.innerHTML = ''; return; }
  const total = runs.reduce((a, r) => a + r.mantisShots.length, 0);
  byId('entryMantisSummary').textContent = `${total} Schuss · ${runs.length} ${runs.length === 1 ? 'Durchgang' : 'Durchgänge'}`;
  container.innerHTML = runs.map((run, i) => `<div class="rounded-xl bg-tactical-900 border border-white/10" data-mantis-run="${i}">
    <button type="button" class="w-full flex items-center gap-2 px-3 py-2 text-left" aria-expanded="false" data-mantis-toggle>
      ${CHEVRON}<span class="text-sm font-semibold text-white truncate">${escapeHtml(String(run.drill || '').trim() || 'Durchgang')}</span>
      <span class="ml-auto shrink-0 text-[11px] text-slate-400">${escapeHtml(describeRun(run.mantisShots))}</span>
    </button>
    <div class="hidden px-3 pb-3 overflow-x-auto" data-mantis-body>${renderMantisShotTable(run.mantisShots)}</div>
  </div>`).join('');
  if (runs.length === 1) setRunOpen(container.firstElementChild, true);
}

export function bindMantisShotsEvents() {
  byId('entryMantisRuns').addEventListener('click', (e) => {
    const toggle = e.target.closest('[data-mantis-toggle]');
    if (!toggle) return;
    const box = toggle.closest('[data-mantis-run]');
    setRunOpen(box, toggle.getAttribute('aria-expanded') !== 'true');
  });
}

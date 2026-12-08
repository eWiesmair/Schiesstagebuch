// DryFire: Wertung (ohne / MantisX) und Durchgänge im Setup (Karte Wertung).
import { DRYFIRE_DRILL_SUGGESTIONS, DRYFIRE_SENSORS, DRYFIRE_TIME_KINDS, MAX_DRYFIRE_RUNS } from '../core/constants.js';
import {
  createDryfireRun, getDryfireKpis, isEmptyDryfireRun, normalizeDryfireScore, normalizeDryfireSensor,
  normalizeDryfireShots, normalizeDryfireTime, normalizeDryfireTimeKind, summarizeDryfire
} from '../core/dryfire.js';
import { store } from '../store.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { markDirty } from './draft.js';
import { renderCanvas } from './preview.js';

const INPUT = 'w-full min-w-0 px-2 py-2 rounded-lg bg-tactical-900 border border-white/15 focus:border-gold-400 focus:outline-none text-sm font-semibold text-white placeholder-slate-600';

const runs = () => {
  if (!Array.isArray(store.state.dryfireRuns)) store.state.dryfireRuns = [];
  return store.state.dryfireRuns;
};

// Wertung wählen; beim Abwählen gehen eingetragene Durchgänge erst nach Rückfrage verloren.
export function setDryfireSensor(value) {
  const st = store.state;
  const next = normalizeDryfireSensor(value);
  if ((st.dryfireSensor || '') === next) return;
  const apply = () => {
    st.dryfireSensor = next;
    if (!next) st.dryfireRuns = [];
    else if (!runs().length) st.dryfireRuns = [createDryfireRun()];
    markDirty();
    renderDryfireUI();
    renderCanvas();
    showToast(next ? `Wertung: ${DRYFIRE_SENSORS[next]}` : 'Ohne Wertung');
  };
  const filled = runs().filter(r => !isEmptyDryfireRun(createDryfireRun(r))).length;
  if (!next && filled > 0) {
    openConfirm(
      'Ohne Wertung erfassen?',
      `${filled} ${filled === 1 ? 'eingetragener Durchgang wird' : 'eingetragene Durchgänge werden'} entfernt.`,
      apply,
      { okLabel: 'Durchgänge entfernen' }
    );
  } else {
    apply();
  }
}

export function addDryfireRun() {
  if (runs().length >= MAX_DRYFIRE_RUNS) {
    showToast(`Höchstens ${MAX_DRYFIRE_RUNS} Durchgänge`);
    return;
  }
  // Zeit-Art des letzten Durchgangs übernehmen
  const last = runs()[runs().length - 1];
  runs().push(createDryfireRun({ timeKind: last ? last.timeKind : undefined }));
  markDirty();
  renderDryfireUI();
  renderCanvas();
  const inputs = byId('dryfireRuns').querySelectorAll('[data-field="drill"]');
  if (inputs.length) inputs[inputs.length - 1].focus();
}

export function removeDryfireRun(index) {
  const list = runs();
  if (!list[index]) return;
  list.splice(index, 1);
  markDirty();
  renderDryfireUI();
  renderCanvas();
}

// Eingabe in einem Durchgang (Text wird beim Tippen nicht umformatiert, siehe renderDryfireUI)
export function updateDryfireRun(index, field, value) {
  const run = runs()[index];
  if (!run) return;
  if (field === 'drill') run.drill = String(value || '').slice(0, 60);
  else if (field === 'shots') run.shots = normalizeDryfireShots(value);
  else if (field === 'score') run.score = normalizeDryfireScore(value);
  else if (field === 'time') run.time = normalizeDryfireTime(value);
  else if (field === 'timeKind') run.timeKind = normalizeDryfireTimeKind(value);
  else return;
  markDirty();
  renderDryfireSummary();
  renderCanvas();
}

const decimal = (v) => (v === '' || v === undefined || v === null ? '' : String(v).replace('.', ','));

// Anzeige eines Felds im Eingabefeld (deutsche Dezimalzahl, leer wenn nicht eingetragen)
function displayValue(run, name) {
  if (name === 'drill') return run.drill || '';
  return decimal(run[name]);
}

function field(label, input) {
  const wrap = document.createElement('label');
  wrap.className = 'block min-w-0 space-y-0.5';
  const span = document.createElement('span');
  span.className = 'block text-[10px] text-slate-400 truncate';
  span.textContent = label;
  wrap.append(span, input);
  return wrap;
}

function textInput(name, { placeholder = '', inputmode = 'decimal' } = {}) {
  const input = document.createElement('input');
  input.type = 'text';
  input.inputMode = inputmode;
  input.autocomplete = 'off';
  input.placeholder = placeholder;
  input.dataset.field = name;
  input.className = INPUT;
  return input;
}

function buildRunRow() {
  const row = document.createElement('div');
  row.className = 'dryfire-run rounded-xl bg-tactical-950 border border-white/10 p-2.5 space-y-2';

  const head = document.createElement('div');
  head.className = 'flex items-center gap-2';
  const drill = textInput('drill', { placeholder: 'Übung, z. B. Open Training', inputmode: 'text' });
  drill.maxLength = 60;
  drill.setAttribute('list', 'dryfireDrillDatalist');
  drill.setAttribute('aria-label', 'Übung');
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.dataset.action = 'remove';
  remove.title = 'Durchgang entfernen';
  remove.setAttribute('aria-label', 'Durchgang entfernen');
  remove.className = 'w-9 h-9 shrink-0 rounded-lg border border-white/15 text-slate-400 hover:text-white hover:bg-tactical-800 transition active:scale-95 touch-manipulation';
  remove.textContent = '✕';
  head.append(drill, remove);

  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-[0.8fr_1fr_1fr_1.3fr] gap-1.5';
  const shots = textInput('shots', { placeholder: '–', inputmode: 'numeric' });
  const score = textInput('score', { placeholder: '0–100' });
  const time = textInput('time', { placeholder: '–' });
  const kind = document.createElement('select');
  kind.dataset.field = 'timeKind';
  kind.className = INPUT;
  Object.entries(DRYFIRE_TIME_KINDS).forEach(([id, label]) => {
    const o = document.createElement('option');
    o.value = id;
    o.textContent = label;
    kind.appendChild(o);
  });
  grid.append(field('Schuss', shots), field('Ø Score', score), field('Zeit (s)', time), field('Zeit ist', kind));
  row.append(head, grid);
  return row;
}

function setValue(el, value) {
  if (document.activeElement !== el) el.value = value;
}

function renderDryfireSummary() {
  const wrap = byId('dryfireSummary');
  const kpis = getDryfireKpis(summarizeDryfire(store.state)).slice(0, 3);
  wrap.replaceChildren(...kpis.map(k => {
    const cell = document.createElement('div');
    const value = document.createElement('div');
    value.className = 'font-condensed text-2xl font-bold text-white leading-tight';
    value.textContent = k.value;
    const label = document.createElement('div');
    label.className = 'text-[10px] uppercase tracking-wider text-slate-400';
    label.textContent = k.label;
    cell.append(value, label);
    return cell;
  }));
}

function renderDrillDatalist() {
  const names = [
    ...DRYFIRE_DRILL_SUGGESTIONS,
    ...store.sessions.flatMap(s => (Array.isArray(s.dryfireRuns) ? s.dryfireRuns.map(r => r && r.drill) : []))
  ].map(v => String(v || '').trim()).filter(Boolean);
  const dl = byId('dryfireDrillDatalist');
  dl.replaceChildren(...[...new Set(names)].sort((a, b) => a.localeCompare(b, 'de')).map(v => {
    const o = document.createElement('option');
    o.value = v;
    return o;
  }));
}

// Sichtbarkeit (Karte Wertung) steuert renderDisciplineUI; hier Auswahl, Durchgänge und Summen.
export function renderDryfireUI() {
  const sensor = normalizeDryfireSensor(store.state.dryfireSensor);
  document.querySelectorAll('#dryfireSensorButtons [data-dryfire-sensor]').forEach(btn => {
    const active = btn.dataset.dryfireSensor === sensor;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('bg-gold-500', active);
    btn.classList.toggle('text-tactical-950', active);
    btn.classList.toggle('text-slate-400', !active);
  });
  byId('dryfireRunsWrap').classList.toggle('hidden', !sensor);
  if (!sensor) return;

  const list = runs();
  const container = byId('dryfireRuns');
  while (container.childElementCount < list.length) container.appendChild(buildRunRow());
  while (container.childElementCount > list.length) container.lastElementChild.remove();
  [...container.children].forEach((row, i) => {
    row.dataset.runIndex = String(i);
    ['drill', 'shots', 'score', 'time'].forEach(name => setValue(row.querySelector(`[data-field="${name}"]`), displayValue(list[i], name)));
    row.querySelector('[data-field="timeKind"]').value = normalizeDryfireTimeKind(list[i].timeKind);
  });
  byId('btnAddDryfireRun').disabled = list.length >= MAX_DRYFIRE_RUNS;
  renderDrillDatalist();
  renderDryfireSummary();
}

export function bindDryfireEvents() {
  document.querySelectorAll('#dryfireSensorButtons [data-dryfire-sensor]').forEach(btn => {
    btn.addEventListener('click', () => setDryfireSensor(btn.dataset.dryfireSensor));
  });
  byId('btnAddDryfireRun').addEventListener('click', addDryfireRun);
  const container = byId('dryfireRuns');
  const indexOf = (el) => Number(el.closest('[data-run-index]')?.dataset.runIndex);
  container.addEventListener('input', (e) => {
    const name = e.target.dataset && e.target.dataset.field;
    if (name) updateDryfireRun(indexOf(e.target), name, e.target.value);
  });
  // Nach der Eingabe einheitlich darstellen ("85,30" -> "85,3"; ungültige Werte leeren)
  container.addEventListener('change', (e) => {
    const name = e.target.dataset && e.target.dataset.field;
    const run = runs()[indexOf(e.target)];
    if (run && ['shots', 'score', 'time'].includes(name)) e.target.value = displayValue(run, name);
  });
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="remove"]');
    if (btn) removeDryfireRun(indexOf(btn));
  });
}

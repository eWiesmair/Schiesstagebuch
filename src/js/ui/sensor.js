// Sensor-Daten im Setup, eigene Karte „MantisX“ (Training und DryFire, nur wenn in den Einstellungen freigeschaltet):
// Häkchen „MantisX-Daten“, Durchgänge und Summen. Beim Training zusätzlich zu den Treffern, bei DryFire die einzige
// Wertung. Einträge aus dem Laser-Academy-Import zeigen stattdessen die Karte „Laser Academy“: ohne Ø Score und ohne
// „+ Durchgang hinzufügen“ (Durchgänge nur aus dem Import).
import { SENSOR_DRILL_SUGGESTIONS, SENSORS, SENSOR_TIME_KINDS, MAX_SENSOR_RUNS } from '../core/constants.js';
import {
  createSensorRun, describeImportExtras, filledRuns, getSensorKpis, getSensorName, getSensorPrefix, isDryfire,
  isLaserEntry, isLaserRun, normalizeSensor, normalizeSensorScore,
  normalizeSensorShots, normalizeSensorTime, normalizeSensorTimeKind, rememberRemovedMantisRuns, summarizeSensor
} from '../core/sensor.js';
import { store } from '../store.js';
import { deleteWithUndo, openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { markDirty } from './draft.js';
import { canMoveRunsFromEntry, openMoveRunModal } from './moveRun.js';
import { renderCanvas } from './preview.js';
import { formatPlain, plural } from '../core/format.js';

const INPUT = 'w-full min-w-0 px-2 py-2 rounded-lg bg-tactical-900 border border-white/15 focus:border-gold-400 focus:outline-none text-sm font-semibold text-white placeholder-slate-600';

const runs = () => {
  if (!Array.isArray(store.state.sensorRuns)) store.state.sensorRuns = [];
  return store.state.sensorRuns;
};

// Sensor an/aus (Häkchen); beim Abwählen gehen eingetragene Durchgänge erst nach Rückfrage verloren.
function setSensor(value) {
  const st = store.state;
  const next = normalizeSensor(value);
  if ((st.sensor || '') === next) {
    renderSensorUI();
    return;
  }
  const program = getSensorPrefix(st);
  const apply = () => {
    st.sensor = next;
    if (!next) {
      rememberRemovedMantisRuns(st, runs());
      st.sensorRuns = [];
    }
    else if (!runs().length) st.sensorRuns = [createSensorRun()];
    markDirty();
    renderSensorUI();
    // MantisX in den Einstellungen aus: Karte war nur wegen der Daten sichtbar → sofort ausblenden
    if (!next && !store.mantisEnabled) byId('sensorBlock').classList.add('hidden');
    renderCanvas();
    showToast(next ? `${SENSORS[next]}-Daten erfassen` : `Ohne ${program}-Daten`);
  };
  const filled = filledRuns(runs()).length;
  if (!next && filled > 0) {
    renderSensorUI(); // Häkchen bis zur Bestätigung gesetzt
    openConfirm(
      `${program}-Daten entfernen?`,
      `${plural(filled, 'eingetragener Durchgang wird', 'eingetragene Durchgänge werden')} entfernt.`,
      apply,
      { okLabel: 'Durchgänge entfernen' }
    );
  } else {
    apply();
  }
}

function addSensorRun() {
  if (runs().length >= MAX_SENSOR_RUNS) {
    showToast(`Höchstens ${MAX_SENSOR_RUNS} Durchgänge`);
    return;
  }
  // Zeit-Art des letzten Durchgangs übernehmen
  const last = runs()[runs().length - 1];
  runs().push(createSensorRun({ timeKind: last ? last.timeKind : undefined }));
  markDirty();
  renderSensorUI();
  renderCanvas();
  const inputs = byId('sensorRuns').querySelectorAll('[data-field="drill"]');
  if (inputs.length) inputs[inputs.length - 1].focus();
}

// ✕ an einem Durchgang: sofort entfernen, „Rückgängig“ im Hinweis (ui/dialogs.js deleteWithUndo). Rückgängig nur,
// solange derselbe Eintrag im Editor offen ist.
function removeSensorRun(index) {
  const list = runs();
  if (!list[index]) return;
  const st = store.state;
  const run = list[index];
  const skippedBefore = st.mantisSkipped;
  const refresh = () => { markDirty(); renderSensorUI(); renderCanvas(); };
  deleteWithUndo({
    done: 'Durchgang entfernt',
    undone: 'Durchgang wiederhergestellt',
    remove: () => {
      rememberRemovedMantisRuns(st, list.splice(index, 1));
      refresh();
    },
    undo: () => {
      if (store.state !== st || runs().includes(run)) return false;
      runs().splice(Math.min(index, runs().length), 0, run);
      st.mantisSkipped = skippedBefore;
      refresh();
      return true;
    }
  });
}

// Eingabe in einem Durchgang (Text wird beim Tippen nicht umformatiert, siehe renderSensorUI)
function updateSensorRun(index, field, value) {
  const run = runs()[index];
  if (!run) return;
  if (field === 'drill') run.drill = String(value || '').slice(0, 60);
  else if (field === 'shots') run.shots = normalizeSensorShots(value);
  else if (field === 'score') run.score = normalizeSensorScore(value);
  else if (field === 'time') run.time = normalizeSensorTime(value);
  else if (field === 'timeKind') run.timeKind = normalizeSensorTimeKind(value);
  else return;
  markDirty();
  renderSensorSummary();
  renderCanvas();
}

// Anzeige eines Felds im Eingabefeld (deutsche Dezimalzahl, leer wenn nicht eingetragen)
function displayValue(run, name) {
  if (name === 'drill') return run.drill || '';
  return formatPlain(run[name]);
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
  row.className = 'sensor-run rounded-xl bg-tactical-950 border border-white/10 p-2.5 space-y-2';

  const head = document.createElement('div');
  head.className = 'flex items-center gap-2';
  const drill = textInput('drill', { placeholder: 'Übung, z. B. Open Training', inputmode: 'text' });
  drill.maxLength = 60;
  drill.dataset.suggest = 'sensorDrillDatalist';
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
  grid.dataset.role = 'values';
  grid.className = 'grid grid-cols-[0.8fr_1fr_1fr_1.3fr] gap-1.5';
  const shots = textInput('shots', { placeholder: '–', inputmode: 'numeric' });
  const score = textInput('score', { placeholder: '0–100' });
  const time = textInput('time', { placeholder: '–' });
  const kind = document.createElement('select');
  kind.dataset.field = 'timeKind';
  kind.className = INPUT;
  Object.entries(SENSOR_TIME_KINDS).forEach(([id, label]) => {
    const o = document.createElement('option');
    o.value = id;
    o.textContent = label;
    kind.appendChild(o);
  });
  grid.append(field('Schuss', shots), field('Ø Score', score), field('Zeit (s)', time), field('Zeit ist', kind));
  // Nur aus dem CSV-Import: Ø Ziehzeit und Fehlerbilder (nicht bearbeitbar)
  const extra = document.createElement('p');
  extra.dataset.role = 'extra';
  extra.className = 'hidden text-[10px] text-slate-500 leading-snug';
  row.append(head, grid, extra);
  return row;
}

// Laser-Durchgang: nur Schuss und Dauer. Alle Felder nur, wenn von Hand schon ein Score oder eine andere Zeit-Art
// eingetragen wurde (sonst wäre der Wert nicht mehr änderbar).
function renderRunFields(row, run) {
  const short = isLaserRun(run) && run.score === '' && normalizeSensorTimeKind(run.timeKind) === 'duration';
  const label = (name) => row.querySelector(`[data-field="${name}"]`).closest('label');
  const grid = row.querySelector('[data-role="values"]');
  grid.classList.toggle('grid-cols-[0.8fr_1fr_1fr_1.3fr]', !short);
  grid.classList.toggle('grid-cols-2', short);
  ['score', 'timeKind'].forEach(name => label(name).classList.toggle('hidden', short));
  label('time').firstElementChild.textContent = short ? 'Dauer (s)' : 'Zeit (s)';
}

function setValue(el, value) {
  if (document.activeElement !== el) el.value = value;
}

function renderSensorSummary() {
  const wrap = byId('sensorSummary');
  const kpis = getSensorKpis(summarizeSensor(store.state)).slice(0, 3);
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
    ...SENSOR_DRILL_SUGGESTIONS,
    ...store.sessions.flatMap(s => {
      const list = s.sensorRuns || s.dryfireRuns; // dryfireRuns: Einträge vor der Umbenennung
      return Array.isArray(list) ? list.map(r => r && r.drill) : [];
    })
  ].map(v => String(v || '').trim()).filter(Boolean);
  const dl = byId('sensorDrillDatalist');
  dl.replaceChildren(...[...new Set(names)].sort((a, b) => a.localeCompare(b, 'de')).map(v => {
    const o = document.createElement('option');
    o.value = v;
    return o;
  }));
}

// Sichtbarkeit der Karte steuert renderDisciplineUI; hier Häkchen, Durchgänge und Summen.
const HINT_DRYFIRE = 'Übernimm die Werte je Übung aus der MantisX-App. Score = Ø Score 0–100 (Ruhe beim Abziehen, keine Trefferquote); '
  + 'Summen werden berechnet. Trockenschüsse zählen nicht als abgegebene Schuss.';
const HINT_TRAINING = 'Übernimm die Werte je Übung aus der MantisX-App (Modus „Scharf“), zusätzlich zu den Treffern. '
  + 'Score = Ø Score 0–100 (Ruhe beim Abziehen, keine Trefferquote); Summen werden berechnet.';
const HINT_LASER = 'Werte aus dem CSV-Import der Laser Academy. Weitere Sessions importierst du unter Einstellungen → Funktionen.';
const HINT_LASER_DRYFIRE = `${HINT_LASER} Trockenschüsse zählen nicht als abgegebene Schuss.`;

export function renderSensorUI() {
  const sensor = normalizeSensor(store.state.sensor);
  const dry = isDryfire(store.state);
  byId('inputSensor').checked = Boolean(sensor);
  const laser = isLaserEntry(store.state);
  byId('sensorTitle').textContent = getSensorName(store.state) || SENSORS.mantisx;
  byId('sensorCheckLabel').textContent = `${getSensorPrefix(store.state)}-Daten${laser ? '' : ' (Score & Zeit)'}`;
  if (laser) byId('sensorHint').textContent = dry ? HINT_LASER_DRYFIRE : HINT_LASER;
  else byId('sensorHint').textContent = dry ? HINT_DRYFIRE : HINT_TRAINING;
  byId('sensorRunsWrap').classList.toggle('hidden', !sensor);
  if (!sensor) return;

  const list = runs();
  const container = byId('sensorRuns');
  while (container.childElementCount < list.length) container.appendChild(buildRunRow());
  while (container.childElementCount > list.length) container.lastElementChild.remove();
  [...container.children].forEach((row, i) => {
    row.dataset.runIndex = String(i);
    ['drill', 'shots', 'score', 'time'].forEach(name => setValue(row.querySelector(`[data-field="${name}"]`), displayValue(list[i], name)));
    row.querySelector('[data-field="timeKind"]').value = normalizeSensorTimeKind(list[i].timeKind);
    renderRunFields(row, list[i]);
    const extra = describeImportExtras(list[i]);
    const extraEl = row.querySelector('[data-role="extra"]');
    extraEl.textContent = extra;
    extraEl.classList.toggle('hidden', !extra);
  });
  byId('btnAddSensorRun').classList.toggle('hidden', laser);
  byId('btnAddSensorRun').disabled = list.length >= MAX_SENSOR_RUNS;
  renderSensorMoveUI();
  renderDrillDatalist();
  renderSensorSummary();
}

// „Durchgang verschieben …“ unter den Durchgängen: sichtbar bei eingetragenen Durchgängen, nur frei, wenn der
// Eintrag gespeichert ist und keine offenen Änderungen hat (das Verschieben speichert beide Einträge sofort).
export function renderSensorMoveUI() {
  const st = store.state;
  const filled = st && normalizeSensor(st.sensor) ? filledRuns(st.sensorRuns).length : 0;
  byId('sensorMoveWrap').classList.toggle('hidden', !filled);
  if (!filled) return;
  const saved = Boolean(st.id) && store.sessions.some(s => s.id === st.id);
  const ready = saved && !store.isDirty && canMoveRunsFromEntry(st.id);
  byId('btnSensorMoveRun').disabled = !ready;
  const hint = byId('sensorMoveHint');
  hint.textContent = ready ? '' : saved
    ? 'Ungespeicherte Änderungen vorhanden. Speichere sie vor dem Verschieben.'
    : 'Speichere den Eintrag vor dem Verschieben.';
  hint.classList.toggle('hidden', ready);
}

export function bindSensorEvents() {
  byId('inputSensor').addEventListener('change', (e) => setSensor(e.target.checked ? 'mantisx' : ''));
  byId('btnAddSensorRun').addEventListener('click', addSensorRun);
  // Nach dem Verschieben bringt moveRun.js den Editor auf den neuen Stand
  byId('btnSensorMoveRun').addEventListener('click', () => {
    if (store.state && store.state.id && !store.isDirty) openMoveRunModal(store.state.id);
  });
  const container = byId('sensorRuns');
  const indexOf = (el) => Number(el.closest('[data-run-index]')?.dataset.runIndex);
  container.addEventListener('input', (e) => {
    const name = e.target.dataset && e.target.dataset.field;
    if (name) updateSensorRun(indexOf(e.target), name, e.target.value);
  });
  // Nach der Eingabe einheitlich darstellen ("85,30" -> "85,3"; ungültige Werte leeren)
  container.addEventListener('change', (e) => {
    const name = e.target.dataset && e.target.dataset.field;
    const run = runs()[indexOf(e.target)];
    if (run && ['shots', 'score', 'time'].includes(name)) e.target.value = displayValue(run, name);
  });
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="remove"]');
    if (btn) removeSensorRun(indexOf(btn));
  });
}

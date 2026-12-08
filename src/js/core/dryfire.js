// DryFire mit Sensor-Wertung (MantisX): Durchgänge je Übung mit Schusszahl, Ø Score und Zeit.
// Reine Funktionen – Normalisierung, Summen und Texte für Editor, Grafik und Tagebuch.
import { DRYFIRE_SENSORS, DRYFIRE_TIME_KINDS, MAX_DRYFIRE_RUNS, MAX_DRYFIRE_RUN_SHOTS, MAX_DRYFIRE_TIME } from './constants.js';
import { getSessionType } from './sessionType.js';

const DEFAULT_TIME_KIND = 'duration';

// Sensor-Wertung: '' (ohne Wertung) oder 'mantisx'
export function normalizeDryfireSensor(value) {
  return Object.prototype.hasOwnProperty.call(DRYFIRE_SENSORS, value) ? value : '';
}

// Dezimalzahl aus Eingabe ("85,3" oder 85.3) im Bereich (min, max], gerundet; sonst ''
function decimal(value, { min = 0, max, digits, allowZero = true }) {
  const str = String(value === null || value === undefined ? '' : value).trim().replace(',', '.');
  if (!str) return '';
  const n = Number(str);
  if (!Number.isFinite(n) || n < min || n > max || (!allowZero && n === 0)) return '';
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

export const normalizeDryfireScore = (v) => decimal(v, { max: 100, digits: 1 });
export const normalizeDryfireTime = (v) => decimal(v, { max: MAX_DRYFIRE_TIME, digits: 2, allowZero: false });

export function normalizeDryfireShots(value) {
  if (value === null || value === undefined || String(value).trim() === '') return '';
  const n = Number(String(value).trim());
  return Number.isInteger(n) && n >= 0 && n <= MAX_DRYFIRE_RUN_SHOTS ? n : '';
}

export function normalizeDryfireTimeKind(value) {
  return Object.prototype.hasOwnProperty.call(DRYFIRE_TIME_KINDS, value) ? value : DEFAULT_TIME_KIND;
}

export function createDryfireRun(src = {}) {
  return {
    drill: String(src.drill === null || src.drill === undefined ? '' : src.drill).slice(0, 60),
    shots: normalizeDryfireShots(src.shots),
    score: normalizeDryfireScore(src.score),
    time: normalizeDryfireTime(src.time),
    timeKind: normalizeDryfireTimeKind(src.timeKind)
  };
}

export function normalizeDryfireRuns(arr) {
  return (Array.isArray(arr) ? arr : [])
    .filter(r => r && typeof r === 'object')
    .slice(0, MAX_DRYFIRE_RUNS)
    .map(createDryfireRun);
}

// Durchgang ohne jede Angabe (neu angelegt, nichts eingetragen)
export function isEmptyDryfireRun(run) {
  return !String(run.drill || '').trim() && run.shots === '' && run.score === '' && run.time === '';
}

// DryFire mit Sensor-Wertung (MantisX)
export function hasDryfireSensor(state) {
  return getSessionType(state) === 'dryfire' && normalizeDryfireSensor(state && state.dryfireSensor) !== '';
}

/**
 * Summen der Durchgänge (leere entfallen):
 * - shots: Summe der Schusszahlen
 * - avgScore: Ø Score, gewichtet nach Schusszahl; fehlt bei einem Durchgang mit Score die Schusszahl,
 *   zählt jeder Durchgang gleich (einfacher Mittelwert)
 * - bestDraw / bestSplit: kleinste Ziehzeit bzw. Split-Zeit; duration: Summe der Dauer
 */
export function summarizeDryfire(state) {
  const runs = hasDryfireSensor(state) ? normalizeDryfireRuns(state.dryfireRuns).filter(r => !isEmptyDryfireRun(r)) : [];
  const shots = runs.reduce((acc, r) => acc + (r.shots === '' ? 0 : r.shots), 0);
  const scored = runs.filter(r => r.score !== '');
  let avgScore = null;
  if (scored.length) {
    const weighted = scored.every(r => r.shots !== '' && r.shots > 0);
    const weightOf = (r) => (weighted ? r.shots : 1);
    const total = scored.reduce((acc, r) => acc + weightOf(r), 0);
    avgScore = scored.reduce((acc, r) => acc + r.score * weightOf(r), 0) / total;
  }
  const times = (kind) => runs.filter(r => r.time !== '' && r.timeKind === kind).map(r => r.time);
  const draws = times('draw');
  const splits = times('split');
  const durations = times('duration');
  return {
    runs,
    shots,
    avgScore,
    bestDraw: draws.length ? Math.min(...draws) : null,
    bestSplit: splits.length ? Math.min(...splits) : null,
    duration: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) * 100) / 100 : null
  };
}

export function formatDryfireScore(value) {
  return value === null || value === undefined || value === '' ? '–' : Number(value).toFixed(1).replace('.', ',');
}

// Sekunden: bis 2 Nachkommastellen ohne überflüssige Nullen ("3,01 s", "56,3 s", "420 s")
export function formatDryfireSeconds(value) {
  if (value === null || value === undefined || value === '') return '–';
  return `${String(Math.round(Number(value) * 100) / 100).replace('.', ',')} s`;
}

// Zeit eines Durchgangs mit Art: "3,01 s Ziehzeit"
export function formatDryfireRunTime(run) {
  return run.time === '' ? '' : `${formatDryfireSeconds(run.time)} ${DRYFIRE_TIME_KINDS[run.timeKind]}`;
}

// Kennzahl Zeit: beste Ziehzeit, sonst bester Split, sonst Gesamtdauer
export function getDryfireTimeKpi(summary) {
  if (summary.bestDraw !== null) return { value: formatDryfireSeconds(summary.bestDraw), label: 'Beste Ziehzeit' };
  if (summary.bestSplit !== null) return { value: formatDryfireSeconds(summary.bestSplit), label: 'Bester Split' };
  if (summary.duration !== null) return { value: formatDryfireSeconds(summary.duration), label: 'Dauer' };
  return { value: '–', label: 'Zeit' };
}

// Große Werte (Editor: die ersten drei, Grafik: alle vier)
export function getDryfireKpis(summary) {
  return [
    { value: formatDryfireScore(summary.avgScore), label: 'Ø Score' },
    { value: summary.shots ? String(summary.shots) : '–', label: 'Schuss' },
    getDryfireTimeKpi(summary),
    { value: String(summary.runs.length), label: summary.runs.length === 1 ? 'Durchgang' : 'Durchgänge' }
  ];
}

// Ein Durchgang als Text: "Open Training: 11 Schuss · Score 85,3 · 56,3 s Dauer"
export function describeDryfireRun(run) {
  const parts = [
    run.shots !== '' ? `${run.shots} Schuss` : '',
    run.score !== '' ? `Score ${formatDryfireScore(run.score)}` : '',
    formatDryfireRunTime(run)
  ].filter(Boolean).join(' · ');
  const drill = String(run.drill || '').trim() || 'Durchgang';
  return parts ? `${drill}: ${parts}` : drill;
}

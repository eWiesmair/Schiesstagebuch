// Sensor-Daten (MantisX) bei DryFire und Training: Durchgänge je Übung mit Schusszahl, Ø Score und Zeit.
// Reine Funktionen – Normalisierung, Summen und Texte für Editor, Grafik und Tagebuch.
import {
  SENSORS, SENSOR_TIME_KINDS, MAX_MANTIS_SKIPPED, MAX_SENSOR_RUNS, MAX_SENSOR_RUN_SHOTS, MAX_SENSOR_TIME, MAX_SENSOR_PROBLEMS,
  SENSOR_GOOD_PROBLEM, SENSOR_PROBLEM_LABELS
} from './constants.js';
import { getSessionType, getSessionTypeConfig } from './sessionType.js';
import { collectLaserShots, normalizeLaserInfo, normalizeLaserShots, summarizeLaserShots } from './laser.js';
import { normalizeMantisProblemCode, normalizeMantisShots } from './mantisShots.js';
import { parseDecimal } from './util.js';
import { formatFixed, formatPlain, formatUpTo } from './format.js';

const DEFAULT_TIME_KIND = 'duration';

// Sensor-Wertung: '' (ohne Wertung) oder 'mantisx'
export function normalizeSensor(value) {
  return Object.prototype.hasOwnProperty.call(SENSORS, value) ? value : '';
}

// Dezimalzahl aus Eingabe ("85,3" oder 85.3) im Bereich (min, max], gerundet; sonst ''
function decimal(value, { min = 0, max, digits, allowZero = true }) {
  const n = parseDecimal(value);
  if (!Number.isFinite(n) || n < min || n > max || (!allowZero && n === 0)) return '';
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

export const normalizeSensorScore = (v) => decimal(v, { max: 100, digits: 1 });
export const normalizeSensorTime = (v) => decimal(v, { max: MAX_SENSOR_TIME, digits: 2, allowZero: false });

export function normalizeSensorShots(value) {
  if (value === null || value === undefined || String(value).trim() === '') return '';
  const n = Number(String(value).trim());
  return Number.isInteger(n) && n >= 0 && n <= MAX_SENSOR_RUN_SHOTS ? n : '';
}

export function normalizeSensorTimeKind(value) {
  return Object.prototype.hasOwnProperty.call(SENSOR_TIME_KINDS, value) ? value : DEFAULT_TIME_KIND;
}

// ID der Session aus dem CSV-Import (erkennt bereits importierte Durchgänge):
// MantisX nur Ziffern, Mantis Laser Academy mit Präfix „la:“ (eigene Nummernfolge)
export const LASER_ID_PREFIX = 'la:';
export function normalizeMantisId(value) {
  const str = String(value === null || value === undefined ? '' : value).trim();
  return /^(?:la:)?\d{1,20}$/.test(str) ? str : '';
}

// Durchgang aus dem Laser-Academy-Import
export const isLaserRun = (run) => Boolean(run && String(run.mantisId || '').startsWith(LASER_ID_PREFIX));

// Liste von MantisX-IDs (gültig, je ID einmal, höchstens MAX_MANTIS_SKIPPED, die neuesten bleiben)
export function normalizeMantisIdList(list) {
  const ids = [...new Set((Array.isArray(list) ? list : []).map(normalizeMantisId).filter(Boolean))];
  return ids.slice(-MAX_MANTIS_SKIPPED);
}

// MantisX-IDs der Durchgänge (nur importierte)
export function getMantisIds(runs) {
  return (Array.isArray(runs) ? runs : []).map(r => normalizeMantisId(r && r.mantisId)).filter(Boolean);
}

/**
 * Entfernte importierte Durchgänge im Eintrag merken (state.mantisSkipped), damit ein späterer
 * CSV-Import sie nicht wieder anlegt. Verändert state; ohne importierte Durchgänge unverändert.
 */
export function rememberRemovedMantisRuns(state, removedRuns) {
  const ids = getMantisIds(removedRuns);
  if (!state || !ids.length) return;
  state.mantisSkipped = normalizeMantisIdList([...(state.mantisSkipped || []), ...ids]);
}

// Fehlerbilder eines Durchgangs { CODE: Anzahl } (aus dem CSV-Import); leer → null
export function normalizeSensorProblems(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  Object.entries(raw).forEach(([key, count]) => {
    const code = normalizeMantisProblemCode(key);
    const n = Number(count);
    if (!code || !Number.isInteger(n) || n <= 0 || n > MAX_SENSOR_RUN_SHOTS) return;
    if (Object.keys(out).length < MAX_SENSOR_PROBLEMS || out[code]) out[code] = (out[code] || 0) + n;
  });
  return Object.keys(out).length ? out : null;
}

/**
 * Durchgang: Übung, Schuss, Ø Score, Zeit und Art der Zeit. Aus dem MantisX-CSV-Import zusätzlich
 * (nur wenn vorhanden): mantisId, avgTime (Ø Ziehzeit; time = beste), problems (Fehlerbilder) und mantisShots
 * (Einzelschüsse, siehe core/mantisShots.js).
 * Aus dem Laser-Academy-Import (mantisId „la:…“): laser { targets, dist } und laserShots (siehe core/laser.js).
 */
export function createSensorRun(src = {}) {
  const run = {
    drill: String(src.drill === null || src.drill === undefined ? '' : src.drill).slice(0, 60),
    shots: normalizeSensorShots(src.shots),
    score: normalizeSensorScore(src.score),
    time: normalizeSensorTime(src.time),
    timeKind: normalizeSensorTimeKind(src.timeKind)
  };
  const mantisId = normalizeMantisId(src.mantisId);
  if (mantisId) run.mantisId = mantisId;
  const avgTime = normalizeSensorTime(src.avgTime);
  if (avgTime !== '') run.avgTime = avgTime;
  const problems = normalizeSensorProblems(src.problems);
  if (problems) run.problems = problems;
  const mantisShots = normalizeMantisShots(src.mantisShots);
  if (mantisShots) run.mantisShots = mantisShots;
  const laser = normalizeLaserInfo(src.laser);
  if (laser) run.laser = laser;
  const laserShots = normalizeLaserShots(src.laserShots);
  if (laserShots) run.laserShots = laserShots;
  return run;
}

export function normalizeSensorRuns(arr) {
  return (Array.isArray(arr) ? arr : [])
    .filter(r => r && typeof r === 'object')
    .slice(0, MAX_SENSOR_RUNS)
    .map(createSensorRun);
}

// Durchgang ohne jede Angabe (neu angelegt, nichts eingetragen)
export function isEmptySensorRun(run) {
  return !String(run.drill || '').trim() && normalizeSensorShots(run.shots) === ''
    && normalizeSensorScore(run.score) === '' && normalizeSensorTime(run.time) === '';
}

/** Eingetragene Durchgänge: alle mit mindestens einer Angabe (Reihenfolge und Objekte unverändert). */
export function filledRuns(runs) {
  return (Array.isArray(runs) ? runs : []).filter(r => r && typeof r === 'object' && !isEmptySensorRun(r));
}

// Anzeigename der Wertung: „Laser Academy“, wenn alle eingetragenen Durchgänge aus dem Laser-Academy-Import stammen,
// sonst der Name des Sensors („MantisX“); ohne Sensor ''
export function getSensorName(state) {
  const sensor = normalizeSensor(state && state.sensor);
  if (!sensor) return '';
  return isLaserEntry(state) ? 'Laser Academy' : SENSORS[sensor];
}

/** Eintrag nur mit Laser-Academy-Durchgängen (vermischte und leere zählen als MantisX). */
export function isLaserEntry(state) {
  const runs = normalizeSensor(state && state.sensor) ? filledRuns(state.sensorRuns) : [];
  return runs.length > 0 && runs.every(isLaserRun);
}

/** Programm als erster Wortteil: „MantisX“-Daten bzw. „Laser-Academy“-Daten. */
export const getSensorPrefix = (state) => (isLaserEntry(state) ? 'Laser-Academy' : SENSORS.mantisx);

// Art mit Sensor-Daten (DryFire, Training) und Sensor gewählt
export function hasSensor(state) {
  return Boolean(getSessionTypeConfig(state).sensor) && normalizeSensor(state && state.sensor) !== '';
}

// DryFire: Sensor-Daten sind die Wertung (Trockenschüsse); Training: Zusatz zu den Treffern
export function isDryfire(state) {
  return getSessionType(state) === 'dryfire';
}

/**
 * Summen der Durchgänge (leere entfallen):
 * - shots: Summe der Schusszahlen
 * - avgScore: Ø Score, gewichtet nach Schusszahl; fehlt bei einem Durchgang mit Score die Schusszahl,
 *   zählt jeder Durchgang gleich (einfacher Mittelwert)
 * - bestDraw / bestSplit: kleinste Ziehzeit bzw. Split-Zeit; duration: Summe der Dauer
 */
export function summarizeSensor(state) {
  const runs = hasSensor(state) ? filledRuns(normalizeSensorRuns(state.sensorRuns)) : [];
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
    avgDraw: averageDraw(runs),
    bestSplit: splits.length ? Math.min(...splits) : null,
    duration: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) * 100) / 100 : null,
    problems: sumProblems(runs),
    // Laser Academy: Punkte, Ringtreffer und Ø Ring der Laser-Schüsse (ohne Laser-Durchgänge null)
    laser: runs.some(r => r.laserShots) ? summarizeLaserShots(collectLaserShots(runs)) : null
  };
}

// Ø Ziehzeit über die Durchgänge mit Ø (Import), nach Schusszahl gewichtet; ohne → null
function averageDraw(runs) {
  const list = runs.filter(r => r.timeKind === 'draw' && r.avgTime !== undefined && r.avgTime !== '');
  if (!list.length) return null;
  const weightOf = (r) => (r.shots !== '' && r.shots > 0 ? r.shots : 1);
  const total = list.reduce((acc, r) => acc + weightOf(r), 0);
  return Math.round(list.reduce((acc, r) => acc + r.avgTime * weightOf(r), 0) / total * 100) / 100;
}

// Fehlerbilder aller Durchgänge zusammengezählt { CODE: Anzahl }
function sumProblems(runs) {
  const out = {};
  runs.forEach(r => Object.entries(r.problems || {}).forEach(([code, n]) => { out[code] = (out[code] || 0) + n; }));
  return out;
}

export function sensorProblemLabel(code) {
  if (SENSOR_PROBLEM_LABELS[code]) return SENSOR_PROBLEM_LABELS[code];
  const text = String(code || '').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Fehlerbilder als Text, häufigste zuerst, Anteil an allen bewerteten Schüssen:
 * "Guter Schuss 20 % · Nach vorn drücken 11 % · …" (höchstens `limit` Einträge)
 */
export function describeSensorProblems(problems, limit = 5) {
  const list = Object.entries(problems || {}).filter(([, n]) => n > 0);
  const total = list.reduce((acc, [, n]) => acc + n, 0);
  if (!total) return '';
  return list
    .sort((a, b) => b[1] - a[1] || sensorProblemLabel(a[0]).localeCompare(sensorProblemLabel(b[0]), 'de'))
    .slice(0, limit)
    .map(([code, n]) => `${sensorProblemLabel(code)} ${Math.round(n / total * 100)} %`)
    .join(' · ');
}

// Häufigster Fehler (ohne „Guter Schuss“) als Text "Nach vorn drücken (4×)"; ohne → ''
function describeTopSensorProblem(problems) {
  const [top] = Object.entries(problems || {})
    .filter(([code, n]) => code !== SENSOR_GOOD_PROBLEM && n > 0)
    .sort((a, b) => b[1] - a[1] || sensorProblemLabel(a[0]).localeCompare(sensorProblemLabel(b[0]), 'de'));
  return top ? `${sensorProblemLabel(top[0])} (${top[1]}×)` : '';
}

export function formatSensorScore(value) {
  return value === null || value === undefined || value === '' ? '–' : formatFixed(Number(value), 1);
}

// Sekunden: bis 2 Nachkommastellen ohne überflüssige Nullen ("3,01 s", "56,3 s", "420 s")
export function formatSensorSeconds(value) {
  if (value === null || value === undefined || value === '') return '–';
  return `${formatUpTo(Number(value), 2)} s`;
}

// Zeit eines Durchgangs mit Art: "3,01 s Ziehzeit"
export function formatSensorRunTime(run) {
  return run.time === '' ? '' : `${formatSensorSeconds(run.time)} ${SENSOR_TIME_KINDS[run.timeKind]}`;
}

// Kennzahl Zeit: beste Ziehzeit, sonst bester Split, sonst Gesamtdauer
function getSensorTimeKpi(summary) {
  if (summary.bestDraw !== null) return { value: formatSensorSeconds(summary.bestDraw), label: 'Beste Ziehzeit' };
  if (summary.bestSplit !== null) return { value: formatSensorSeconds(summary.bestSplit), label: 'Bester Split' };
  if (summary.duration !== null) return { value: formatSensorSeconds(summary.duration), label: 'Dauer' };
  return { value: '–', label: 'Zeit' };
}

// Große Werte (Editor: die ersten drei, Grafik: alle vier)
export function getSensorKpis(summary) {
  // Ohne Score 0–100: Ø Ring der Laser-Schüsse an erster Stelle; nur Laser-Durchgänge ohne Ringtreffer: „–“
  const ringAvg = summary.laser ? summary.laser.ringAvg : null;
  const laserFirst = summary.avgScore === null
    && (ringAvg !== null || (summary.runs.length > 0 && summary.runs.every(isLaserRun)));
  return [
    laserFirst ? { value: formatSensorScore(ringAvg), label: 'Ø Ring' } : { value: formatSensorScore(summary.avgScore), label: 'Ø Score' },
    { value: summary.shots ? String(summary.shots) : '–', label: 'Schuss' },
    getSensorTimeKpi(summary),
    { value: String(summary.runs.length), label: summary.runs.length === 1 ? 'Durchgang' : 'Durchgänge' }
  ];
}

// Ein Durchgang als Text: "Open Training: 11 Schuss · Score 85,3 · 56,3 s Dauer";
// aus dem Import mit Ø Ziehzeit und häufigstem Fehler: "… · 2,77 s Ziehzeit · Ø 3,63 s · Nach vorn drücken (5×)";
// Laser Academy: "Bullseye 5-Shot: 5 Schuss · 44 Punkte · Ring Ø 8,8 · 62 s Dauer"
export function describeSensorRun(run) {
  const laser = run.laserShots ? summarizeLaserShots(run.laserShots) : null;
  const parts = [
    run.shots !== '' ? `${run.shots} Schuss` : '',
    run.score !== '' ? `Score ${formatSensorScore(run.score)}` : '',
    laser ? `${laser.points} Punkte` : '',
    laser && laser.ringAvg !== null ? `Ring Ø ${formatSensorScore(laser.ringAvg)}` : '',
    formatSensorRunTime(run),
    run.avgTime !== undefined && run.avgTime !== '' ? `Ø ${formatSensorSeconds(run.avgTime)}` : '',
    describeTopSensorProblem(run.problems)
  ].filter(Boolean).join(' · ');
  const drill = String(run.drill || '').trim() || 'Durchgang';
  return parts ? `${drill}: ${parts}` : drill;
}

// Zusatzwerte eines importierten Durchgangs (Karte im Erfassen):
// "MantisX-Import · Ø Ziehzeit 3,23 s · Nach vorn drücken 67 % · Handballen drückt 33 %"; ohne Import ''
// Laser Academy: "Laser-Academy-Import · 189 Punkte · 19 Ringtreffer, Ø 9,6 · 7× Formen/Zahlen · 3 m"
export function describeImportExtras(run) {
  if (!run || !run.mantisId) return '';
  if (isLaserRun(run)) return describeLaserExtras(run);
  return [
    'MantisX-Import',
    run.avgTime !== undefined && run.avgTime !== '' ? `Ø Ziehzeit ${formatSensorSeconds(run.avgTime)}` : '',
    describeSensorProblems(run.problems, 3)
  ].filter(Boolean).join(' · ');
}

function describeLaserExtras(run) {
  const d = summarizeLaserShots(run.laserShots);
  const dist = run.laser && run.laser.dist ? `${formatPlain(run.laser.dist)} m` : '';
  return [
    'Laser-Academy-Import',
    `${d.points} Punkte`,
    d.ringHits ? `${d.ringHits} Ringtreffer, Ø ${formatSensorScore(d.ringAvg)}` : '',
    d.hits1 ? `${d.hits1}× Formen/Zahlen` : '',
    d.misses ? `${d.misses}× daneben` : '',
    d.unseen ? `${d.unseen}× nicht erkannt` : '',
    dist
  ].filter(Boolean).join(' · ');
}

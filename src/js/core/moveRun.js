// Durchgang (Sensor-Daten, z. B. MantisX) von einem Eintrag in einen anderen verschieben.
// Reine Funktionen: Ziel-Auswahl und Plan mit beiden neuen Datensätzen (werden zusammen gespeichert).
import { MAX_SENSOR_RUNS } from './constants.js';
import { cloneSessionToEditor } from './model.js';
import { filledRuns, hasSensor, isLaserRun, normalizeMantisId, normalizeSensor } from './sensor.js';
import { getSessionType, getSessionTypeConfig } from './sessionType.js';
import { rebuildSession } from './session.js';

// Training ohne Ablauf: Schusszahl von Hand gleich der Summe der Durchgänge (z. B. vom CSV-Import angelegt)
const sumShots = (runs) => runs.reduce((acc, r) => acc + (r.shots === '' ? 0 : r.shots), 0);
function shotCountFollowsRuns(state) {
  if (getSessionType(state) !== 'training' || !getSessionTypeConfig(state).shotCount) return false;
  return (state.shotCount === '' ? 0 : state.shotCount) === sumShots(filledRuns(state.sensorRuns));
}

// Eintrag mit Durchgängen, aus dem verschoben werden kann
export function canMoveRunsFrom(session) {
  if (!session) return false;
  const state = cloneSessionToEditor(session);
  return hasSensor(state) && filledRuns(state.sensorRuns).length > 0;
}

// Grund, warum der Eintrag kein Ziel sein kann ('' = möglich)
function targetProblem(state, run) {
  if (!getSessionTypeConfig(state).sensor) return 'type';
  if (state.sensor && state.sensor !== normalizeSensor(run && run.sensor)) return 'sensor';
  // MantisX und Laser Academy sind zwei Programme: nie im selben Eintrag
  if (filledRuns(state.sensorRuns).some(r => isLaserRun(r) !== isLaserRun(run))) return 'sensor';
  if (filledRuns(state.sensorRuns).length >= MAX_SENSOR_RUNS) return 'full';
  const id = normalizeMantisId(run && run.mantisId);
  if (id && filledRuns(state.sensorRuns).some(r => r.mantisId === id)) return 'duplicate';
  return '';
}

/**
 * Mögliche Ziele für einen Durchgang: alle anderen Einträge mit Sensor-Daten-Art (Training, DryFire)
 * ohne Durchgänge des anderen Programms (MantisX bzw. Laser Academy), nach Abstand zum Datum der Quelle, bei gleichem Abstand neueste zuerst.
 * Ergebnis [{ session, runs (Anzahl), full (Höchstzahl erreicht bzw. Durchgang schon enthalten) }]
 */
export function listMoveTargets(sessions, source, runIndex = 0) {
  if (!source) return [];
  const src = cloneSessionToEditor(source);
  const run = { ...filledRuns(src.sensorRuns)[runIndex], sensor: src.sensor };
  const day = (iso) => Date.parse(`${iso || '1970-01-01'}T00:00:00Z`) / 86400000;
  const base = day(src.date);
  return (sessions || [])
    .filter(s => s && s.id && s.id !== source.id)
    .map(s => ({ session: s, state: cloneSessionToEditor(s) }))
    .filter(({ state }) => !['type', 'sensor'].includes(targetProblem(state, run)))
    .map(({ session, state }) => ({
      session,
      runs: filledRuns(state.sensorRuns).length,
      full: targetProblem(state, run) !== '',
      distance: Math.abs(day(session.date) - base)
    }))
    .sort((a, b) => a.distance - b.distance
      || String(b.session.date || '').localeCompare(String(a.session.date || ''))
      || String(b.session.updatedAt || '').localeCompare(String(a.session.updatedAt || '')))
    .map(({ session, runs, full }) => ({ session, runs, full }));
}

/**
 * Durchgang runIndex (gezählt ohne leere Durchgänge) von source nach target verschieben.
 * - Ziel: Durchgang hinten angefügt, Sensor gesetzt (falls noch keiner gewählt).
 * - Training ohne Ablauf: entsprach die Schusszahl von Hand der Summe der Durchgänge, wird sie nachgeführt.
 * - Die MantisX-ID wandert mit (nicht als „entfernt“ gemerkt; im Ziel ggf. aus mantisSkipped genommen).
 * Ergebnis { ok: true, source, target, run } (gespeicherte Datensätze, updatedAt = nowIso)
 *       oder { ok: false, reason: 'run' | 'same' | 'type' | 'sensor' | 'full' | 'duplicate' }
 */
export function planMoveSensorRun(source, target, runIndex, nowIso = new Date().toISOString()) {
  if (!source || !target) return { ok: false, reason: 'run' };
  if (source.id === target.id) return { ok: false, reason: 'same' };
  const src = cloneSessionToEditor(source);
  const runs = hasSensor(src) ? filledRuns(src.sensorRuns) : [];
  const run = runs[runIndex];
  if (!run) return { ok: false, reason: 'run' };
  const tgt = cloneSessionToEditor(target);
  const problem = targetProblem(tgt, { ...run, sensor: src.sensor });
  if (problem) return { ok: false, reason: problem };

  const srcFollows = shotCountFollowsRuns(src);
  const tgtFollows = shotCountFollowsRuns(tgt);
  src.sensorRuns = runs.filter((_, i) => i !== runIndex);
  if (srcFollows) src.shotCount = sumShots(src.sensorRuns);
  tgt.sensor = src.sensor;
  tgt.sensorRuns = [...filledRuns(tgt.sensorRuns), run];
  if (tgtFollows) tgt.shotCount = sumShots(tgt.sensorRuns);
  if (run.mantisId && Array.isArray(tgt.mantisSkipped)) {
    tgt.mantisSkipped = tgt.mantisSkipped.filter(id => id !== run.mantisId);
  }

  return { ok: true, source: rebuildSession(source, src, nowIso), target: rebuildSession(target, tgt, nowIso), run };
}

export const MOVE_RUN_REASONS = {
  run: 'Durchgang nicht gefunden',
  same: 'Ziel ist derselbe Eintrag',
  type: 'Ziel hat keine Sensor-Daten (nur Training und DryFire)',
  sensor: 'Ziel hat Durchgänge eines anderen Programms',
  full: `Ziel enthält bereits ${MAX_SENSOR_RUNS} Durchgänge`,
  duplicate: 'Ziel enthält diesen Durchgang bereits'
};

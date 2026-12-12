// Laser Academy: Scheibenwand und Trefferbild eines Eintrags (reine Funktionen, ohne DOM).
// Ordnet jeden Laser-Schuss zur Anzeige einer Scheibe zu, rechnet Ringtreffer in mm um (Trefferbild der
// nachgebildeten Ringscheibe) und liefert die Schussfolge mit Zeiten. Gespeichert wird dabei nichts:
// Die Zuordnung entsteht beim Anzeigen, damit sie mit neuen Scheiben-Vermessungen besser werden kann.
import { LASER_IMAGE, getLaserTarget, laserRingGeometryMm, laserShotToMm } from './laser.js';
import { getTargetGeometry } from './targets.js';
import { isLaserRun } from './sensor.js';

/*
 * Vermessene Lage der Felder im Scheibenbild (px, 396 × 512):
 * Formenscheibe 40-43: [x, y, Form (s Quadrat, c Kreis, h Sechseck), dunkel 0/1, Zahl]
 * Zahlenscheibe 28-31: Mitte der Kreise 1–10 (Radius 46 px)
 */
export const LASER_SHAPES = [
  [121, 49, 's', 1, 1], [205, 64, 'h', 0, 2], [280, 39, 'c', 1, 3], [53, 118, 'c', 0, 3], [139, 140, 'h', 0, 3],
  [271, 136, 's', 1, 2], [352, 122, 's', 0, 3], [53, 202, 's', 0, 2], [131, 220, 'c', 1, 1], [236, 216, 'h', 1, 1],
  [345, 210, 'c', 0, 2], [62, 290, 'h', 1, 2], [183, 289, 'h', 0, 1], [310, 289, 's', 0, 1], [42, 366, 'c', 0, 1],
  [151, 370, 's', 1, 3], [248, 370, 'c', 1, 2], [334, 383, 'h', 1, 3]
];
export const LASER_NUMBERS = [[201, 55], [72, 164], [201, 164], [331, 164], [72, 273], [201, 274], [332, 274], [72, 382], [201, 382], [331, 382]];
export const LASER_SHAPE_HALF = 36.5;
export const LASER_NUMBER_R = 46;

const toPx = (shot) => ({ x: shot.x * LASER_IMAGE.width, y: shot.y * LASER_IMAGE.height });

/** Liegt die Lage (px) auf einem Feld der Formenscheibe? (1 px Toleranz für den Rand) */
function onShapes(x, y) {
  return LASER_SHAPES.some(([sx, sy, t]) => {
    const dx = Math.abs(x - sx);
    const dy = Math.abs(y - sy);
    if (t === 's') return dx <= LASER_SHAPE_HALF + 1 && dy <= LASER_SHAPE_HALF + 1;
    if (t === 'c') return Math.hypot(dx, dy) <= LASER_SHAPE_HALF + 1;
    return dy <= 36 && dx <= 41 - dy * 0.58;
  });
}

const onNumbers = (x, y) => LASER_NUMBERS.some(([sx, sy]) => Math.hypot(x - sx, y - sy) <= LASER_NUMBER_R + 1);

/** Liegt ein Schuss auf einem Feld dieser (bekannten Formen-/Zahlen-)Scheibe? */
export function isOnLaserField(targetId, shot) {
  const t = getLaserTarget(targetId);
  if (!t || !shot || shot.x === undefined) return false;
  const { x, y } = toPx(shot);
  if (t.kind === 'shapes') return onShapes(x, y);
  if (t.kind === 'numbers') return onNumbers(x, y);
  return false;
}

/**
 * Scheibe eines Laser-Schusses für die Anzeige: { on, kind }
 * - on: Kennung der Scheibe oder '' (nicht zuzuordnen)
 * - kind: 'ring' (2–10 Punkte), 'hit' (1 Punkt), 'unclear' (1 Punkt, mehrere Scheiben möglich),
 *   'miss' (0 Punkte mit Lage), 'unseen' (Laser nicht erkannt)
 * Gespeicherte Zuordnung (shot.t) gilt; sonst Ringtreffer → einzige Ringscheibe, 1 Punkt → die Formen-/
 * Zahlenscheibe, auf deren Feld die Lage liegt (unbekannte Scheiben kommen immer in Frage).
 */
export function classifyLaserShot(targets, shot) {
  const list = Array.isArray(targets) ? targets : [];
  if (!shot || shot.x === undefined) return { on: '', kind: 'unseen' };
  if (shot.s === 0) return { on: list.length === 1 ? list[0] : '', kind: 'miss' };
  const kind = shot.s >= 2 ? 'ring' : 'hit';
  if (shot.t && list.includes(shot.t)) return { on: shot.t, kind };
  if (kind === 'ring') {
    const rings = list.filter(id => (getLaserTarget(id) || {}).kind === 'ring');
    return rings.length === 1 ? { on: rings[0], kind } : { on: '', kind: 'unclear' };
  }
  const candidates = list.filter(id => {
    const t = getLaserTarget(id);
    if (!t) return true;
    return t.kind !== 'ring' && isOnLaserField(id, shot);
  });
  return candidates.length === 1 ? { on: candidates[0], kind } : { on: '', kind: 'unclear' };
}

/** Scheibe der Ringscheibe als Stammdaten-Geometrie (für das Trefferbild in mm). */
export function getLaserRingFace(targetId = '4-7') {
  const t = getLaserTarget(targetId);
  const geo = laserRingGeometryMm(t);
  if (!geo) return null;
  return getTargetGeometry({ id: `laser_${targetId}`, scaled: true, ...geo, caliber: 4, ringMax: geo.rings, innerScoring: 'x' });
}

/** Durchgänge eines Eintrags mit Laser-Schüssen: [{ index, run, label }] (index = Stelle in state.sensorRuns). */
export function getLaserRuns(state) {
  const runs = Array.isArray(state && state.sensorRuns) ? state.sensorRuns : [];
  return runs
    .map((run, index) => ({ index, run }))
    .filter(({ run }) => isLaserRun(run) && Array.isArray(run.laserShots) && run.laserShots.length)
    .map(({ index, run }, i) => ({ index, run, label: run.drill || `Durchgang ${i + 1}` }));
}

/**
 * Scheibenwand der gewählten Laser-Durchgänge:
 * { targets: [{ id, known, kind, name, shots: [{ x, y, kind }] }], sequence: [{ n, d, s, kind, on }],
 *   counts: { ring, hit, unclear, miss, unseen }, ring: { id, face, points: [{ x, y, s }] } | null }
 * Reihenfolge der Scheiben wie im Export (erste Nennung zuerst). x/y der Wand-Schüsse als Anteil 0–1 des Bilds.
 */
export function buildLaserWall(laserRuns) {
  const targets = [];
  const byId = new Map();
  const sequence = [];
  const counts = { ring: 0, hit: 0, unclear: 0, miss: 0, unseen: 0 };
  const ringPoints = [];
  let ringId = '';
  (laserRuns || []).forEach(({ run }) => {
    const ids = (run.laser && run.laser.targets) || [];
    ids.forEach(id => {
      if (byId.has(id)) return;
      const t = getLaserTarget(id);
      const entry = { id, known: Boolean(t), kind: t ? t.kind : 'unknown', name: t ? t.name : `Scheibe ${id}`, shots: [] };
      byId.set(id, entry);
      targets.push(entry);
    });
    run.laserShots.forEach(shot => {
      const c = classifyLaserShot(ids, shot);
      counts[c.kind] += 1;
      sequence.push({ n: sequence.length + 1, d: shot.d, s: shot.s, kind: c.kind, on: c.on });
      if (c.on && shot.x !== undefined) byId.get(c.on).shots.push({ x: shot.x, y: shot.y, kind: c.kind });
      if (c.kind === 'ring' && c.on) {
        const t = getLaserTarget(c.on);
        const mm = laserShotToMm(t, shot);
        if (mm) {
          if (!ringId) ringId = c.on;
          if (c.on === ringId) ringPoints.push({ ...mm, s: shot.s });
        }
      }
    });
  });
  const face = ringId ? getLaserRingFace(ringId) : null;
  return { targets, sequence, counts, ring: face && ringPoints.length ? { id: ringId, face, points: ringPoints } : null };
}

// Laser Academy: Scheibenwand und Trefferbild eines Eintrags (reine Funktionen, ohne DOM).
// Ordnet jeden Laser-Schuss zur Anzeige einer Scheibe zu, rechnet Ringtreffer in mm um (Trefferbild der
// nachgebildeten Ringscheibe) und liefert die Schussfolge mit Zeiten. Gespeichert wird dabei nichts:
// Die Zuordnung entsteht beim Anzeigen, damit sie mit neuen Scheiben-Vermessungen besser werden kann.
import { LASER_IMAGE, getLaserTarget, laserRingGeometryMm, laserShotToMm, laserTargetSize } from './laser.js';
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

const toPx = (shot, target) => {
  const { w, h } = laserTargetSize(target);
  return { x: shot.x * w, y: shot.y * h };
};

// Abstand zur Feldmitte im Verhältnis zur Feldgröße (0 = Mitte, ~1 = Rand) oder null, wenn die Lage auf keinem Feld
// liegt (1 px Toleranz für den Rand). Kleinster Wert über alle Felder der Scheibe.
function shapeDistance(x, y) {
  let best = null;
  LASER_SHAPES.forEach(([sx, sy, t]) => {
    const dx = Math.abs(x - sx);
    const dy = Math.abs(y - sy);
    const inside = t === 's' ? dx <= LASER_SHAPE_HALF + 1 && dy <= LASER_SHAPE_HALF + 1
      : t === 'c' ? Math.hypot(dx, dy) <= LASER_SHAPE_HALF + 1
        : dy <= 36 && dx <= 41 - dy * 0.58;
    if (inside) best = Math.min(best === null ? Infinity : best, Math.hypot(dx, dy) / LASER_SHAPE_HALF);
  });
  return best;
}

function numberDistance(x, y) {
  let best = null;
  LASER_NUMBERS.forEach(([sx, sy]) => {
    const d = Math.hypot(x - sx, y - sy);
    if (d <= LASER_NUMBER_R + 1) best = Math.min(best === null ? Infinity : best, d / LASER_NUMBER_R);
  });
  return best;
}

// Trefferflächen der weiteren Scheiben (core/laserCatalog.js): je Fläche Test „liegt darin“ (1 px Toleranz),
// Mitte und Größe (Radius eines Kreises gleicher Fläche) für den relativen Abstand
function insidePolygon(x, y, p) {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > y) !== (p[j + 1] > y) && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside;
  }
  return inside;
}

function zoneShape(z) {
  if (z[0] === 'c') {
    const [, cx, cy, r] = z;
    return { cx, cy, size: r, inside: (x, y) => Math.hypot(x - cx, y - cy) <= r + 1 };
  }
  if (z[0] === 'e') {
    const [, cx, cy, rx, ry, deg = 0] = z;
    const a = (-deg * Math.PI) / 180;
    return {
      cx, cy, size: Math.sqrt(rx * ry),
      inside: (x, y) => {
        const dx = (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a);
        const dy = (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a);
        return (dx / (rx + 1)) ** 2 + (dy / (ry + 1)) ** 2 <= 1;
      }
    };
  }
  if (z[0] === 'r') {
    const [, rx, ry, w, h] = z;
    return { cx: rx + w / 2, cy: ry + h / 2, size: Math.sqrt((w * h) / Math.PI), inside: (x, y) => x >= rx - 1 && x <= rx + w + 1 && y >= ry - 1 && y <= ry + h + 1 };
  }
  const p = z[1];
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const f = p[j] * p[i + 1] - p[i] * p[j + 1];
    area += f;
    cx += (p[j] + p[i]) * f;
    cy += (p[j + 1] + p[i + 1]) * f;
  }
  area /= 2;
  return {
    cx: cx / (6 * area), cy: cy / (6 * area), size: Math.sqrt(Math.abs(area) / Math.PI),
    // 1 px Toleranz: auch knapp außerhalb (Nachbarpunkte) gilt als darin
    inside: (x, y) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => insidePolygon(x + a, y + b, p))
  };
}

const zoneCache = new Map();
function zonesOf(target) {
  if (!zoneCache.has(target.id)) zoneCache.set(target.id, (target.zones || []).map(zoneShape));
  return zoneCache.get(target.id);
}

function zoneDistance(target, x, y) {
  let best = null;
  zonesOf(target).forEach(z => {
    if (z.inside(x, y)) best = Math.min(best === null ? Infinity : best, Math.hypot(x - z.cx, y - z.cy) / z.size);
  });
  return best;
}

/**
 * Relativer Abstand zur nächsten Feldmitte einer bekannten Scheibe (0 = Mitte, ~1 = Rand), null = auf keinem Feld:
 * Formen-/Zahlenscheibe je Feld, weitere Scheiben je Trefferfläche, Ringscheibe bis zum äußersten Ring.
 */
export function laserFieldDistance(targetId, shot) {
  const t = getLaserTarget(targetId);
  if (!t || !shot || shot.x === undefined) return null;
  const { x, y } = toPx(shot, t);
  if (t.kind === 'shapes') return shapeDistance(x, y);
  if (t.kind === 'numbers') return numberDistance(x, y);
  if (t.kind === 'zones') return zoneDistance(t, x, y);
  if (t.kind === 'ring') {
    const outer = t.ringPx * t.rings;
    const d = Math.hypot(x - t.cx, y - t.cy);
    return d <= outer + 1 ? d / outer : null;
  }
  return null;
}

/** Liegt ein Schuss auf einem Feld dieser (bekannten) Scheibe? */
export const isOnLaserField = (targetId, shot) => laserFieldDistance(targetId, shot) !== null;

/**
 * Scheibe eines Laser-Schusses für die Anzeige: { on, kind }
 * - on: Kennung der Scheibe oder '' (nicht zuzuordnen)
 * - kind: 'ring' (2–10 Punkte auf der Ringscheibe), 'hit' (Treffer auf einer anderen Scheibe), 'unclear' (Scheibe
 *   nicht bestimmbar), 'miss' (0 Punkte mit Lage), 'unseen' (Laser nicht erkannt)
 * Gespeicherte Zuordnung (shot.t) gilt; eine einzelne (passende oder unbekannte) Scheibe bekommt den Treffer. Sonst kommen für 2–10 Punkte die
 * Ringscheibe und die weiteren Scheiben in Frage (ohne weitere: die einzige Ringscheibe), für 1 Punkt Formen-, Zahlen-
 * und weitere Scheiben. Unter diesen zählt die, auf deren Feld die Lage liegt; liegt sie auf mehreren (die Felder
 * überdecken sich im Bild), die, deren Feldmitte relativ zur Feldgröße näher liegt – man zielt auf die Mitte eines
 * Felds (geprüft gegen die Anzeige der Laser Academy). Liegt sie auf keinem Feld, gilt die einzige passende Scheibe.
 * Unbekannte Scheiben sind nicht vermessbar: nur wenn sonst keine in Frage kommt, gilt die (einzige) unbekannte,
 * sonst „unklar“.
 */
export function classifyLaserShot(targets, shot) {
  const list = Array.isArray(targets) ? targets : [];
  if (!shot || shot.x === undefined) return { on: '', kind: 'unseen' };
  if (shot.s === 0) return { on: list.length === 1 ? list[0] : '', kind: 'miss' };
  const kindOf = (id) => (getLaserTarget(id) || {}).kind;
  const hitKind = (id) => (shot.s >= 2 && kindOf(id) === 'ring' ? 'ring' : 'hit');
  if (shot.t && list.includes(shot.t)) return { on: shot.t, kind: hitKind(shot.t) };
  const fits = shot.s >= 2 ? ['ring', 'zones'] : ['shapes', 'numbers', 'zones'];
  if (list.length === 1 && (!kindOf(list[0]) || fits.includes(kindOf(list[0])))) return { on: list[0], kind: hitKind(list[0]) };
  const candidates = list.filter(id => fits.includes(kindOf(id)));
  // Nur Ring-, Formen- und Zahlenscheiben: Ringtreffer gehören zur einzigen Ringscheibe
  if (shot.s >= 2 && !candidates.some(id => kindOf(id) === 'zones')) {
    return candidates.length === 1 ? { on: candidates[0], kind: 'ring' } : { on: '', kind: 'unclear' };
  }
  const unknown = list.filter(id => !getLaserTarget(id));
  const inside = candidates
    .map(id => ({ id, dist: laserFieldDistance(id, shot) }))
    .filter(c => c.dist !== null)
    .sort((a, b) => a.dist - b.dist);
  if (inside.length && !unknown.length) return { on: inside[0].id, kind: hitKind(inside[0].id) };
  if (!inside.length && unknown.length === 1) return { on: unknown[0], kind: 'hit' };
  if (!unknown.length && candidates.length === 1) return { on: candidates[0], kind: hitKind(candidates[0]) };
  return { on: '', kind: 'unclear' };
}

// Aufschlag (in Feldgrößen) für einen Wechsel der Scheibe zwischen aufeinanderfolgenden 1-Punkt-Treffern und
// Kosten für eine Lage auf keinem Feld der Scheibe (die Laser Academy hat trotzdem 1 Punkt vergeben)
export const LASER_SWITCH_COST = 0.5;
const OFF_FIELD_COST = 1.5;

/**
 * Alle Schüsse eines Durchgangs zuordnen (wie classifyLaserShot). Formen- und Zahlenfelder überdecken sich im Bild;
 * am Feldrand liegt ein Treffer oft näher an der Mitte eines Felds der anderen Scheibe. Darum werden die
 * 1-Punkt-Treffer gemeinsam zugeordnet: Abstand zur Feldmitte plus Aufschlag je Wechsel der Scheibe zwischen
 * aufeinanderfolgenden Treffern (man schießt Serien auf eine Scheibe) – günstigste Folge (Viterbi). Treffer, die nur
 * auf einer Scheibe ein Feld haben, legen die Folge fest. Vorher wird die Lage der Gruppe auf der Ringscheibe
 * herausgerechnet. Gegen die Anzeige der Laser Academy geprüft (zwei Sessions, alle 1-Punkt-Treffer richtig für
 * Aufschläge von 0,2 bis über 3 – gewählt 0,5).
 */
export function classifyLaserShots(targets, shots) {
  const list = Array.isArray(targets) ? targets : [];
  const all = Array.isArray(shots) ? shots : [];
  const result = all.map(shot => classifyLaserShot(list, shot));
  const fields = list.filter(id => ['shapes', 'numbers', 'zones'].includes((getLaserTarget(id) || {}).kind));
  if (fields.length < 2 || list.some(id => !getLaserTarget(id))) return result;
  const idx = all.map((_, i) => i).filter(i => {
    const shot = all[i];
    return shot && shot.s === 1 && shot.x !== undefined && !(shot.t && list.includes(shot.t));
  });
  if (!idx.length) return result;
  // Lage der Gruppe auf der Ringscheibe (ab 3 Ringtreffern): Wer dort z. B. links hoch trifft, trifft die Felder der
  // anderen Scheiben ebenso – diese Verschiebung vor dem Vergleich mit den Feldmitten herausrechnen
  const ringShots = all.filter((shot, i) => result[i].kind === 'ring' && getLaserTarget(result[i].on));
  let dx = 0;
  let dy = 0;
  if (ringShots.length >= 3) {
    const t = getLaserTarget(result[all.indexOf(ringShots[0])].on);
    dx = ringShots.reduce((a, p) => a + p.x * LASER_IMAGE.width - t.cx, 0) / ringShots.length / LASER_IMAGE.width;
    dy = ringShots.reduce((a, p) => a + p.y * LASER_IMAGE.height - t.cy, 0) / ringShots.length / LASER_IMAGE.height;
  }
  const cost = idx.map(i => fields.map(id => {
    const d = laserFieldDistance(id, { ...all[i], x: all[i].x - dx, y: all[i].y - dy });
    return d === null ? OFF_FIELD_COST : d;
  }));
  const step = (j, k) => (j === k ? 0 : LASER_SWITCH_COST);
  let total = cost[0].slice();
  const back = [];
  for (let n = 1; n < idx.length; n++) {
    const from = fields.map((_, k) => total.reduce((best, t, j) => (t + step(j, k) < total[best] + step(best, k) ? j : best), 0));
    total = fields.map((_, k) => total[from[k]] + step(from[k], k) + cost[n][k]);
    back.push(from);
  }
  let k = total.indexOf(Math.min(...total));
  for (let n = idx.length - 1; n >= 0; n--) {
    result[idx[n]] = { on: fields[k], kind: 'hit' };
    if (n > 0) k = back[n - 1][k];
  }
  return result;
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
 * { targets: [{ id, known, kind, name, w, h, shots: [{ x, y, kind }] }], sequence: [{ n, d, s, kind, on }],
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
      const { w, h } = laserTargetSize(t);
      const entry = { id, known: Boolean(t), kind: t ? t.kind : 'unknown', name: t ? t.name : `Scheibe ${id}`, w, h, shots: [] };
      byId.set(id, entry);
      targets.push(entry);
    });
    const classes = classifyLaserShots(ids, run.laserShots);
    run.laserShots.forEach((shot, i) => {
      const c = classes[i];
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

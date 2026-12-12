// Mantis-Laser-Academy-CSV-Import (reine Funktionen, ohne DOM): liest den Export (…-sessions.csv: eine Zeile je
// Session; …-shots.csv: eine Zeile je Laser-Schuss) und bildet je Session einen DryFire-Durchgang mit den
// Laser-Schüssen. Geplant und geschrieben wird wie beim MantisX-Import (planMantisImport).
//
// Aufbau des Exports (geprüft an einem echten Export):
// - Sessions: „Date“ ist der Zeitpunkt des Exports, das Training steht in „Start Time“/„End Time“ (UTC);
//   „Targets“ (JSON) nennt die aufgestellten Scheiben („ID“ = Marker „Start-Ende“, z. B. „4-7“);
//   „Target Distance Yards“ = Entfernung (3,28 yd = 3 m).
// - Schüsse: „Position X/Y“ = Anteil 0–1 des Scheibenbilds der getroffenen Scheibe, 0/0 = Laser nicht erkannt;
//   „Score“ 2–10 = Ring der Ringscheibe, 1 = Treffer auf einer Formen-/Zahlenscheibe, 0 = daneben;
//   „Time“ = Sekunden seit dem vorigen Schuss. „Image“ nennt immer dieselbe Scheibe (Fehler im Export) – unbenutzt.
import { getLaserTarget, isKnownLaserTarget, normalizeLaserTargetId } from './laser.js';
import { localIsoDate, parseMantisTime } from './mantisImport.js';
import { createSensorRun, LASER_ID_PREFIX } from './sensor.js';

const YARD_M = 0.9144;
const num = (v) => {
  const s = String(v === undefined || v === null ? '' : v).trim();
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};
const round = (n, digits) => Math.round(n * 10 ** digits) / 10 ** digits;

// Übungen der Laser Academy zum Kennenlernen der App (Import standardmäßig übersprungen)
export const isLaserTutorial = (drill) => /^\s*tutorial\b/i.test(String(drill || ''));

/** Scheiben-Kennungen aus der Spalte „Targets“ (JSON-Liste mit „ID“), in der Reihenfolge des Exports. */
export function readLaserTargets(value) {
  let list;
  try { list = JSON.parse(String(value || '[]')); } catch { return []; }
  if (!Array.isArray(list)) return [];
  return [...new Set(list.map(t => normalizeLaserTargetId(t && t.ID)).filter(Boolean))];
}

/**
 * Getroffene Scheibe eines Schusses – nur, wenn sie eindeutig ist, sonst '':
 * - ohne Lage (Laser nicht erkannt) → ''
 * - nur eine Scheibe aufgestellt → diese
 * - 2–10 Punkte → die Ringscheibe, wenn genau eine bekannte Ringscheibe und keine unbekannte Scheibe aufgestellt ist
 * - 1 oder 0 Punkte bei mehreren Scheiben → '' (die Lage ist relativ zur getroffenen Scheibe, welche das war,
 *   steht nicht im Export; die Zeichnung prüft das später an der Form der Scheiben)
 */
export function assignLaserTarget(targets, score, hasPosition) {
  if (!hasPosition || !targets.length) return '';
  if (targets.length === 1) return targets[0];
  if (score < 2) return '';
  const rings = targets.filter(id => (getLaserTarget(id) || {}).kind === 'ring');
  return rings.length === 1 && targets.every(isKnownLaserTarget) ? rings[0] : '';
}

/**
 * Eine Session → { mantisId: 'la:…', start, date, live: false, firearm, drill, tutorial, targets, run }.
 * run: DryFire-Durchgang mit Übung, Schusszahl, Dauer (Start bis Ende), laser { targets, dist } und laserShots.
 * Ergebnis nach Startzeit; Zeilen ohne gültige ID/Startzeit entfallen.
 */
export function readLaserSessions(sessionRows, shotRows = [], { timeZone } = {}) {
  const shotsById = new Map();
  (shotRows || []).forEach(row => {
    const id = String(row['Session ID'] || '').trim();
    if (!id) return;
    if (!shotsById.has(id)) shotsById.set(id, []);
    shotsById.get(id).push(row);
  });
  const seen = new Set();
  const out = [];
  (sessionRows || []).forEach(row => {
    const id = String(row.ID || '').trim();
    const start = parseMantisTime(row['Start Time']);
    if (!/^\d{1,20}$/.test(id) || !Number.isFinite(start) || seen.has(id)) return;
    seen.add(id);
    const end = parseMantisTime(row['End Time']);
    const targets = readLaserTargets(row.Targets);
    const yards = num(row['Target Distance Yards']);
    const shots = (shotsById.get(id) || [])
      .map((s, i) => ({ s, index: Number.isFinite(num(s.Index)) ? num(s.Index) : i }))
      .sort((a, b) => a.index - b.index)
      .map(({ s }) => readShot(s, targets));
    const drill = String(row['Drill Name'] || '').trim() || 'Laser Academy';
    const duration = Number.isFinite(end) && end > start ? round((end - start) / 1000, 1) : '';
    out.push({
      mantisId: `${LASER_ID_PREFIX}${id}`,
      start,
      date: localIsoDate(start, timeZone),
      live: false,
      firearm: String(row.Firearm || '').trim(),
      drill,
      tutorial: isLaserTutorial(drill),
      targets,
      run: createSensorRun({
        drill,
        shots: shots.length,
        time: duration,
        timeKind: 'duration',
        mantisId: `${LASER_ID_PREFIX}${id}`,
        laser: { targets, dist: yards > 0 ? round(yards * YARD_M, 2) : '' },
        laserShots: shots
      })
    });
  });
  return out.sort((a, b) => a.start - b.start);
}

function readShot(row, targets) {
  const s = Math.round(num(row.Score));
  const score = Number.isInteger(s) && s >= 0 && s <= 10 ? s : 0;
  const x = num(row['Position X']);
  const y = num(row['Position Y']);
  const hasPosition = Number.isFinite(x) && Number.isFinite(y) && !(x === 0 && y === 0);
  const shot = { t: assignLaserTarget(targets, score, hasPosition), s: score };
  if (hasPosition) { shot.x = x; shot.y = y; }
  const d = num(row.Time);
  if (d >= 0) shot.d = d;
  return shot;
}

/**
 * Unbekannte Scheiben (nicht in core/laser.js): [{ id, sessions, shots }] – Sessions, in denen sie aufgestellt war,
 * und deren Schüsse (welche davon die unbekannte Scheibe trafen, ist nicht immer eindeutig).
 */
export function findUnknownLaserTargets(items) {
  const map = new Map();
  (items || []).forEach(item => (item.targets || []).filter(id => !isKnownLaserTarget(id)).forEach(id => {
    if (!map.has(id)) map.set(id, { id, sessions: 0, shots: 0 });
    const e = map.get(id);
    e.sessions += 1;
    e.shots += item.run.shots === '' ? 0 : item.run.shots;
  }));
  return [...map.values()].sort((a, b) => a.id.localeCompare(b.id, 'de', { numeric: true }));
}

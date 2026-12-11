// Datenmodell eines Trainings: IDs, leere Serien, Editor-Zustand, Normalisierung.
import {
  DEFAULT_IPSC_HITS_PER_PAPER, DEFAULT_IPSC_PAPER_TARGETS, DEFAULT_IPSC_STEEL_TARGETS, DEFAULT_ROUNDS_COUNT,
  DEFAULT_SHOTS_PER_ROUND, MAX_IPSC_HITS_PER_PAPER, MAX_IPSC_PAPER_TARGETS, MAX_IPSC_STEEL_TARGETS, MAX_ROUNDS,
  MAX_IPSC_PENALTY_COUNT, MAX_IPSC_TIME, MAX_SHOTS_PER_ROUND, MAX_SHOT_COUNT, MIN_ROUNDS, MIN_SHOTS_PER_ROUND
} from './constants.js';
import { normalizeCompetitionFields } from './competition.js';
import { getMantisIds, normalizeMantisIdList, normalizeSensorRuns, normalizeSensor } from './sensor.js';
import { clampInt, getRingMax, normalizeScoringMode } from './scoring.js';
import { iconFaceForTarget, resolveSessionTarget } from './targets.js';
import { getPlotFace, normalizeCaliberMm, normalizeShotPlots } from './shotPlot.js';
import { canDefineFormat, getSessionTypeConfig, normalizeSessionType } from './sessionType.js';

export function createId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'sess_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
}

export function getTodayIso() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function createEmptyRounds(roundsCount = DEFAULT_ROUNDS_COUNT, shotsPerRound = DEFAULT_SHOTS_PER_ROUND) {
  return Array.from({ length: roundsCount }, () => Array(shotsPerRound).fill(''));
}

// Bringt Serien auf die gewünschte Größe: vorhandene Treffer bleiben erhalten,
// fehlende Felder werden leer ergänzt, überzählige abgeschnitten.
export function normalizeRounds(arr, roundsCount = DEFAULT_ROUNDS_COUNT, shotsPerRound = DEFAULT_SHOTS_PER_ROUND) {
  const source = Array.isArray(arr) ? arr : [];
  return Array.from({ length: roundsCount }, (_, r) => {
    const row = Array.isArray(source[r]) ? source[r] : [];
    return Array.from({ length: shotsPerRound }, (_, s) => {
      const v = row[s];
      return v === null || v === undefined ? '' : String(v);
    });
  });
}

// Anzahl Treffer, die beim Verkleinern auf rounds × shots wegfallen würden.
export function countHitsOutside(arr, roundsCount, shotsPerRound) {
  if (!Array.isArray(arr)) return 0;
  let lost = 0;
  arr.forEach((row, r) => {
    if (!Array.isArray(row)) return;
    row.forEach((v, s) => {
      if (v && (r >= roundsCount || s >= shotsPerRound)) lost += 1;
    });
  });
  return lost;
}

const WEAPON_ICONS = ['pistol', 'ar', 'precision'];
const TARGET_TYPES = ['target', 'wild', 'ipsc', 'plate'];
// Zielscheiben-Icon, wenn keines gespeichert ist
export const defaultTargetType = (mode) => ({ ipsc: 'ipsc', plates: 'plate' }[mode] || 'target');
const text = (v, max = 200) => (v === null || v === undefined ? '' : String(v)).slice(0, max);
const isoDate = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

/**
 * Ablauf einer Aktivität je Wertung:
 * - Ringe/Punkte: Runden (1–20) × Schuss je Runde (1–20)
 * - IPSC: Papierziele (0–30, je 1–3 Treffer) + Stahlziele (0–20, je 1 Treffer), mindestens 1 Ziel
 * - Fallscheiben: Runden (1–20) × Fallscheiben je Runde (1–20), je Scheibe Treffer oder Fehler
 * roundsCount/shotsPerRound beschreiben bei IPSC die Gesamtzahl Ziele bzw. die Treffer je Papierziel.
 */
export function resolveFormat(src) {
  if (src.scoringMode === 'ipsc') {
    const hitsPerPaper = clampInt(src.hitsPerPaper, 1, MAX_IPSC_HITS_PER_PAPER, DEFAULT_IPSC_HITS_PER_PAPER);
    let paperTargets = clampInt(src.paperTargets, 0, MAX_IPSC_PAPER_TARGETS, DEFAULT_IPSC_PAPER_TARGETS);
    const steelTargets = clampInt(src.steelTargets, 0, MAX_IPSC_STEEL_TARGETS, DEFAULT_IPSC_STEEL_TARGETS);
    if (paperTargets + steelTargets === 0) paperTargets = 1;
    return { roundsCount: paperTargets + steelTargets, shotsPerRound: hitsPerPaper, paperTargets, hitsPerPaper, steelTargets };
  }
  return {
    roundsCount: clampInt(src.roundsCount, MIN_ROUNDS, MAX_ROUNDS, DEFAULT_ROUNDS_COUNT),
    shotsPerRound: clampInt(src.shotsPerRound, MIN_SHOTS_PER_ROUND, MAX_SHOTS_PER_ROUND, DEFAULT_SHOTS_PER_ROUND),
    paperTargets: 0,
    hitsPerPaper: 0,
    steelTargets: 0
  };
}

/**
 * Zeilen des Treffer-Rasters: [{ kind: 'round' | 'paper' | 'steel', slots, index }]
 * index zählt je Art ab 1 (Runde 1…, Ziel 1…, Stahl 1…).
 */
export function getTargetPlan(state) {
  const f = resolveFormat(state);
  if (state.scoringMode !== 'ipsc') {
    return Array.from({ length: f.roundsCount }, (_, i) => ({ kind: 'round', slots: f.shotsPerRound, index: i + 1 }));
  }
  return [
    ...Array.from({ length: f.paperTargets }, (_, i) => ({ kind: 'paper', slots: f.hitsPerPaper, index: i + 1 })),
    ...Array.from({ length: f.steelTargets }, (_, i) => ({ kind: 'steel', slots: 1, index: i + 1 }))
  ];
}

// Treffer-Raster passend zum Plan (Treffer bleiben erhalten, soweit sie hineinpassen)
export function normalizeRows(arr, plan) {
  const source = Array.isArray(arr) ? arr : [];
  return plan.map((row, r) => {
    const src = Array.isArray(source[r]) ? source[r] : [];
    return Array.from({ length: row.slots }, (_, s) => {
      const v = src[s];
      return v === null || v === undefined ? '' : String(v);
    });
  });
}

/**
 * IPSC: Papier- und Stahlziele getrennt anpassen, damit Stahl-Treffer beim Ändern
 * der Papierziel-Anzahl nicht verrutschen. Liefert neue Zeilen und Anzahl verlorener Treffer.
 */
export function reshapeIpscRows(rows, oldFormat, newFormat) {
  const src = Array.isArray(rows) ? rows : [];
  const paper = src.slice(0, oldFormat.paperTargets);
  const steel = src.slice(oldFormat.paperTargets, oldFormat.paperTargets + oldFormat.steelTargets);
  const newPaper = normalizeRounds(paper, newFormat.paperTargets, newFormat.hitsPerPaper);
  const newSteel = normalizeRounds(steel, newFormat.steelTargets, 1);
  const lost = countHitsOutside(paper, newFormat.paperTargets, newFormat.hitsPerPaper) + countHitsOutside(steel, newFormat.steelTargets, 1);
  return { rows: [...newPaper, ...newSteel], lost };
}

// Zeit in Sekunden ("18,53" oder 18.53) -> Zahl mit 2 Nachkommastellen, sonst ''
export function normalizeIpscTime(value) {
  const str = String(value === null || value === undefined ? '' : value).trim().replace(',', '.');
  if (!str) return '';
  const n = Number(str);
  if (!Number.isFinite(n) || n <= 0 || n > MAX_IPSC_TIME) return '';
  return Math.round(n * 100) / 100;
}

// Schusszahl von Hand: '' oder ganze Zahl 0 … 99999
export function normalizeShotCount(value) {
  if (value === null || value === undefined || String(value).trim() === '') return '';
  const n = Number(String(value).trim());
  return Number.isInteger(n) && n >= 0 && n <= MAX_SHOT_COUNT ? n : '';
}

// Abgegebene Schüsse: erfasste Treffer bzw. von Hand eingetragene Schusszahl (Weiterbildung, Siegerehrung, ohne Ablauf)
export function getShotsFired(state, totalShots) {
  const type = getSessionTypeConfig(state);
  if (type.shooting) return totalShots;
  return type.shotCount ? Number(normalizeShotCount(state.shotCount)) || 0 : 0;
}

// Schüsse für Summen (Nachweis, Startseite): ohne Siegerehrung – deren Schusszahl ist die
// Gesamtzahl des Cups, die Runden sind schon als Bewerbe erfasst (sonst doppelt gezählt)
export function getCountedShots(state, totalShots) {
  return getSessionTypeConfig(state).counted ? getShotsFired(state, totalShots) : 0;
}

// Ringwerte über dem Höchstwert der Scheibe entfallen (z. B. nach Wechsel auf eine Scheibe mit kleinerem Höchstwert)
function dropAboveRingMax(rows, target) {
  if (!target) return rows;
  return rows.map(row => row.map(t => (/^\d+$/.test(t) && Number(t) > target.ringMax ? '' : t)));
}

// Bringt eine Aktivität (Entwurf, gespeicherter Eintrag oder Import) in das gültige Format.
export function cloneSessionToEditor(src = {}) {
  const scoringMode = normalizeScoringMode(src.scoringMode);
  const format = resolveFormat({ ...src, scoringMode });
  const sessionType = normalizeSessionType(src.sessionType);
  const targetType = TARGET_TYPES.includes(src.targetType) ? src.targetType : defaultTargetType(scoringMode);
  // Scheibe (Kopie aus den Stammdaten, über den Wertungsmodus gewählt): gibt bei Ringwertung Höchstwert,
  // Innenzehner/Mitte und die Maße für das Trefferbild vor
  const target = scoringMode === 'rings' ? resolveSessionTarget(src, targetType) : null;
  const ringMax = target ? target.ringMax : getRingMax(src);
  const out = {
    id: src.id ? text(src.id, 100) : null,
    createdAt: src.createdAt ? text(src.createdAt, 40) : null,
    updatedAt: src.updatedAt ? text(src.updatedAt, 40) : null,
    sessionType,
    date: isoDate(src.date) || getTodayIso(),
    ...normalizeCompetitionFields(src),
    // Waffe & Munition (aus den Stammdaten). Verknüpfung über die ID; der Name ist eine Kopie,
    // die beim Laden aus den Stammdaten aktualisiert wird (bleibt erhalten, wenn der Datensatz gelöscht ist).
    weaponId: text(src.weaponId, 80),
    weaponName: text(src.weaponName, 120),
    weaponCaliber: text(src.weaponCaliber, 40), // gewähltes Kaliber (Waffe mit mehreren Kalibern)
    weaponIcon: WEAPON_ICONS.includes(src.weaponIcon) ? src.weaponIcon : 'pistol',
    ammoId: text(src.ammoId, 80),
    ammo: text(src.ammo),
    // Wertung (aus dem Wertungsmodus) & Ablauf
    scoringProfileId: typeof src.scoringProfileId === 'string' ? text(src.scoringProfileId, 80) : '',
    scoringMode,
    ipscFactor: src.ipscFactor === 'major' ? 'major' : 'minor',
    targetType,
    target,
    targetFace: target && targetType === 'target' ? iconFaceForTarget(target) : '', // Symbol der Zielscheibe ('' bei Wild/IPSC)
    sortRoundHitsDesc: src.sortRoundHitsDesc !== undefined ? Boolean(src.sortRoundHitsDesc) : true,
    showXCount: src.showXCount !== undefined ? Boolean(src.showXCount) : scoringMode === 'rings',
    distance: scoringMode === 'ipsc' ? '' : text(src.distance, 40), // bei IPSC ohne Bedeutung
    // Ablauf festgelegt (Häkchen bei Training/Bewerb); ohne: keine Treffer, Schusszahl von Hand
    withFormat: !(src.withFormat === false && canDefineFormat({ sessionType })),
    ...format,
    ringMax,
    // IPSC: Zeit, No-Shoot-Treffer, Verfahrensfehler (für Strafen & Hit Factor)
    ipscTime: scoringMode === 'ipsc' ? normalizeIpscTime(src.ipscTime) : '',
    ipscNoShoots: scoringMode === 'ipsc' ? clampInt(src.ipscNoShoots, 0, MAX_IPSC_PENALTY_COUNT, 0) : 0,
    ipscProcedurals: scoringMode === 'ipsc' ? clampInt(src.ipscProcedurals, 0, MAX_IPSC_PENALTY_COUNT, 0) : 0,
    rounds: dropAboveRingMax(normalizeRows(src.rounds, getTargetPlan({ ...format, scoringMode })), target),
    // Schießstand (aus den Stammdaten, Verknüpfung über die ID)
    rangeId: text(src.rangeId, 80),
    location: text(src.location),
    // Schusszahl von Hand (Weiterbildung, Training/Bewerb ohne Ablauf): '' oder 0 … 99999
    shotCount: normalizeShotCount(src.shotCount),
    // Sensor-Daten (DryFire, Training): '' | 'mantisx' und Durchgänge [{ drill, shots, score, time, timeKind }]
    // (bis PR #69 hießen die Felder dryfireSensor/dryfireRuns)
    sensor: normalizeSensor(src.sensor !== undefined ? src.sensor : src.dryfireSensor),
    sensorRuns: normalizeSensorRuns(src.sensorRuns !== undefined ? src.sensorRuns : src.dryfireRuns)
  };
  const mantisIds = getMantisIds(out.sensorRuns);
  stripUnusedFields(out);
  // Entfernte MantisX-Durchgänge (von Hand gelöscht oder durch Wechsel auf eine Art ohne Sensor-Daten):
  // IDs bleiben gemerkt, damit der CSV-Import sie nicht erneut anlegt
  const kept = new Set(getMantisIds(out.sensorRuns));
  const skipped = normalizeMantisIdList([...(Array.isArray(src.mantisSkipped) ? src.mantisSkipped : []), ...mantisIds])
    .filter(id => !kept.has(id));
  if (skipped.length) out.mantisSkipped = skipped;
  // Trefferbild: Lage je Treffer in mm [{ r, s, x, y }] (nur Ringwertung mit Präzisions-/Duellscheibe)
  // und das Kaliber für die Linienberührung (mm, '' = aus Waffe/Munition)
  out.shotPlots = getPlotFace(out) ? normalizeShotPlots(src.shotPlots, out.rounds) : [];
  out.plotCaliberMm = out.shotPlots.length && src.plotCaliberMm ? normalizeCaliberMm(src.plotCaliberMm) : '';
  return out;
}

/**
 * DryFire, Weiterbildung, Siegerehrung: ohne Schussdaten (Treffer, Munition, Distanz, IPSC-Zeit/Strafen);
 * Training/Bewerb ohne Ablauf: ohne Treffer und IPSC-Zeit/Strafen, Munition und Distanz bleiben.
 * Schusszahl von Hand nur bei Weiterbildung, Siegerehrung und ohne Ablauf; Gesamtergebnis nur bei der Siegerehrung und beim Bewerb ohne Ablauf (Höchstwert nur ohne IPSC);
 * Hit Factor von Hand nur beim IPSC-Bewerb mit Ablauf. Wertungsmodus und Ablauf bleiben
 * als Einstellung erhalten (Siegerehrung: Punkte oder Hit Factor; Wechsel zurück zu Training).
 * Sensor-Daten nur bei DryFire und Training (Durchgänge nur mit gewähltem Sensor).
 */
function stripUnusedFields(state) {
  const type = getSessionTypeConfig(state);
  if (!type.sensor) state.sensor = '';
  if (!state.sensor) state.sensorRuns = [];
  if (!type.result) state.awardResult = '';
  if (!type.result || state.scoringMode === 'ipsc') state.awardMax = '';
  if (!type.shooting || state.sessionType !== 'competition' || state.scoringMode !== 'ipsc') state.manualHitFactor = '';
  if (!type.shotCount) state.shotCount = '';
  if (type.shooting) return state;
  state.rounds = state.rounds.map(row => row.map(() => ''));
  Object.assign(state, { ipscTime: '', ipscNoShoots: 0, ipscProcedurals: 0 });
  if (!type.live) Object.assign(state, { ammoId: '', ammo: '' });
  if (!type.distance) state.distance = ''; // Siegerehrung behält die Distanz
  if (!type.weapon) Object.assign(state, { weaponId: '', weaponName: '', weaponCaliber: '' });
  return state;
}

// Anzeige der Waffe: "CZ Shadow 2 · .22lr" (ohne Kaliber nur der Name)
export function getWeaponLabel(state) {
  const name = String((state && state.weaponName) || '').trim();
  const caliber = String((state && state.weaponCaliber) || '').trim();
  return name && caliber ? `${name} · ${caliber}` : name;
}

// Neue, leere Aktivität (optional mit Vorgaben aus "base")
export function createNewEditorState(base = {}) {
  return cloneSessionToEditor({ ...base, id: null, createdAt: null, updatedAt: null });
}

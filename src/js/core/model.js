// Datenmodell eines Trainings: IDs, leere Serien, Editor-Zustand, Normalisierung.
import {
  DEFAULT_IPSC_HITS_PER_PAPER, DEFAULT_IPSC_PAPER_TARGETS, DEFAULT_IPSC_STEEL_TARGETS, DEFAULT_ROUNDS_COUNT,
  DEFAULT_SHOTS_PER_ROUND, MAX_IPSC_HITS_PER_PAPER, MAX_IPSC_PAPER_TARGETS, MAX_IPSC_STEEL_TARGETS, MAX_ROUNDS,
  MAX_IPSC_PENALTY_COUNT, MAX_IPSC_TIME, MAX_SHOTS_PER_LINE, MAX_SHOTS_PER_ROUND, MAX_SHOT_COUNT, MIN_ROUNDS, MIN_SHOTS_PER_ROUND
} from './constants.js';
import { normalizeCompetitionFields } from './competition.js';
import { getFeeling } from './feeling.js';
import { isIsoDate, toIsoDate } from './format.js';
import { getMantisIds, isLaserEntry, normalizeMantisIdList, normalizeSensorRuns, normalizeSensor } from './sensor.js';
import { getRingMax, normalizeScoringMode } from './scoring.js';
import { clampInt, parseDecimal } from './util.js';
import { iconFaceForTarget } from './targets.js';
import { resolveSessionScoring } from './scoringSplit.js';
import { getPlotFace, normalizeCaliberMm, normalizeShotPlots } from './shotPlot.js';
import { canDefineFormat, getSessionTypeConfig, normalizeSessionType } from './sessionType.js';

/** Heutiges Datum (lokal) als „JJJJ-MM-TT“. */
export const getTodayIso = () => toIsoDate(new Date());

export function createEmptyRounds(roundsCount = DEFAULT_ROUNDS_COUNT, shotsPerRound = DEFAULT_SHOTS_PER_ROUND) {
  return Array.from({ length: roundsCount }, () => Array(shotsPerRound).fill(''));
}

// Eine Zeile des Rasters auf `length` Felder bringen: Treffer als Text, fehlende Felder leer
function normalizeRow(row, length) {
  const src = Array.isArray(row) ? row : [];
  return Array.from({ length }, (_, s) => (src[s] === null || src[s] === undefined ? '' : String(src[s])));
}

// Bringt Serien auf die gewünschte Größe: vorhandene Treffer bleiben erhalten,
// fehlende Felder werden leer ergänzt, überzählige abgeschnitten.
export function normalizeRounds(arr, roundsCount = DEFAULT_ROUNDS_COUNT, shotsPerRound = DEFAULT_SHOTS_PER_ROUND) {
  const source = Array.isArray(arr) ? arr : [];
  return Array.from({ length: roundsCount }, (_, r) => normalizeRow(source[r], shotsPerRound));
}

// Anzahl eingetragener Treffer
export function countHits(rounds) {
  return (rounds || []).reduce((acc, row) => acc + row.filter(Boolean).length, 0);
}

/** Spalten des Treffer-Rasters: höchstens 10 Schuss je Zeile, darüber gleichmäßig auf zwei oder drei Zeilen verteilt (längste Runde zählt) */
export function getSlotColumns(rounds) {
  const maxSlots = (rounds || []).reduce((m, row) => Math.max(m, row.length), 1);
  return Math.ceil(maxSlots / Math.ceil(maxSlots / MAX_SHOTS_PER_LINE));
}

// Alle Treffer leeren, Größe des Rasters bleibt
export function clearRows(rows) {
  return (rows || []).map(row => row.map(() => ''));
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

/**
 * Ablauf eines Eintrags je Wertung:
 * - Ringe/Punkte: Runden (1–20) × Schuss je Runde (1–30)
 * - IPSC: Papierziele (0–30, je 1–3 Treffer) + Stahlziele (0–20, je 1 Treffer), mindestens 1 Ziel
 * - Fallscheiben: Runden (1–20) × Fallscheiben je Runde (1–30), je Scheibe Treffer oder Fehler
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
  return plan.map((row, r) => normalizeRow(source[r], row.slots));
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
  const n = parseDecimal(value);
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

// Ringwerte über dem Höchstwert entfallen (z. B. nach Wechsel auf einen Wertungsmodus mit kleinerem Höchstwert)
const dropAboveRingMax = (rows, ringMax) => rows.map(row => row.map(t => (/^\d+$/.test(t) && Number(t) > ringMax ? '' : t)));

// Bringt einen Eintrag (Entwurf, gespeicherter Eintrag oder Import) in das gültige Format.
export function cloneSessionToEditor(src = {}) {
  const scoringMode = normalizeScoringMode(src.scoringMode);
  const format = resolveFormat({ ...src, scoringMode });
  const sessionType = normalizeSessionType(src.sessionType);
  const targetType = TARGET_TYPES.includes(src.targetType) ? src.targetType : defaultTargetType(scoringMode);
  // Ringwertung: Scheibe (Kopie der Maße aus den Stammdaten, null = ohne Scheibe) und Punkte (Innenzone, Höchstwert) –
  // beides kommt über den Wertungsmodus
  const rings = scoringMode === 'rings';
  const { target, innerScoring, ringMax } = rings ? resolveSessionScoring(src, targetType) : { target: null, innerScoring: '', ringMax: getRingMax(src) };
  const out = {
    id: src.id ? text(src.id, 100) : null,
    createdAt: src.createdAt ? text(src.createdAt, 40) : null,
    updatedAt: src.updatedAt ? text(src.updatedAt, 40) : null,
    sessionType,
    date: isIsoDate(src.date) ? src.date : getTodayIso(),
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
    innerScoring, // 'x' | 'plus' ('' bei IPSC und Fallscheiben)
    targetFace: rings && targetType === 'target' ? iconFaceForTarget(target) : '', // Symbol der Zielscheibe ('' bei Wild/IPSC)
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
    rounds: rings ? dropAboveRingMax(normalizeRows(src.rounds, getTargetPlan({ ...format, scoringMode })), ringMax)
      : normalizeRows(src.rounds, getTargetPlan({ ...format, scoringMode })),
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
  // Gefühl (1–5): nur mit Angabe und nur bei Arten mit Gefühl
  const feeling = getFeeling({ ...src, sessionType });
  if (feeling) out.feeling = feeling;
  // Trefferbild: Lage je Treffer in mm [{ r, s, x, y }] (nur Ringwertung mit Scheibe)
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
  state.rounds = clearRows(state.rounds);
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

// Neuer, leerer Eintrag (optional mit Vorgaben aus "base")
// Einstellungen eines Eintrags, die „Neuer Eintrag“, „Als Vorlage“ und der Treffer-Link übernehmen (ohne Treffer, Datum, Ergebnis)
const TEMPLATE_FIELDS = [
  'sessionType', 'competitionName', 'weaponId', 'weaponName', 'weaponCaliber', 'weaponIcon', 'ammoId', 'ammo',
  'scoringProfileId', 'scoringMode', 'ipscFactor', 'targetType', 'targetFace', 'target', 'innerScoring', 'sortRoundHitsDesc', 'showXCount',
  'distance', 'withFormat', 'sensor', 'roundsCount', 'shotsPerRound', 'ringMax', 'paperTargets', 'hitsPerPaper', 'steelTargets', 'rangeId', 'location'
];

/**
 * Einstellungen eines Eintrags als Vorlage für einen neuen. sensor: false = MantisX ist aus → nicht übernehmen;
 * ebenso bei Laser-Academy-Einträgen (Durchgänge nur aus dem Import, der neue Eintrag hätte leere MantisX-Daten).
 */
export function pickTemplateFields(source, { sensor = true } = {}) {
  const picked = Object.fromEntries(TEMPLATE_FIELDS.map(k => [k, source[k]]));
  if (!sensor || isLaserEntry(source)) picked.sensor = '';
  return picked;
}

export function createNewEditorState(base = {}) {
  return cloneSessionToEditor({ ...base, id: null, createdAt: null, updatedAt: null });
}

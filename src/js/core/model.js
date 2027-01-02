// Datenmodell eines Trainings: IDs, leere Serien, Editor-Zustand, Normalisierung.
import { DEFAULT_ROUNDS_COUNT, DEFAULT_SHOTS_PER_ROUND } from './constants.js';
import { normalizeCompetitionFields } from './competition.js';
import { normalizeAppointmentLink } from './appointmentLink.js';
import { getFeeling } from './feeling.js';
import { isIsoDate, toIsoDate } from './format.js';
import { clearRows, getTargetPlan, normalizeRows, normalizeShotCount, resolveFormat } from './rounds.js';
import { getStance } from './position.js';
import { getMantisIds, isLaserEntry, normalizeMantisIdList, normalizeSensorRuns, normalizeSensor } from './sensor.js';
import { getRingMax, normalizeScoringMode } from './scoring.js';
import { gridTargetOrDefault, iconFaceForTarget } from './targets.js';
import { resolveSessionScoring } from './scoringSplit.js';
import { getPlotFace, normalizeCaliberMm, normalizeShotPlots, syncGroupRounds } from './shotPlot.js';
import { canDefineFormat, getSessionTypeConfig, normalizeSessionType } from './sessionType.js';
import { copyStages, getDuration, normalizeStages, usesStages } from './stages.js';

export {
  clearRows, countHits, countHitsOutside, createEmptyRounds, getSlotColumns, getTargetPlan, normalizeIpscTime, normalizeRounds, normalizeRows,
  normalizeShotCount, reshapeIpscRows, resolveFormat
} from './rounds.js';

/** Heutiges Datum (lokal) als „JJJJ-MM-TT“. */
export const getTodayIso = () => toIsoDate(new Date());

const WEAPON_ICONS = ['pistol', 'ar', 'precision'];
const TARGET_TYPES = ['target', 'wild', 'ipsc', 'plate'];
// Zielscheiben-Icon, wenn keines gespeichert ist
export const defaultTargetType = (mode) => ({ ipsc: 'ipsc', plates: 'plate' }[mode] || 'target');
const text = (v, max = 200) => (v === null || v === undefined ? '' : String(v)).slice(0, max);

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

/**
 * IPSC: Ziele, Zeit, Strafen und Treffer stehen je Stage in `stages` (core/stages.js); die Felder für einen einzelnen
 * Ablauf bleiben auf festen Werten, damit es nur eine Quelle gibt. Zeit und Strafen gab es bis Datenformat 13 in jedem
 * Eintrag; sie bleiben leer stehen, damit sich andere Einträge durch die Umstellung nicht ändern.
 */
const UNUSED_IPSC_FIELDS = { ipscTime: '', ipscNoShoots: 0, ipscProcedurals: 0 };
const IPSC_FLAT_FIELDS = { roundsCount: DEFAULT_ROUNDS_COUNT, shotsPerRound: DEFAULT_SHOTS_PER_ROUND, paperTargets: 0, hitsPerPaper: 0, steelTargets: 0 };

// Ringwerte über dem Höchstwert entfallen (z. B. nach Wechsel auf einen Wertungsmodus mit kleinerem Höchstwert)
const dropAboveRingMax = (rows, ringMax) => rows.map(row => row.map(t => (/^\d+$/.test(t) && Number(t) > ringMax ? '' : t)));

// Bringt einen Eintrag (Entwurf, gespeicherter Eintrag oder Import) in das gültige Format.
export function cloneSessionToEditor(src = {}) {
  const scoringMode = normalizeScoringMode(src.scoringMode);
  const ipsc = scoringMode === 'ipsc';
  const format = ipsc ? { ...IPSC_FLAT_FIELDS } : resolveFormat({ ...src, scoringMode });
  const sessionType = normalizeSessionType(src.sessionType);
  const targetType = TARGET_TYPES.includes(src.targetType) ? src.targetType : defaultTargetType(scoringMode);
  // Ringwertung: Scheibe (Kopie der Maße aus den Stammdaten, null = ohne Scheibe) und Punkte (Innenzone, Höchstwert) –
  // beides kommt über den Wertungsmodus. Streuung: nur die Rasterscheibe
  const rings = scoringMode === 'rings';
  const group = scoringMode === 'group';
  const { target, innerScoring, ringMax } = rings ? resolveSessionScoring(src, targetType)
    : { target: group ? gridTargetOrDefault(src.target) : null, innerScoring: '', ringMax: getRingMax(src) };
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
    innerScoring, // 'x' | 'plus' ('' bei IPSC, Fallscheiben und Streuung)
    targetFace: (rings || group) && targetType === 'target' ? iconFaceForTarget(target) : '', // Symbol der Zielscheibe ('' bei Wild/IPSC)
    sortRoundHitsDesc: src.sortRoundHitsDesc !== undefined ? Boolean(src.sortRoundHitsDesc) : true,
    showXCount: src.showXCount !== undefined ? Boolean(src.showXCount) : scoringMode === 'rings',
    distance: ipsc ? '' : text(src.distance, 40), // bei IPSC ohne Bedeutung
    // Ablauf festgelegt (Häkchen bei Training/Bewerb, nicht bei IPSC); ohne: keine Treffer, Schusszahl von Hand
    withFormat: !(src.withFormat === false && !ipsc && canDefineFormat({ sessionType })),
    ...format,
    ringMax,
    ...UNUSED_IPSC_FIELDS,
    // Stages bzw. Durchgänge (IPSC bei Training und Bewerb) – das Feld fehlt bei allen anderen Einträgen
    ...(usesStages({ sessionType, scoringMode }) ? { stages: normalizeStages({ ...src, scoringMode, sessionType }) } : {}),
    rounds: ipsc ? [] : rings ? dropAboveRingMax(normalizeRows(src.rounds, getTargetPlan({ ...format, scoringMode })), ringMax)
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
  // Körperhaltung, Auflage, bewegtes Ziel: nur mit Angabe und nur bei Langwaffen (nicht IPSC)
  Object.assign(out, getStance({ ...src, ...out }));
  // Termin, aus dem der Eintrag gestartet wurde: nur mit Angabe
  const appointment = normalizeAppointmentLink(src.appointment);
  if (appointment) out.appointment = appointment;
  // Dauer in Minuten: nur IPSC mit Stages und nur mit Angabe
  const duration = getDuration({ ...src, scoringMode, sessionType });
  if (duration !== null) out.duration = duration;
  // Trefferbild: Lage je Treffer in mm [{ r, s, x, y, ok? }] (ok: Grenzfall bestätigt; nur Ringwertung mit Scheibe und Streuung)
  // und das Kaliber für die Linienberührung (mm, '' = aus Waffe/Munition)
  out.shotPlots = getPlotFace(out) ? normalizeShotPlots(src.shotPlots, out.rounds) : [];
  if (group) out.rounds = syncGroupRounds(out.rounds, out.shotPlots);
  out.plotCaliberMm = out.shotPlots.length && src.plotCaliberMm ? normalizeCaliberMm(src.plotCaliberMm) : '';
  return out;
}

/** Eintrag nach einer Änderung neu prüfen (verändert state): Felder, die es dann nicht mehr gibt (z. B. Stages nach dem Wechsel der Wertung), fallen weg. */
export function renormalizeState(state, changes = {}) {
  const next = cloneSessionToEditor({ ...state, ...changes });
  Object.keys(state).filter(k => !(k in next)).forEach(k => { delete state[k]; });
  return Object.assign(state, next);
}

/**
 * DryFire, Weiterbildung, Siegerehrung: ohne Schussdaten (Treffer, Munition, Distanz);
 * Training/Bewerb ohne Ablauf: ohne Treffer, Munition und Distanz bleiben.
 * Schusszahl von Hand nur bei Weiterbildung, Siegerehrung und ohne Ablauf; Gesamtergebnis nur bei der Siegerehrung und beim Bewerb ohne Ablauf (Höchstwert nur bei Punkten);
 * Hit Factor von Hand und Match-Prozent nur beim IPSC-Bewerb. Wertungsmodus und Ablauf bleiben
 * als Einstellung erhalten (Siegerehrung: Punkte oder Hit Factor; Wechsel zurück zu Training).
 * Sensor-Daten nur bei DryFire und Training (Durchgänge nur mit gewähltem Sensor).
 */
function stripUnusedFields(state) {
  const type = getSessionTypeConfig(state);
  if (!type.sensor) state.sensor = '';
  if (!state.sensor) state.sensorRuns = [];
  if (!type.result) state.awardResult = '';
  if (!type.result || state.scoringMode === 'ipsc' || state.scoringMode === 'group') state.awardMax = '';
  if (!type.shooting || state.sessionType !== 'competition' || state.scoringMode !== 'ipsc') state.manualHitFactor = '';
  if (!type.shotCount) state.shotCount = '';
  if (type.shooting) return state;
  state.rounds = clearRows(state.rounds);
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

// Einstellungen eines Eintrags, die „Neuer Eintrag“, „Als Vorlage“ und der Treffer-Link übernehmen (ohne Treffer, Datum, Ergebnis)
const TEMPLATE_FIELDS = [
  'sessionType', 'competitionName', 'weaponId', 'weaponName', 'weaponCaliber', 'weaponIcon', 'ammoId', 'ammo',
  'scoringProfileId', 'scoringMode', 'ipscFactor', 'targetType', 'targetFace', 'target', 'innerScoring', 'sortRoundHitsDesc', 'showXCount',
  'distance', 'withFormat', 'sensor', 'roundsCount', 'shotsPerRound', 'ringMax', 'rangeId', 'location'
];

/**
 * Einstellungen eines Eintrags als Vorlage für einen neuen. sensor: false = MantisX ist aus → nicht übernehmen;
 * ebenso bei Laser-Academy-Einträgen (Durchgänge nur aus dem Import, der neue Eintrag hätte leere MantisX-Daten).
 * IPSC: Stages mit Namen und Zielen; allStages: false („Neuer Eintrag“) = Ziele nur, wenn es genau eine gibt, sonst eine leere Stage.
 */
export function pickTemplateFields(source, { sensor = true, allStages = true } = {}) {
  const picked = Object.fromEntries(TEMPLATE_FIELDS.map(k => [k, source[k]]));
  Object.assign(picked, getStance(source));
  if (usesStages(source)) picked.stages = copyStages(source, { all: allStages });
  if (!sensor || isLaserEntry(source)) picked.sensor = '';
  return picked;
}

// Neuer, leerer Eintrag (optional mit Vorgaben aus "base")
export function createNewEditorState(base = {}) {
  return cloneSessionToEditor({ ...base, id: null, createdAt: null, updatedAt: null });
}

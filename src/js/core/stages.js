// Stages (Bewerb) bzw. Durchgänge (Training) eines IPSC-Eintrags: ein Eintrag je Match oder Training, darin eine Liste
// (Nutzer 2026-12-28). Je Stage genügen Schüsse und Zeit; Ziele, Treffer und Strafen sind freiwillig. Reine Funktionen.
import {
  DEFAULT_IPSC_PAPER_TARGETS, IPSC_NOT_SCORED, MAX_DURATION, MAX_IPSC_PENALTY_COUNT, MAX_STAGES, STAGE_NAME_MAX
} from './constants.js';
import {
  countHits, getTargetPlan, normalizeAwardResult, normalizeIpscTime, normalizeRows, normalizeShotCount, reshapeIpscRows, resolveFormat
} from './rounds.js';
import { canDefineFormat, getSessionType } from './sessionType.js';
import { clampInt, parseDecimal } from './util.js';

/** Hat der Eintrag Stages bzw. Durchgänge? Training und Bewerb mit IPSC-Wertung. */
export const usesStages = (state) => Boolean(state) && state.scoringMode === 'ipsc' && canDefineFormat(state);

/** Bezeichnung: Bewerb „Stage/Stages“, Training „Durchgang/Durchgänge“; added/removed/first … für ganze Sätze mit richtigem Artikel. */
export function stageWords(state) {
  return getSessionType(state) === 'competition'
    ? { one: 'Stage', many: 'Stages', the: 'die Stage', this: 'diese Stage' }
    : { one: 'Durchgang', many: 'Durchgänge', the: 'den Durchgang', this: 'diesen Durchgang' };
}

/** „3 Stages“, „1 Durchgang“ */
export const countStages = (state, n = getStages(state).length) => `${n} ${n === 1 ? stageWords(state).one : stageWords(state).many}`;

/** Name der Stage, sonst „Stage 2“ bzw. „Durchgang 2“ */
export const stageLabel = (state, stage, index) => stage.name || `${stageWords(state).one} ${index + 1}`;

/** Dauer in ganzen Minuten (1 … 1440), alles andere null */
export function normalizeDuration(value) {
  const n = Math.round(parseDecimal(value));
  return n >= 1 && n <= MAX_DURATION ? n : null;
}

/** Dauer des ganzen Trainings oder Matches in Minuten (von Hand oder von der Uhr), null ohne Angabe oder ohne Stages. Ohne Angabe fehlt das Feld im Eintrag. */
export const getDuration = (state) => (usesStages(state) ? normalizeDuration(state.duration) : null);

/** „42 min“ bzw. '' */
export const formatDuration = (minutes) => (minutes === null ? '' : `${minutes} min`);

/** Schießhand einer Stage (Feld `hand`, freiwillig; ohne Angabe fehlt es): [{ id, label, short }] */
export const HANDS = [
  { id: 'both', label: 'Beidhändig', short: 'BH' },
  { id: 'strong', label: 'Strong Hand', short: 'SH' },
  { id: 'weak', label: 'Weak Hand', short: 'WH' },
  { id: 'mixed', label: 'Gemischt', short: 'Gem.' }
];

/** „Weak Hand“, short: „WH“; ohne oder mit unbekannter Angabe '' */
export const handLabel = (stage, { short = false } = {}) => HANDS.find(h => h.id === stage.hand)?.[short ? 'short' : 'label'] || '';

const targetsOf = (stage) => resolveFormat({ ...stage, scoringMode: 'ipsc' });

/**
 * Eine Stage im gültigen Format: name; shots ('' = aus den Zielen); time (s, '' = keine); Ziele mit Trefferraster rounds;
 * noShoots, procedurals (Strafen); hitFactor ('' = berechnet, sonst von Hand, geht der Berechnung vor); hand (Schießhand, fehlt ohne Angabe).
 */
export function normalizeStage(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const { paperTargets, hitsPerPaper, steelTargets } = targetsOf(src);
  return {
    name: String(src.name || '').slice(0, STAGE_NAME_MAX),
    shots: normalizeShotCount(src.shots),
    time: normalizeIpscTime(src.time),
    paperTargets, hitsPerPaper, steelTargets,
    rounds: normalizeRows(src.rounds, getTargetPlan({ scoringMode: 'ipsc', paperTargets, hitsPerPaper, steelTargets })),
    noShoots: clampInt(src.noShoots, 0, MAX_IPSC_PENALTY_COUNT, 0),
    procedurals: clampInt(src.procedurals, 0, MAX_IPSC_PENALTY_COUNT, 0),
    hitFactor: normalizeAwardResult(src.hitFactor, { hitFactor: true }),
    ...(handLabel(src) ? { hand: src.hand } : {})
  };
}

/**
 * Eintrag im Format bis 13 (eine Zeit, ein Satz Ziele): seine Werte bleiben als eine Stage erhalten.
 * Ohne Ablauf: Zeile „Gesamt“ mit der Schusszahl. Gespeicherte Einträge zählten nur eingetragene Treffer – weicht das von den
 * Zielen ab, steht die Zahl fest in der Stage, damit Summen und Nachweis gleich bleiben.
 */
function stageFromOldFormat(src) {
  if (src.withFormat === false) {
    const shots = normalizeShotCount(src.shotCount);
    return normalizeStage({ name: shots === '' ? '' : 'Gesamt', shots });
  }
  const hits = countHits(Array.isArray(src.rounds) ? src.rounds.filter(Array.isArray) : []);
  const known = src.paperTargets !== undefined || src.steelTargets !== undefined;
  const stage = normalizeStage({
    time: src.ipscTime, rounds: src.rounds, noShoots: src.ipscNoShoots, procedurals: src.ipscProcedurals,
    hitsPerPaper: src.hitsPerPaper || undefined, steelTargets: src.steelTargets, // 0: Eintrag hatte keine Ziele (z. B. Siegerehrung)
    paperTargets: known ? src.paperTargets : (hits ? DEFAULT_IPSC_PAPER_TARGETS : 0)
  });
  const fired = countScoredHits(stage);
  return src.id && fired !== getPlannedShots(stage) ? { ...stage, shots: fired } : stage;
}

/** Stages eines Eintrags, mindestens eine – auch aus Einträgen, Backups und Links im älteren Format. Liefert vorhandene Objekte selbst (keine Kopie). */
export function getStages(state) {
  if (Array.isArray(state.stages) && state.stages.length) return state.stages;
  return [stageFromOldFormat(state)];
}

export const normalizeStages = (src) => getStages(src).slice(0, MAX_STAGES).map(normalizeStage);

/** Schüsse laut Zielen: ein Schuss je Feld, ohne N/A */
export function getPlannedShots(stage) {
  const { paperTargets, hitsPerPaper, steelTargets } = targetsOf(stage);
  const skipped = (stage.rounds || []).reduce((acc, row) => acc + row.filter(t => t === IPSC_NOT_SCORED).length, 0);
  return paperTargets * hitsPerPaper + steelTargets - skipped;
}

/** Abgegebene Schüsse der Stage: eingetragene Zahl (von Hand, später Uhr), sonst laut Zielen */
export const getStageShots = (stage) => (stage.shots === '' || stage.shots === undefined ? getPlannedShots(stage) : stage.shots);

// Gewertete Treffer (A/C/D/M/S) ohne N/A
const countScoredHits = (stage) => (stage.rounds || []).reduce((acc, row) => acc + row.filter(t => t && t !== IPSC_NOT_SCORED).length, 0);

/** Ziele festgelegt? */
export const hasTargets = (stage) => Number(stage.paperTargets) + Number(stage.steelTargets) > 0;

/** Schusszahl bekannt: eingetragen oder aus den Zielen */
export const isShotCountKnown = (stage) => stage.shots !== '' || hasTargets(stage);

/** Ergebnis eingetragen (Schüsse, Zeit, Treffer, Strafen oder Hit Factor von Hand)? Name, Ziele und Schießhand zählen nicht. */
export const stageHasData = (stage) => stage.shots !== '' || stage.time !== '' || stage.hitFactor !== ''
  || stage.noShoots > 0 || stage.procedurals > 0 || countHits(stage.rounds) > 0;

/** Anzahl Stages mit Ergebnis (gehen verloren, wenn Art oder Wertung wechselt) */
export const countFilledStages = (state) => (usesStages(state) ? getStages(state).filter(stageHasData).length : 0);

/** Leere Stage mit Name, Zielen und Schießhand der Vorlage, ohne Ergebnis („Letzte wiederholen“, „Als Vorlage“); targetsOnly: nur die Ziele („Neuer Eintrag“, Karten) */
export function copyStageSetup(stage, { targetsOnly = false } = {}) {
  const { name, paperTargets, hitsPerPaper, steelTargets, hand } = stage;
  const targets = { paperTargets, hitsPerPaper, steelTargets };
  return normalizeStage(targetsOnly ? targets : { ...targets, name, hand });
}

/**
 * Stages eines Eintrags ohne Ergebnis für einen neuen. all: alle mit Namen und Schießhand („Als Vorlage“); sonst die Ziele nur, wenn es genau
 * eine gibt, und eine leere Stage nach einem Match mit mehreren – ihre Ziele zählten sonst gleich als Schüsse.
 */
export function copyStages(source, { all = false } = {}) {
  const stages = getStages(source);
  if (all) return stages.map(stage => copyStageSetup(stage));
  return [copyStageSetup(stages.length === 1 ? stages[0] : {}, { targetsOnly: true })];
}

/** Stage mit anderen Zielen (changes: paperTargets, hitsPerPaper, steelTargets; Leeres bleibt). Liefert { stage, lost } – lost = entfallende Treffer. */
export function changeStageTargets(stage, changes) {
  const num = (value, fallback) => (value !== undefined && String(value).trim() !== '' && Number.isFinite(Number(value)) ? value : fallback);
  const old = targetsOf(stage);
  const next = targetsOf(Object.fromEntries(['paperTargets', 'hitsPerPaper', 'steelTargets'].map(k => [k, num(changes[k], old[k])])));
  const { rows, lost } = reshapeIpscRows(stage.rounds, old, next);
  const { paperTargets, hitsPerPaper, steelTargets } = next;
  return { stage: { ...stage, paperTargets, hitsPerPaper, steelTargets, rounds: rows }, lost };
}

/**
 * Eine Stage in der Form eines einzelnen Eintrags – für Raster, Tastenfeld und Wertung, die nur eine kennen.
 * rounds ist dasselbe Objekt wie in der Stage: Treffer landen direkt darin.
 */
export function stageView(state, stage) {
  return { ...state, stages: [stage], ...targetsOf(stage), rounds: stage.rounds };
}

// Treffer-Raster und Zahlenfelder eines Eintrags: Ablauf je Wertung, Zeilen des Rasters, geprüfte Eingaben (reine Funktionen).
import {
  DEFAULT_IPSC_HITS_PER_PAPER, DEFAULT_ROUNDS_COUNT, DEFAULT_SHOTS_PER_ROUND, MAX_AWARD_RESULT, MAX_IPSC_HITS_PER_PAPER,
  MAX_IPSC_PAPER_TARGETS, MAX_IPSC_STEEL_TARGETS, MAX_IPSC_TIME, MAX_ROUNDS, MAX_SHOTS_PER_LINE, MAX_SHOTS_PER_ROUND, MAX_SHOT_COUNT,
  MIN_ROUNDS, MIN_SHOTS_PER_ROUND
} from './constants.js';
import { clampInt, parseDecimal } from './util.js';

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

/**
 * Runde r aus dem Eintrag nehmen (Ringe/Punkte, Fallscheiben): Die folgenden rücken samt Lage ihrer Treffer nach, der Ablauf hat eine
 * Runde weniger. Liefert { fields: neue Werte für den Eintrag, removed: für insertRound } oder null (Runde fehlt oder ist die einzige).
 */
export function removeRound({ rounds, shotPlots }, r) {
  if (!rounds[r] || rounds.length <= MIN_ROUNDS) return null;
  const plots = shotPlots || [];
  const rest = rounds.filter((_, i) => i !== r);
  return {
    fields: {
      rounds: rest, roundsCount: rest.length,
      shotPlots: plots.filter(p => p.r !== r).map(p => (p.r > r ? { ...p, r: p.r - 1 } : p))
    },
    removed: { r, row: rounds[r], plots: plots.filter(p => p.r === r) }
  };
}

/** Gelöschte Runde an ihrer Stelle wieder einfügen („Rückgängig“); inzwischen geänderte Treffer bleiben. null, wenn sie nicht mehr passt. */
export function insertRound({ rounds, shotPlots }, { r, row, plots }) {
  if (rounds.length >= MAX_ROUNDS || r > rounds.length || rounds[0].length !== row.length) return null;
  const next = [...rounds.slice(0, r), row, ...rounds.slice(r)];
  const moved = (shotPlots || []).map(p => (p.r >= r ? { ...p, r: p.r + 1 } : p));
  return { rounds: next, roundsCount: next.length, shotPlots: [...moved, ...plots].sort((a, b) => a.r - b.r || a.s - b.s) };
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

/**
 * Ablauf eines Eintrags je Wertung:
 * - Ringe/Punkte: Runden (1–20) × Schuss je Runde (1–30)
 * - IPSC (eine Stage, siehe stages.js): Papierziele (0–30, je 1–3 Treffer) + Stahlziele (0–20, je 1 Treffer), auch ohne Ziele
 * - Fallscheiben: Runden (1–20) × Fallscheiben je Runde (1–30), je Scheibe Treffer oder Fehler
 * roundsCount/shotsPerRound beschreiben bei IPSC die Gesamtzahl Ziele bzw. die Treffer je Papierziel.
 */
export function resolveFormat(src) {
  if (src.scoringMode === 'ipsc') {
    const hitsPerPaper = clampInt(src.hitsPerPaper, 1, MAX_IPSC_HITS_PER_PAPER, DEFAULT_IPSC_HITS_PER_PAPER);
    const paperTargets = clampInt(src.paperTargets, 0, MAX_IPSC_PAPER_TARGETS, 0);
    const steelTargets = clampInt(src.steelTargets, 0, MAX_IPSC_STEEL_TARGETS, 0);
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

// Gesamtergebnis (Siegerehrung, Bewerb ohne Ablauf): '' oder Zahl 0 … 99999 (max. 4 Nachkommastellen, "512,5" erlaubt).
// Tausenderpunkt im Text: "1.024,5" immer; "1.200" (Punkt + genau 3 Ziffern) nur bei Ringen/Punkten – ein Hit Factor
// (hitFactor: true) wie "5.123" bleibt eine Dezimalzahl.
export function normalizeAwardResult(value, { hitFactor = false } = {}) {
  if (value === null || value === undefined) return '';
  let str = String(value).trim().replace(/\s/g, '');
  if (!str) return '';
  // gespeicherte Zahlen nicht neu deuten, nur eingegebener Text kann Tausenderpunkte enthalten
  if (typeof value === 'string' && (str.includes(',') || (!hitFactor && /^\d{1,3}(\.\d{3})+$/.test(str)))) str = str.replace(/\./g, '');
  str = str.replace(',', '.');
  const n = Number(str);
  if (!Number.isFinite(n) || n < 0 || n > MAX_AWARD_RESULT) return '';
  return Math.round(n * 10000) / 10000;
}

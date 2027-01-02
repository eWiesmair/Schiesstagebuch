// Wertungsregeln: Höchstwert, gültige Eingaben, Farben, Einheiten und Beschriftungen.
import {
  DEFAULT_RING_MAX, DEFAULT_ROUNDS_COUNT, DEFAULT_SHOTS_PER_ROUND, GROUP_TILE_STYLES, IPSC_NOT_SCORED, IPSC_TILE_STYLES,
  MAX_RING_MAX, MIN_RING_MAX, PLATE_HIT, PLATE_MISS, RING_TILE_STYLES, SCORING_MODES
} from './constants.js';
import { countStages, getStages, hasTargets } from './stages.js';
import { getInnerLabel } from './targets.js';
import { clampInt } from './util.js';
import { plural } from './format.js';


// Wertungsart: 'rings' (auch Standard für Unbekanntes), 'ipsc', 'plates' (Fallscheiben) oder 'group' (Streuung)
export function normalizeScoringMode(mode) {
  return SCORING_MODES.includes(mode) ? mode : 'rings';
}

export function isPlates(state) {
  return Boolean(state) && state.scoringMode === 'plates';
}

// Streuung: Streukreis je Runde auf der Rasterscheibe, keine Punkte (Nutzer 2027-01-02)
export function isGroup(state) {
  return Boolean(state) && state.scoringMode === 'group';
}

// Ringwerte – sonst Treffer/Fehler je Feld (IPSC, Fallscheiben) bzw. nur die Lage (Streuung)
export function isRingMode(state) {
  return normalizeScoringMode(state && state.scoringMode) === 'rings';
}


// Bezeichnung des X-Treffers aus der Scheibe: Innenzehner/X bzw. z. B. Mitte
export function getXLabel(state) {
  const target = state && (state.target || (state.targetFace === 'lp' ? { innerLabel: 'Mitte' } : null)); // alte Einträge ohne Scheibe
  return getInnerLabel(target);
}

export function getRingMax(state) {
  return clampInt(state && state.ringMax, MIN_RING_MAX, MAX_RING_MAX, DEFAULT_RING_MAX);
}

// Eintrag wertet die Innenzone als eigene Zahl (z. B. 1–11) → kein X anbieten
export function offersX(state) {
  return !(state && state.innerScoring === 'plus');
}

// Tasten der Fallscheiben: S = getroffen (fällt), M = Fehler
export const PLATE_TOKENS = [PLATE_HIT, PLATE_MISS];

// Tasten des Tastenfelds im Ringmodus: X, Höchstwert … 0, N/A (Schuss nicht gewertet).
// Ohne X, wenn die Innenzone der Scheibe eine eigene Zahl zählt (Wertung „höchster Ring + 1“).
export function getRingTokens(ringMax, withX = true) {
  const tokens = withX ? ['X'] : [];
  for (let v = ringMax; v >= 0; v--) tokens.push(String(v));
  tokens.push(IPSC_NOT_SCORED);
  return tokens;
}

// IPSC: Papierziel A/C/D/M/N/A, Stahlziel getroffen/Fehler
const IPSC_PAPER_TOKENS = ['A', 'C', 'D', 'M', IPSC_NOT_SCORED];
const IPSC_STEEL_TOKENS = ['S', 'M'];

/** Tasten des Tastenfelds: Ringe X/Höchstwert…0/N/A, IPSC-Papier A/C/D/M/N/A, IPSC-Stahl und Fallscheiben S/M, Streuung keine (Treffer nur auf der Scheibe). rowKind: Art der aktiven Zeile */
export function getKeypadTokens(state, rowKind = 'round') {
  if (isPlates(state)) return PLATE_TOKENS;
  if (isGroup(state)) return [];
  if (!state || state.scoringMode !== 'ipsc') return getRingTokens(getRingMax(state), offersX(state));
  return rowKind === 'steel' ? IPSC_STEEL_TOKENS : IPSC_PAPER_TOKENS;
}

// Tastatur: Fallscheiben S/T/1 = getroffen, M/F/0 = Fehler; Ringe T/+/* = 10, E = 11 (Elf); N = nicht gewertet
const PLATE_KEYS = { S: PLATE_HIT, T: PLATE_HIT, 1: PLATE_HIT, M: PLATE_MISS, F: PLATE_MISS, 0: PLATE_MISS };
const RING_KEYS = { T: '10', '+': '10', '*': '10', E: '11' };

/** Treffer zur gedrückten Taste (KeyboardEvent.key) – nur, wenn das Tastenfeld ihn gerade anbietet; sonst null. */
export function tokenForKey(key, state, rowKind = 'round') {
  const k = String(key || '').toUpperCase();
  let token;
  if (isPlates(state)) token = PLATE_KEYS[k];
  else if (k === 'N') token = IPSC_NOT_SCORED;
  else token = state && state.scoringMode === 'ipsc' ? k : (RING_KEYS[k] || k);
  return token && getKeypadTokens(state, rowKind).includes(token) ? token : null;
}

// Bildet einen Ringwert auf die Farbskala ab (ausgelegt für 0–10):
// Höchstwert = Gold, Höchstwert−1 = Orange, 0 = dunkel, dazwischen Grautöne.
function ringStyleKey(value, ringMax) {
  if (value >= ringMax) return '10';
  if (value <= 0) return '0';
  if (value === ringMax - 1) return '9';
  if (ringMax <= 3) return '5';
  return String(Math.min(8, Math.max(1, Math.round(1 + (value - 1) * 7 / (ringMax - 3)))));
}

export function getTileStyle(token, mode, ringMax = DEFAULT_RING_MAX) {
  if (!token) return null;
  if (mode === 'ipsc') return IPSC_TILE_STYLES[token] || null;
  if (mode === 'group') return GROUP_TILE_STYLES[token] || null;
  if (mode === 'plates') return PLATE_TOKENS.includes(token) ? IPSC_TILE_STYLES[token] : null;
  if (token === 'X') return RING_TILE_STYLES.X;
  if (token === IPSC_NOT_SCORED) return IPSC_TILE_STYLES[IPSC_NOT_SCORED];
  if (!/^\d+$/.test(token)) return null;
  const value = Number(token);
  if (value > ringMax) return null;
  return RING_TILE_STYLES[ringStyleKey(value, ringMax)];
}

export function isRingsCountedAsRings(state) {
  return isRingMode(state) && getRingMax(state) === 10;
}

// Einheit für Anzeige und Grafik ("Ringe" nur bei klassischer 10er-Wertung, Fallscheiben "Treffer", Streuung "mm", sonst "Punkte")
export function getScoreUnit(state) {
  if (isGroup(state)) return { short: 'mm', long: 'mm', canvasShort: 'MM', canvasLong: 'MM', canvasTotal: 'STREUKREIS' };
  if (isPlates(state)) {
    return { short: 'Treffer', long: 'Treffer', canvasShort: 'TREFFER', canvasLong: 'TREFFER', canvasTotal: 'GESAMTTREFFER' };
  }
  if (isRingsCountedAsRings(state)) {
    return { short: 'Ringe', long: 'Ringe', canvasShort: 'RINGE', canvasLong: 'RINGE', canvasTotal: 'GESAMTRINGE' };
  }
  return { short: 'Pkt', long: 'Punkte', canvasShort: 'PKT', canvasLong: 'PUNKTE', canvasTotal: 'GESAMTPUNKTE' };
}

export function getRoundsCount(state) {
  return (state && state.roundsCount) || DEFAULT_ROUNDS_COUNT;
}

export function getShotsPerRound(state) {
  return (state && state.shotsPerRound) || DEFAULT_SHOTS_PER_ROUND;
}

export function isIpsc(state) {
  return state && state.scoringMode === 'ipsc';
}

// "Runde" bzw. bei IPSC "Ziel"
export function getRoundLabel(state) {
  return isIpsc(state) ? 'Ziel' : 'Runde';
}

// Beschriftung einer Zeile: { long: 'Runde 01' | 'Ziel 01' | 'Stahl 01', short: 'R01' | 'Z01' | 'S01' }
export function getRowLabel(row) {
  const nn = String(row.index).padStart(2, '0');
  if (row.kind === 'steel') return { long: `Stahl ${nn}`, short: `S${nn}` };
  if (row.kind === 'paper') return { long: `Ziel ${nn}`, short: `Z${nn}` };
  return { long: `Runde ${nn}`, short: `R${nn}` };
}

/** Ziele einer Stage, kurz: „8 Papier + 4 Stahl“; ohne Ziele '' */
export function describeTargets(stage) {
  return [stage.paperTargets ? `${stage.paperTargets} Papier` : '', stage.steelTargets ? `${stage.steelTargets} Stahl` : ''].filter(Boolean).join(' + ');
}

/** Ziele einer Stage, lang: „8 Papierziele à 2 Treffer + 4 Stahlziele“; ohne Ziele '' */
export function describeTargetsLong(stage) {
  return [
    stage.paperTargets ? `${plural(stage.paperTargets, 'Papierziel', 'Papierziele')} à ${stage.hitsPerPaper} Treffer` : '',
    stage.steelTargets ? plural(stage.steelTargets, 'Stahlziel', 'Stahlziele') : ''
  ].filter(Boolean).join(' + ');
}

// IPSC: eine Stage mit Zielen über die Ziele, sonst die Anzahl („4 Stages“, „1 Durchgang“)
function describeIpscFormat(state, describe) {
  const stages = getStages(state);
  return stages.length === 1 && hasTargets(stages[0]) ? describe(stages[0]) : countStages(state, stages.length);
}

// Kurz: "10 × 5" bzw. "8 Papier + 4 Stahl", "4 Stages"
export function describeFormat(state) {
  if (isIpsc(state)) return describeIpscFormat(state, describeTargets);
  return `${getRoundsCount(state)} × ${getShotsPerRound(state)}`;
}

// Lang: "10 Runden × 5 Schuss" bzw. "8 Papierziele à 2 Treffer + 4 Stahlziele", "4 Stages"
export function describeFormatLong(state) {
  if (isIpsc(state)) return describeIpscFormat(state, describeTargetsLong);
  const n = getRoundsCount(state);
  if (isPlates(state)) return `${plural(n, 'Runde', 'Runden')} × ${plural(getShotsPerRound(state), 'Fallscheibe', 'Fallscheiben')}`;
  return `${plural(n, 'Runde', 'Runden')} × ${getShotsPerRound(state)} Schuss`;
}

// "Ringe 0–10", "Punkte 0–11", "IPSC Minor", "Fallscheiben", "Streuung"
export function describeScoring(state) {
  if (state.scoringMode === 'ipsc') return `IPSC ${state.ipscFactor === 'major' ? 'Major' : 'Minor'}`;
  if (isPlates(state)) return 'Fallscheiben';
  if (isGroup(state)) return 'Streuung';
  return `${getScoreUnit(state).long} 0–${getRingMax(state)}`;
}

export function isStandardFormat(state) {
  return getRoundsCount(state) === DEFAULT_ROUNDS_COUNT &&
    getShotsPerRound(state) === DEFAULT_SHOTS_PER_ROUND &&
    getRingMax(state) === DEFAULT_RING_MAX;
}

// Wertungsregeln: Höchstwert, gültige Eingaben, Farben, Einheiten und Beschriftungen.
import {
  DEFAULT_IPSC_HITS_PER_PAPER, DEFAULT_IPSC_PAPER_TARGETS, DEFAULT_RING_MAX, DEFAULT_ROUNDS_COUNT, DEFAULT_SHOTS_PER_ROUND, IPSC_TILE_STYLES,
  DEFAULT_TARGET_FACE, MAX_RING_MAX, MIN_RING_MAX, RING_TILE_STYLES, TARGET_FACE_IDS, TARGET_FACES
} from './constants.js';

export { getSessionType, getSessionTypeLabel } from './sessionType.js';

export function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

// Art der Zielscheibe: nur beim Icon "Zielscheibe" ('precision' | 'duel' | 'lp'), sonst ''
export function normalizeTargetFace(targetType, face) {
  if (targetType !== 'target') return '';
  return TARGET_FACE_IDS.includes(face) ? face : DEFAULT_TARGET_FACE;
}

export function getTargetFace(state) {
  const id = normalizeTargetFace(state && (state.targetType || 'target'), state && state.targetFace);
  return id ? { id, ...TARGET_FACES[id] } : null;
}

// Bezeichnung des X-Treffers: Innenzehner bzw. bei der Luftpistolenscheibe "Mitte"
export function getXLabel(state) {
  const face = getTargetFace(state);
  return face ? { long: face.xLabel, short: face.xShort } : { long: 'Innenzehner', short: 'X' };
}

export function getRingMax(state) {
  return clampInt(state && state.ringMax, MIN_RING_MAX, MAX_RING_MAX, DEFAULT_RING_MAX);
}

// Tasten des Tastenfelds im Ringmodus: X, Höchstwert … 0
export function getRingTokens(ringMax) {
  const tokens = ['X'];
  for (let v = ringMax; v >= 0; v--) tokens.push(String(v));
  return tokens;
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
  if (token === 'X') return RING_TILE_STYLES.X;
  if (!/^\d+$/.test(token)) return null;
  const value = Number(token);
  if (value > ringMax) return null;
  return RING_TILE_STYLES[ringStyleKey(value, ringMax)];
}

export function isRingsCountedAsRings(state) {
  return state.scoringMode !== 'ipsc' && getRingMax(state) === 10;
}

// Einheit für Anzeige und Grafik ("Ringe" nur bei klassischer 10er-Wertung, sonst "Punkte")
export function getScoreUnit(state) {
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

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function ipscParts(state) {
  const parts = [];
  if (state.paperTargets) parts.push(plural(state.paperTargets, 'Papierziel', 'Papierziele'));
  if (state.steelTargets) parts.push(plural(state.steelTargets, 'Stahlziel', 'Stahlziele'));
  return parts;
}

// Kurz: "10 × 5" bzw. "8 Papier + 4 Stahl"
export function describeFormat(state) {
  if (isIpsc(state)) {
    return [state.paperTargets ? `${state.paperTargets} Papier` : '', state.steelTargets ? `${state.steelTargets} Stahl` : '']
      .filter(Boolean).join(' + ') || '–';
  }
  return `${getRoundsCount(state)} × ${getShotsPerRound(state)}`;
}

// Lang: "10 Runden × 5 Schuss" bzw. "8 Papierziele à 2 Treffer + 4 Stahlziele"
export function describeFormatLong(state) {
  if (isIpsc(state)) {
    const [paper, steel] = [state.paperTargets ? `${ipscParts(state)[0]} à ${state.hitsPerPaper} Treffer` : '', state.steelTargets ? plural(state.steelTargets, 'Stahlziel', 'Stahlziele') : ''];
    return [paper, steel].filter(Boolean).join(' + ');
  }
  const n = getRoundsCount(state);
  return `${plural(n, 'Runde', 'Runden')} × ${getShotsPerRound(state)} Schuss`;
}

// "Ringe 0–10", "Punkte 0–11", "IPSC Minor"
export function describeScoring(state) {
  if (state.scoringMode === 'ipsc') return `IPSC ${state.ipscFactor === 'major' ? 'Major' : 'Minor'}`;
  return `${getScoreUnit(state).long} 0–${getRingMax(state)}`;
}

export function isStandardFormat(state) {
  if (isIpsc(state)) {
    return state.paperTargets === DEFAULT_IPSC_PAPER_TARGETS && state.hitsPerPaper === DEFAULT_IPSC_HITS_PER_PAPER && !state.steelTargets;
  }
  return getRoundsCount(state) === DEFAULT_ROUNDS_COUNT &&
    getShotsPerRound(state) === DEFAULT_SHOTS_PER_ROUND &&
    getRingMax(state) === DEFAULT_RING_MAX;
}

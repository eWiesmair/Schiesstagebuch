// Wertungsregeln: Höchstwert, gültige Eingaben, Farben, Einheiten und Beschriftungen.
import {
  DEFAULT_IPSC_TARGETS, DEFAULT_RING_MAX, DEFAULT_ROUNDS_COUNT, DEFAULT_SHOTS_PER_ROUND, IPSC_TILE_STYLES,
  MAX_RING_MAX, MIN_RING_MAX, RING_TILE_STYLES, SESSION_TYPES
} from './constants.js';

export function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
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

// Kurz: "10 × 5" bzw. "10 Ziele"
export function describeFormat(state) {
  const n = getRoundsCount(state);
  return isIpsc(state) ? `${n} ${n === 1 ? 'Ziel' : 'Ziele'}` : `${n} × ${getShotsPerRound(state)}`;
}

// Lang: "10 Runden × 5 Schuss" bzw. "10 Ziele à 2 Treffer"
export function describeFormatLong(state) {
  const n = getRoundsCount(state);
  return isIpsc(state)
    ? `${n} ${n === 1 ? 'Ziel' : 'Ziele'} à ${getShotsPerRound(state)} Treffer`
    : `${n} ${n === 1 ? 'Runde' : 'Runden'} × ${getShotsPerRound(state)} Schuss`;
}

// "Ringe 0–10", "Punkte 0–11", "IPSC Minor"
export function describeScoring(state) {
  if (state.scoringMode === 'ipsc') return `IPSC ${state.ipscFactor === 'major' ? 'Major' : 'Minor'}`;
  return `${getScoreUnit(state).long} 0–${getRingMax(state)}`;
}

export function isStandardFormat(state) {
  if (isIpsc(state)) return getRoundsCount(state) === DEFAULT_IPSC_TARGETS;
  return getRoundsCount(state) === DEFAULT_ROUNDS_COUNT &&
    getShotsPerRound(state) === DEFAULT_SHOTS_PER_ROUND &&
    getRingMax(state) === DEFAULT_RING_MAX;
}

export function getSessionType(state) {
  return state && state.sessionType === 'competition' ? 'competition' : 'training';
}

export function getSessionTypeLabel(state) {
  return SESSION_TYPES[getSessionType(state)].label;
}

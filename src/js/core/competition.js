// Bewerbsdaten: Name, Platzierung, Teilnehmer und Bericht – sinngemäß auch für DryFire (Übung, Notiz),
// Weiterbildung (Titel, Notiz) und Siegerehrung (Cup, Platz, Gesamtergebnis, Notiz).
import { normalizeAwardResult } from './rounds.js';
import { getScoreUnit } from './scoring.js';
import { getSessionType, getSessionTypeConfig } from './sessionType.js';
import { formatFixed, formatHitFactor, formatPlain } from './format.js';
import { roundTo, toNumberOrNull } from './util.js';

export { normalizeAwardResult };

const COMPETITION_NAME_MAX = 80;
export const COMPETITION_REPORT_MAX = 3000;
const PLACEMENT_MAX = 9999;

// '' (leer) oder ganze Zahl 1 … 9999
export function normalizePlacementNumber(value) {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(String(value).trim());
  if (!Number.isInteger(n) || n < 1 || n > PLACEMENT_MAX) return '';
  return n;
}

export function normalizeCompetitionFields(src = {}) {
  return {
    competitionName: String(src.competitionName || '').slice(0, COMPETITION_NAME_MAX),
    placement: normalizePlacementNumber(src.placement),
    participants: normalizePlacementNumber(src.participants),
    competitionReport: String(src.competitionReport || '').slice(0, COMPETITION_REPORT_MAX),
    awardResult: normalizeAwardResult(src.awardResult, { hitFactor: src.scoringMode === 'ipsc' }),
    // Match-Prozent aus der Ergebnisliste: nur IPSC-Bewerb, nur mit Angabe (sonst fehlt das Feld)
    ...(getMatchPercent(src) !== null ? { matchPercent: getMatchPercent(src) } : {}),
    awardMax: normalizeAwardResult(src.awardMax), // Siegerehrung (Ringe/Punkte): Höchstwert der Gesamtwertung
    manualHitFactor: manualHitFactorOf(src) // IPSC-Bewerb: Hit Factor von Hand
  };
}

// Gesamtergebnis in Teilen: { value: '1124', max: '1200' } (max '' ohne Höchstwert bzw. bei IPSC:
// value = Hit Factor mit 4 Nachkommastellen; Streuung: Streukreis in mm, ohne Höchstwert); null ohne Ergebnis
export function getAwardResultParts(state) {
  if (!getSessionTypeConfig(state).result) return null;
  const n = normalizeAwardResult(state.awardResult);
  if (n === '') return null;
  if (state.scoringMode === 'ipsc') return { value: formatHitFactor(n), max: '' };
  const max = state.scoringMode === 'group' ? '' : normalizeAwardResult(state.awardMax);
  // ohne Tausenderpunkt (wie die übrigen Ergebnisse)
  return { value: formatPlain(n), max: formatPlain(max) };
}

// Gesamtergebnis als Text: IPSC "HF 5,1234", sonst "512 Ringe" / "1124 / 1200 Ringe" / "1024,5 Punkte"; '' ohne Ergebnis
export function formatAwardResult(state, { withUnit = true } = {}) {
  const parts = getAwardResultParts(state);
  if (!parts) return '';
  if (state.scoringMode === 'ipsc') return `${withUnit ? 'HF ' : ''}${parts.value}`;
  const num = parts.max ? `${parts.value} / ${parts.max}` : parts.value;
  return withUnit ? `${num} ${awardResultUnit(state)}` : num;
}

const isIpscCompetition = (state) => Boolean(state) && state.scoringMode === 'ipsc' && getSessionType(state) === 'competition';

// Bis Datenformat 13 stand der Hit Factor bei IPSC-Bewerben ohne Ablauf im Gesamtergebnis (awardResult)
const manualHitFactorOf = (state) => normalizeAwardResult(
  isIpscCompetition(state) && state.withFormat === false && !state.stages ? state.awardResult : state.manualHitFactor, { hitFactor: true });

// IPSC-Bewerb: von Hand eingetragener Hit Factor (z. B. laut Auswertung) – null, wenn keiner eingetragen ist
export function getManualHitFactor(state) {
  if (!isIpscCompetition(state)) return null;
  const n = manualHitFactorOf(state);
  return n === '' ? null : n;
}

/** Match-Prozent (0–100, zwei Nachkommastellen) aus der Ergebnisliste; nur IPSC-Bewerb, sonst null */
export function getMatchPercent(state) {
  const n = isIpscCompetition(state) ? toNumberOrNull(state.matchPercent, 0, 100) : null;
  return n === null ? null : roundTo(n, 2);
}

/** „87,32 %“ bzw. '' */
export function formatMatchPercent(state) {
  const n = getMatchPercent(state);
  return n === null ? '' : `${formatFixed(n, 2)} %`;
}

// "Ringe" (klassische 10er-Wertung), sonst "Punkte"; bei IPSC "Hit Factor", bei Streuung "mm"
export function awardResultUnit(state) {
  return state.scoringMode === 'ipsc' ? 'Hit Factor' : getScoreUnit(state).long;
}

export function isCompetition(state) {
  return getSessionType(state) === 'competition';
}

// Name des Bewerbs, Cups, der Übung bzw. Weiterbildung (Training hat keinen)
export function getCompetitionName(state) {
  return getSessionTypeConfig(state).named ? String(state.competitionName || '').trim() : '';
}

// Platzierung bei Bewerb und Siegerehrung
function hasPlacement(state) {
  return getSessionTypeConfig(state).placement && normalizePlacementNumber(state.placement) !== '';
}

// Bericht (Bewerb) bzw. Notiz (DryFire, Weiterbildung, Siegerehrung)
export function hasCompetitionReport(state) {
  return getSessionTypeConfig(state).named && String(state.competitionReport || '').trim() !== '';
}

// Überschrift des Berichts / der Notiz
export function getReportTitle(state) {
  return isCompetition(state) ? 'Bewerbsbericht' : 'Notiz';
}

// { rank: '3', of: ' / 24' } für Liste und Grafik (ohne Punkt nach dem Platz); of ist leer, wenn die Teilnehmerzahl fehlt
export function getPlacementParts(state) {
  if (!hasPlacement(state)) return null;
  const rank = normalizePlacementNumber(state.placement);
  const total = normalizePlacementNumber(state.participants);
  return { rank: String(rank), of: total !== '' ? ` / ${total}` : '', rankNumber: rank };
}

// "Platz 3 von 24" bzw. "Platz 3"
export function formatPlacement(state) {
  const parts = getPlacementParts(state);
  if (!parts) return '';
  const total = normalizePlacementNumber(state.participants);
  return total !== '' ? `Platz ${parts.rankNumber} von ${total}` : `Platz ${parts.rankNumber}`;
}

// Farbe der Platzierung: Gold, Silber, Bronze, sonst Weiß
export function getPlacementColor(rank) {
  if (rank === 1) return '#E8C277';
  if (rank === 2) return '#D4D9E0';
  if (rank === 3) return '#D08A4E';
  return '#FFFFFF';
}

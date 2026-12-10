// Bewerbsdaten: Name, Platzierung, Teilnehmer und Bericht – sinngemäß auch für DryFire (Übung, Notiz),
// Weiterbildung (Titel, Notiz) und Siegerehrung (Cup, Platz, Gesamtergebnis, Notiz).
import { MAX_AWARD_RESULT } from './constants.js';
import { getScoreUnit } from './scoring.js';
import { getSessionType, getSessionTypeConfig } from './sessionType.js';

export const COMPETITION_NAME_MAX = 80;
export const COMPETITION_REPORT_MAX = 3000;
export const PLACEMENT_MAX = 9999;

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
    awardMax: normalizeAwardResult(src.awardMax), // Siegerehrung (Ringe/Punkte): Höchstwert der Gesamtwertung
    manualHitFactor: normalizeAwardResult(src.manualHitFactor, { hitFactor: true }) // IPSC-Bewerb: Hit Factor von Hand
  };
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

// Gesamtergebnis in Teilen: { value: '1124', max: '1200' } (max '' ohne Höchstwert bzw. bei IPSC:
// value = Hit Factor mit 4 Nachkommastellen); null ohne Ergebnis
export function getAwardResultParts(state) {
  if (!getSessionTypeConfig(state).result) return null;
  const n = normalizeAwardResult(state.awardResult);
  if (n === '') return null;
  if (state.scoringMode === 'ipsc') return { value: n.toFixed(4).replace('.', ','), max: '' };
  const max = normalizeAwardResult(state.awardMax);
  const num = (v) => String(v).replace('.', ','); // ohne Tausenderpunkt (wie die übrigen Ergebnisse)
  return { value: num(n), max: max === '' ? '' : num(max) };
}

// Gesamtergebnis als Text: IPSC "HF 5,1234", sonst "512 Ringe" / "1124 / 1200 Ringe" / "1024,5 Punkte"; '' ohne Ergebnis
export function formatAwardResult(state, { withUnit = true } = {}) {
  const parts = getAwardResultParts(state);
  if (!parts) return '';
  if (state.scoringMode === 'ipsc') return `${withUnit ? 'HF ' : ''}${parts.value}`;
  const num = parts.max ? `${parts.value} / ${parts.max}` : parts.value;
  return withUnit ? `${num} ${awardResultUnit(state)}` : num;
}

// IPSC-Bewerb: von Hand eingetragener Hit Factor (z. B. laut Auswertung) – null, wenn keiner eingetragen ist
export function getManualHitFactor(state) {
  if (!state || state.scoringMode !== 'ipsc' || getSessionType(state) !== 'competition') return null;
  const n = normalizeAwardResult(state.manualHitFactor);
  return n === '' ? null : n;
}

// "Ringe" (klassische 10er-Wertung), sonst "Punkte"; bei IPSC "Hit Factor"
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
export function hasPlacement(state) {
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

// Bricht Text in Zeilen um (Absätze bleiben erhalten); measure(text) liefert die Breite.
export function wrapText(text, maxWidth, measure) {
  const lines = [];
  String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(paragraph => {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) { lines.push(''); return; }
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= maxWidth) { line = candidate; continue; }
      if (line) lines.push(line);
      // Überlange Wörter hart trennen
      let rest = word;
      while (measure(rest) > maxWidth && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && measure(rest.slice(0, cut)) > maxWidth) cut--;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    lines.push(line);
  });
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

// Kürzt einen Text mit "…", bis er in maxWidth passt.
export function fitText(text, maxWidth, measure) {
  const s = String(text || '');
  if (measure(s) <= maxWidth) return s;
  let cut = s.length;
  while (cut > 0 && measure(s.slice(0, cut).trimEnd() + '…') > maxWidth) cut--;
  return cut > 0 ? s.slice(0, cut).trimEnd() + '…' : '';
}

// Bewerbsdaten: Name, Platzierung, Teilnehmer und Bericht.
import { getSessionType } from './scoring.js';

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
    competitionReport: String(src.competitionReport || '').slice(0, COMPETITION_REPORT_MAX)
  };
}

export function isCompetition(state) {
  return getSessionType(state) === 'competition';
}

// Bewerbsname nur bei Bewerben
export function getCompetitionName(state) {
  return isCompetition(state) ? String(state.competitionName || '').trim() : '';
}

export function hasPlacement(state) {
  return isCompetition(state) && normalizePlacementNumber(state.placement) !== '';
}

export function hasCompetitionReport(state) {
  return isCompetition(state) && String(state.competitionReport || '').trim() !== '';
}

// { rank: '3.', of: '/ 24' } für die Grafik; of ist leer, wenn die Teilnehmerzahl fehlt
export function getPlacementParts(state) {
  if (!hasPlacement(state)) return null;
  const rank = normalizePlacementNumber(state.placement);
  const total = normalizePlacementNumber(state.participants);
  return { rank: `${rank}.`, of: total !== '' ? ` / ${total}` : '', rankNumber: rank };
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

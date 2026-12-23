// Ballistik: Texte aus den Ergebnissen des Rechners (reine Funktionen, ohne Darstellung).
import { formatFixed } from '../format.js';

// Schild am X für Absehen ohne Skala (VEP-CDR): „4,2 tief · 3,3 L“
export function holdTag(mark) {
  const parts = [];
  if (Math.abs(mark.y) >= 0.05) parts.push(`${formatFixed(Math.abs(mark.y))} ${mark.y > 0 ? 'tief' : 'hoch'}`);
  if (Math.abs(mark.x) >= 0.05) parts.push(`${formatFixed(Math.abs(mark.x))} ${mark.x < 0 ? 'L' : 'R'}`);
  return parts.length ? parts.join(' · ') : 'auf den Punkt';
}

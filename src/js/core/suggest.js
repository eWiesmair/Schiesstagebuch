// Vorschläge für Freitextfelder (Hersteller, Kaliber, Behörde, Bewerbsname …): welche Werte unter dem Feld erscheinen.
// Oberfläche: ui/suggest.js.

export const SUGGEST_LIMIT = 6;

/**
 * Passende Vorschläge zum eingegebenen Text: Groß/klein egal, doppelte Werte nur einmal (erste Schreibweise gewinnt).
 * Werte, die mit dem Text beginnen, zuerst, danach solche, die ihn enthalten – je in der Reihenfolge der Liste.
 * Leerer Text: die ersten Werte der Liste. Genau der eingegebene Wert wird nicht vorgeschlagen.
 */
export function filterSuggestions(values, query, limit = SUGGEST_LIMIT) {
  const q = String(query ?? '').trim().toLowerCase();
  const seen = new Set();
  const starts = [];
  const contains = [];
  for (const v of Array.isArray(values) ? values : []) {
    const text = String(v ?? '').trim();
    const key = text.toLowerCase();
    if (!text || seen.has(key) || key === q) continue;
    seen.add(key);
    if (!q || key.startsWith(q)) starts.push(text);
    else if (key.includes(q)) contains.push(text);
  }
  return [...starts, ...contains].slice(0, Math.max(0, limit));
}

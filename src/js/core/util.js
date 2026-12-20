// Kleine gemeinsame Helfer ohne Abhängigkeiten: IDs, Zahlen einlesen, runden, begrenzen.

/** Zufällige ID (UUID; ohne crypto.randomUUID ein Ersatz mit Zeitstempel). */
export function createId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'sess_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
}

/** Zahl aus einer Eingabe mit Komma oder Punkt („85,3“, 85.3); leer oder ungültig → NaN. */
export function parseDecimal(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  const s = String(value === null || value === undefined ? '' : value).trim().replace(',', '.');
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/** Zahl aus Eingabe oder gespeichertem Wert: Zahl im Bereich [min, max] (auf 4 Stellen gerundet), sonst null (leer oder ungültig). */
export function toNumberOrNull(value, min, max) {
  if (value === null || value === undefined || value === '') return null;
  const n = parseDecimal(value);
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10000) / 10000 : null;
}

/** Meter je Sekunde pro Fuß je Sekunde (fps → m/s). */
export const MS_PER_FPS = 0.3048;

/** Zahl aus einer CSV-Zelle (Punkt als Dezimaltrenner); leer oder ungültig → NaN. */
export function csvNumber(value) {
  const s = String(value === null || value === undefined ? '' : value).trim();
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

/** Auf `digits` Nachkommastellen runden. */
export const roundTo = (n, digits) => Math.round(n * 10 ** digits) / 10 ** digits;

/** Mittelwert einer nicht leeren Liste. */
export const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** Ganze Zahl im Bereich [min, max]; keine Zahl → fallback. */
export function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/**
 * Liste von Stammdaten-Datensätzen prüfen (gleich für alle Arten): jeder Eintrag über `sanitize` (null = verwerfen);
 * gleicher Name (Groß-/Kleinschreibung egal) nur einmal, außer `uniqueName: false`; doppelte ID → neue über `newId()`.
 * Reihenfolge bleibt; sortieren macht der Aufrufer.
 */
export function sanitizeList(list, sanitize, { newId, uniqueName = true }) {
  const out = [];
  const names = new Set();
  const ids = new Set();
  (Array.isArray(list) ? list : []).forEach(raw => {
    const rec = sanitize(raw);
    if (!rec) return;
    const name = uniqueName ? String(rec.name).toLowerCase() : '';
    if (uniqueName && names.has(name)) return;
    if (ids.has(rec.id)) rec.id = newId();
    if (uniqueName) names.add(name);
    ids.add(rec.id);
    out.push(rec);
  });
  return out;
}

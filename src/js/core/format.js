// Formatierung (deutsche Zahlen/Daten), HTML-Escaping, Dateinamen.
import { GERMAN_MONTHS, SESSION_TYPES } from './constants.js';

/**
 * Messwert mit fester Anzahl Nachkommastellen: Komma, echtes Minus „−“, gerundete Null ohne Vorzeichen
 * („0,0“ statt „−0,0“). Für Rechner, Tafel, Absehen, Kontrolltabelle.
 */
export function formatFixed(n, digits = 1) {
  const s = n.toFixed(digits);
  return (Number(s) === 0 ? s.replace('-', '') : s).replace('.', ',').replace(/^-/, '−');
}

/** Eingabewert, wie gespeichert, mit Komma („0,1“); fehlend (null/undefined/'') → ''. Für Formularfelder. */
export function formatPlain(n) {
  return n === null || n === undefined || n === '' ? '' : String(n).replace('.', ',');
}

/** Gerundet auf höchstens `digits` Nachkommastellen, ohne überflüssige Nullen („12“, „12,5“, „3,01“). */
export function formatUpTo(v, digits) {
  const f = 10 ** digits;
  return String(Math.round(v * f) / f).replace('.', ',');
}

/** mm im Trefferbild: höchstens eine Nachkommastelle („12“, „12,5“). */
export const formatMm1 = (v) => formatUpTo(v, 1);

export function formatGermanDecimal(num) {
  return Number(num || 0).toFixed(1).replace('.', ',');
}

/** Ganze Anzahl mit Tausenderpunkt („12.345“), überall gleich (unabhängig von den Sprachdaten des Browsers). */
export function formatCount(n) {
  return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

// Prozent ganzzahlig gerundet ("85 %"), z. B. Trefferquote der Fallscheiben
export function formatPercent(value) {
  return `${Math.round(Number(value) || 0)} %`;
}

// Hit Factor mit 4 Nachkommastellen ("3,4567"), Zeit mit 2 ("18,53")
export function formatHitFactor(value) {
  return value === null || value === undefined || !Number.isFinite(Number(value)) ? '–' : Number(value).toFixed(4).replace('.', ',');
}

export function formatSeconds(value) {
  return value === null || value === undefined || value === '' ? '–' : Number(value).toFixed(2).replace('.', ',');
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Text im Format „JJJJ-MM-TT“ (genau so, ohne Leerzeichen)? */
export const isIsoDate = (value) => typeof value === 'string' && ISO_DATE.test(value);

export function formatGermanDate(isoDate) {
  if (!isIsoDate(isoDate)) return 'DATUM WÄHLEN';
  const [y, m, d] = isoDate.split('-').map(Number);
  const monthLabel = GERMAN_MONTHS[(m - 1 + 12) % 12] || 'JAN';
  return `${String(d).padStart(2, '0')}. ${monthLabel} ${y}`;
}

export function formatShortDate(isoDate) {
  if (!isIsoDate(isoDate)) return '–';
  const [y, m, d] = isoDate.split('-');
  return `${d}.${m}.${y}`;
}

// "2026-12-11" → "11.12." ('' bei ungültigem Datum)
export function formatDayMonth(isoDate) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ''));
  return m ? `${m[3]}.${m[2]}.` : '';
}

const pad2 = (n) => String(n).padStart(2, '0');

/** Tag als ISO-Text „JJJJ-MM-TT“ (Leerzeichen am Rand entfernt), sonst '' – zum Prüfen gespeicherter Daten. */
export function cleanIsoDate(value) {
  const s = typeof value === 'string' ? value.trim() : '';
  return isIsoDate(s) ? s : '';
}

/** Datum (lokale Zeit) als „JJJJ-MM-TT“. */
export function toIsoDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function formatDateTime(isoTs) {
  if (!isoTs) return '–';
  try {
    const dt = new Date(isoTs);
    return dt.toLocaleString('de-AT', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  } catch {
    return isoTs;
  }
}

// Zeitpunkt kurz: „heute 08:12“, sonst nur das Datum „24.12.2026“ (time: mit Uhrzeit)
export function formatWhen(isoTs, now = new Date(), { time = false } = {}) {
  const text = formatDateTime(isoTs);
  const dt = new Date(isoTs || NaN);
  if (Number.isNaN(dt.getTime())) return text;
  return dt.toDateString() === now.toDateString() ? `heute ${text.slice(-5)}` : time ? text : text.slice(0, 10);
}

/** Text säubern: Leerraum zu einem Leerzeichen, außen gekürzt, höchstens `max` Zeichen; null/undefined → ''. */
export function cleanText(value, max) {
  return String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Anzahl mit passendem Wort: plural(1, 'Eintrag', 'Einträge') → „1 Eintrag“. */
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Für Text und Attribute in doppelten Anführungszeichen; Zahlen bleiben erhalten (0 → „0“), null/undefined → ''
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeFilePart(str) {
  return (str || '').trim()
    .replace(/×/g, 'x').replace(/ä/gi, 'ae').replace(/ö/gi, 'oe').replace(/ü/gi, 'ue').replace(/ß/gi, 'ss')
    .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function buildExportFilename(targetState) {
  const datePart = isIsoDate(targetState.date) ? targetState.date : 'training';
  // DryFire, Weiterbildung, Siegerehrung: Art und Name statt Waffe und Distanz
  const type = SESSION_TYPES[targetState.sessionType];
  if (type && !type.live) {
    const name = sanitizeFilePart(targetState.competitionName) || (type.weapon ? sanitizeFilePart(targetState.weaponName) : '');
    return `${datePart}_${sanitizeFilePart(type.label)}${name ? `_${name}` : ''}.png`;
  }
  const typePart = targetState.sessionType === 'competition' ? '_Bewerb' : '';
  return `${datePart}${typePart}_${sanitizeFilePart(targetState.weaponName) || 'Waffe'}_${sanitizeFilePart(targetState.distance) || 'Distanz'}.png`;
}

export function buildReportFilename(targetState) {
  const datePart = isIsoDate(targetState.date) ? targetState.date : 'bewerb';
  const name = sanitizeFilePart(targetState.competitionName) || sanitizeFilePart(targetState.weaponName) || 'Bewerb';
  return `${datePart}_Bewerbsbericht_${name}.png`;
}

export function buildPlotFilename(targetState) {
  const datePart = isIsoDate(targetState.date) ? targetState.date : 'training';
  const name = sanitizeFilePart(targetState.weaponName) || sanitizeFilePart(targetState.discipline) || 'Scheibe';
  return `${datePart}_Trefferbild_${name}.png`;
}

// Alphanumerischer Vergleich (deutsch, Zahlen natürlich: „LP 2“ vor „LP 10“, Groß-/Kleinschreibung egal)
export function compareAlphanumeric(a, b) {
  const x = String(a ?? '');
  const y = String(b ?? '');
  return x.localeCompare(y, 'de', { numeric: true, sensitivity: 'base' }) || x.localeCompare(y, 'de', { numeric: true });
}

// Kopie der Liste, alphanumerisch nach Name sortiert (Stammdaten-Listen und Auswahlfelder)
export function sortByName(list) {
  return [...(list || [])].sort((a, b) => compareAlphanumeric(a && a.name, b && b.name));
}

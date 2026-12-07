// Stammdaten: Schießstände (Adresse, Kontakt, Öffnungszeiten je Wochentag, Distanzen) – reine Funktionen.
import { createId } from './model.js';

const clean = (v, max) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);

// "www.verein.at" -> "https://www.verein.at"; nur http(s) zulassen
export function normalizeHomepage(raw) {
  const s = clean(raw, 200).replace(/\s/g, '');
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return ''; // andere Schemata (javascript:, mailto: …) verwerfen
  return `https://${s.replace(/^\/+/, '')}`;
}

// Anzeige ohne http(s):// und abschließenden Schrägstrich
export function displayHomepage(url) {
  return String(url || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

// Telefonnummer für tel:-Links (nur Ziffern und führendes +)
export function phoneHref(phone) {
  const s = String(phone || '').trim();
  const digits = s.replace(/[^\d]/g, '');
  return digits ? `tel:${s.startsWith('+') ? '+' : ''}${digits}` : '';
}

// Feste Auswahl: Distanzen bzw. IPSC-Bereich des Stands
export const RANGE_DISTANCES = ['25m', '50m', '100m', '200m', '300m'];
export const RANGE_FEATURE_IPSC = 'IPSC';
export const RANGE_DISTANCE_OPTIONS = [...RANGE_DISTANCES, RANGE_FEATURE_IPSC];

// Länder (Österreich + Nachbarländer); Österreich ist Standard
export const RANGE_COUNTRIES = ['Österreich', 'Deutschland', 'Schweiz', 'Liechtenstein', 'Italien', 'Slowenien', 'Ungarn', 'Slowakei', 'Tschechien'];
export const DEFAULT_RANGE_COUNTRY = RANGE_COUNTRIES[0];

// Wochentage der Öffnungszeiten
export const WEEKDAYS = [
  { id: 'mo', short: 'Mo', label: 'Montag' }, { id: 'di', short: 'Di', label: 'Dienstag' },
  { id: 'mi', short: 'Mi', label: 'Mittwoch' }, { id: 'do', short: 'Do', label: 'Donnerstag' },
  { id: 'fr', short: 'Fr', label: 'Freitag' }, { id: 'sa', short: 'Sa', label: 'Samstag' },
  { id: 'so', short: 'So', label: 'Sonntag' }
];

// "25" / "25 m" / "ipsc" -> Wert aus RANGE_DISTANCE_OPTIONS, sonst ''
function normalizeDistanceOption(raw) {
  const s = clean(raw, 20).toLowerCase().replace(/\s+/g, '');
  if (!s) return '';
  if (s === 'ipsc') return RANGE_FEATURE_IPSC;
  const m = s.match(/^(\d{1,4})m?$/);
  return m ? (RANGE_DISTANCES.find(d => d === `${Number(m[1])}m`) || '') : '';
}

// Nur Werte der festen Auswahl, ohne Doppelte, in fester Reihenfolge
export function sanitizeDistances(raw) {
  const parts = Array.isArray(raw) ? raw : String(raw || '').split(/[,;/|\n]+/);
  const set = new Set(parts.map(normalizeDistanceOption).filter(Boolean));
  return RANGE_DISTANCE_OPTIONS.filter(d => set.has(d));
}

// Meter-Distanzen (für die Distanz-Schnellauswahl im Setup)
export function getRangeMeterDistances(range) {
  return range ? range.distances.filter(d => d !== RANGE_FEATURE_IPSC) : [];
}

export function sanitizeCountry(raw) {
  const key = clean(raw, 60).toLowerCase();
  return RANGE_COUNTRIES.find(c => c.toLowerCase() === key) || DEFAULT_RANGE_COUNTRY;
}

// "9:5" / "09:05" -> "09:05"; ungültig -> ''
export function normalizeTime(raw) {
  const m = String(raw || '').trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m) return '';
  const h = Number(m[1]); const min = Number(m[2]);
  return h <= 23 && min <= 59 ? `${String(h).padStart(2, '0')}:${m[2]}` : '';
}

// Öffnungszeiten: { mo: { from, to }, ... } – nur geöffnete Tage; Zeiten optional
export function sanitizeOpeningHours(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  WEEKDAYS.forEach(({ id }) => {
    const d = raw[id];
    if (!d || typeof d !== 'object') return;
    out[id] = { from: normalizeTime(d.from), to: normalizeTime(d.to) };
  });
  return out;
}

const timeSpan = (d) => (d.from || d.to ? `${d.from || '?'}–${d.to || '?'}` : '');

// Kurzform, gleiche Zeiten an Folgetagen zusammengefasst: "Mo–Fr 09:00–18:00, Sa 09:00–13:00"
export function formatOpeningHours(hours) {
  const parts = [];
  let run = null;
  const flush = () => {
    if (!run) return;
    const days = run.start === run.end ? run.start : `${run.start}${run.count > 2 ? '–' : ', '}${run.end}`;
    parts.push([days, run.span].filter(Boolean).join(' '));
    run = null;
  };
  WEEKDAYS.forEach(({ id, short }) => {
    const d = hours && hours[id];
    if (!d) { flush(); return; }
    const span = timeSpan(d);
    if (run && run.span === span) { run.end = short; run.count += 1; return; }
    flush();
    run = { start: short, end: short, span, count: 1 };
  });
  flush();
  return parts.join(', ');
}

// Öffnungszeiten samt Hinweisen in einer Zeile:
// "Mi, Do 17:00–21:00 • an Feiertagen geschlossen • nur nach Voranmeldung • Hinweis"
export function describeOpeningInfo(range) {
  if (!range) return '';
  return [
    formatOpeningHours(range.openingHours),
    range.closedOnHolidays ? 'an Feiertagen geschlossen' : '',
    range.appointmentOnly ? 'nur nach Voranmeldung' : '',
    range.openingNote
  ].filter(Boolean).join(' • ');
}

export function sanitizeRange(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clean(raw.name, 120);
  if (!name) return null;
  return {
    id: clean(raw.id, 80) || `r_${createId()}`,
    name,
    street: clean(raw.street, 120),
    zip: clean(raw.zip, 12),
    city: clean(raw.city, 80),
    country: sanitizeCountry(raw.country),
    homepage: normalizeHomepage(raw.homepage),
    phone: clean(raw.phone, 40),
    email: clean(raw.email, 120),
    openingHours: sanitizeOpeningHours(raw.openingHours),
    closedOnHolidays: Boolean(raw.closedOnHolidays),
    appointmentOnly: Boolean(raw.appointmentOnly),
    openingNote: clean(raw.openingNote, 120),
    distances: sanitizeDistances(raw.distances)
  };
}

// Entfernt leere und doppelte Namen, vergibt fehlende/doppelte IDs, sortiert nach Name.
export function sanitizeRangeList(list) {
  const out = [];
  const names = new Set();
  const ids = new Set();
  (Array.isArray(list) ? list : []).forEach(raw => {
    const r = sanitizeRange(raw);
    if (!r || names.has(r.name.toLowerCase())) return;
    if (ids.has(r.id)) r.id = `r_${createId()}`;
    names.add(r.name.toLowerCase());
    ids.add(r.id);
    out.push(r);
  });
  return out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export function findRangeByName(ranges, name) {
  const key = String(name || '').trim().toLowerCase();
  return key ? (ranges || []).find(r => r.name.toLowerCase() === key) || null : null;
}

// "Straße 1, 1234 Ort, Land" (leere Teile entfallen)
export function formatRangeAddress(range) {
  if (!range) return '';
  const cityLine = [range.zip, range.city].filter(Boolean).join(' ');
  return [range.street, cityLine, range.country].filter(Boolean).join(', ');
}

// Google-Maps-Route zur Adresse (öffnet am Handy die Maps-App). Ohne Adresse: Suche nach dem Namen.
export function buildMapsRouteUrl(range) {
  if (!range) return '';
  const address = formatRangeAddress(range);
  const destination = address ? (range.street ? address : `${range.name}, ${address}`) : range.name;
  return destination ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}` : '';
}

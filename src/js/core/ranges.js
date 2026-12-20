// Stammdaten: Schießstände (Adresse, Kontakt, Öffnungszeiten je Wochentag, Distanzen) – reine Funktionen.
import { normalizeHomepage, sanitizeCountry } from './contact.js';
import { cleanText, sortByName } from './format.js';
import { createId, sanitizeList } from './util.js';

// Feste Auswahl: Distanzen bzw. IPSC-Bereich des Stands
const RANGE_DISTANCES = ['25m', '50m', '100m', '200m', '300m'];
const RANGE_FEATURE_IPSC = 'IPSC';
export const RANGE_DISTANCE_OPTIONS = [...RANGE_DISTANCES, RANGE_FEATURE_IPSC];

// Wochentage der Öffnungszeiten
export const WEEKDAYS = [
  { id: 'mo', short: 'Mo', label: 'Montag' }, { id: 'di', short: 'Di', label: 'Dienstag' },
  { id: 'mi', short: 'Mi', label: 'Mittwoch' }, { id: 'do', short: 'Do', label: 'Donnerstag' },
  { id: 'fr', short: 'Fr', label: 'Freitag' }, { id: 'sa', short: 'Sa', label: 'Samstag' },
  { id: 'so', short: 'So', label: 'Sonntag' }
];

// "25" / "25 m" / "ipsc" -> Wert aus RANGE_DISTANCE_OPTIONS, sonst ''
function normalizeDistanceOption(raw) {
  const s = cleanText(raw, 20).toLowerCase().replace(/\s+/g, '');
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

const timeSpan = (d) => (d.from || d.to ? `${d.from || '?'}–${d.to || '?'}` : 'geöffnet');

// Öffnungszeiten je Tag (eine Zeile pro geöffnetem Tag): [{ day: 'Mi', label: 'Mittwoch', time: '17:00–21:00' }]
export function getOpeningRows(hours) {
  return WEEKDAYS
    .filter(({ id }) => hours && hours[id])
    .map(({ id, short, label }) => ({ day: short, label, time: timeSpan(hours[id]) }));
}

// Hinweise zu den Öffnungszeiten: Feiertag, Voranmeldung, weitere Hinweise
export function getOpeningNotes(range) {
  if (!range) return [];
  return [
    range.closedOnHolidays ? 'An Feiertagen geschlossen' : '',
    range.appointmentOnly ? 'Nur nach Voranmeldung' : '',
    range.openingNote
  ].filter(Boolean);
}

export function sanitizeRange(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = cleanText(raw.name, 120);
  if (!name) return null;
  return {
    id: cleanText(raw.id, 80) || `r_${createId()}`,
    name,
    street: cleanText(raw.street, 120),
    zip: cleanText(raw.zip, 12),
    city: cleanText(raw.city, 80),
    country: sanitizeCountry(raw.country),
    homepage: normalizeHomepage(raw.homepage),
    phone: cleanText(raw.phone, 40),
    email: cleanText(raw.email, 120),
    openingHours: sanitizeOpeningHours(raw.openingHours),
    closedOnHolidays: Boolean(raw.closedOnHolidays),
    appointmentOnly: Boolean(raw.appointmentOnly),
    openingNote: cleanText(raw.openingNote, 120),
    distances: sanitizeDistances(raw.distances)
  };
}

// Entfernt leere und doppelte Namen, vergibt fehlende/doppelte IDs, sortiert nach Name.
export function sanitizeRangeList(list) {
  return sortByName(sanitizeList(list, sanitizeRange, { newId: () => `r_${createId()}` }));
}

export function findRangeByName(ranges, name) {
  const key = String(name || '').trim().toLowerCase();
  return key ? (ranges || []).find(r => r.name.toLowerCase() === key) || null : null;
}

// Schießstand eines Eintrags: über die ID, sonst (ältere Einträge ohne ID) über den Namen
export function findRangeForState(ranges, state) {
  const id = state && state.rangeId;
  return (id && (ranges || []).find(r => r.id === id)) || findRangeByName(ranges, state && state.location);
}

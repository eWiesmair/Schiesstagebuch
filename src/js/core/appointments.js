// Termine aus dem Outlook-Kalender (Nutzer 2026-12-25): Die App liest nur, gepflegt wird in Outlook.
// Titel: „Typ - Schießstand - Name“ – nur die ersten beiden „ - “ trennen. Statt des Stands geht der ganze Schlüssel
// (core/shortCodes.js): „Training - CS2-K-FSV-25-P10“ füllt auch Waffe, Kaliber, Distanz und Scheibe aus.
// Unbekannter Typ oder Stand: Der Termin bleibt und nennt, was nicht passt. Reine Funktionen.
import { applyProfileToState } from './profiles.js';
import { createStateFromCard } from './cards.js';
import { SESSION_TYPE_PICKER_ORDER, SESSION_TYPES } from './constants.js';
import { cleanText, sortByName } from './format.js';
import { createNewEditorState } from './model.js';
import { cardFromKey, findByShortCode } from './shortCodes.js';

const MS_DAY = 86400000;
/** So weit voraus werden Termine übernommen (Tage) */
export const APPOINTMENT_DAYS = 400;

const letters = (raw) => cleanText(raw, 60).toLowerCase().replace(/[^a-zäöüß]/g, '');
const findType = (raw) => Object.keys(SESSION_TYPES).find(id => letters(SESSION_TYPES[id].label) === letters(raw)) || '';

// Schießstand aus Kürzel oder vollem Namen
function findRange(raw, codes, refs) {
  const name = cleanText(raw, 120).toLowerCase();
  const id = findByShortCode(codes, 'range', raw, refs);
  return (refs.ranges || []).find(r => (id ? r.id === id : r.name.toLowerCase() === name)) || null;
}

/**
 * Termin (core/ics.js) verstehen: { ...Termin, type (Art des Eintrags | ''), typeLabel, name, range | null, card | null, problem }.
 * name: Name des Bewerbs, der Weiterbildung …; card: Kombination aus dem Schlüssel; problem: was nicht passt ('' = alles gut).
 */
export function describeAppointment(raw, codes, refs) {
  const [first, second = '', ...rest] = raw.title.split(/\s+[-–]\s+/);
  const type = findType(first);
  if (!type) {
    return { ...raw, type: '', typeLabel: 'Termin', name: raw.title || 'Ohne Titel', range: null, card: null, problem: `Typ „${cleanText(first, 30)}“ unbekannt` };
  }
  const place = second.trim();
  const card = cardFromKey(place, codes, refs);
  const parts = place.split('-');
  // Schlüssel mit einem unbekannten Teil: Der Stand (dritter Teil) gilt trotzdem
  const range = findRange(place, codes, refs) || (parts.length === 5 ? findRange(parts[2], codes, refs) : null);
  const problem = !place ? 'Schießstand fehlt' : !range && !card ? `Schießstand „${cleanText(place, 40)}“ unbekannt`
    : parts.length === 5 && !card ? `Schlüssel „${cleanText(place, 40)}“ nicht ganz bekannt` : '';
  return { ...raw, type, typeLabel: SESSION_TYPES[type].label, name: rest.join(' - ').trim(), range, card, problem };
}

/** Termine ab heute (day: JJJJ-MM-TT), auch schon begonnene von heute */
export const upcomingAppointments = (list, day) => (list || []).filter(e => e.date >= day);

/** Startseite: nächster Termin und dazu der nächste Bewerb, falls das ein anderer ist. list: verstanden, sortiert, ab heute */
export function homeAppointments(list) {
  const next = list[0];
  const competition = list.find(e => e.type === 'competition');
  return [next, competition !== next ? competition : null].filter(Boolean);
}

/** Tage von day bis zum Termin: „Heute“, „Morgen“, „in 4 Tagen“ */
export function describeDaysUntil(date, day) {
  const days = Math.round((Date.parse(date) - Date.parse(day)) / MS_DAY);
  return days <= 0 ? 'Heute' : days === 1 ? 'Morgen' : `in ${days} Tagen`;
}

/** Gespeicherte Termine prüfen (Zwischenspeicher des Geräts) */
export function sanitizeAppointments(list) {
  return (Array.isArray(list) ? list : []).filter(e => e && typeof e === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)).map(e => ({
    id: cleanText(e.id, 300), date: e.date, time: /^\d{2}:\d{2}$/.test(e.time) ? e.time : '',
    title: cleanText(e.title, 300), location: cleanText(e.location, 300)
  })).filter(e => e.id);
}

/* -------------------------------- Eintrag dazu -------------------------------- */

/** Schon erfasst? Eintrag vom selben Tag mit gleicher Art und gleichem Stand bzw. gleichem Namen, sonst null. */
export function findSessionForAppointment(sessions, a) {
  const name = a.name.toLowerCase();
  return (sessions || []).find(s => s.date === a.date && s.sessionType === a.type
    && ((a.range && s.rangeId === a.range.id) || (name && String(s.competitionName || '').toLowerCase() === name))) || null;
}

/** Neuer Eintrag aus dem Termin: Tag, Art, Stand und Name; mit Schlüssel auch Waffe, Kaliber, Distanz und Scheibe. */
export function createStateFromAppointment(a, refs, { profiles = [], sessions = [] } = {}) {
  const type = a.type || 'training';
  const fields = {
    date: a.date, sessionType: type, competitionName: SESSION_TYPES[type].named ? a.name : '',
    ...(a.range ? { rangeId: a.range.id, location: a.range.name } : {})
  };
  if (a.card && SESSION_TYPES[type].shooting) return createNewEditorState({ ...createStateFromCard(a.card, refs, { profiles, sessions, day: a.date }), ...fields });
  const state = createNewEditorState(fields);
  if (profiles[0]) applyProfileToState(state, profiles[0], refs.targets);
  return state;
}

/* ------------------------------ Link und Auftrag ------------------------------ */

/** Kalender-Link: nur https (webcal:// wird umgeschrieben); Outlooks Ansicht (.html) → Kalenderdatei (.ics). Ungültig → ''. */
export function normalizeCalendarUrl(raw) {
  try {
    const url = new URL(cleanText(raw, 2000).replace(/^webcal:/i, 'https:'));
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    url.pathname = url.pathname.replace(/\/calendar\.html$/i, '/calendar.ics');
    return url.href;
  } catch {
    return '';
  }
}

export const DEFAULT_CALENDAR_SOURCE = { url: '' };
export const sanitizeCalendarSource = (raw) => ({ url: normalizeCalendarUrl(raw && typeof raw === 'object' && typeof raw.url === 'string' ? raw.url : '') });

/** Auftrag für die KI, die Termine in Outlook einträgt: Schreibweise des Titels, Typen und Kürzel der Stände (Nutzer 2026-12-25). */
export function buildCalendarInstructions(codes, ranges = []) {
  const known = sortByName(ranges).filter(r => codes.range[r.id]).map(r => `- ${codes.range[r.id]} = ${r.name}`);
  return `Trage Schießtermine in meinen Outlook-Kalender „Schießen“ ein.

TITEL – genau in dieser Form, getrennt mit Leerzeichen, Bindestrich, Leerzeichen:
Typ - Schießstand - Name

TYP – einer von: ${SESSION_TYPE_PICKER_ORDER.map(id => SESSION_TYPES[id].label).join(', ')}
SCHIESSSTAND – als Kürzel${known.length ? `:\n${known.join('\n')}\nSteht der Ort nicht in der Liste, frag mich nach dem Kürzel.` : ' (ich nenne es dir).'}
NAME – Name des Bewerbs, Kurses usw.; bei Training weglassen

BEISPIELE
Bewerb - ${known.length ? codes.range[sortByName(ranges).find(r => codes.range[r.id]).id] : 'FSV'} - Wintercup
Training - ${known.length ? codes.range[sortByName(ranges).find(r => codes.range[r.id]).id] : 'FSV'}

Nenne ich bei einem Training einen Schlüssel aus fünf Teilen (z. B. CS2-K-FSV-25-P10), schreib ihn unverändert anstelle des Schießstands.
Datum, Beginn und Ende gehören in die Felder des Termins, nicht in den Titel. Ändert sich ein Termin, ändere den vorhandenen, statt einen neuen anzulegen.`;
}

// Termine aus dem Kalender (.ics; Nutzer 2026-12-25): Die App liest nur, gepflegt wird im Kalender.
// Titel: „Typ - Schießstand - Name“ – nur die ersten beiden „ - “ trennen. Statt des Stands geht der ganze Schlüssel
// (core/shortCodes.js): „Training - CS2-K-FSV-25-P10“ füllt auch Waffe, Kaliber, Distanz und Scheibe aus.
// Ohne scharfen Schuss (Weiterbildung, DryFire, Siegerehrung) darf der Stand fehlen: „Weiterbildung - Jagdkurs“ (Nutzer 2026-12-26).
// Weitere Angaben und mehrere Schlüssel stehen in der Notiz (core/appointmentNote.js).
// „Veranstaltung“ (Weihnachtsfeier, Reinigungstag …) steht nur im Kalender: kein Eintrag, der Ort darf frei sein (Nutzer 2026-12-25).
// Unbekannter Typ oder Stand: Der Termin bleibt und nennt, was nicht passt. Reine Funktionen.
import { planEntries, readAppointmentNote } from './appointmentNote.js';
import { applyProfileToState, applyTargetToState } from './profiles.js';
import { createStateFromCard, matchesCardOn } from './cards.js';
import { SESSION_TYPE_PICKER_ORDER, SESSION_TYPES } from './constants.js';
import { cleanText, sortByName } from './format.js';
import { createNewEditorState, resolveFormat } from './model.js';
import { describeFormatLong } from './scoring.js';
import { cardFromKey, findByShortCode, findSameCard } from './shortCodes.js';
import { applyWeaponToState } from './weapons.js';

const MS_DAY = 86400000;
/** So weit voraus werden Termine übernommen (Tage) */
export const APPOINTMENT_DAYS = 400;

/** Allgemeiner Termin: keine Art eines Eintrags (SESSION_TYPES), steht nur da */
export const EVENT_TYPE = 'event';
const EVENT_LABEL = 'Veranstaltung';
const MAX_NOTE = 2000;

const letters = (raw) => cleanText(raw, 60).toLowerCase().replace(/[^a-zäöüß]/g, '');
const findType = (raw) => (letters(raw) === letters(EVENT_LABEL) ? EVENT_TYPE : Object.keys(SESSION_TYPES).find(id => letters(SESSION_TYPES[id].label) === letters(raw)) || '');

// Schießstand aus Kürzel oder vollem Namen
function findRange(raw, codes, refs) {
  const name = cleanText(raw, 120).toLowerCase();
  const id = findByShortCode(codes, 'range', raw, refs);
  return (refs.ranges || []).find(r => (id ? r.id === id : r.name.toLowerCase() === name)) || null;
}

// Titel verstehen (Felder: describeAppointment)
function readTitle(title, codes, refs) {
  const [first, second = '', ...rest] = title.split(/\s+[-–]\s+/);
  const type = findType(first);
  if (!type) return { type: '', typeLabel: 'Termin', name: title || 'Ohne Titel', place: '', range: null, card: null, problem: `Typ „${cleanText(first, 30)}“ unbekannt` };
  const place = second.trim();
  const name = rest.join(' - ').trim();
  if (type === EVENT_TYPE) {
    const range = findRange(place, codes, refs);
    return { type, typeLabel: EVENT_LABEL, name, place: range ? range.name : place, range, card: null, problem: place ? '' : 'Ort fehlt' };
  }
  const card = cardFromKey(place, codes, refs);
  const parts = place.split('-');
  // Schlüssel (IPSC: vier Teile) mit einem unbekannten Teil: Der Stand (dritter Teil) gilt trotzdem
  const named = findRange(place, codes, refs);
  const range = named || (parts.length === 4 || parts.length === 5 ? findRange(parts[2], codes, refs) : null);
  if (!range && !card && !name && !SESSION_TYPES[type].live) {
    return { type, typeLabel: SESSION_TYPES[type].label, name: place, place: '', range, card, problem: '' };
  }
  const problem = !place ? 'Schießstand fehlt' : !range && !card ? `Schießstand „${cleanText(place, 40)}“ unbekannt`
    : !named && !card ? `Schlüssel „${cleanText(place, 40)}“ nicht ganz bekannt` : '';
  return { type, typeLabel: SESSION_TYPES[type].label, name, place: range ? range.name : '', range, card, problem };
}

const compact = (text) => cleanText(text, 300).toLowerCase().replace(/[^\p{L}\d]/gu, '');

/**
 * Termin (core/ics.js) verstehen: { ...Termin, type (Art des Eintrags | EVENT_TYPE | ''), typeLabel, name, place, range | null, card | null, problem,
 * highlight, otherLocation, noteText, noteProblems, entries }.
 * place: Ort zum Anzeigen (Name des Stands, bei einer Veranstaltung auch freier Text);
 * name: Name des Bewerbs, der Weiterbildung …; card: Kombination aus dem Schlüssel; problem: was im Titel nicht passt ('' = alles gut);
 * highlight: Art hervorgehoben wie im Tagebuch (Bewerb, Siegerehrung); otherLocation: Ort des Kalenders, wenn er vom Titel abweicht;
 * noteText: Notiz ohne die verstandenen Zeilen; entries: vorbereitete Einträge (core/appointmentNote.js), bei einer Veranstaltung keine.
 */
export function describeAppointment(raw, codes, refs) {
  const read = readTitle(raw.title, codes, refs);
  const { type, card, range } = read;
  const known = [read.place, raw.title.split(/\s+[-–]\s+/)[1] || ''].map(compact);
  const base = {
    ...raw, ...read, highlight: Boolean(SESSION_TYPES[type] && SESSION_TYPES[type].placement),
    otherLocation: raw.location && !known.includes(compact(raw.location)) ? raw.location : ''
  };
  if (type === EVENT_TYPE) return { ...base, noteText: raw.note || '', noteProblems: [], entries: [] };
  const note = readAppointmentNote(raw.note, codes, refs);
  const plan = planEntries(note, { titleCard: card, range, codes, refs });
  return { ...base, noteText: note.text, noteProblems: [...note.problems, ...plan.problems], entries: plan.entries };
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
    title: cleanText(e.title, 300), location: cleanText(e.location, 300),
    note: String(e.note || '').replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, MAX_NOTE) // Zeilen bleiben
  })).filter(e => e.id);
}

/* -------------------------------- Eintrag dazu -------------------------------- */

/** Name des Eintrags: Name des Termins und Bezeichnung des Schlüssels, „Krampusschießen - Bewerb 2“ */
export const entryName = (a, entry) => [a.name, entry.label].filter(Boolean).join(' - ');

/**
 * Schon erfasst? Eintrag vom selben Tag mit gleicher Art, sonst null. Ein Eintrag je Termin: gleicher Stand oder Name genügt.
 * Mehrere: gleicher Name (mit Bezeichnung) oder gleiche Kombination, solange der Name zu keinem anderen Eintrag des Termins gehört;
 * gibt es dieselbe Kombination am Termin mit anderem Ablauf, muss auch der passen.
 */
export function findSessionForAppointment(sessions, a, entry = a.entries[0], refs = {}) {
  const lower = (text) => String(text || '').toLowerCase();
  const sameDay = (sessions || []).filter(s => s.date === a.date && s.sessionType === a.type);
  const name = entry ? lower(entryName(a, entry)) : '';
  const byName = (n) => (n && sameDay.find(s => lower(s.competitionName) === n)) || null;
  if (a.entries.length < 2) return byName(name) || byName(lower(a.name)) || (a.range && sameDay.find(s => s.rangeId === a.range.id)) || null;
  const others = a.entries.filter(e => e !== entry && e.label).map(e => lower(entryName(a, e)));
  const twin = a.entries.some(e => e !== entry && !e.label && !entry.label && findSameCard([{ ...e.card, id: 'other' }], entry.card));
  const sameFormat = (s) => !twin || !entry.format || Object.entries(entry.format).every(([key, value]) => key === 'ipsc' || s[key] === value);
  return (entry.label && byName(name)) || sameDay.find(s => matchesCardOn(s, entry.card, refs, a.date) && sameFormat(s) && !others.includes(lower(s.competitionName))) || null;
}

/** Vorbereitete Angaben zum Anzeigen: [{ label, value }]; nur, was die Art des Eintrags kennt */
export function describePlannedEntry(a, entry) {
  const type = SESSION_TYPES[a.type || 'training'];
  const scored = type.shooting || type.result;
  const { mode } = entry;
  return [
    ['Waffe', type.weapon && entry.weapon ? [entry.weapon.name, entry.caliber].filter(Boolean).join(' · ') : ''],
    ['Munition', type.live && entry.ammo ? entry.ammo.name : ''],
    ['Distanz', type.distance && mode !== 'ipsc' ? entry.distance : ''],
    ['Scheibe', scored && entry.target ? entry.target.name : ''],
    ['Wertung', scored && entry.profile ? entry.profile.name : ''],
    ['Ablauf', type.shooting && entry.format ? describeFormatLong({ scoringMode: mode, ...resolveFormat({ scoringMode: mode, ...entry.format }) }) : '']
  ].filter(([, value]) => value).map(([label, value]) => ({ label, value }));
}

/** Neuer Eintrag aus dem Termin: Tag, Art, Stand und Name; aus Schlüssel und Notiz auch Waffe, Kaliber, Munition, Distanz, Scheibe, Wertung und Ablauf. */
export function createStateFromAppointment(a, refs, { sessions = [], entry = a.entries[0] } = {}) {
  const type = a.type || 'training';
  const { profiles = [], targets = [] } = refs;
  const { card, weapon, caliber, distance, target, innerScoring, ammo, profile, format } = entry;
  const fields = {
    date: a.date, sessionType: type, competitionName: SESSION_TYPES[type].named ? entryName(a, entry) : '',
    ...(a.range ? { rangeId: a.range.id, location: a.range.name } : {})
  };
  let state;
  if (card && SESSION_TYPES[type].shooting) {
    state = createNewEditorState({ ...createStateFromCard(card, refs, { sessions, day: a.date }), ...fields });
  } else {
    state = createNewEditorState({ ...fields, distance });
    if (weapon) Object.assign(applyWeaponToState(state, weapon), caliber ? { weaponCaliber: caliber } : {});
    if (target && !profile) applyTargetToState(state, target, { innerScoring, profiles, targets });
    else if (!profile && profiles[0]) applyProfileToState(state, profiles[0], targets);
  }
  if (profile) applyProfileToState(state, profile, targets);
  if (ammo) Object.assign(state, { ammoId: ammo.id, ammo: ammo.name });
  return createNewEditorState({ ...state, ...(format || {}) });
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
  const example = known.length ? codes.range[sortByName(ranges).find(r => codes.range[r.id]).id] : 'FSV';
  const withoutRange = SESSION_TYPE_PICKER_ORDER.filter(id => !SESSION_TYPES[id].live).map(id => SESSION_TYPES[id].label).join(', ');
  return `Trage Schießtermine in meinen Outlook-Kalender „Schießen“ ein.

TITEL – genau in dieser Form, getrennt mit Leerzeichen, Bindestrich, Leerzeichen:
Typ - Schießstand - Name

TYP – einer von: ${SESSION_TYPE_PICKER_ORDER.map(id => SESSION_TYPES[id].label).join(', ')}, ${EVENT_LABEL}
${EVENT_LABEL} ist alles ohne Schießen, z. B. Weihnachtsfeier oder Reinigungstag; statt des Schießstands geht dort auch ein anderer Ort.
SCHIESSSTAND – als Kürzel${known.length ? `:\n${known.join('\n')}\nSteht der Ort nicht in der Liste, frag mich nach dem Kürzel.` : ' (ich nenne es dir).'}
NAME – Name des Bewerbs, Kurses usw.; bei Training weglassen
OHNE SCHIESSSTAND – nur bei ${withoutRange}, z. B. reine Theorie: Schießstand weglassen, also Typ - Name

BEISPIELE
Bewerb - ${example} - Wintercup
Training - ${example}
Weiterbildung - Jagdkurs
${EVENT_LABEL} - ${example} - Weihnachtsfeier

BESCHREIBUNG – nenne ich Angaben zum Eintrag, kommt jede in eine eigene Zeile, genau so geschrieben, wie ich sie nenne:
- Schlüssel aus fünf Teilen, z. B. CS2-K-FSV-25-P10, bei IPSC aus vier ohne Distanz, z. B. CS2-K-FSV-IPMI; bei mehreren Bewerben am selben Termin je Bewerb eine Zeile mit Bezeichnung, z. B. Bewerb 2: CS2-K-FSV-25-P10
- einzelne Angaben: Waffe: …, Kaliber: …, Distanz: …, Wertung: …, Munition: …
- Runden x Schuss je Runde: bei mehreren Bewerben hinter dem jeweiligen Schlüssel, z. B. Bewerb 2: CS2-K-FSV-25-P10 3x10; gilt es für alle, eine Zeile Ablauf: 3x10, bei IPSC Ablauf: 8+4 (Papierziele + Stahlziele)
Erfinde keine Kürzel und lass weg, was ich nicht nenne.

Datum, Beginn und Ende gehören in die Felder des Termins, nicht in den Titel, alles Weitere (z. B. Nennschluss) in die Beschreibung. Ändert sich ein Termin, ändere den vorhandenen, statt einen neuen anzulegen.`;
}

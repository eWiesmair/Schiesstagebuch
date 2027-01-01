// Termine aus dem Kalender (.ics; Nutzer 2026-12-25): Die App liest nur, gepflegt wird im Kalender.
// Titel: „Typ - Schießstand - Name“ – nur die ersten beiden „ - “ trennen. Statt des Stands geht der ganze Schlüssel
// (core/shortCodes.js): „Training - CS2-K-FSV-25-P10“ füllt auch Waffe, Kaliber, Distanz und Scheibe aus.
// Ohne scharfen Schuss (Weiterbildung, DryFire, Siegerehrung) darf der Stand fehlen: „Weiterbildung - Jagdkurs“ (Nutzer 2026-12-26).
// Weitere Angaben und mehrere Schlüssel stehen in der Notiz (core/appointmentNote.js).
// „Veranstaltung“ (Weihnachtsfeier, Reinigungstag …) steht nur im Kalender: kein Eintrag, der Ort darf frei sein (Nutzer 2026-12-25).
// Unbekannter Typ oder Stand: Der Termin bleibt und nennt, was nicht passt. Reine Funktionen.
import { buildAppointmentLink } from './appointmentLink.js';
import { describeFormatProblem, parseFormat, planEntries, readAppointmentNote } from './appointmentNote.js';
import { applyProfileToState, applyTargetToState } from './profiles.js';
import { createStateFromCard, describeCardStance, matchesCardOn, sameDistanceAsCard, sameGunAsCard } from './cards.js';
import { SESSION_TYPE_PICKER_ORDER, SESSION_TYPES } from './constants.js';
import { cleanText, sortByName } from './format.js';
import { listKeyExtras } from './keyExtras.js';
import { createNewEditorState, resolveFormat } from './model.js';
import { describeFormatLong } from './scoring.js';
import { getStages } from './stages.js';
import { findByShortCode, findSameCard, readCardKey } from './shortCodes.js';
import { applyWeaponToState } from './weapons.js';

const MS_DAY = 86400000;
/** So weit voraus werden Termine übernommen (Tage) */
export const APPOINTMENT_DAYS = 400;
/** So lange bleiben vergangene Termine am Gerät (Tage): nur für die Suche nach einem Foto von früher (core/cardEntry.js) */
export const APPOINTMENT_PAST_DAYS = 14;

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
  const read = readCardKey(place, codes, refs); // auch mit Ablauf und Zusätzen wie in der Notiz
  const { card, format: rawFormat } = read;
  const format = card && rawFormat ? parseFormat(rawFormat) : null;
  const parts = read.key.split('-');
  // Schlüssel (IPSC: vier Teile) mit einem unbekannten Teil: Der Stand (dritter Teil) gilt trotzdem
  const named = findRange(place, codes, refs);
  const range = named || (parts.length === 4 || parts.length === 5 ? findRange(parts[2], codes, refs) : null);
  if (!range && !card && !name && !SESSION_TYPES[type].live) {
    return { type, typeLabel: SESSION_TYPES[type].label, name: place, place: '', range, card, problem: '' };
  }
  const problem = !place ? 'Schießstand fehlt' : !range && !card ? `Schießstand „${cleanText(place, 40)}“ unbekannt`
    : !named && !card ? `Schlüssel „${cleanText(place, 40)}“ nicht vollständig bekannt`
      : rawFormat && !format ? describeFormatProblem(rawFormat) : read.problems.join(' · ');
  return { type, typeLabel: SESSION_TYPES[type].label, name, place: range ? range.name : '', range, card, format, problem };
}

const compact = (text) => cleanText(text, 300).toLowerCase().replace(/[^\p{L}\d]/gu, '');

/**
 * Termin (core/ics.js) verstehen: { ...Termin, type (Art des Eintrags | EVENT_TYPE | ''), typeLabel, name, place, range | null, card | null, problem,
 * highlight, otherLocation, noteText, noteProblems, noteHint, entries }.
 * place: Ort zum Anzeigen (Name des Stands, bei einer Veranstaltung auch freier Text);
 * name: Name des Bewerbs, der Weiterbildung …; card: Kombination aus dem Schlüssel; problem: was im Titel nicht passt ('' = alles gut);
 * highlight: Art hervorgehoben wie im Tagebuch (Bewerb, Siegerehrung); otherLocation: Ort des Kalenders, wenn er vom Titel abweicht;
 * noteText: Notiz ohne die verstandenen Angaben; noteHint: Text ohne Kommentarzeichen (nur ein Hinweis); entries: vorbereitete Einträge (core/appointmentNote.js), bei einer Veranstaltung keine.
 */
export function describeAppointment(raw, codes, refs) {
  const read = readTitle(raw.title, codes, refs);
  const { type, card, format, range } = read;
  const known = [read.place, raw.title.split(/\s+[-–]\s+/)[1] || ''].map(compact);
  const base = {
    ...raw, ...read, highlight: Boolean(SESSION_TYPES[type] && SESSION_TYPES[type].placement),
    otherLocation: raw.location && !known.includes(compact(raw.location)) ? raw.location : ''
  };
  if (type === EVENT_TYPE) return { ...base, noteText: raw.note || '', noteProblems: [], noteHint: '', entries: [] };
  const note = readAppointmentNote(raw.note, codes, refs);
  const plan = planEntries(note, { titleCard: card, titleFormat: format, range, codes, refs });
  return { ...base, noteText: note.text, noteProblems: [...note.problems, ...plan.problems], noteHint: note.hint, entries: plan.entries };
}

/** Termine ab heute (day: JJJJ-MM-TT), auch schon begonnene von heute */
export const upcomingAppointments = (list, day) => (list || []).filter(e => e.date >= day);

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

// „8+4“ in der Notiz: eine Stage mit diesen Zielen
const stageFromFormat = ({ paperTargets, steelTargets }) => ({ paperTargets, steelTargets });

// Ablauf des Termins im Eintrag? IPSC: die erste Stage hat diese Ziele
function formatFits(session, format) {
  const source = (format.ipsc ? getStages(session)[0] : session) || {};
  return Object.entries(format).every(([key, value]) => key === 'ipsc' || source[key] === value);
}

// Eintrag des Termins → erfasster Eintrag, jeder erfasste nur einmal
function createClaims(entries) {
  const claimed = new Map();
  const taken = new Set();
  return {
    get: (e) => claimed.get(e) || null,
    open: () => entries.filter(e => !claimed.has(e)),
    free: (list) => list.filter(s => !taken.has(s)),
    set: (e, s) => { if (e && s && !claimed.has(e) && !taken.has(s)) { claimed.set(e, s); taken.add(s); } }
  };
}

// Verknüpfte Einträge gehören sicher zu diesem Termin: gleicher Schlüssel; wurde die Notiz inzwischen geändert, der passende (mit Ablauf),
// sonst der an derselben Stelle, sonst der nächste offene
function claimLinked(claims, linked, a, refs) {
  const linkOf = (e) => buildAppointmentLink(a, e);
  const pass = (fits) => claims.free(linked).forEach(s => claims.set(claims.open().find(e => fits(s, e)), s));
  pass((s, e) => s.appointment.key === linkOf(e).key && s.appointment.index === linkOf(e).index);
  pass((s, e) => s.appointment.key === linkOf(e).key);
  pass((s, e) => matchesCardOn(s, e.card, refs, a.date) && (!e.format || formatFits(s, e.format)));
  pass((s, e) => s.appointment.index === linkOf(e).index);
  pass(() => true);
}

/**
 * Schon gestartet oder erfasst? Eintrag aus sessions, sonst null. Zuerst zählt die feste Verknüpfung (Feld appointment, Nutzer 2026-12-30),
 * egal was am Eintrag geändert wurde. Einträge ohne sie (früher oder anders angelegt) müssen vom selben Tag und gleicher Art sein.
 * Ein Eintrag je Termin: gleicher Stand oder Name genügt. Mehrere: gleicher Name (mit Bezeichnung) oder gleiche Kombination; jeder erfasste
 * Eintrag zählt nur einmal, zwei gleiche Schlüssel brauchen also zwei. Gibt es dieselbe Kombination am Termin mit anderem Ablauf, geht der
 * passende vor. Was dann noch offen ist, bekommt den übrigen Eintrag mit gleicher Waffe (Scheibe, Distanz oder Ablauf ausgebessert).
 * otherIds: Kennungen aller geholten Termine – was mit einem anderen davon verknüpft ist, zählt hier nicht.
 */
export function findSessionForAppointment(sessions, a, entry = a.entries[0], refs = {}, { otherIds = [] } = {}) {
  const lower = (text) => String(text || '').toLowerCase();
  const linkedTo = (s) => (s.appointment ? s.appointment.id : '');
  const byCreated = (last) => (x, y) => String(x.createdAt || last).localeCompare(String(y.createdAt || last));
  const linked = (sessions || []).filter(s => a.id && linkedTo(s) === a.id).sort(byCreated('~')); // noch nicht gespeichert: zuletzt
  const others = new Set(otherIds);
  const sameDay = (sessions || []).filter(s => s.date === a.date && s.sessionType === a.type && !linked.includes(s) && !others.has(linkedTo(s)));
  const byName = (n) => (n && sameDay.find(s => lower(s.competitionName) === n)) || null;
  if (a.entries.length < 2) {
    return linked[0] || byName(entry ? lower(entryName(a, entry)) : '') || byName(lower(a.name)) || (a.range && sameDay.find(s => s.rangeId === a.range.id)) || null;
  }

  const claims = createClaims(a.entries);
  claimLinked(claims, linked, a, refs);
  claims.open().filter(e => e.label).forEach(e => claims.set(e, byName(lower(entryName(a, e)))));
  // Der zuerst angelegte gehört zum ersten Schlüssel; Schlüssel mit Ablauf wählen vor denen ohne
  const inOrder = [...sameDay].sort(byCreated(''));
  const formatOf = (e) => JSON.stringify(e.format);
  const hasTwin = (e) => a.entries.some(o => o !== e && !o.label && !e.label && formatOf(o) !== formatOf(e) && findSameCard([{ ...o.card, id: 'other' }], e.card));
  const sameFormat = (s, e) => !e.format || !hasTwin(e) || formatFits(s, e.format);
  const open = claims.open();
  [...open.filter(e => e.format), ...open.filter(e => !e.format)]
    .forEach(e => claims.set(e, claims.free(inOrder).find(s => matchesCardOn(s, e.card, refs, a.date) && sameFormat(s, e))));
  // Ausgebessert: gleiche Waffe, dazu Stand oder Name; je mehr von Distanz und Ablauf noch stimmt, desto eher
  const samePlace = (s, e) => s.rangeId === e.card.rangeId || Boolean(a.name && lower(s.competitionName) === lower(a.name));
  const score = (s, e) => Number(sameDistanceAsCard(s, e.card)) + Number(Boolean(e.format) && formatFits(s, e.format));
  [2, 1, 0].forEach(n => claims.open().forEach(e => claims.set(e, claims.free(inOrder).find(s => samePlace(s, e) && sameGunAsCard(s, e.card, refs) && score(s, e) === n))));
  return claims.get(entry);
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
    ['Anschlag', type.position && entry.weapon ? describeCardStance(entry.stance) : ''],
    ['Ablauf', type.shooting && entry.format ? describeFormatLong({ scoringMode: mode, ...resolveFormat({ scoringMode: mode, ...entry.format }) }) : '']
  ].filter(([, value]) => value).map(([label, value]) => ({ label, value }));
}

/** Neuer Eintrag aus dem Termin: Tag, Art, Stand und Name; dazu die Verknüpfung mit dem Termin; aus Schlüssel und Notiz auch Waffe, Kaliber, Munition, Distanz, Scheibe, Wertung und Ablauf.
 * shots: Anzahl Treffer im Link, gilt ohne Ablauf wie bei createStateFromCard. */
export function createStateFromAppointment(a, refs, { sessions = [], entry = a.entries[0], shots = 0 } = {}) {
  const type = a.type || 'training';
  const { profiles = [], targets = [] } = refs;
  const { card, weapon, caliber, distance, target, innerScoring, ammo, profile, format } = entry;
  const appointment = buildAppointmentLink(a, entry);
  const fields = {
    ...(appointment ? { appointment } : {}), date: a.date, sessionType: type, competitionName: SESSION_TYPES[type].named ? entryName(a, entry) : '',
    ...(a.range ? { rangeId: a.range.id, location: a.range.name } : {})
  };
  let state;
  if (card && SESSION_TYPES[type].shooting) {
    state = createNewEditorState({ ...createStateFromCard(card, refs, { sessions, day: a.date, shots }), ...fields });
  } else {
    state = createNewEditorState({ ...fields, distance });
    if (weapon) Object.assign(applyWeaponToState(state, weapon), caliber ? { weaponCaliber: caliber } : {});
    if (target && !profile) applyTargetToState(state, target, { innerScoring, profiles, targets });
    else if (!profile && profiles[0]) applyProfileToState(state, profiles[0], targets);
  }
  if (profile) applyProfileToState(state, profile, targets);
  if (ammo) Object.assign(state, { ammoId: ammo.id, ammo: ammo.name });
  Object.assign(state, entry.stance || {});
  if (format && format.ipsc) return createNewEditorState({ ...state, stages: [stageFromFormat(format)] });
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

// Feste Kürzel des Anschlags für den Auftrag: „  KH Körperhaltung: LI Liegend, SI Sitzend, …“
const extrasList = () => listKeyExtras().filter(x => x.key !== 'AB')
  .map(x => `  ${x.key} ${x.label}: ${x.values.map(v => `${v.code} ${v.text}`).join(', ')}`).join('\n');

/** Auftrag für die KI, die Termine in den Kalender einträgt: Schreibweise des Titels, Typen, Kürzel der Stände und der Zusätze (Nutzer 2026-12-25, 2027-01-01). */
export function buildCalendarInstructions(codes, ranges = []) {
  const known = sortByName(ranges).filter(r => codes.range[r.id]).map(r => `- ${codes.range[r.id]} = ${r.name}`);
  const example = known.length ? codes.range[sortByName(ranges).find(r => codes.range[r.id]).id] : 'DS';
  const withoutRange = SESSION_TYPE_PICKER_ORDER.filter(id => !SESSION_TYPES[id].live).map(id => SESSION_TYPES[id].label).join(', ');
  return `Trage Schießtermine in meinen Kalender ein. Nenne ich keinen, frag nach, welcher es sein soll.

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

BESCHREIBUNG – nenne ich Angaben zum Eintrag, kommen sie so hinein, wie ich sie nenne:
- je Eintrag ein durchgängiger Schlüssel ohne Leerzeichen: Waffe-Kaliber-Schießstand-Distanz-Wertung, z. B. DP-9-DS-25-P10, bei IPSC ohne Distanz, z. B. DP-9-DS-IPMI
- Zusätze hängen mit / direkt am Schlüssel, je Zusatz KÜRZEL=WERT, Reihenfolge egal
- Ablauf als Zusatz AB: Runden x Schuss je Runde, z. B. DP-9-DS-25-P10/AB=3x10, bei IPSC Papierziele + Stahlziele, z. B. DP-9-DS-IPMI/AB=8+4
- Anschlag nur bei Langwaffen, als Zusatz mit festen Werten:
${extrasList()}
  z. B. DB-308-DS-100-P10/AB=3x10/KH=LI/AV=BP
- mehrere Einträge: je Schlüssel eine Zeile, auch zweimal derselbe; eine Bezeichnung kommt davor, z. B. Bewerb 2: DP-9-DS-25-P10/AB=3x10
- einzelne Angaben ohne Schlüssel: Waffe: …, Kaliber: …, Distanz: …, Wertung: …, Munition: …, Ablauf: …
- jeder andere Text (z. B. Nennschluss) steht zwischen /* und */, auch über mehrere Zeilen: /* Nennschluss 1.12. */; bei ${EVENT_LABEL} ohne diese Zeichen
DP, DB, 9, 308 und DS sind nur Beispiele. Erfinde keine Kürzel und lass weg, was ich nicht nenne.

Datum, Beginn und Ende gehören in die Felder des Termins, nicht in den Titel. Ändert sich ein Termin, ändere den vorhandenen, statt einen neuen anzulegen.`;
}

// Scheibenkarte → welcher Eintrag? Reihenfolge (Nutzer 2026-12-30): offener Eintrag, Tagebuch, Termine des Tages (Schlüssel in
// Titel oder Notiz), sonst ein neues Training. Passt mehreres und ist ein Termin dabei, entscheidet der Nutzer; der offene Eintrag geht
// ohne Frage weiter, solange er eine leere Runde hat. Termine ohne Schlüssel zählen nicht. Ohne Termin gilt die Regel aus core/cards.js.
// Reine Funktionen.
import { buildAppointmentLink } from './appointmentLink.js';
import { entryName, findSessionForAppointment } from './appointments.js';
import { findSessionForCard, matchesCardOn } from './cards.js';
import { SESSION_TYPES } from './constants.js';
import { resolveFormat } from './model.js';
import { describeFormatLong, getRoundsCount } from './scoring.js';
import { isShootingSession } from './sessionType.js';
import { findSameCard } from './shortCodes.js';

const isFilled = (row) => row.some(Boolean);
const lower = (text) => String(text || '').toLowerCase();

// Leere Runde für die nächsten Treffer? Ohne Scheibe (IPSC, Fallscheiben) kommen keine Treffer aus dem Foto: immer ja
const hasFreeRound = (state) => !state.target || (state.rounds || []).some(row => !isFilled(row));

// Tagebuch mit dem Stand des Editors statt des gespeicherten; ein noch nicht gespeicherter Eintrag gilt als der jüngste
function withOpenEntry(sessions, state) {
  if (!state) return { all: sessions, open: null };
  if (state.id && sessions.some(s => s.id === state.id)) return { all: sessions.map(s => (s.id === state.id ? state : s)), open: state };
  const open = { ...state, createdAt: state.createdAt || '9999' };
  return { all: [...sessions, open], open };
}

// Vorbereitete Einträge der Termine mit dem Schlüssel der Karte: [{ a, entry, session: erfasster Eintrag | null }]. Es zählt die feste Verknüpfung
// (core/appointmentLink.js), ohne sie Name und Kombination; was mit einem anderen Termin (otherIds) verknüpft ist, gehört nicht dazu.
function findPlanned(appointments, all, card, refs, day, otherIds) {
  const taken = new Set();
  const planned = [];
  appointments.filter(a => a.date === day && isShootingSession({ sessionType: a.type })).forEach(a => {
    a.entries.filter(e => e.card && findSameCard([{ ...e.card, id: 'other' }], card)).forEach(entry => {
      const free = (s) => matchesCardOn(s, card, refs, day) && !taken.has(s);
      const linkedTo = (s) => (s.appointment ? s.appointment.id : '');
      let session = findSessionForAppointment(all, a, entry, refs, { otherIds });
      if (session && !free(session)) {
        // Verknüpft oder unter seinem Namen erfasst, aber mit anderen Angaben: erledigt. Sonst gehört der Fund zu etwas anderem (nur Stand oder Waffe gleich)
        const link = linkedTo(session) === a.id && buildAppointmentLink(a, entry);
        const linked = link && (session.appointment.key === link.key || session.appointment.index === link.index); // sonst nur ein übriger Eintrag des Termins
        const own = linked || [entryName(a, entry), a.name].some(n => n && lower(n) === lower(session.competitionName));
        if (own && !taken.has(session)) return;
        session = a.entries.length < 2 ? all.find(s => s.sessionType === a.type && free(s) && !otherIds.includes(linkedTo(s))) || null : null;
      }
      if (session) taken.add(session);
      planned.push({ a, entry, session });
    });
  });
  return planned;
}

/**
 * Eintrag zu einer Karte bestimmen. appointments: Termine (describeAppointment), day: JJJJ-MM-TT; otherIds: Kennungen aller geholten Termine.
 * Liefert { choice, options }. Möglichkeit: { kind: 'open' | 'session' | 'appointment', session, a, entry } –
 * 'open' = im Editor, 'session' = im Tagebuch, 'appointment' = vom Termin zu starten (a, entry; bei den anderen nur, wenn sie zu einem Termin gehören).
 * choice null: options leer → neuer Eintrag aus der Karte, sonst fragen.
 */
export function planCardEntry({ state, sessions = [], card, refs, day, appointments = [], otherIds = appointments.map(a => a.id) }) {
  const { all, open } = withOpenEntry(sessions, state);
  const option = (session, from = {}) => ({ kind: session === open ? 'open' : 'session', session, ...from });
  const isOpen = matchesCardOn(open, card, refs, day);
  const planned = findPlanned(appointments, all, card, refs, day, otherIds);
  if (!planned.length) {
    const session = isOpen ? open : findSessionForCard(sessions, card, refs, day);
    const choice = session ? option(session) : null;
    return { choice, options: choice ? [choice] : [] };
  }
  const options = planned.map(({ a, entry, session }) => (session ? option(session, { a, entry }) : { kind: 'appointment', session: null, a, entry }));
  all.filter(s => matchesCardOn(s, card, refs, day) && !options.some(o => o.session === s))
    .sort((x, y) => String(y.createdAt || '').localeCompare(String(x.createdAt || '')))
    .forEach(s => options.push(option(s)));
  const current = options.find(o => o.kind === 'open');
  const choice = options.length === 1 ? options[0] : current && hasFreeRound(current.session) ? current : null;
  return { choice, options };
}

/** Name einer Möglichkeit: „Wintercup - Bewerb 2“, ohne Bezeichnung „Wintercup - Eintrag 2“, ohne Namen „Training, 09:00“ */
export function nameCardOption({ session, a, entry }) {
  if (!a) return session.competitionName || SESSION_TYPES[session.sessionType].label;
  const number = !entry.label && a.entries.length > 1 ? `Eintrag ${a.entries.indexOf(entry) + 1}` : '';
  const base = entryName(a, entry) || [a.typeLabel, a.time].filter(Boolean).join(', ');
  return [base, number].filter(Boolean).join(' - ');
}

/** Möglichkeit zum Anzeigen: { title, subtitle, action } */
export function describeCardOption(o) {
  const { session, a, entry } = o;
  const title = nameCardOption(o);
  if (!session) {
    const format = entry.format ? describeFormatLong({ scoringMode: entry.mode, ...resolveFormat({ scoringMode: entry.mode, ...entry.format }) }) : '';
    return { title, subtitle: [format, 'noch nicht begonnen'].filter(Boolean).join(' · '), action: 'Starten' };
  }
  const filled = (session.rounds || []).filter(isFilled).length;
  const status = !session.target ? '' : filled ? `${filled} von ${getRoundsCount(session)} Runden belegt` : 'noch keine Treffer';
  return { title, subtitle: [describeFormatLong(session), status, a ? '' : 'ohne Termin'].filter(Boolean).join(' · '), action: 'Fortsetzen' };
}

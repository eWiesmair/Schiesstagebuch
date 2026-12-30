// Verknüpfung eines Eintrags mit dem Termin, aus dem er gestartet wurde (Nutzer 2026-12-30): Feld appointment am Eintrag,
// { id: Kennung aus dem Kalender, key: Schlüssel des vorbereiteten Eintrags, index: seine Stelle im Termin }.
// Fehlt bei allen anderen Einträgen (ein leerer Wert würde deren Prüfsumme ändern). Zuordnung: core/appointments.js. Reine Funktionen.
import { cleanText } from './format.js';

/** Gespeicherte Verknüpfung prüfen; ohne Kennung null */
export function normalizeAppointmentLink(raw) {
  const id = raw && typeof raw === 'object' ? cleanText(raw.id, 300) : '';
  if (!id) return null;
  return { id, key: cleanText(raw.key, 200), index: Number.isInteger(raw.index) && raw.index > 0 && raw.index < 1000 ? raw.index : 0 };
}

const keyOf = (entry) => [entry.label, entry.card ? entry.card.name : '', entry.format ? Object.values(entry.format).join('x') : ''].join('|');

/** Verknüpfung für den Eintrag entry des Termins a; null ohne feste Kennung (Kalender ohne UID: die Nummer wechselt bei jedem Abruf) */
export function buildAppointmentLink(a, entry) {
  if (!a.id || /^ohne-uid-/.test(a.id)) return null;
  return normalizeAppointmentLink({ id: a.id, key: keyOf(entry), index: a.entries.indexOf(entry) });
}

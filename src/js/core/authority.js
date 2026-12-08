// Nachweis: Behördenkontakte, Kontrollen und Überprüfungen – reine Funktionen.
import { createId } from './model.js';

export const AUTHORITY_TYPES = [
  { id: 'check', label: 'Kontrolle / Überprüfung', short: 'Kontrolle' },
  { id: 'contact', label: 'Kontakt / Gespräch', short: 'Kontakt' },
  { id: 'letter', label: 'Schreiben / Bescheid', short: 'Schreiben' },
  { id: 'application', label: 'Antrag / Meldung', short: 'Antrag' },
  { id: 'other', label: 'Sonstiges', short: 'Sonstiges' }
];

export const AUTHORITY_RESULTS = [
  { id: '', label: 'Keine Angabe' },
  { id: 'ok', label: 'Ohne Beanstandung' },
  { id: 'issue', label: 'Mit Beanstandung' },
  { id: 'pending', label: 'Offen / in Bearbeitung' }
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const clean = (v, max) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
// Notiz: Zeilenumbrüche bleiben erhalten, sonst wie clean
const cleanText = (v, max) => String(v === null || v === undefined ? '' : v)
  .replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n')
  .replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const isoDate = (v) => (typeof v === 'string' && ISO.test(v.trim()) ? v.trim() : '');
const validTs = (v) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : '');

const findType = (id) => AUTHORITY_TYPES.find(t => t.id === id) || AUTHORITY_TYPES[AUTHORITY_TYPES.length - 1];
export const authorityTypeLabel = (id, short = false) => (short ? findType(id).short : findType(id).label);
export const authorityResultLabel = (id) => (AUTHORITY_RESULTS.find(r => r.id === id) || AUTHORITY_RESULTS[0]).label;

/**
 * Ein Eintrag: { id, date, type, authority, person, reference, subject, result, followUp, note, updatedAt }
 * Pflicht: gültiges Datum und Behörde. Sonst null.
 */
export function sanitizeAuthorityEntry(raw, nowIso = new Date().toISOString()) {
  if (!raw || typeof raw !== 'object') return null;
  const date = isoDate(raw.date);
  const authority = clean(raw.authority, 120);
  if (!date || !authority) return null;
  return {
    id: clean(raw.id, 80) || `a_${createId()}`,
    date,
    type: AUTHORITY_TYPES.some(t => t.id === raw.type) ? raw.type : 'other',
    authority,
    person: clean(raw.person, 120),
    reference: clean(raw.reference, 80),
    subject: clean(raw.subject, 200),
    result: AUTHORITY_RESULTS.some(r => r.id === raw.result) ? raw.result : '',
    followUp: isoDate(raw.followUp),
    note: cleanText(raw.note, 2000),
    updatedAt: validTs(raw.updatedAt) || nowIso
  };
}

// Neueste zuerst (Datum, dann zuletzt bearbeitet)
const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt);

// Ungültige Einträge entfernen, doppelte IDs: neuester Stand gewinnt.
export function sanitizeAuthorityLog(list, nowIso) {
  const byId = new Map();
  (Array.isArray(list) ? list : []).forEach(raw => {
    const e = sanitizeAuthorityEntry(raw, nowIso);
    if (!e) return;
    const prev = byId.get(e.id);
    if (!prev || Date.parse(e.updatedAt) > Date.parse(prev.updatedAt)) byId.set(e.id, e);
  });
  return [...byId.values()].sort(newestFirst);
}

/**
 * Import zusammenführen: neue IDs werden ergänzt, vorhandene nur durch neuere Stände ersetzt.
 * Liefert { list, added, updated }.
 */
export function mergeAuthorityLog(existing, incoming, nowIso) {
  const current = sanitizeAuthorityLog(existing, nowIso);
  const map = new Map(current.map(e => [e.id, e]));
  let added = 0;
  let updated = 0;
  sanitizeAuthorityLog(incoming, nowIso).forEach(e => {
    const prev = map.get(e.id);
    if (!prev) { map.set(e.id, e); added += 1; return; }
    if (Date.parse(e.updatedAt) > Date.parse(prev.updatedAt)) { map.set(e.id, e); updated += 1; }
  });
  return { list: [...map.values()].sort(newestFirst), added, updated };
}

// Fällige Wiedervorlage: Datum gesetzt, nicht in der Zukunft, und nicht ohne Beanstandung erledigt
export const isFollowUpDue = (e, todayIso) => Boolean(e.followUp && e.followUp <= todayIso && e.result !== 'ok');

/**
 * Kurzüberblick für Startseite und Nachweis-Seite:
 * { count, lastCheck (Eintrag | null), nextFollowUp (Eintrag | null), dueCount }
 */
export function summarizeAuthorityLog(list, todayIso) {
  const entries = Array.isArray(list) ? list : [];
  const lastCheck = entries.filter(e => e.type === 'check').sort(newestFirst)[0] || null;
  const open = entries.filter(e => e.followUp && e.result !== 'ok').sort((a, b) => a.followUp.localeCompare(b.followUp));
  return {
    count: entries.length,
    lastCheck,
    nextFollowUp: open[0] || null,
    dueCount: open.filter(e => isFollowUpDue(e, todayIso)).length
  };
}

// Bisher eingetragene Behörden (für Vorschläge im Formular), alphabetisch, ohne Dubletten
export function listAuthorities(list) {
  const seen = new Map();
  (Array.isArray(list) ? list : []).forEach(e => {
    const key = e.authority.toLowerCase();
    if (!seen.has(key)) seen.set(key, e.authority);
  });
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'de'));
}

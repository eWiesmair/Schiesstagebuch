// Demo-Daten (public/vorlagen/demo.json, erzeugt mit scripts/demo.mjs): prüfen, Datumswerte einsetzen, speicherfertig
// machen. Reine Funktionen; Laden und Entfernen: ui/demo.js.
import { sanitizeAppointments } from './appointments.js';
import { normalizeImportedSession } from './backup.js';
import { SHOOTER_META_KEY } from './journal.js';
import { MASTER_LISTS } from './masterLists.js';
import { hasShooter, sanitizeShooter } from './people.js';
import { DEFAULT_SCORING_PROFILES } from './profiles.js';
import { SHARED_SETTINGS } from './settings.js';
import { defaultTargets } from './targets.js';

export function isDemoFile(parsed) {
  return Boolean(parsed && typeof parsed === 'object' && parsed.kind === 'demo' && Array.isArray(parsed.entries) && parsed.entries.length);
}

// „@-12“ → Tag vor 12 Tagen (JJJJ-MM-TT), „@+12“ → in 12 Tagen (Termine), „@-12T17:30:00.000Z“ → Zeitpunkt an diesem Tag;
// so wirken die Daten immer aktuell
const RELATIVE_DATE = /^@([+-]\d{1,4})(T[\d:.]+Z)?$/;

export function resolveDemoDates(value, todayIso) {
  if (typeof value === 'string') {
    const m = RELATIVE_DATE.exec(value);
    if (!m) return value;
    const day = new Date(`${todayIso}T00:00:00.000Z`);
    day.setUTCDate(day.getUTCDate() + Number(m[1]));
    return `${day.toISOString().slice(0, 10)}${m[2] || ''}`;
  }
  if (Array.isArray(value)) return value.map(v => resolveDemoDates(v, todayIso));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolveDemoDates(v, todayIso)]));
  return value;
}

/**
 * Datei → { sessions, meta } im aktuellen Speicherformat (Meta: Stammdaten, Schütze, eingeschaltete Funktionen, Kürzel, Termine).
 * Die Termine liegen wie geholte im Zwischenspeicher, ohne Kalender-Link: Ein eigener Link ersetzt sie (ui/appointments.js).
 */
export function buildDemoData(parsed, todayIso, loadedAt = new Date().toISOString()) {
  const demo = resolveDemoDates(parsed, todayIso);
  const meta = Object.fromEntries(MASTER_LISTS.map(({ key, sanitize }) => [key, sanitize(demo[key])]));
  meta[SHOOTER_META_KEY] = sanitizeShooter(demo[SHOOTER_META_KEY]);
  SHARED_SETTINGS.forEach(({ key, type, sanitize }) => {
    const value = demo.settings && demo.settings[key];
    if (type === 'boolean' ? value === true : value) meta[key] = type === 'boolean' ? true : sanitize(value);
  });
  meta.appointmentsCache = { url: '', events: sanitizeAppointments(demo.appointments), fetchedAt: loadedAt, blocked: false };
  return { sessions: demo.entries.map(raw => normalizeImportedSession(raw)).filter(Boolean), meta };
}

// Wertungsmodi und Scheiben der Vorlage zählen nicht als eigene Daten
const TEMPLATE_IDS = {
  scoringProfiles: new Set(DEFAULT_SCORING_PROFILES.map(p => p.id)),
  targets: new Set(defaultTargets().map(t => t.id))
};

/**
 * Warum sich keine Demo-Daten laden lassen ('' = möglich): nur in einer leeren App ohne Cloud-Verbindung, weil
 * „Entfernen“ später alles löscht. data: { sessions, trash, shooter, isDirty, cloud, <Stammdaten-Listen> }.
 */
export function demoBlockedReason(data) {
  if (data.cloud) return 'Nicht möglich, solange die Cloud verbunden ist.';
  if ((data.sessions || []).length) return 'Nur möglich, solange das Tagebuch leer ist.';
  if (data.isDirty) return 'Nicht möglich, solange ein ungespeicherter Eintrag offen ist.';
  if ((data.trash || []).length) return 'Nur möglich, wenn auch der Papierkorb leer ist.';
  const own = MASTER_LISTS.some(({ key }) => (data[key] || []).some(r => !(TEMPLATE_IDS[key] && TEMPLATE_IDS[key].has(r.id))));
  if (own || hasShooter(data.shooter)) return 'Nur möglich, solange keine eigenen Stammdaten angelegt sind.';
  return '';
}

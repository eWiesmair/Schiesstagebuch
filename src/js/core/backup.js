// JSON-Backup und Import-Normalisierung (reine Funktionen, ohne DOM).
import { SESSION_SCHEMA_VERSION } from './constants.js';
import { mergeMantisDeletedIds, sanitizeSettingValue, stableStringify, SYNC_SETTING_KEYS } from './journal.js';
import { cloneSessionToEditor, createId } from './model.js';
import { DEFAULT_RECORD_OPTIONS, sanitizeRecordOptions } from './record.js';
import { clampFutureTimestamps, toStoredSession } from './session.js';

export const BACKUP_SCHEMA_VERSION = 1;

export function buildBackupObject({ customWeapons, customAmmo, customOptics = [], customCombos = [], scoringProfiles = [], targets = [], customRanges = [], shooter = null, clubs = [], authorityLog = [], mantisDeletedIds = [], sessions, buildInfo = null, ...rest }, now = new Date()) {
  return {
    app: 'SchiessTagebuch',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    sessionSchemaVersion: SESSION_SCHEMA_VERSION,
    // Mit welcher App-Version erstellt (hilft bei Import-Problemen); fehlt bei älteren Backups
    appVersion: (buildInfo && buildInfo.version) || null,
    appBuildDate: (buildInfo && buildInfo.date) || null,
    exportedAt: now.toISOString(),
    customWeapons,
    customAmmo,
    // Optiken (Ballistik); fehlt bei älteren Backups
    customOptics,
    // Kombinationen (Ballistik: Waffe + Optik + Munition); fehlt bei älteren Backups
    customCombos,
    scoringProfiles,
    targets,
    customRanges,
    shooterProfile: shooter,
    clubs,
    authorityLog,
    // MantisX-IDs gelöschter Einträge: der CSV-Import legt sie nicht erneut an (fehlt bei älteren Backups)
    mantisDeletedIds: mergeMantisDeletedIds(mantisDeletedIds),
    // Einstellungen wie im Cloud-Abgleich (journal.js: SYNC_SETTINGS); fehlt bei älteren Backups
    settings: sanitizeBackupSettings(rest),
    sessions
  };
}

// Standardwerte der Einstellungen im Backup (Schlüssel = Meta- und Store-Schlüssel)
// (Ältere Backups enthalten ggf. noch „afterSaveOffer“ – entfernte Einstellung, wird beim Import übergangen.)
export const BACKUP_SETTING_DEFAULTS = { mantisEnabled: false, laserEnabled: false, ballisticsEnabled: false, recordOptions: DEFAULT_RECORD_OPTIONS };
export const BACKUP_SETTING_LABELS = {
  mantisEnabled: 'MantisX',
  laserEnabled: 'Laser Academy',
  ballisticsEnabled: 'Ballistik',
  recordOptions: 'Optionen des Trainingsnachweises'
};

// Gültige Einstellungen aus einem Objekt (Store oder Backup-Feld „settings“); Ungültiges/Fehlendes fällt weg
export function sanitizeBackupSettings(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  SYNC_SETTING_KEYS.forEach(key => {
    const value = sanitizeSettingValue(key, src[key]);
    if (value === undefined) return;
    out[key] = key === 'recordOptions' ? sanitizeRecordOptions(value) : value;
  });
  return out;
}

/**
 * Einstellungen aus einem Backup übernehmen, ohne Vorhandenes zu überschreiben: nur Einstellungen, die auf diesem
 * Gerät noch nicht gespeichert sind (stored[key] null/undefined) und deren Backup-Wert vom Standard abweicht.
 * Liefert { key: Wert } der zu speichernden Einstellungen.
 */
export function planBackupSettings(stored, incoming) {
  const current = stored && typeof stored === 'object' ? stored : {};
  const apply = {};
  Object.entries(sanitizeBackupSettings(incoming)).forEach(([key, value]) => {
    if (current[key] !== null && current[key] !== undefined) return;
    if (stableStringify(value) === stableStringify(BACKUP_SETTING_DEFAULTS[key])) return;
    apply[key] = value;
  });
  return apply;
}

/**
 * MantisX-IDs gelöschter Einträge aus einem Backup übernehmen: Vereinigung mit den vorhandenen (nichts geht verloren).
 * Liefert { list, added } – added = Anzahl IDs, die hier noch fehlten.
 */
export function mergeBackupMantisIds(existing, incoming) {
  const before = new Set(mergeMantisDeletedIds(existing));
  const list = mergeMantisDeletedIds(existing, incoming);
  return { list, added: list.filter(id => !before.has(id)).length };
}

// Liefert die Einträge eines Backups (Objekt mit "sessions" oder reines Array) oder null.
export function extractBackupSessions(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.sessions)) return parsed.sessions;
  return null;
}

/**
 * Stammdaten aus einem Backup zusammenführen, ohne Vorhandenes zu überschreiben.
 * Gleiche ID = derselbe Datensatz (der vorhandene bleibt, auch wenn er hier umbenannt wurde);
 * gleicher Name mit anderer ID wird über sanitizeList ausgefiltert.
 */
export function mergeMasterList(existing, incoming, sanitizeList) {
  const current = Array.isArray(existing) ? existing : [];
  const ids = new Set(current.map(r => r && r.id).filter(Boolean));
  const fresh = (Array.isArray(incoming) ? incoming : []).filter(r => !(r && typeof r === 'object' && ids.has(String(r.id || '').trim())));
  return sanitizeList([...current, ...fresh]);
}

function validIso(v) {
  return typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : '';
}

// Bringt einen importierten Eintrag in das aktuelle Speicherformat (null = unbrauchbar).
export function normalizeImportedSession(raw, nowIso = new Date().toISOString()) {
  if (!raw || typeof raw !== 'object') return null;
  const times = {
    createdAt: validIso(raw.createdAt) || nowIso,
    updatedAt: validIso(raw.updatedAt) || validIso(raw.createdAt) || nowIso
  };
  clampFutureTimestamps(times, nowIso); // Zeitstempel in der Zukunft -> Importzeitpunkt
  return toStoredSession(cloneSessionToEditor(raw), {
    id: (typeof raw.id === 'string' && raw.id.trim()) ? raw.id.trim().slice(0, 100) : createId(),
    ...times
  });
}

/**
 * Plant einen Import, ohne etwas zu schreiben: führt zusammen statt zu überschreiben.
 * - neue ID (oder keine)          -> hinzufügen
 * - gleiche ID, neuer bearbeitet  -> aktualisieren
 * - gleiche ID, gleich alt        -> unverändert (übersprungen)
 * - gleiche ID, älter             -> übersprungen (vorhandener Stand bleibt)
 * - unbrauchbar                   -> ungültig
 */
export function planImport(existingSessions, incomingRaw, nowIso = new Date().toISOString()) {
  const existing = new Map((existingSessions || []).map(s => [s.id, s]));
  const seen = new Set();
  const toWrite = [];
  const stats = { added: 0, updated: 0, unchanged: 0, skippedOlder: 0, invalid: 0 };
  const time = (v) => { const t = Date.parse(v || ''); return Number.isFinite(t) ? t : 0; };

  // Doppelte IDs in der Datei: nur den neuesten Stand berücksichtigen
  const newestById = new Map();
  for (const raw of incomingRaw || []) {
    const session = normalizeImportedSession(raw, nowIso);
    if (!session) { stats.invalid += 1; continue; }
    const prev = newestById.get(session.id);
    if (!prev) { newestById.set(session.id, session); continue; }
    stats.skippedOlder += 1;
    if (time(session.updatedAt) > time(prev.updatedAt)) newestById.set(session.id, session);
  }

  for (const session of newestById.values()) {
    if (seen.has(session.id)) continue;
    seen.add(session.id);
    const current = existing.get(session.id);
    if (!current) { toWrite.push(session); stats.added += 1; continue; }
    const diff = time(session.updatedAt) - time(current.updatedAt);
    if (diff > 0) { toWrite.push(session); stats.updated += 1; }
    else if (diff === 0) stats.unchanged += 1;
    else stats.skippedOlder += 1;
  }
  return { toWrite, stats };
}

export function describeImportPlan(stats) {
  const parts = [];
  if (stats.added) parts.push(`${stats.added} neu`);
  if (stats.updated) parts.push(`${stats.updated} aktualisiert`);
  if (stats.unchanged) parts.push(`${stats.unchanged} unverändert`);
  if (stats.skippedOlder) parts.push(`${stats.skippedOlder} übersprungen (älter als vorhanden)`);
  if (stats.invalid) parts.push(`${stats.invalid} ungültig`);
  return parts.join(' • ') || 'keine Einträge';
}

// JSON-Backup und Import-Normalisierung (reine Funktionen, ohne DOM).
import { SESSION_SCHEMA_VERSION } from './constants.js';
import { mergeMantisDeletedIds, sanitizeSettingValue, SYNC_SETTING_KEYS } from './journal.js';
import { cloneSessionToEditor } from './model.js';
import { createId } from './util.js';
import { getSharedSetting, SHARED_SETTINGS } from './settings.js';
import { clampFutureTimestamps, toStoredSession } from './session.js';

// 2 (2026-12-19): Feld changedAt (Änderungszeiten der Stammdaten, Schützendaten, Einstellungen) für den Abgleich-Dialog
// 3 (2026-12-26): Scheiben nur mit Maßen, Punkte im Wertungsmodus, Karten und Kürzel am Wertungsmodus (core/scoringSplit.js wandelt ältere um)
export const BACKUP_SCHEMA_VERSION = 3;

// Datensatz-Arten ohne eigene Änderungszeit: im Backup steht die Zeit aus dem Änderungsprotokoll (changedAt).
// Einträge und Behördenkontakte haben updatedAt; die MantisX-Löschliste wird immer vereinigt.
const CHANGED_AT_KINDS = new Set(['weapon', 'ammo', 'optic', 'reticle', 'combo', 'range', 'target', 'profile', 'card', 'club', 'shooter', 'setting']);

/** Änderungszeiten fürs Backup aus dem Journal: { "kind:id": ISO } (ohne Grabsteine), sortiert. */
export function backupChangedAt(journal) {
  const entries = journal && journal.entries && typeof journal.entries === 'object' ? journal.entries : {};
  const out = {};
  Object.keys(entries).sort().forEach(key => {
    const e = entries[key];
    const kind = key.slice(0, key.indexOf(':'));
    if (e && !e.d && typeof e.u === 'string' && Number.isFinite(Date.parse(e.u)) && CHANGED_AT_KINDS.has(kind)) out[key] = e.u;
  });
  return out;
}

export function buildBackupObject({ customWeapons, customAmmo, customOptics = [], customReticles = [], customCombos = [], scoringProfiles = [], targets = [], targetCards = [], customRanges = [], shooter = null, clubs = [], authorityLog = [], mantisDeletedIds = [], sessions, buildInfo = null, changedAt = {}, ...rest }, now = new Date()) {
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
    // Eigene Absehen (Ballistik); fehlt bei älteren Backups
    customReticles,
    // Kombinationen (Ballistik: Waffe + Optik + Munition); fehlt bei älteren Backups
    customCombos,
    scoringProfiles,
    targets,
    // Scheibenkarten (Stand + Waffe + Kaliber + Distanz + Wertungsmodus); fehlt bei älteren Backups
    targetCards,
    customRanges,
    shooterProfile: shooter,
    clubs,
    authorityLog,
    // MantisX-IDs gelöschter Einträge: der CSV-Import legt sie nicht erneut an (fehlt bei älteren Backups)
    mantisDeletedIds: mergeMantisDeletedIds(mantisDeletedIds),
    // Einstellungen wie im Cloud-Abgleich (journal.js: SYNC_SETTINGS); fehlt bei älteren Backups
    settings: sanitizeBackupSettings(rest),
    // Änderungszeiten je Datensatz (backupChangedAt); fehlt bei Backups vor Format 2
    changedAt: changedAt && typeof changedAt === 'object' ? changedAt : {},
    sessions
  };
}

// Standardwerte und Bezeichnungen der Einstellungen im Backup (Tabelle core/settings.js; Schlüssel = Meta- und Store-Schlüssel)
// (Ältere Backups enthalten ggf. noch „afterSaveOffer“ – entfernte Einstellung, wird beim Import übergangen.)
export const BACKUP_SETTING_DEFAULTS = Object.fromEntries(SHARED_SETTINGS.map(s => [s.key, s.fallback]));
export const BACKUP_SETTING_LABELS = Object.fromEntries(SHARED_SETTINGS.map(s => [s.key, s.label]));

// Gültige Einstellungen aus einem Objekt (Store oder Backup-Feld „settings“); Ungültiges/Fehlendes fällt weg
export function sanitizeBackupSettings(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  SYNC_SETTING_KEYS.forEach(key => {
    const value = sanitizeSettingValue(key, src[key]);
    if (value === undefined) return;
    const sanitize = getSharedSetting(key)?.sanitize;
    out[key] = sanitize ? sanitize(value) : value;
  });
  return out;
}

// Liefert die Einträge eines Backups (Objekt mit "sessions" oder reines Array) oder null.
export function extractBackupSessions(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.sessions)) return parsed.sessions;
  return null;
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

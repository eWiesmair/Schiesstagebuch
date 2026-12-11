// Konsistenz aller Datenquellen (CLAUDE.md, Abschnitt „Datenkonsistenz“):
// Was lokal gespeichert wird, muss im Cloud-Abgleich UND im JSON-Backup (Export + Import) ankommen und dokumentiert
// sein – oder hier ausdrücklich als gerätebezogen eingetragen werden. Schlägt dieser Test fehl, wurde eine neue
// Datenart/Einstellung nicht überall nachgezogen.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildBackupObject, extractBackupSessions, mergeBackupMantisIds, planBackupSettings, sanitizeBackupSettings
} from '../src/js/core/backup.js';
import * as cloudSetup from '../src/js/core/cloudSetup.js';
import * as cloudSync from '../src/js/core/cloudSync.js';
import * as constants from '../src/js/core/constants.js';
import * as journal from '../src/js/core/journal.js';
import * as trash from '../src/js/core/trash.js';
import { DEFAULT_RECORD_OPTIONS, sanitizeRecordOptions } from '../src/js/core/record.js';

const {
  collectSyncRecords, MANTIS_DELETED_META_KEY, SHOOTER_META_KEY, SYNC_LIST_KINDS, SYNC_META_KEYS, SYNC_SETTING_KEYS
} = journal;
const { SYNC_KIND_LABELS, SYNC_KINDS } = cloudSync;

// Bewusst gerätebezogene Meta-Schlüssel: weder Cloud-Abgleich noch Backup (Doku: Firebase-Sync-Konzept.md,
// „Nicht abgeglichen“ und „Lokale Speicherorte des Abgleichs“). Neue Einträge nur mit Begründung.
const LOCAL_ONLY_META_KEYS = {
  lastBackupAt: 'Backup-Datei liegt auf diesem Gerät',
  backupReminderEnabled: 'Backup-Erinnerung je Gerät (hängt an lastBackupAt dieses Geräts)',
  [cloudSync.AUTO_SYNC_META_KEY]: 'automatischer Abgleich je Gerät (z. B. Datenvolumen)',
  [cloudSync.CLOUD_SYNC_META_KEY]: 'Lesezeiger/letzter Abgleich dieses Geräts',
  [cloudSetup.CLOUD_CONFIG_META_KEY]: 'Cloud-Konfiguration dieses Geräts',
  [cloudSetup.CLOUD_KEY_META_KEY]: 'Schlüssel (CryptoKey, nicht exportierbar)',
  [journal.JOURNAL_HEAD_META_KEY]: 'Kopf des Änderungsprotokolls',
  [journal.LEGACY_JOURNAL_META_KEY]: 'altes Änderungsprotokoll (wird migriert)',
  [trash.LEGACY_TRASH_META_KEY]: 'alter Papierkorb (wird migriert)',
  backupFileHandle: 'entfernte Datei-Verknüpfung (wird beim Start gelöscht)',
  backupFileSync: 'entfernte Datei-Verknüpfung (wird beim Start gelöscht)'
};

// Store-Schlüssel (store.js), unter dem buildBackupObject einen Meta-Schlüssel erwartet – nur Abweichungen
const STORE_KEY = { [SHOOTER_META_KEY]: 'shooter' };
// Feld der Backup-Datei zu einem Meta-Schlüssel: Einstellungen unter „settings“, sonst gleicher Name
const backupValue = (backup, key) => (SYNC_SETTING_KEYS.includes(key) ? backup.settings[key] : backup[key]);
// Meta-Schlüssel je Datensatz-Art des Abgleichs (Einträge liegen im Store „sessions“, Backup-Feld „sessions“)
const KIND_META_KEY = {
  ...Object.fromEntries(Object.entries(SYNC_LIST_KINDS).map(([key, kind]) => [kind, key])),
  shooter: SHOOTER_META_KEY,
  mantis: MANTIS_DELETED_META_KEY
};

const ROOT = join(import.meta.dirname, '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
function jsFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return jsFiles(full);
    return name.endsWith('.js') ? [full] : [];
  });
}

// Alle Meta-Schlüssel, die die App liest oder schreibt (dbGetMeta/dbSetMeta/dbDeleteMeta/persist mit festem Schlüssel)
function usedMetaKeys() {
  const consts = { ...constants, ...journal, ...cloudSync, ...cloudSetup, ...trash };
  const keys = new Map();
  const re = /\b(?:dbGetMeta|dbSetMeta|dbDeleteMeta|persist)\(\s*(?:'([^']+)'|"([^"]+)"|([A-Z][A-Z0-9_]+)\b)/g;
  jsFiles(join(ROOT, 'src/js')).forEach(file => {
    for (const m of readFileSync(file, 'utf8').matchAll(re)) {
      const key = m[1] || m[2] || consts[m[3]];
      if (typeof key !== 'string') throw new Error(`Meta-Schlüssel ${m[3]} in ${file} nicht auflösbar – Konstante hier ergänzen`);
      keys.set(key, file.slice(ROOT.length + 1));
    }
  });
  return keys;
}

// Gesetzte (vom Standard abweichende) Werte für jeden synchronisierten Meta-Schlüssel
function fullSample() {
  const meta = {};
  Object.entries(SYNC_LIST_KINDS).forEach(([key, kind]) => {
    meta[key] = [{ id: `${kind}-1`, name: `Test ${kind}`, updatedAt: '2026-12-01T10:00:00.000Z' }];
  });
  meta[SHOOTER_META_KEY] = { firstName: 'Max', lastName: 'Muster', country: 'AT' };
  meta[MANTIS_DELETED_META_KEY] = ['12345'];
  meta.mantisEnabled = true;
  meta.afterSaveOffer = false;
  meta.recordOptions = sanitizeRecordOptions({ ...DEFAULT_RECORD_OPTIONS, showResults: false });
  const sessions = [{ id: 's-1', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', date: '2026-12-01' }];
  return { meta, sessions };
}

describe('Datenkonsistenz: lokale DB ↔ Cloud-Abgleich ↔ JSON-Backup', () => {
  it('jeder verwendete Meta-Schlüssel ist synchronisiert oder ausdrücklich gerätebezogen', () => {
    const unclassified = [...usedMetaKeys()]
      .filter(([key]) => !SYNC_META_KEYS.includes(key) && !(key in LOCAL_ONLY_META_KEYS))
      .map(([key, file]) => `${key} (${file})`);
    expect(unclassified, 'neu: in SYNC_META_KEYS (journal.js) aufnehmen oder in LOCAL_ONLY_META_KEYS begründen').toEqual([]);
    expect(SYNC_META_KEYS.filter(key => key in LOCAL_ONLY_META_KEYS)).toEqual([]);
  });

  it('der Musterstand enthält jeden synchronisierten Meta-Schlüssel', () => {
    // Sicherung dieses Tests: neue Schlüssel in fullSample() ergänzen
    expect(Object.keys(fullSample().meta).sort()).toEqual([...SYNC_META_KEYS].sort());
  });

  it('jede Datensatz-Art des Abgleichs ist erfasst, beschriftet und dokumentiert', () => {
    const { meta, sessions } = fullSample();
    const kinds = new Set(collectSyncRecords({ sessions, meta }).map(r => r.kind));
    expect([...kinds].sort()).toEqual([...SYNC_KINDS].sort());
    const doc = read('docs/Firebase-Sync-Konzept.md');
    SYNC_KINDS.forEach(kind => {
      expect(SYNC_KIND_LABELS[kind], `Anzeige für ${kind} (SYNC_KIND_LABELS)`).toBeTruthy();
      expect(doc.includes(`| \`${kind}\` |`), `docs/Firebase-Sync-Konzept.md: Zeile für \`${kind}\``).toBe(true);
      if (kind !== 'session' && kind !== 'setting') expect(KIND_META_KEY[kind], `Meta-Schlüssel für ${kind}`).toBeTruthy();
    });
  });

  it('das JSON-Backup enthält jeden synchronisierten Meta-Schlüssel und alle Einträge', () => {
    const { meta, sessions } = fullSample();
    const storeLike = { sessions };
    Object.entries(meta).forEach(([key, value]) => { storeLike[STORE_KEY[key] || key] = value; });
    const backup = JSON.parse(JSON.stringify(buildBackupObject(storeLike)));
    SYNC_META_KEYS.forEach(key => {
      expect(backupValue(backup, key), `Backup-Feld für ${key} (core/backup.js: buildBackupObject)`).toEqual(meta[key]);
    });
    expect(extractBackupSessions(backup).map(s => s.id)).toEqual(['s-1']);
  });

  it('der Backup-Import übernimmt jeden synchronisierten Meta-Schlüssel', () => {
    const { meta, sessions } = fullSample();
    const backup = JSON.parse(JSON.stringify(buildBackupObject({ sessions, ...meta, shooter: meta[SHOOTER_META_KEY] })));
    // Einstellungen und MantisX-Löschliste: reine Planungsfunktionen
    expect(Object.keys(planBackupSettings({}, backup.settings)).sort()).toEqual([...SYNC_SETTING_KEYS].sort());
    expect(Object.keys(sanitizeBackupSettings(backup.settings)).sort()).toEqual([...SYNC_SETTING_KEYS].sort());
    expect(mergeBackupMantisIds([], backup.mantisDeletedIds).added).toBe(1);
    // Listen und Schützendaten: applyImport (ui/backup.js) speichert jeden Schlüssel
    const src = read('src/js/ui/backup.js');
    const applyImport = src.slice(src.indexOf('async function applyImport'));
    [...Object.keys(SYNC_LIST_KINDS), SHOOTER_META_KEY].forEach(key => {
      expect(applyImport.includes(`dbSetMeta('${key}'`), `ui/backup.js applyImport: dbSetMeta('${key}', …)`).toBe(true);
    });
    expect(applyImport.includes('dbSetMeta(MANTIS_DELETED_META_KEY')).toBe(true);
  });

  it('jedes Feld der Backup-Datei ist dokumentiert', () => {
    const backup = buildBackupObject({ sessions: [], customWeapons: [], customAmmo: [] });
    const doc = read('docs/Speicherkonzept.md');
    const missing = Object.keys(backup).filter(field => !doc.includes(`\`${field}\``));
    expect(missing, 'docs/Speicherkonzept.md: Tabelle „Felder der Backup-Datei“').toEqual([]);
  });
});

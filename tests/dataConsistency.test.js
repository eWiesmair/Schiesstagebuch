// Konsistenz aller Datenquellen (CLAUDE.md, Abschnitt „Datenkonsistenz“):
// Was lokal gespeichert wird, muss im Cloud-Abgleich UND im JSON-Backup (Export + Import) ankommen und dokumentiert
// sein – oder hier ausdrücklich als gerätebezogen eingetragen werden. Schlägt dieser Test fehl, wurde eine neue
// Datenart/Einstellung nicht überall nachgezogen.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MASTER_LIST_KEYS, MASTER_LISTS } from '../src/js/core/masterLists.js';
import { buildBackupObject, extractBackupSessions, normalizeImportedSession, sanitizeBackupSettings } from '../src/js/core/backup.js';
import { applyRestoreSelection, planBackupRestore } from '../src/js/core/backupPlan.js';
import { isSelectableShareItem, shareItemKey } from '../src/js/core/share.js';
import * as cloudSetup from '../src/js/core/cloudSetup.js';
import * as cloudSync from '../src/js/core/cloudSync.js';
import * as constants from '../src/js/core/constants.js';
import * as githubStore from '../src/js/core/githubStore.js';
import * as journal from '../src/js/core/journal.js';
import * as trash from '../src/js/core/trash.js';
import { cloneSessionToEditor, createNewEditorState } from '../src/js/core/model.js';
import { buildSummary, SUMMARY_VERSION, toStoredSession } from '../src/js/core/session.js';
import { computeStatistics } from '../src/js/core/stats.js';
import { buildShareObject, SHARE_CATEGORIES } from '../src/js/core/share.js';
import { DEFAULT_RECORD_OPTIONS, sanitizeRecordOptions } from '../src/js/core/record.js';
import { readSharedSetting, SHARED_SETTINGS } from '../src/js/core/settings.js';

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
  backupFileSync: 'entfernte Datei-Verknüpfung (wird beim Start gelöscht)',
  importNamesFilled: 'Merker „Import-Namen einmal nachgetragen“ je Gerät (Einträge selbst reisen per Sync)',
  appointmentsCache: 'geholte Termine, Kopie des Outlook-Kalenders: jedes Gerät holt sie selbst über den geteilten Link (nicht abgeglichen, nicht im Backup)',
  [githubStore.GITHUB_STORE_META_KEY]: 'GitHub-Ablage: Repository und Schlüssel dieses Geräts (Zugangsdaten gehören weder ins Backup noch in die Cloud)',
  ballisticsCalc: 'letzte Eingaben des Ballistik-Rechners je Gerät (Entscheidung 4A: nicht abgeglichen, nicht im Backup)',
  [constants.IMPORT_UNDO_META_KEY]: 'Schnappschuss vor dem letzten Import (Rückgängig je Gerät; 30 Tage, nicht abgeglichen, nicht im Backup)',
  [constants.SCORING_REPORT_META_KEY]: 'Übersicht der Umstellung „Scheibe und Wertung trennen“, bis sie auf diesem Gerät bestätigt ist (nicht abgeglichen, nicht im Backup)',
  [constants.DEMO_META_KEY]: 'Merker „Demo-Daten geladen“ je Gerät (sperrt den Cloud-Abgleich; Demo-Daten gelangen nie in die Cloud)',
  welcomeDone: 'entfernter Merker „Leer starten“ (wird beim Start gelöscht)',
  afterSaveOffer: 'entfernte Einstellung „Nach dem Speichern Backup & PNG anbieten“ (wird beim Start gelöscht)'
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
  const consts = { ...constants, ...journal, ...cloudSync, ...cloudSetup, ...githubStore, ...trash };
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
  meta[SHOOTER_META_KEY] = { name: 'Max Muster', city: 'Linz', country: 'Österreich' }; // Felder wie sanitizeShooter (core/people.js)
  meta[MANTIS_DELETED_META_KEY] = ['12345'];
  meta.mantisEnabled = true;
  meta.laserEnabled = true;
  meta.ballisticsEnabled = true;
  meta.appointmentsEnabled = true;
  meta.calendarSource = { url: 'https://example.com/calendar.ics' };
  meta.recordOptions = sanitizeRecordOptions({ ...DEFAULT_RECORD_OPTIONS, showResults: false });
  meta.homeOptions = { appointments: 1, entries: 5, trends: 0 };
  meta.analysisOptions = { innerZone: 'plus' };
  meta.shortCodes = { weapon: { 'weapon-1': 'CS2' }, caliber: { '9mm': 'K' }, range: { 'range-1': 'FSV' }, profile: { 'profile-1': 'P10' }, ammo: {} };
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

  it('jede geteilte Einstellung (core/settings.js) hat Typ, Standard, Bezeichnung und einen Platz im Store', () => {
    const storeSrc = read('src/js/store.js');
    expect(SHARED_SETTINGS.map(x => x.key).sort()).toEqual([...SYNC_SETTING_KEYS].sort());
    SHARED_SETTINGS.forEach(({ key, type, fallback, label }) => {
      expect(['boolean', 'object'], `Typ von ${key}`).toContain(type);
      expect(label, `Bezeichnung von ${key}`).toBeTruthy();
      expect(readSharedSetting(key, undefined), `Standard von ${key} beim Laden`).toEqual(fallback);
      expect(new RegExp(`^\\s+${key}:`, 'm').test(storeSrc), `store.js: Startwert für ${key}`).toBe(true);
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
    expect(Object.keys(sanitizeBackupSettings(backup.settings)).sort()).toEqual([...SYNC_SETTING_KEYS].sort());
    // Abgleich-Dialog (core/backupPlan.js) auf einem leeren Gerät, alles angehakt: jeder Schlüssel kommt an
    const emptyDevice = {
      sessions: [], ...Object.fromEntries(MASTER_LIST_KEYS.map(k => [k, []])), shooter: null,
      settings: Object.fromEntries(SYNC_SETTING_KEYS.map(k => [k, null])), mantisDeletedIds: []
    };
    const restoreAll = (current, file) => {
      const { plan } = planBackupRestore(current, file);
      const all = new Set(plan.flatMap(p => p.items.filter(isSelectableShareItem).map(it => shareItemKey(p.id, it.index))));
      return applyRestoreSelection(current, file, plan, all, shareItemKey);
    };
    const result = restoreAll(emptyDevice, backup);
    const arrived = {
      ...result.meta, [SHOOTER_META_KEY]: result.shooter, [MANTIS_DELETED_META_KEY]: result.mantisDeletedIds, ...result.settings
    };
    const where = (key) => `Backup-Import ${key} (core/backupPlan.js: planBackupRestore/applyRestoreSelection)`;
    SYNC_META_KEYS.forEach(key => {
      // Listen kommen geprüft an (wie beim Laden: sanitize der Tabelle); sonst gleicher Wert
      const def = MASTER_LISTS.find(l => l.key === key);
      if (def) expect(arrived[key] || [], where(key)).toEqual(def.sanitize(meta[key]));
      else if (key === SHOOTER_META_KEY) expect(arrived[key], where(key)).toMatchObject(meta[key]);
      else expect(arrived[key], where(key)).toEqual(meta[key]);
    });
    expect(result.sessions.map(s => s.id)).toEqual(['s-1']);
    // Listen: jede synchronisierte Liste steht in der Stammdaten-Tabelle (core/masterLists.js) und kommt beim
    // Zusammenführen vollständig an; applyImport (ui/backup.js) speichert jede Liste der Tabelle und die Schützendaten
    expect([...MASTER_LIST_KEYS].sort(), 'core/masterLists.js: MASTER_LISTS ↔ journal.js: SYNC_LIST_KINDS').toEqual(Object.keys(SYNC_LIST_KINDS).sort());
    // je Liste ein gültiger Datensatz: kommt in eine leere und eine gefüllte Liste (andere ID) vollständig an
    const valid = {
      customWeapons: { id: 'w-1', name: 'Testpistole' },
      customAmmo: { id: 'a-1', manufacturer: 'Testhersteller', product: 'Test', caliber: '9 mm' },
      customOptics: { id: 'o-1', name: 'Testoptik' },
      customReticles: { id: 'ret_1', name: 'Testabsehen' },
      customCombos: { id: 'c-1', weaponId: 'w-1', opticId: 'o-1', ammoId: 'a-1' },
      customRanges: { id: 'r-1', name: 'Teststand' },
      clubs: { id: 'cl-1', name: 'Testverein' },
      authorityLog: { id: 'au-1', authority: 'Testbehörde', date: '2026-12-01', type: 'check', updatedAt: '2026-12-01T10:00:00.000Z' },
      targets: { id: 't-1', name: 'Testscheibe' },
      targetCards: { id: 'crd-1', name: 'K1', rangeId: 'r-1', weaponId: 'w-1', caliber: '9 mm', distance: '25m', profileId: 'p-1', ammoId: 'a-1', printedAs: 'K1' },
      scoringProfiles: { id: 'p-1', name: 'Testwertung', mode: 'rings' }
    };
    expect(Object.keys(valid).sort(), 'Testdaten je Stammdaten-Liste ergänzen').toEqual([...MASTER_LIST_KEYS].sort());
    MASTER_LIST_KEYS.forEach(key => {
      const file = JSON.parse(JSON.stringify(buildBackupObject({ sessions: [], [key]: [valid[key]] })));
      const other = { ...valid[key], id: `${valid[key].id}-alt`, name: `${valid[key].name || ''} B`.trim(), product: 'Test B' };
      if (key === 'targetCards') expect(restoreAll(emptyDevice, file).meta[key], 'gedruckt-Vermerk im Backup').toEqual([valid[key]]);
      const ids = (list) => (list || []).map(r => r.id).sort();
      expect(ids(restoreAll(emptyDevice, file).meta[key]), `Backup-Import ${key} (leer)`).toEqual([valid[key].id]);
      expect(ids(restoreAll({ ...emptyDevice, [key]: [other] }, file).meta[key]), `Backup-Import ${key} (ergänzt)`).toEqual([other.id, valid[key].id].sort());
    });
    const src = read('src/js/ui/backup.js');
    const applyImport = src.slice(src.indexOf('async function applyImport'));
    expect(applyImport.includes('applyRestoreSelection('), 'ui/backup.js applyImport: applyRestoreSelection').toBe(true);
    expect(applyImport.includes('for (const key of MASTER_LIST_KEYS)'), 'ui/backup.js applyImport: Schleife über MASTER_LIST_KEYS').toBe(true);
    expect(applyImport.includes('await dbSetMeta(key, store[key])'), 'ui/backup.js applyImport: dbSetMeta(key, …)').toBe(true);
    expect(applyImport.includes(`dbSetMeta('${SHOOTER_META_KEY}'`), `ui/backup.js applyImport: dbSetMeta('${SHOOTER_META_KEY}', …)`).toBe(true);
    expect(applyImport.includes('dbSetMeta(MANTIS_DELETED_META_KEY')).toBe(true);
    expect(applyImport.includes('Object.entries(result.settings)'), 'ui/backup.js applyImport: Einstellungen speichern').toBe(true);
  });

  it('jedes Feld der Backup-Datei ist dokumentiert', () => {
    const backup = buildBackupObject({ sessions: [], customWeapons: [], customAmmo: [] });
    const doc = read('docs/Speicherkonzept.md');
    const missing = Object.keys(backup).filter(field => !doc.includes(`\`${field}\``));
    expect(missing, 'docs/Speicherkonzept.md: Tabelle „Felder der Backup-Datei“').toEqual([]);
  });
});

/* ---------------- weitere Speicherorte und Ausgaben ---------------- */

// IndexedDB-Stores (core/constants.js: STORE_*): jeder Store ist entweder abgeglichen/gesichert oder ausdrücklich gerätebezogen.
// „doc“: Dokumentation, in der der Store (als `name`) vorkommen muss.
const STORE_CLASSIFICATION = {
  sessions: { sync: 'Art session', backup: 'Feld sessions', doc: 'docs/Speicherkonzept.md' },
  meta: { sync: 'je Schlüssel (SYNC_META_KEYS / LOCAL_ONLY_META_KEYS)', backup: 'je Schlüssel', doc: 'docs/Speicherkonzept.md' },
  journal: { local: 'Änderungsprotokoll des Geräts (Gerät-ID, Abgleich-Stand) – aus dem Datenbestand ableitbar', doc: 'docs/Firebase-Sync-Konzept.md' },
  trash: { local: 'Papierkorb je Gerät (Löschungen anderer Geräte landen darin, werden aber nicht abgeglichen/gesichert)', doc: 'docs/Firebase-Sync-Konzept.md' }
};

// localStorage (Browser): nur gerätebezogene Zwischenstände – Daten gehören in IndexedDB
const LOCAL_STORAGE_CLASSIFICATION = {
  [constants.DRAFT_STORAGE_KEY]: 'ungespeicherter Entwurf des Editors (je Gerät, Doku: „Nicht abgeglichen“)',
  schiesstagebuch_fsHandleRestorePending: 'Aufräumen der entfernten Datei-Verknüpfung (wird beim Start gelöscht)'
};

// Stammdaten, die „Stammdaten teilen“ bewusst NICHT exportiert (persönlich oder gerätebezogen)
const NOT_SHARED_META_KEYS = {
  customWeapons: 'persönlich (Waffenbestand)',
  customOptics: 'persönlich (Ausrüstung der eigenen Waffen, Ballistik)',
  customReticles: 'gehört zu den Optiken, die auch nicht geteilt werden (Ballistik)',
  customCombos: 'persönlich (eigene Waffe + Optik + Munition, Ballistik)',
  targetCards: 'persönlich (eigene Waffe und eigener Stand)',
  shooterProfile: 'persönliche Schützendaten',
  authorityLog: 'persönliche Behördenkontakte',
  [MANTIS_DELETED_META_KEY]: 'gerätebezogene Import-Hilfe',
  ...Object.fromEntries(SYNC_SETTING_KEYS.map(key => [key, 'Einstellung']))
};

describe('Datenkonsistenz: Stores, localStorage, Teilen, Papierkorb', () => {
  it('jeder IndexedDB-Store ist klassifiziert und dokumentiert', () => {
    const declared = Object.entries(constants).filter(([name]) => name.startsWith('STORE_')).map(([, value]) => value);
    expect(declared.sort(), 'neuer Store: in STORE_CLASSIFICATION (dieser Test) eintragen').toEqual(Object.keys(STORE_CLASSIFICATION).sort());
    const created = [...read('src/js/core/db.js').matchAll(/createObjectStore\((\w+)/g)].map(m => constants[m[1]]);
    expect(created.sort(), 'db.js: createObjectStore-Aufrufe ↔ STORE_*-Konstanten').toEqual(declared.sort());
    Object.entries(STORE_CLASSIFICATION).forEach(([name, info]) => {
      expect(Boolean(info.local) !== Boolean(info.sync && info.backup), `${name}: abgeglichen+gesichert ODER gerätebezogen`).toBe(true);
      expect(read(info.doc).includes(`\`${name}\``), `${info.doc}: Store \`${name}\``).toBe(true);
    });
  });

  it('jeder localStorage-Schlüssel ist klassifiziert (Daten gehören in IndexedDB)', () => {
    const used = new Map();
    const re = /localStorage\.(?:getItem|setItem|removeItem)\(\s*(?:'([^']+)'|"([^"]+)"|([A-Z][A-Z0-9_]+)\b)/g;
    jsFiles(join(ROOT, 'src/js')).forEach(file => {
      for (const m of readFileSync(file, 'utf8').matchAll(re)) {
        const key = m[1] || m[2] || constants[m[3]];
        if (typeof key !== 'string') throw new Error(`localStorage-Schlüssel ${m[3]} in ${file} nicht auflösbar – Konstante hier ergänzen`);
        used.set(key, file.slice(ROOT.length + 1));
      }
    });
    const unclassified = [...used].filter(([key]) => !(key in LOCAL_STORAGE_CLASSIFICATION)).map(([key, file]) => `${key} (${file})`);
    expect(unclassified, 'neu: in LOCAL_STORAGE_CLASSIFICATION begründen (oder besser in IndexedDB speichern)').toEqual([]);
    expect(read('docs/Firebase-Sync-Konzept.md').includes('Entwurf (`localStorage`)'), 'Doku „Nicht abgeglichen“: Entwurf').toBe(true);
  });

  it('Stammdaten teilen: jede abgeglichene Liste ist geteilt oder ausdrücklich nicht geteilt', () => {
    const shared = SHARE_CATEGORIES.map(c => c.key);
    const listKeys = Object.keys(SYNC_LIST_KINDS);
    shared.forEach(key => expect(listKeys, `Teilen: ${key} ist keine abgeglichene Liste`).toContain(key));
    const unclassified = SYNC_META_KEYS.filter(key => !shared.includes(key) && !(key in NOT_SHARED_META_KEYS));
    expect(unclassified, 'neu: in SHARE_CATEGORIES (core/share.js) aufnehmen oder in NOT_SHARED_META_KEYS begründen').toEqual([]);
    expect(Object.keys(NOT_SHARED_META_KEYS).filter(key => shared.includes(key))).toEqual([]);
  });

  it('die Teilen-Datei enthält nur die gewählten Kategorien – nie Waffen, Schützendaten oder Behördenkontakte', () => {
    const { meta } = fullSample();
    const data = { ...meta, shooter: meta[SHOOTER_META_KEY], clubs: meta.clubs, authorityLog: meta.authorityLog, customWeapons: meta.customWeapons };
    const file = buildShareObject(data, SHARE_CATEGORIES.map(c => c.id));
    const allowed = new Set(['app', 'kind', 'schemaVersion', 'appVersion', 'appBuildDate', 'exportedAt', ...SHARE_CATEGORIES.map(c => c.key)]);
    expect(Object.keys(file).filter(key => !allowed.has(key))).toEqual([]);
    expect(JSON.stringify(file)).not.toContain('Max Muster');
  });

  it.each([
    ['Ringe', { note: 'Notiz' }],
    ['IPSC-Bewerb mit Stages', {
      scoringMode: 'ipsc', sessionType: 'competition', competitionName: 'Match', matchPercent: 71.4, duration: 240,
      stages: [
        { name: 'Bahn', shots: 14, time: 20.5, paperTargets: 5, hitsPerPaper: 2, steelTargets: 2, rounds: [['A', 'C']], noShoots: 1, procedurals: 2 },
        { shots: 12, time: 9.87, hitFactor: 5.1 }
      ]
    }]
  ])('jedes Feld eines Eintrags (%s) übersteht Backup-Import, Cloud-Abgleich und Papierkorb', (_, over) => {
    const editor = createNewEditorState({ weaponName: 'Testwaffe', ...over });
    const meta = { id: 's-1', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' };
    const source = toStoredSession(editor, meta);
    const fields = Object.keys(editor);
    // Alle drei Wege laufen über toStoredSession(cloneSessionToEditor(…)): ein vergessenes Feld würde überall verloren gehen
    const viaBackup = normalizeImportedSession(JSON.parse(JSON.stringify(source)), '2026-12-02T10:00:00.000Z');
    const state = { sessions: [], meta: {}, journal: undefined, trash: [] };
    const plan = cloudSync.planRemoteApply(state, [{ kind: 'session', id: 's-1', updatedAt: meta.updatedAt, record: JSON.parse(JSON.stringify(source)) }], '2026-12-02T10:00:00.000Z');
    const viaSync = plan.sessionPuts[0];
    const viaTrash = trash.restoreTrashedSession({ deletedAt: '2026-12-02T10:00:00.000Z', session: source }, '2026-12-03T10:00:00.000Z');
    expect(viaSync, 'Cloud-Abgleich: Eintrag wird eingespielt').toBeTruthy();
    [['Backup-Import', viaBackup], ['Cloud-Abgleich', viaSync], ['Papierkorb', viaTrash]].forEach(([name, result]) => {
      fields.forEach(field => {
        expect(result, `${name}: Feld ${field} fehlt (core/model.js: createNewEditorState ↔ cloneSessionToEditor/toStoredSession)`).toHaveProperty(field);
        if (name === 'Papierkorb' && field === 'updatedAt') return; // Wiederherstellen setzt bewusst einen neuen Änderungszeitpunkt
        expect(result[field], `${name}: Feld ${field} verändert`).toEqual(source[field]);
      });
    });
    expect(Object.keys(cloneSessionToEditor(source)).sort()).toEqual([...fields].sort());
  });

  it('Kennzahlen: Felder geändert → SUMMARY_VERSION erhöhen (Snapshot hier anpassen)', () => {
    const summary = buildSummary(computeStatistics(createNewEditorState({ weaponName: 'W' })));
    expect({ version: SUMMARY_VERSION, fields: Object.keys(summary).sort() }).toEqual({
      version: 3,
      fields: ['activeRoundsCount', 'avgSeries', 'avgShot', 'hitFactor', 'hitFactorManual', 'hitPoints', 'maxTotal', 'penalties',
        'performancePct', 'totalScore', 'totalShots', 'v', 'xCount']
    });
  });
});

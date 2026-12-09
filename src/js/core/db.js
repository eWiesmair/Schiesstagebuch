// IndexedDB-Zugriff (Trainings und Meta-Daten wie eigene Waffen/Munition).
// Jede Änderung an Einträgen oder synchronisierten Stammdaten aktualisiert danach das
// Änderungsprotokoll (Journal, siehe journal.js) – Vorbereitung für den Server-Sync.
import { DB_NAME, DB_VERSION, STORE_META, STORE_SESSIONS } from './constants.js';
import { collectSyncRecords, createJournal, JOURNAL_META_KEY, reconcileJournal, sanitizeJournal, SYNC_META_KEYS } from './journal.js';
import { createId } from './model.js';
import { TRASH_META_KEY } from './trash.js';

// Offene Datenbankverbindung (wird von openDatabase gesetzt).
let db = null;

export function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB nicht verfügbar'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const database = event.target.result;
      if (!database.objectStoreNames.contains(STORE_SESSIONS)) {
        const sessionStore = database.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
        sessionStore.createIndex('date', 'date', { unique: false });
        sessionStore.createIndex('weaponName', 'weaponName', { unique: false });
        sessionStore.createIndex('scoringMode', 'scoringMode', { unique: false });
      }
      if (!database.objectStoreNames.contains(STORE_META)) {
        database.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => {
      db = req.result;
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
}

export function dbGetAllSessions() {
  return new Promise((resolve, reject) => {
    if (!db) return resolve([]);
    const tx = db.transaction(STORE_SESSIONS, 'readonly');
    const req = tx.objectStore(STORE_SESSIONS).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export function dbPutSession(session) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('Datenbank nicht offen'));
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    tx.objectStore(STORE_SESSIONS).put(session);
    tx.oncomplete = () => dbUpdateJournal().then(() => resolve(session));
    tx.onerror = () => reject(tx.error);
  });
}

// Mehrere Einträge in EINER Transaktion: entweder alle oder keiner.
export function dbPutSessions(sessions) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('Datenbank nicht offen'));
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    const store = tx.objectStore(STORE_SESSIONS);
    sessions.forEach(s => store.put(s));
    tx.oncomplete = () => dbUpdateJournal().then(() => resolve(sessions.length));
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Import abgebrochen'));
  });
}

// Einträge löschen und den Papierkorb (bereits ergänzt) in EINER Transaktion speichern.
export function dbMoveSessionsToTrash(ids, trash) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('Datenbank nicht offen'));
    const tx = db.transaction([STORE_SESSIONS, STORE_META], 'readwrite');
    const sessionStore = tx.objectStore(STORE_SESSIONS);
    (ids || []).forEach(id => sessionStore.delete(id));
    tx.objectStore(STORE_META).put({ key: TRASH_META_KEY, value: trash });
    tx.oncomplete = () => dbUpdateJournal().then(() => resolve());
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Löschen abgebrochen'));
  });
}

// Eintrag aus dem Papierkorb zurückholen: Eintrag schreiben und Papierkorb (ohne ihn) speichern – eine Transaktion.
export function dbRestoreFromTrash(session, trash) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('Datenbank nicht offen'));
    const tx = db.transaction([STORE_SESSIONS, STORE_META], 'readwrite');
    tx.objectStore(STORE_SESSIONS).put(session);
    tx.objectStore(STORE_META).put({ key: TRASH_META_KEY, value: trash });
    tx.oncomplete = () => dbUpdateJournal().then(() => resolve(session));
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Wiederherstellen abgebrochen'));
  });
}

export function dbGetMeta(key, fallback = null) {
  return new Promise((resolve) => {
    if (!db) return resolve(fallback);
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).get(key);
    req.onsuccess = () => resolve(req.result ? req.result.value : fallback);
    req.onerror = () => resolve(fallback);
  });
}

export function dbSetMeta(key, value) {
  return new Promise((resolve, reject) => {
    if (!db) return resolve();
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({ key, value });
    tx.oncomplete = () => (SYNC_META_KEYS.includes(key) ? dbUpdateJournal().then(() => resolve()) : resolve());
    tx.onerror = () => reject(tx.error);
  });
}

export function dbDeleteMeta(key) {
  return new Promise((resolve, reject) => {
    if (!db) return resolve();
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).delete(key);
    tx.oncomplete = () => (SYNC_META_KEYS.includes(key) ? dbUpdateJournal().then(() => resolve()) : resolve());
    tx.onerror = () => reject(tx.error);
  });
}

/* ------------------------- Änderungsprotokoll (Journal) ------------------------- */

// Einträge, synchronisierte Stammdaten und Journal in einem Lesevorgang
function readJournalInputs() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SESSIONS, STORE_META], 'readonly');
    const out = { sessions: [], meta: {}, journal: null };
    const sessionsReq = tx.objectStore(STORE_SESSIONS).getAll();
    sessionsReq.onsuccess = () => { out.sessions = sessionsReq.result || []; };
    const metaStore = tx.objectStore(STORE_META);
    SYNC_META_KEYS.forEach(key => {
      const req = metaStore.get(key);
      req.onsuccess = () => { out.meta[key] = req.result ? req.result.value : null; };
    });
    const journalReq = metaStore.get(JOURNAL_META_KEY);
    journalReq.onsuccess = () => { out.journal = journalReq.result ? journalReq.result.value : null; };
    tx.oncomplete = () => resolve(out);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Lesen abgebrochen'));
  });
}

function putMetaRaw(key, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({ key, value });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Aufrufe laufen nacheinander (jede Runde liest den aktuellen Stand); Fehler bremsen das Speichern nie aus.
let journalQueue = Promise.resolve(null);

export function dbUpdateJournal(nowIso) {
  if (!db) return Promise.resolve(null);
  const run = async () => {
    const { sessions, meta, journal } = await readJournalInputs();
    const base = journal ? sanitizeJournal(journal) : createJournal(createId());
    if (!base.deviceId) base.deviceId = createId();
    const result = reconcileJournal(base, collectSyncRecords({ sessions, meta }), nowIso || new Date().toISOString());
    if (result.changed || !journal || journal.deviceId !== result.journal.deviceId) await putMetaRaw(JOURNAL_META_KEY, result.journal);
    return result.journal;
  };
  journalQueue = journalQueue.then(run).catch(err => {
    console.warn('Änderungsprotokoll nicht aktualisiert:', err);
    return null;
  });
  return journalQueue;
}

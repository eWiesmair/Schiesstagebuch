// IndexedDB-Zugriff (Trainings und Meta-Daten wie eigene Waffen/Munition).
// Jede Änderung an Einträgen oder synchronisierten Stammdaten aktualisiert danach das
// Änderungsprotokoll (Journal, siehe journal.js) – Grundlage für den Cloud-Abgleich.
import { DB_NAME, DB_VERSION, STORE_META, STORE_SESSIONS } from './constants.js';
import { planRemoteApply } from './cloudSync.js';
import { collectSyncRecords, createJournal, JOURNAL_META_KEY, markSynced, reconcileJournal, sanitizeJournal, SYNC_META_KEYS } from './journal.js';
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

// Einträge, synchronisierte Stammdaten, Journal und Papierkorb innerhalb einer Transaktion lesen;
// done(out) läuft, sobald alles gelesen ist (noch in derselben Transaktion).
function readSyncInputsInTx(tx, done) {
  const out = { sessions: [], meta: {}, journal: null, trash: [] };
  let open = 0;
  const finish = () => { open -= 1; if (!open) done(out); };
  const read = (req, assign) => {
    open += 1;
    req.onsuccess = () => { assign(req.result); finish(); };
  };
  read(tx.objectStore(STORE_SESSIONS).getAll(), (r) => { out.sessions = r || []; });
  const metaStore = tx.objectStore(STORE_META);
  SYNC_META_KEYS.forEach(key => read(metaStore.get(key), (r) => { out.meta[key] = r ? r.value : null; }));
  read(metaStore.get(JOURNAL_META_KEY), (r) => { out.journal = r ? r.value : null; });
  read(metaStore.get(TRASH_META_KEY), (r) => { out.trash = r && Array.isArray(r.value) ? r.value : []; });
}

// Einträge, synchronisierte Stammdaten, Journal und Papierkorb in einem Lesevorgang
function readJournalInputs() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SESSIONS, STORE_META], 'readonly');
    let out = null;
    readSyncInputsInTx(tx, (result) => { out = result; });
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

// Beobachter für lokale Änderungen (z. B. automatischer Cloud-Abgleich): listener(journal) nach jeder Änderung
const journalListeners = new Set();
export function onJournalChange(listener) {
  journalListeners.add(listener);
  return () => journalListeners.delete(listener);
}
function notifyJournalChange(journal) {
  journalListeners.forEach(listener => {
    try { listener(journal); } catch (err) { console.warn('Beobachter des Änderungsprotokolls:', err); }
  });
}

export function dbUpdateJournal(nowIso) {
  if (!db) return Promise.resolve(null);
  const run = async () => {
    const { sessions, meta, journal } = await readJournalInputs();
    const base = journal ? sanitizeJournal(journal) : createJournal(createId());
    if (!base.deviceId) base.deviceId = createId();
    const result = reconcileJournal(base, collectSyncRecords({ sessions, meta }), nowIso || new Date().toISOString());
    if (result.changed || !journal || journal.deviceId !== result.journal.deviceId) await putMetaRaw(JOURNAL_META_KEY, result.journal);
    if (result.changed) notifyJournalChange(result.journal);
    return result.journal;
  };
  journalQueue = journalQueue.then(run).catch(err => {
    console.warn('Änderungsprotokoll nicht aktualisiert:', err);
    return null;
  });
  return journalQueue;
}

/* ------------------------------ Cloud-Abgleich ------------------------------ */

// Aktuellen Stand für den Abgleich lesen (Journal vorher mit dem Datenbestand abgleichen)
export async function dbReadSyncState() {
  if (!db) throw new Error('Datenbank nicht offen');
  await dbUpdateJournal();
  return readJournalInputs();
}

// Aufgaben, die das Journal verändern, laufen nacheinander mit dem Journal-Abgleich (kein Überschreiben)
function enqueueJournalTask(task) {
  const result = journalQueue.then(task);
  journalQueue = result.catch(() => null);
  return result;
}

/**
 * Entschlüsselte Cloud-Stände einspielen: Einträge, Stammdaten, Papierkorb und Journal in EINER Transaktion.
 * Der Plan (planRemoteApply) wird erst innerhalb der Transaktion mit dem dann aktuellen Stand berechnet.
 * Liefert das Ergebnis von planRemoteApply.
 */
export function dbApplyRemoteChanges(items, nowIso) {
  if (!db) return Promise.reject(new Error('Datenbank nicht offen'));
  return enqueueJournalTask(() => new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SESSIONS, STORE_META], 'readwrite');
    let plan = null;
    readSyncInputsInTx(tx, (state) => {
      plan = planRemoteApply(state, items, nowIso || new Date().toISOString());
      const sessionStore = tx.objectStore(STORE_SESSIONS);
      const metaStore = tx.objectStore(STORE_META);
      plan.sessionDeletes.forEach(id => sessionStore.delete(id));
      plan.sessionPuts.forEach(s => sessionStore.put(s));
      Object.entries(plan.meta).forEach(([key, value]) => metaStore.put({ key, value }));
      if (plan.trash) metaStore.put({ key: TRASH_META_KEY, value: plan.trash });
      if (plan.applied) metaStore.put({ key: JOURNAL_META_KEY, value: plan.journal });
    });
    tx.oncomplete = () => resolve(plan);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Einspielen abgebrochen'));
  }));
}

// Hochgeladene Stände im Journal als abgeglichen markieren: items = [{ kind, id, rev }]
export function dbMarkSynced(items) {
  if (!db || !items || !items.length) return Promise.resolve();
  return enqueueJournalTask(() => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    const store = tx.objectStore(STORE_META);
    const req = store.get(JOURNAL_META_KEY);
    req.onsuccess = () => {
      if (req.result) store.put({ key: JOURNAL_META_KEY, value: markSynced(req.result.value, items) });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Markieren abgebrochen'));
  }));
}

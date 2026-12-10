// IndexedDB-Zugriff (Trainings und Meta-Daten wie eigene Waffen/Munition).
// Jede Änderung an Einträgen oder synchronisierten Stammdaten aktualisiert danach das
// Änderungsprotokoll (Journal, siehe journal.js) – Grundlage für den Cloud-Abgleich.
// Alle Schreibzugriffe laufen über dieses Modul und gleichen nur die betroffenen Datensätze
// ab (scope, siehe dbUpdateJournal); ein voller Abgleich läuft beim Start (docs/Performance-Konzept.md).
import { DB_NAME, DB_VERSION, STORE_META, STORE_SESSIONS } from './constants.js';
import { planRemoteApply } from './cloudSync.js';
import {
  collectSyncRecords, createJournal, JOURNAL_META_KEY, markSynced, reconcileJournal, sanitizeJournal,
  SHOOTER_META_KEY, SYNC_LIST_KINDS, SYNC_META_KEYS
} from './journal.js';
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
    tx.oncomplete = () => dbUpdateJournal(null, { sessionIds: [session.id] }).then(() => resolve(session));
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
    tx.oncomplete = () => dbUpdateJournal(null, { sessionIds: sessions.map(s => s.id) }).then(() => resolve(sessions.length));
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
    tx.oncomplete = () => dbUpdateJournal(null, { sessionIds: ids || [] }).then(() => resolve());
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
    tx.oncomplete = () => dbUpdateJournal(null, { sessionIds: [session.id] }).then(() => resolve(session));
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
    tx.oncomplete = () => (SYNC_META_KEYS.includes(key) ? dbUpdateJournal(null, { metaKeys: [key] }).then(() => resolve()) : resolve());
    tx.onerror = () => reject(tx.error);
  });
}

export function dbDeleteMeta(key) {
  return new Promise((resolve, reject) => {
    if (!db) return resolve();
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).delete(key);
    tx.oncomplete = () => (SYNC_META_KEYS.includes(key) ? dbUpdateJournal(null, { metaKeys: [key] }).then(() => resolve()) : resolve());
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

// Nur den Ausschnitt lesen: die genannten Einträge (fehlende = gelöscht), Meta-Schlüssel und das Journal
function readScopedJournalInputs({ sessionIds = [], metaKeys = [] }) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_SESSIONS, STORE_META], 'readonly');
    const out = { sessions: [], meta: {}, journal: null };
    const sessionStore = tx.objectStore(STORE_SESSIONS);
    const metaStore = tx.objectStore(STORE_META);
    sessionIds.forEach(id => {
      const req = sessionStore.get(id);
      req.onsuccess = () => { if (req.result) out.sessions.push(req.result); };
    });
    metaKeys.forEach(key => {
      const req = metaStore.get(key);
      req.onsuccess = () => { out.meta[key] = req.result ? req.result.value : null; };
    });
    const jr = metaStore.get(JOURNAL_META_KEY);
    jr.onsuccess = () => { out.journal = jr.result ? jr.result.value : null; };
    tx.oncomplete = () => resolve(out);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Lesen abgebrochen'));
  });
}

// Bereich der Datenbank (sessionIds, metaKeys) → Ausschnitt des Journals (keys, kinds)
function toJournalScope({ sessionIds = [], metaKeys = [] }) {
  return {
    keys: sessionIds.map(id => `session:${id}`),
    kinds: metaKeys.map(key => (key === SHOOTER_META_KEY ? 'shooter' : SYNC_LIST_KINDS[key])).filter(Boolean)
  };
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

/**
 * Journal mit dem Datenbestand abgleichen.
 * scope = { sessionIds?, metaKeys? }: nur diese Einträge bzw. synchronisierten Meta-Schlüssel (nach einer
 * Änderung über dieses Modul); ohne scope alles (beim Start – fängt auch Änderungen von außen ab).
 */
export function dbUpdateJournal(nowIso, scope = null) {
  if (!db) return Promise.resolve(null);
  const run = async () => {
    // Noch kein Journal (z. B. Start-Abgleich gescheitert): dann doch alles abgleichen
    let part = scope;
    let input = part ? await readScopedJournalInputs(part) : null;
    if (!input || !input.journal) { input = await readJournalInputs(); part = null; }
    const { sessions, meta, journal } = input;
    const base = journal ? sanitizeJournal(journal) : createJournal(createId());
    if (!base.deviceId) base.deviceId = createId();
    const result = reconcileJournal(base, collectSyncRecords({ sessions, meta }), nowIso || new Date().toISOString(),
      part ? toJournalScope(part) : null);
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

// Aktuellen Stand für den Abgleich lesen. Das Journal ist durch die Abgleiche nach jeder Änderung aktuell;
// hier wird nur abgewartet, bis alle angestoßenen Abgleiche durch sind (kein erneutes Hashen aller Datensätze).
export async function dbReadSyncState() {
  if (!db) throw new Error('Datenbank nicht offen');
  await journalQueue;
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

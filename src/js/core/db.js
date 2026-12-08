// IndexedDB-Zugriff (Trainings und Meta-Daten wie eigene Waffen/Munition).
import { DB_NAME, DB_VERSION, STORE_META, STORE_SESSIONS } from './constants.js';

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
    tx.oncomplete = () => resolve(session);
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
    tx.oncomplete = () => resolve(sessions.length);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Import abgebrochen'));
  });
}

export function dbDeleteSession(id) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('Datenbank nicht offen'));
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    tx.objectStore(STORE_SESSIONS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function dbClearSessions() {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('Datenbank nicht offen'));
    const tx = db.transaction(STORE_SESSIONS, 'readwrite');
    tx.objectStore(STORE_SESSIONS).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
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
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function dbDeleteMeta(key) {
  return new Promise((resolve, reject) => {
    if (!db) return resolve();
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

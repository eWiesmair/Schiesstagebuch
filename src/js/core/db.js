// IndexedDB-Zugriff (Trainings, Meta-Daten wie eigene Waffen/Munition, Änderungsprotokoll, Papierkorb).
// Jede Änderung an Einträgen oder synchronisierten Stammdaten aktualisiert danach das
// Änderungsprotokoll (Journal, siehe journal.js) – Grundlage für den Cloud-Abgleich.
// Alle Schreibzugriffe laufen über dieses Modul und gleichen nur die betroffenen Datensätze
// ab (scope, siehe dbUpdateJournal); ein voller Abgleich läuft beim Start (docs/Performance-Konzept.md).
// Journal und Papierkorb liegen je Datensatz in einer Zeile (Stores „journal“ und „trash“): geschrieben
// werden nur geänderte Zeilen.
import { DB_NAME, DB_VERSION, STORE_JOURNAL, STORE_META, STORE_SESSIONS, STORE_TRASH } from './constants.js';
import { planRemoteApply } from './cloudSync.js';
import {
  changedJournalRows, collectSyncRecords, createJournal, JOURNAL_HEAD_META_KEY, journalFromRows, journalHead, keepLocalEntries,
  LEGACY_JOURNAL_META_KEY, metaKeyScope, reconcileJournal, sanitizeJournal, SYNC_META_KEYS
} from './journal.js';
import { createId } from './util.js';
import { diffTrash, LEGACY_TRASH_META_KEY, sanitizeTrash } from './trash.js';

// Offene Datenbankverbindung (wird von openDatabase gesetzt).
let db = null;

// Ereignis, wenn ein anderer Tab eine neuere Datenbank-Version öffnet (Verbindung hier wird geschlossen)
export const DB_OUTDATED_EVENT = 'schiesstagebuch-db-outdated';

// Version 1 → 2: Journal und Papierkorb aus je einem Meta-Wert in die neuen Stores übernehmen (selbe Transaktion)
function migrateJournalAndTrash(tx) {
  const meta = tx.objectStore(STORE_META);
  const jr = meta.get(LEGACY_JOURNAL_META_KEY);
  jr.onsuccess = () => {
    if (!jr.result) return;
    const journal = sanitizeJournal(jr.result.value);
    meta.put({ key: JOURNAL_HEAD_META_KEY, value: journalHead(journal) });
    const rows = tx.objectStore(STORE_JOURNAL);
    changedJournalRows(null, journal).forEach(row => rows.put(row));
    meta.delete(LEGACY_JOURNAL_META_KEY);
  };
  const tr = meta.get(LEGACY_TRASH_META_KEY);
  tr.onsuccess = () => {
    if (!tr.result) return;
    const rows = tx.objectStore(STORE_TRASH);
    sanitizeTrash(tr.result.value).forEach(item => rows.put(item));
    meta.delete(LEGACY_TRASH_META_KEY);
  };
}

export function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB nicht verfügbar'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const database = req.result;
      if (!database.objectStoreNames.contains(STORE_SESSIONS)) {
        const sessionStore = database.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
        sessionStore.createIndex('date', 'date', { unique: false });
        sessionStore.createIndex('weaponName', 'weaponName', { unique: false });
        sessionStore.createIndex('scoringMode', 'scoringMode', { unique: false });
      }
      if (!database.objectStoreNames.contains(STORE_META)) {
        database.createObjectStore(STORE_META, { keyPath: 'key' });
      }
      if (!database.objectStoreNames.contains(STORE_JOURNAL)) {
        database.createObjectStore(STORE_JOURNAL, { keyPath: 'k' });
      }
      if (!database.objectStoreNames.contains(STORE_TRASH)) {
        database.createObjectStore(STORE_TRASH, { keyPath: 'id' });
      }
      if (event.oldVersion >= 1 && event.oldVersion < 2) migrateJournalAndTrash(req.transaction);
    };
    req.onblocked = () => console.warn('Die Datenbank kann nicht aktualisiert werden, da die App in einem anderen Tab geöffnet ist. Bitte schließe ihn.');
    req.onsuccess = () => {
      db = req.result;
      // Neuere Version in einem anderen Tab: Verbindung freigeben (sonst wartet das Update dort)
      db.onversionchange = () => {
        db.close();
        db = null;
        window.dispatchEvent(new Event(DB_OUTDATED_EVENT));
      };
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

/**
 * Einträge und Meta-Werte in EINER Transaktion schreiben (alles oder nichts; Demo-Daten). Ohne Journal: Der Aufrufer
 * lädt die App danach neu, der Start gleicht das Änderungsprotokoll ab.
 */
export function dbPutSessionsAndMeta(sessions, meta) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('Datenbank nicht offen'));
    const tx = db.transaction([STORE_SESSIONS, STORE_META], 'readwrite');
    sessions.forEach(s => tx.objectStore(STORE_SESSIONS).put(s));
    Object.entries(meta).forEach(([key, value]) => tx.objectStore(STORE_META).put({ key, value }));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Speichern abgebrochen'));
  });
}

/**
 * Datenbank vollständig leeren (Einträge, Stammdaten, Einstellungen, Papierkorb, Änderungsprotokoll) und die Verbindung
 * schließen, damit nichts nachgeschrieben wird. Der Aufrufer lädt die App danach neu. Nur für „Demo-Daten entfernen“.
 */
export function dbClearAll() {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('Datenbank nicht offen'));
    const stores = [STORE_SESSIONS, STORE_META, STORE_JOURNAL, STORE_TRASH];
    const tx = db.transaction(stores, 'readwrite');
    stores.forEach(name => tx.objectStore(name).clear());
    tx.oncomplete = () => { db.close(); db = null; resolve(); };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Löschen abgebrochen'));
  });
}

/* ------------------------------ Papierkorb ------------------------------ */

// Papierkorb-Store innerhalb einer Transaktion auf die Liste bringen (nur geänderte Zeilen schreiben/löschen)
function writeTrashInTx(tx, trash, existing = null) {
  const store = tx.objectStore(STORE_TRASH);
  const apply = (rows) => {
    const { puts, deletes } = diffTrash(rows, sanitizeTrash(trash));
    puts.forEach(item => store.put(item));
    deletes.forEach(id => store.delete(id));
  };
  if (existing) { apply(existing); return; }
  const req = store.getAll();
  req.onsuccess = () => apply(req.result || []);
}

// Papierkorb lesen: [{ id, deletedAt, session }] (ungeprüft – sanitizeTrash im Aufrufer)
export function dbGetTrash() {
  return new Promise((resolve) => {
    if (!db) return resolve([]);
    const req = db.transaction(STORE_TRASH, 'readonly').objectStore(STORE_TRASH).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => resolve([]);
  });
}

// Papierkorb speichern (z. B. abgelaufene oder endgültig gelöschte Einträge entfernt)
export function dbSetTrash(trash) {
  return new Promise((resolve, reject) => {
    if (!db) return resolve();
    const tx = db.transaction(STORE_TRASH, 'readwrite');
    writeTrashInTx(tx, trash);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Papierkorb nicht gespeichert'));
  });
}

// Einträge löschen und den Papierkorb (bereits ergänzt) in EINER Transaktion speichern.
export function dbMoveSessionsToTrash(ids, trash) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('Datenbank nicht offen'));
    const tx = db.transaction([STORE_SESSIONS, STORE_TRASH], 'readwrite');
    const sessionStore = tx.objectStore(STORE_SESSIONS);
    (ids || []).forEach(id => sessionStore.delete(id));
    writeTrashInTx(tx, trash);
    tx.oncomplete = () => dbUpdateJournal(null, { sessionIds: ids || [] }).then(() => resolve());
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Löschen abgebrochen'));
  });
}

// Eintrag aus dem Papierkorb zurückholen: Eintrag schreiben und Papierkorb (ohne ihn) speichern – eine Transaktion.
// sessions: ein Eintrag oder eine Liste (eine Transaktion)
export function dbRestoreFromTrash(sessions, trash) {
  const list = Array.isArray(sessions) ? sessions : [sessions];
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('Datenbank nicht offen'));
    const tx = db.transaction([STORE_SESSIONS, STORE_TRASH], 'readwrite');
    list.forEach(s => tx.objectStore(STORE_SESSIONS).put(s));
    writeTrashInTx(tx, trash);
    tx.oncomplete = () => dbUpdateJournal(null, { sessionIds: list.map(s => s.id) }).then(() => resolve(sessions));
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Wiederherstellen abgebrochen'));
  });
}

/* ------------------------------ Meta-Daten ------------------------------ */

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

// Mehrere Leseanfragen in einer Transaktion; done() läuft, sobald alle beantwortet sind (noch in der Transaktion)
function createReader(done) {
  let open = 0;
  let started = false;
  const finish = () => { open -= 1; if (!open && started) done(); };
  return {
    read(req, assign) {
      open += 1;
      req.onsuccess = () => { assign(req.result); finish(); };
    },
    start() { started = true; if (!open) done(); }
  };
}

// Ganzes Journal (Kopf + alle Zeilen) innerhalb einer Transaktion lesen
function readJournalInTx(tx, reader, assign) {
  let head = null;
  reader.read(tx.objectStore(STORE_META).get(JOURNAL_HEAD_META_KEY), (r) => { head = r ? r.value : null; });
  reader.read(tx.objectStore(STORE_JOURNAL).getAll(), (rows) => { assign(() => journalFromRows(head, rows)); });
}

// Einträge, synchronisierte Stammdaten, Journal und Papierkorb innerhalb einer Transaktion lesen;
// done(out) läuft, sobald alles gelesen ist (noch in derselben Transaktion).
function readSyncInputsInTx(tx, done) {
  const out = { sessions: [], meta: {}, journal: null, trash: [] };
  let journalOf = () => null;
  const reader = createReader(() => { out.journal = journalOf(); done(out); });
  reader.read(tx.objectStore(STORE_SESSIONS).getAll(), (r) => { out.sessions = r || []; });
  const metaStore = tx.objectStore(STORE_META);
  SYNC_META_KEYS.forEach(key => reader.read(metaStore.get(key), (r) => { out.meta[key] = r ? r.value : null; }));
  readJournalInTx(tx, reader, (fn) => { journalOf = fn; });
  reader.read(tx.objectStore(STORE_TRASH).getAll(), (r) => { out.trash = r || []; });
  reader.start();
}

const SYNC_STORES = [STORE_SESSIONS, STORE_META, STORE_JOURNAL, STORE_TRASH];

// Einträge, synchronisierte Stammdaten, Journal und Papierkorb in einem Lesevorgang
function readJournalInputs() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SYNC_STORES, 'readonly');
    let out = null;
    readSyncInputsInTx(tx, (result) => { out = result; });
    tx.oncomplete = () => resolve(out);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Lesen abgebrochen'));
  });
}

// Ganzes Journal lesen (z. B. für die Anzeige „ausstehend“)
export function dbGetJournal() {
  return new Promise((resolve, reject) => {
    if (!db) return resolve(null);
    const tx = db.transaction([STORE_META, STORE_JOURNAL], 'readonly');
    let journalOf = () => null;
    const reader = createReader(() => {});
    readJournalInTx(tx, reader, (fn) => { journalOf = fn; });
    reader.start();
    tx.oncomplete = () => resolve(journalOf());
    tx.onerror = () => reject(tx.error);
  });
}

// Bereich der Datenbank (sessionIds, metaKeys) → Ausschnitt des Journals (keys, kinds)
function toJournalScope({ sessionIds = [], metaKeys = [] }) {
  const scopes = metaKeys.map(metaKeyScope).filter(Boolean);
  return {
    keys: [...sessionIds.map(id => `session:${id}`), ...scopes.filter(s => s.key).map(s => s.key)],
    kinds: scopes.filter(s => s.kind).map(s => s.kind)
  };
}

// Nur den Ausschnitt lesen: die genannten Einträge (fehlende = gelöscht), Meta-Schlüssel, Journal-Kopf
// und nur die Journal-Zeilen des Ausschnitts (Schlüssel bzw. alle Zeilen einer Art)
function readScopedJournalInputs(scope) {
  return new Promise((resolve, reject) => {
    const { sessionIds = [], metaKeys = [] } = scope;
    const { keys, kinds } = toJournalScope(scope);
    const tx = db.transaction([STORE_SESSIONS, STORE_META, STORE_JOURNAL], 'readonly');
    const out = { sessions: [], meta: {}, journal: null };
    const sessionStore = tx.objectStore(STORE_SESSIONS);
    const metaStore = tx.objectStore(STORE_META);
    const journalStore = tx.objectStore(STORE_JOURNAL);
    const rows = [];
    let head = null;
    sessionIds.forEach(id => {
      const req = sessionStore.get(id);
      req.onsuccess = () => { if (req.result) out.sessions.push(req.result); };
    });
    metaKeys.forEach(key => {
      const req = metaStore.get(key);
      req.onsuccess = () => { out.meta[key] = req.result ? req.result.value : null; };
    });
    const hr = metaStore.get(JOURNAL_HEAD_META_KEY);
    hr.onsuccess = () => { head = hr.result ? hr.result.value : null; };
    keys.forEach(k => {
      const req = journalStore.get(k);
      req.onsuccess = () => { if (req.result) rows.push(req.result); };
    });
    kinds.forEach(kind => {
      const req = journalStore.getAll(IDBKeyRange.bound(`${kind}:`, `${kind}:￿`));
      req.onsuccess = () => { rows.push(...(req.result || [])); };
    });
    tx.oncomplete = () => resolve({ ...out, journal: journalFromRows(head, rows) });
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Lesen abgebrochen'));
  });
}

// Geänderte Journal-Zeilen und den Kopf innerhalb einer Transaktion schreiben
function writeJournalInTx(tx, before, after) {
  const rows = tx.objectStore(STORE_JOURNAL);
  changedJournalRows(before, after).forEach(row => rows.put(row));
  tx.objectStore(STORE_META).put({ key: JOURNAL_HEAD_META_KEY, value: journalHead(after) });
}

function writeJournal(before, after) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_META, STORE_JOURNAL], 'readwrite');
    writeJournalInTx(tx, before, after);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Journal nicht gespeichert'));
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
 * Beobachter bekommen immer das ganze Journal (bei einem Ausschnitt wird es dafür nachgelesen).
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
    if (result.changed || !journal || journal.deviceId !== result.journal.deviceId) await writeJournal(journal, result.journal);
    if (result.changed && journalListeners.size) notifyJournalChange(part ? await dbGetJournal() : result.journal);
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
    const tx = db.transaction(SYNC_STORES, 'readwrite');
    let plan = null;
    readSyncInputsInTx(tx, (state) => {
      plan = planRemoteApply(state, items, nowIso || new Date().toISOString());
      const sessionStore = tx.objectStore(STORE_SESSIONS);
      const metaStore = tx.objectStore(STORE_META);
      plan.sessionDeletes.forEach(id => sessionStore.delete(id));
      plan.sessionPuts.forEach(s => sessionStore.put(s));
      Object.entries(plan.meta).forEach(([key, value]) => metaStore.put({ key, value }));
      if (plan.trash) writeTrashInTx(tx, plan.trash, state.trash);
      if (plan.applied) writeJournalInTx(tx, state.journal, plan.journal);
    });
    tx.oncomplete = () => {
      // Beim Einspielen zusammengeführt (z. B. MantisX-Löschliste): eigene Änderung → Beobachter (Hochladen)
      if (plan && plan.localChanges && journalListeners.size) notifyJournalChange(plan.journal);
      resolve(plan);
    };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Einspielen abgebrochen'));
  }));
}

// Alle „abgeglichen“-Markierungen (y) im Journal entfernen: alles gilt als nicht in der Cloud (z. B. nach „Cloud-Daten
// löschen und neu hochladen“). Die Daten selbst bleiben unverändert; Löschungen nie abgeglichener Datensätze entfallen
// beim nächsten Abgleich (nichts hochzuladen). Liefert die Anzahl geänderter Zeilen.
/**
 * Abgleich-Dialog ohne Häkchen (Nutzer D1 A): Stand dieses Geräts gilt – Einträge erneut als eigene Änderung
 * vormerken (journal.js keepLocalEntries; items = [{ kind, id, expectRev, cloudAt }]). Liefert die Anzahl.
 */
export function dbKeepLocal(items, nowIso) {
  if (!db || !items || !items.length) return Promise.resolve(0);
  return enqueueJournalTask(() => new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_META, STORE_JOURNAL], 'readwrite');
    let journalOf = () => null;
    let kept = 0;
    const reader = createReader(() => {
      const before = journalOf();
      const res = keepLocalEntries(before, items, nowIso || new Date().toISOString());
      kept = res.kept;
      if (kept) writeJournalInTx(tx, before, res.journal);
    });
    readJournalInTx(tx, reader, (fn) => { journalOf = fn; });
    reader.start();
    tx.oncomplete = () => resolve(kept);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Vormerken abgebrochen'));
  }));
}

export function dbClearSyncedMarks() {
  if (!db) return Promise.reject(new Error('Datenbank nicht offen'));
  return enqueueJournalTask(() => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_JOURNAL, 'readwrite');
    const rows = tx.objectStore(STORE_JOURNAL);
    let cleared = 0;
    rows.openCursor().onsuccess = (e) => {
      const cursor = e.target.result;
      if (!cursor) return;
      if (cursor.value.y || cursor.value.c) {
        const { y, c, ...rest } = cursor.value; // eslint-disable-line no-unused-vars
        cursor.update(rest);
        cleared += 1;
      }
      cursor.continue();
    };
    tx.oncomplete = () => resolve(cleared);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Zurücksetzen abgebrochen'));
  }));
}

// Hochgeladene Stände im Journal als abgeglichen markieren: items = [{ kind, id, rev, cloudAt? }].
// Wurde ein Datensatz inzwischen erneut geändert (r ≠ rev), bleibt er ausstehend; die Cloud-Basis c rückt trotzdem
// nach (wie markSynced in journal.js).
export function dbMarkSynced(items) {
  if (!db || !items || !items.length) return Promise.resolve();
  return enqueueJournalTask(() => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_JOURNAL, 'readwrite');
    const rows = tx.objectStore(STORE_JOURNAL);
    items.forEach(({ kind, id, rev, cloudAt }) => {
      const req = rows.get(`${kind}:${id}`);
      req.onsuccess = () => {
        const row = req.result;
        if (!row) return;
        if (row.r === rev && (row.y !== rev || row.c !== (cloudAt || row.u))) rows.put({ ...row, y: rev, c: cloudAt || row.u });
        else if (row.r !== rev && cloudAt && row.c !== cloudAt) rows.put({ ...row, c: cloudAt });
      };
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Markieren abgebrochen'));
  }));
}

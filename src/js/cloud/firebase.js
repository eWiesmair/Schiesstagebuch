// Verbindung zum eigenen Firebase-Projekt (einziges Modul, das das Firebase-SDK verwendet).
// Wird beim Bauen minifiziert eingebettet (scripts/build.mjs). Siehe docs/Firebase-Sync-Konzept.md.
//
// Projekte mit „demo-“ am Anfang der projectId gibt es bei Google nicht – sie laufen immer gegen die lokalen
// Firebase-Emulatoren (Tests: npm run test:firebase).
import { deleteApp, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth,
  signInWithEmailAndPassword, signOut
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, query, runTransaction, serverTimestamp, setDoc,
  Timestamp, where, writeBatch
} from 'firebase/firestore/lite';

const APP_NAME = 'schiesstagebuch';
const EMULATOR_HOST = '127.0.0.1';
const PROBE_FOREIGN_UID = 'stb-regelpruefung';

let current = null; // { app, auth, db, signature }

const isEmulatorProject = (config) => /^demo-/.test(String(config && config.projectId || ''));

// Mit dem Projekt verbinden (gleiche Konfiguration → bestehende Verbindung). Wartet auf die gespeicherte Anmeldung.
export async function connectCloud(config) {
  const signature = JSON.stringify(config);
  if (current && current.signature === signature) return current;
  await disconnectCloud();
  const app = initializeApp(config, APP_NAME);
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  const db = getFirestore(app);
  if (isEmulatorProject(config)) {
    connectAuthEmulator(auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, EMULATOR_HOST, 8080);
  }
  await auth.authStateReady();
  current = { app, auth, db, signature };
  return current;
}

export async function disconnectCloud() {
  if (!current) return;
  const { app } = current;
  current = null;
  await deleteApp(app).catch(() => {});
}

function need() {
  if (!current) throw Object.assign(new Error('Nicht verbunden'), { code: 'not-connected' });
  return current;
}

export function getCloudUser() {
  const user = current && current.auth.currentUser;
  return user ? { uid: user.uid, email: user.email || '' } : null;
}

export async function cloudSignIn(email, password) {
  const { auth } = need();
  const cred = await signInWithEmailAndPassword(auth, String(email || '').trim(), String(password || ''));
  return { uid: cred.user.uid, email: cred.user.email || '' };
}

export async function cloudSignOut() {
  if (current) await signOut(current.auth);
}

const keyringRef = (db, uid) => doc(db, 'users', uid, 'meta', 'keyring');

// Schlüsselbund lesen (null = noch keiner)
export async function readKeyring(uid) {
  const { db } = need();
  const snap = await getDoc(keyringRef(db, uid));
  return snap.exists() ? snap.data() : null;
}

/**
 * Schlüsselbund anlegen, falls noch keiner existiert (Transaktion: zwei Geräte gleichzeitig → nur einer gewinnt).
 * Liefert { created: true } oder { created: false, keyring: vorhandener }.
 */
export async function createKeyringIfMissing(uid, keyring) {
  const { db } = need();
  return runTransaction(db, async (tx) => {
    const ref = keyringRef(db, uid);
    const snap = await tx.get(ref);
    if (snap.exists()) return { created: false, keyring: snap.data() };
    tx.set(ref, { ...keyring, updatedAt: serverTimestamp() });
    return { created: true };
  });
}

/**
 * Schlüsselbund ersetzen (Sync-Passwort ändern), aber nur, wenn er seit dem Lesen unverändert ist
 * (expectedWrapped = verpackter Datenschlüssel des gelesenen Stands; Transaktion: zwei Geräte gleichzeitig → nur eines gewinnt).
 * Liefert { replaced: true } oder { replaced: false } (inzwischen geändert oder gelöscht).
 */
export async function replaceKeyring(uid, expectedWrapped, keyring) {
  const { db } = need();
  return runTransaction(db, async (tx) => {
    const ref = keyringRef(db, uid);
    const snap = await tx.get(ref);
    if (!snap.exists() || snap.data().wrapped !== expectedWrapped) return { replaced: false };
    tx.set(ref, { ...keyring, updatedAt: serverTimestamp() });
    return { replaced: true };
  });
}

const recordsRef = (db, uid) => collection(db, 'users', uid, 'records');
const toIso = (ts) => (ts && typeof ts.toMillis === 'function' ? new Date(ts.toMillis()).toISOString() : '');

const toRecord = (d) => {
  const data = d.data();
  return {
    kind: data.kind,
    id: data.id,
    updatedAt: toIso(data.updatedAt),
    deletedAt: data.deletedAt ? toIso(data.deletedAt) : null,
    serverTime: toIso(data.serverTime),
    schemaVersion: data.schemaVersion,
    deviceId: data.deviceId,
    enc: data.enc
  };
};

/**
 * Alle Datensatz-Dokumente lesen: [{ kind, id, updatedAt, deletedAt, serverTime, schemaVersion, deviceId, enc }]
 * (Zeiten als ISO-Text; Inhalt bleibt verschlüsselt).
 */
export async function listRecords(uid) {
  const { db } = need();
  const snap = await getDocs(recordsRef(db, uid));
  return snap.docs.map(toRecord);
}

// Nur Dokumente, die nach sinceIso geschrieben wurden (serverTime; Einzelfeld-Index, legt Firestore selbst an)
export async function listRecordsSince(uid, sinceIso) {
  const { db } = need();
  const since = Timestamp.fromMillis(Date.parse(sinceIso));
  const snap = await getDocs(query(recordsRef(db, uid), where('serverTime', '>', since)));
  return snap.docs.map(toRecord);
}

// Einzelne Datensätze lesen (keys: „kind:id“ = Dokument-ID); nicht mehr vorhandene fehlen in der Liste
export async function readRecords(uid, keys) {
  const { db } = need();
  const snaps = await Promise.all(keys.map(key => getDoc(doc(recordsRef(db, uid), key))));
  return snaps.filter(snap => snap.exists()).map(toRecord);
}

const DELETE_BATCH = 400; // Firestore: höchstens 500 Schreibvorgänge je Stapel

// Alle Datensatz-Dokumente löschen (der Schlüsselbund bleibt). Liefert die Anzahl gelöschter Dokumente.
export async function deleteAllRecords(uid) {
  const { db } = need();
  const snap = await getDocs(recordsRef(db, uid));
  for (let i = 0; i < snap.docs.length; i += DELETE_BATCH) {
    const batch = writeBatch(db);
    snap.docs.slice(i, i + DELETE_BATCH).forEach(d => batch.delete(d.ref));
    await batch.commit();
  }
  return snap.docs.length;
}

/**
 * Einen Datensatz schreiben (Regeln: nur neuere Stände; enc '' bei Löschung).
 * base (abgesichertes Hochladen, Nutzer D4 A): Cloud-Stand beim letzten Abgleich. Steht in der Cloud inzwischen ein
 * anderer Stand, wird nicht geschrieben (Fehler code 'sync-conflict' → „beide geändert“ im Abgleich).
 *   ISO-Zeit → Dokument fehlt oder hat genau diese Änderungszeit; null → Dokument darf noch nicht existieren;
 *   undefined → ohne Prüfung (älteres Journal ohne Basis). Kostet einen Lesevorgang je Datensatz.
 */
export async function putRecord(uid, { kind, id, updatedAt, deletedAt = null, schemaVersion, deviceId, enc, base }) {
  const { db } = need();
  const ref = doc(recordsRef(db, uid), `${kind}:${id}`);
  const data = {
    kind,
    id,
    updatedAt: Timestamp.fromMillis(Date.parse(updatedAt)),
    deletedAt: deletedAt ? Timestamp.fromMillis(Date.parse(deletedAt)) : null,
    serverTime: serverTimestamp(),
    schemaVersion,
    deviceId: String(deviceId || ''),
    enc: enc || ''
  };
  if (base === undefined) {
    await setDoc(ref, data);
    return;
  }
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists()) {
      const at = snap.data().updatedAt;
      const cloudMs = at && typeof at.toMillis === 'function' ? at.toMillis() : NaN;
      if (base === null || cloudMs !== Date.parse(base)) {
        throw Object.assign(new Error(`In der Cloud inzwischen geändert: ${kind}:${id}`), { code: 'sync-conflict' });
      }
    }
    tx.set(ref, data);
  });
}

/**
 * Prüft, ob die vorgegebenen Sicherheitsregeln wirken:
 *  1. eigener Schlüsselbund lesbar (sonst: Regeln fehlen)
 *  2. fremder Bereich gesperrt und 3. falsch aufgebauter Datensatz abgelehnt (sonst: zu offen)
 * Liefert 'ok' | 'missing' | 'too-open' | 'offline' | 'no-database' | 'error'.
 */
export async function probeRules(uid, classify) {
  const { db } = need();
  try {
    await getDoc(keyringRef(db, uid));
  } catch (err) {
    const kind = classify(err);
    return kind === 'denied' ? 'missing' : kind;
  }
  try {
    await getDoc(keyringRef(db, PROBE_FOREIGN_UID));
    return 'too-open';
  } catch (err) {
    if (classify(err) !== 'denied') return classify(err);
  }
  const probe = doc(db, 'users', uid, 'records', 'probe:regelpruefung');
  try {
    // Absichtlich ungültig (Dokument-ID passt nicht zu kind:id, Klartext-Feld) – muss abgelehnt werden
    await setDoc(probe, { kind: 'probe', id: 'anders', klartext: 'test' });
  } catch (err) {
    return classify(err) === 'denied' ? 'ok' : classify(err);
  }
  return 'too-open';
}

// Sicherheitsregeln (src/js/core/cloudRules.js) gegen den Firestore-Emulator.
// Start: npm run test:firebase (startet den Emulator und führt diese Tests aus).
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, Timestamp, where } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { buildRules } from '../src/js/core/cloudRules.js';

const OWNER = 'besitzer-123';
let env;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-schiesstagebuch',
    firestore: { rules: buildRules(OWNER), host: '127.0.0.1', port: 8080 }
  });
});
afterAll(async () => { if (env) await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const db = (uid = OWNER) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();
const recordRef = (fs, key = 'session:s1', uid = OWNER) => doc(fs, 'users', uid, 'records', key);
const keyringRef = (fs, uid = OWNER) => doc(fs, 'users', uid, 'meta', 'keyring');

const record = (over = {}) => ({
  kind: 'session', id: 's1',
  updatedAt: Timestamp.fromMillis(Date.now() - 60000),
  deletedAt: null,
  serverTime: serverTimestamp(),
  schemaVersion: 4,
  deviceId: 'dev1',
  enc: 'AAAA',
  ...over
});
const keyring = (over = {}) => ({ v: 1, alg: 'PBKDF2-SHA256/AES-GCM-256', iterations: 600000, salt: 's', iv: 'i', wrapped: 'w', ...over });

// Vorhandenen Datensatz ohne Regeln anlegen
async function seed(data) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(recordRef(ctx.firestore()), { ...data, serverTime: Timestamp.now() });
  });
}

describe('Zugriff nur für den eigenen Benutzer', () => {
  it('Besitzer darf schreiben, lesen und löschen', async () => {
    await assertSucceeds(setDoc(recordRef(db()), record()));
    await assertSucceeds(getDoc(recordRef(db())));
    await assertSucceeds(deleteDoc(recordRef(db())));
  });

  it('ohne Anmeldung kein Zugriff', async () => {
    await seed(record());
    await assertFails(getDoc(recordRef(db(null))));
    await assertFails(setDoc(recordRef(db(null)), record()));
  });

  it('anderer Benutzer: weder fremde noch eigene Daten (Projekt ist an eine Benutzer-ID gebunden)', async () => {
    await seed(record());
    await assertFails(getDoc(recordRef(db('fremd'))));
    await assertFails(setDoc(recordRef(db('fremd')), record()));
    await assertFails(setDoc(recordRef(db('fremd'), 'session:s1', 'fremd'), record()));
    await assertFails(getDoc(keyringRef(db('fremd'), 'fremd')));
    await assertFails(setDoc(keyringRef(db('fremd'), 'fremd'), keyring()));
  });

  it('Abfrage „nur Änderungen seit …“ (serverTime): Besitzer ja, andere nicht', async () => {
    await seed(record());
    const since = (fs) => query(collection(fs, 'users', OWNER, 'records'), where('serverTime', '>', Timestamp.fromMillis(Date.now() - 600000)));
    const snap = await assertSucceeds(getDocs(since(db())));
    if (snap.size !== 1) throw new Error(`erwartet 1 Dokument, gelesen ${snap.size}`);
    await assertFails(getDocs(since(db('fremd'))));
    await assertFails(getDocs(since(db(null))));
  });

  it('nicht vorgesehene Pfade sind gesperrt', async () => {
    await assertFails(setDoc(doc(db(), 'users', OWNER, 'sonstiges', 'x'), { a: 1 }));
    await assertFails(setDoc(doc(db(), 'offen', 'x'), { a: 1 }));
    await assertFails(getDoc(doc(db(), 'users', OWNER)));
  });
});

describe('Datensätze: Aufbau', () => {
  it('Dokument-ID muss kind:id entsprechen', async () => {
    await assertFails(setDoc(recordRef(db(), 'session:s2'), record()));
    await assertFails(setDoc(recordRef(db(), 'weapon:s1'), record()));
  });

  it('keine zusätzlichen Felder, richtige Typen', async () => {
    await assertFails(setDoc(recordRef(db()), record({ klartext: 'Glock 17' })));
    await assertFails(setDoc(recordRef(db()), record({ updatedAt: '2026-12-01T10:00:00Z' })));
    await assertFails(setDoc(recordRef(db()), record({ schemaVersion: '4' })));
    await assertFails(setDoc(recordRef(db()), record({ enc: 42 })));
    await assertFails(setDoc(recordRef(db()), record({ deletedAt: 'gestern' })));
  });

  it('Serverzeit muss gesetzt werden, Änderungszeit nicht in der Zukunft', async () => {
    await assertFails(setDoc(recordRef(db()), record({ serverTime: Timestamp.now() })));
    await assertFails(setDoc(recordRef(db()), record({ updatedAt: Timestamp.fromMillis(Date.now() + 3600000) })));
    await assertSucceeds(setDoc(recordRef(db()), record({ updatedAt: Timestamp.fromMillis(Date.now() + 60000) })));
  });

  it('zu große Datensätze werden abgelehnt', async () => {
    await assertFails(setDoc(recordRef(db()), record({ enc: 'A'.repeat(700000) })));
  });

  it('Grabstein (gelöscht) ist erlaubt', async () => {
    await assertSucceeds(setDoc(recordRef(db()), record({ deletedAt: Timestamp.fromMillis(Date.now() - 1000), enc: '' })));
  });
});

describe('Datensätze: neuester Stand gewinnt', () => {
  const T = Date.now() - 600000;

  it('neuerer Stand überschreibt, gleich alter oder älterer nicht', async () => {
    await seed(record({ updatedAt: Timestamp.fromMillis(T) }));
    await assertFails(setDoc(recordRef(db()), record({ updatedAt: Timestamp.fromMillis(T - 1000) })));
    await assertFails(setDoc(recordRef(db()), record({ updatedAt: Timestamp.fromMillis(T) })));
    await assertSucceeds(setDoc(recordRef(db()), record({ updatedAt: Timestamp.fromMillis(T + 1000) })));
  });

  it('ältere App-Version (kleinere Schema-Version) überschreibt nicht', async () => {
    await seed(record({ updatedAt: Timestamp.fromMillis(T), schemaVersion: 5 }));
    await assertFails(setDoc(recordRef(db()), record({ updatedAt: Timestamp.fromMillis(T + 1000), schemaVersion: 4 })));
    await assertSucceeds(setDoc(recordRef(db()), record({ updatedAt: Timestamp.fromMillis(T + 1000), schemaVersion: 5 })));
  });
});

describe('Schlüsselbund', () => {
  it('Besitzer legt an, liest, ändert und löscht', async () => {
    await assertSucceeds(setDoc(keyringRef(db()), keyring()));
    await assertSucceeds(getDoc(keyringRef(db())));
    await assertSucceeds(setDoc(keyringRef(db()), keyring({ salt: 'neu', updatedAt: serverTimestamp() })));
    await assertSucceeds(deleteDoc(keyringRef(db())));
  });

  it('falscher Aufbau wird abgelehnt', async () => {
    await assertFails(setDoc(keyringRef(db()), keyring({ passwort: 'geheim' })));
    await assertFails(setDoc(keyringRef(db()), keyring({ iterations: '600000' })));
    await assertFails(setDoc(doc(db(), 'users', OWNER, 'meta', 'anderes'), keyring()));
  });
});

// Backup in der GitHub-Ablage: Schlüssel wählen, sichern (auch von selbst), Stände auflisten und öffnen.
// Datei und Regeln: core/githubBackup.js; Bedienung: ui/githubBackupCard.js (Passwort), ui/dataPage.js (Jetzt sichern), ui/restorePage.js (Stände).
// Schlüssel: mit Cloud-Abgleich der Datenschlüssel der Cloud samt aktuellem Schlüsselbund, sonst ein eigener auf diesem Gerät (backupKey).
import { readKeyring } from '../cloud/firebase.js';
import { createKeyring } from '../core/crypto.js';
import { dbGetJournal, onJournalChange } from '../core/db.js';
import {
  BACKUP_FILE, backupMessage, isBackupDue, listVersions, openBackup, openBackupWithKeys, packBackup, parseBackupFile, unlockBackup
} from '../core/githubBackup.js';
import { GithubError } from '../core/githubStore.js';
import { store } from '../store.js';
import { buildBackupJsonString, restoreBackup } from './backup.js';
import { getCloudContext, waitForCloud } from './cloud.js';
import { shareCloudConfig } from './githubCloud.js';
import { isGithubConnected, runGithub, saveGithubStore } from './githubStore.js';
import { markBackupDone } from './storage.js';

const WAIT_MS = 20 * 1000;          // nach Start oder Änderung kurz warten: Abgleich fertig, weitere Änderungen dabei
const RETRY_MS = 15 * 60 * 1000;    // nach einem Fehler nicht dauernd neu versuchen

/** Womit wird verschlüsselt? 'cloud' | 'own' | 'cloudLocked' (Cloud begonnen, aber nicht entsperrt) | 'none' */
export function backupKeyState() {
  if (store.cloudActive) return 'cloud';
  if (getCloudContext().config) return 'cloudLocked';
  return store.githubStore.backupKey ? 'own' : 'none';
}
const hasBackupKey = () => ['cloud', 'own'].includes(backupKeyState());

/** Sichert dieses Gerät zu GitHub? 'ready' (von selbst) | 'locked' (eingeschaltet, Passwort bzw. Cloud fehlt noch) | 'off' */
export function githubBackupState() {
  if (!isGithubConnected() || !store.githubStore.backup) return 'off';
  return hasBackupKey() ? 'ready' : 'locked';
}

async function currentKey() {
  if (backupKeyState() !== 'cloud') return store.githubStore.backupKey;
  try {
    await waitForCloud();
    const { step, user, localKey } = getCloudContext();
    const keyring = step === 'ready' ? await readKeyring(user.uid) : null;
    if (keyring) return { key: localKey.key, keyring };
  } catch (err) {
    console.warn('Schlüsselbund der Cloud nicht lesbar:', err);
  }
  throw new GithubError('cloud');
}

let running = null;
/** Jetzt sichern; Fehler: GithubError */
export function saveGithubBackup() {
  if (!running) running = save().finally(() => { running = null; });
  return running;
}

async function save() {
  const { repo } = store.githubStore;
  const { key, keyring } = await currentKey();
  await shareCloudConfig(); // für weitere Geräte
  const savedAt = new Date().toISOString(); // vor dem Lesen: Was danach geändert wird, zählt für das nächste Backup
  const entries = store.sessions.length;
  const text = await packBackup({ text: await buildBackupJsonString(), entries, savedAt, key, keyring });
  await runGithub((client) => client.writeFile(BACKUP_FILE, text, backupMessage(entries)));
  if (store.githubStore.repo !== repo) return; // inzwischen getrennt
  await saveGithubStore({ backupAt: savedAt, backupEntries: entries, backupFailedAt: '' });
  await markBackupDone(savedAt);
}

/* ---------- Von selbst ---------- */

let timer = 0;
let lastFailure = 0;
let onSaved = () => {};

async function autoBackup() {
  timer = 0;
  if (!isGithubConnected() || navigator.onLine === false || Date.now() - lastFailure < RETRY_MS) return;
  try {
    await shareCloudConfig();
  } catch (err) {
    lastFailure = Date.now();
    if (!(err instanceof GithubError)) console.error('GitHub-Ablage:', err);
    return;
  }
  const { backup, backupAt } = store.githubStore;
  if (!backup || store.demoActive || !hasBackupKey()) return;
  if (!isBackupDue({ backupAt, journal: await dbGetJournal(), sessions: store.sessions })) return;
  try {
    await saveGithubBackup();
  } catch (err) {
    lastFailure = Date.now();
    if (!(err instanceof GithubError)) console.error('Backup in die GitHub-Ablage:', err);
    if (isGithubConnected() && !store.githubStore.backupFailedAt) await saveGithubStore({ backupFailedAt: new Date().toISOString() });
  }
  onSaved();
}

/** Backup in Kürze prüfen (Start, Änderung, Rückkehr zur App, neu verbunden) */
export function requestGithubBackup() {
  if (!timer) timer = setTimeout(autoBackup, WAIT_MS);
}

export function bindGithubBackup(render) {
  onSaved = render;
  onJournalChange(requestGithubBackup);
  window.addEventListener('online', requestGithubBackup);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) requestGithubBackup(); });
}

/* ---------- Schlüssel ohne Cloud ---------- */

/** Letztes Backup der Ablage oder null; { file: null } = unlesbar */
export async function readLatestBackup() {
  const text = await runGithub((client) => client.readFile(BACKUP_FILE));
  return text === null ? null : { file: parseBackupFile(text) };
}

/** Neues Passwort festlegen (in der Ablage liegt noch kein Backup) */
export async function createBackupKey(passphrase) {
  await saveGithubStore({ backupKey: await createKeyring(passphrase) });
}

/** Vorhandenes Backup mit seinem Passwort entsperren; das Gerät sichert danach mit demselben Schlüssel weiter */
export async function adoptBackupKey(file, passphrase) {
  await saveGithubStore({ backupKey: { key: await unlockBackup(file, passphrase), keyring: file.keyring } });
}

/* ---------- Frühere Stände (ui/restorePage.js) ---------- */

export const readBackupVersions = async () => listVersions(await runGithub((client) => client.history(BACKUP_FILE)));

/** Stand laden; liefert die Datei, wenn sie ein anderes Passwort braucht, sonst öffnet sich der Abgleich-Dialog */
export async function openBackupVersion(sha) {
  const text = await runGithub((client) => client.readFile(BACKUP_FILE, sha));
  const file = parseBackupFile(text);
  if (!file) throw new GithubError('unreadable');
  const keys = [getCloudContext().localKey, store.githubStore.backupKey].filter(Boolean).map(k => k.key);
  const parsed = await openBackupWithKeys(file, keys);
  if (!parsed) return file;
  await restoreBackup(parsed);
  return null;
}

export async function openBackupFile(file, passphrase) {
  await restoreBackup(await openBackup(file, await unlockBackup(file, passphrase)));
}

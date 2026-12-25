// Backup in der GitHub-Ablage (ohne DOM): Datei packen und lesen, wann es fällig ist (Nutzer 2026-12-25).
// Der Inhalt ist das normale JSON-Backup, gepackt und mit dem Datenschlüssel verschlüsselt. Der Schlüsselbund liegt bei: Das Passwort
// allein öffnet die Datei, auch ohne Firebase. Unverschlüsselt sind nur Zeitpunkt und Zahl der Einträge.
import { base64ToBytes, bytesToBase64, CryptoError, decryptBytes, encryptBytes, sanitizeKeyring, unlockKeyring } from './crypto.js';
import { plural } from './format.js';
import { countChangesSince } from './storage.js';

export const BACKUP_FILE = 'backup.json';
const FILE_VERSION = 1;
const AAD = 'github-backup';

export const backupMessage = (entries) => `Backup: ${plural(entries, 'Eintrag', 'Einträge')}`;

const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** Backup-Text → Dateiinhalt. Gepackt wird vor dem Verschlüsseln, danach ließe sich nichts mehr sparen. */
export async function packBackup({ text, entries, savedAt, key, keyring }) {
  const zip = typeof CompressionStream === 'function';
  const plain = new TextEncoder().encode(text);
  const bytes = await encryptBytes(key, zip ? await pipe(plain, new CompressionStream('gzip')) : plain, AAD);
  return `${JSON.stringify({ app: 'SchiessTagebuch', type: AAD, v: FILE_VERSION, savedAt, entries, zip, keyring: sanitizeKeyring(keyring), data: bytesToBase64(bytes) })}\n`;
}

/** Datei prüfen (null = unlesbar oder von einer neueren App-Version) */
export function parseBackupFile(text) {
  try {
    const raw = JSON.parse(text);
    const keyring = sanitizeKeyring(raw.keyring);
    if (raw.type !== AAD || raw.v !== FILE_VERSION || !keyring || typeof raw.data !== 'string') return null;
    return { keyring, zip: raw.zip === true, data: raw.data };
  } catch {
    return null;
  }
}

/** Inhalt mit einem Datenschlüssel lesen → JSON-Backup. Falscher Schlüssel: CryptoError 'decrypt-failed' */
export async function openBackup(file, key) {
  const bytes = await decryptBytes(key, base64ToBytes(file.data), AAD);
  return JSON.parse(new TextDecoder().decode(file.zip ? await pipe(bytes, new DecompressionStream('gzip')) : bytes));
}

/** Mit den Schlüsseln dieses Geräts versuchen; null = Passwort nötig */
export async function openBackupWithKeys(file, keys) {
  for (const key of keys) {
    try {
      return await openBackup(file, key);
    } catch (err) {
      if (!(err instanceof CryptoError)) throw err;
    }
  }
  return null;
}

/** Datenschlüssel der Datei mit dem Passwort holen; falsch: CryptoError 'wrong-passphrase' */
export const unlockBackup = (file, passphrase) => unlockKeyring(file.keyring, passphrase);

/** Commits der Datei → Liste der Stände [{ sha, savedAt, entries (oder null) }], neuester zuerst */
export function listVersions(commits) {
  return (Array.isArray(commits) ? commits : []).flatMap(({ sha, commit } = {}) => {
    const savedAt = commit?.committer?.date;
    if (!/^[0-9a-f]{7,64}$/i.test(sha || '') || !Number.isFinite(Date.parse(savedAt))) return [];
    const count = /^Backup: (\d+) /.exec(commit.message || '');
    return [{ sha, savedAt, entries: count ? Number(count[1]) : null }];
  });
}

const dayOf = (date) => date.toDateString();

/** Von selbst sichern? Höchstens einmal am Tag und nur, wenn sich seit dem letzten Stand in der Ablage etwas geändert hat */
export function isBackupDue({ backupAt, journal, sessions, now = new Date() }) {
  if (!sessions.length) return false; // eine leere App (neues Gerät) überschreibt nichts
  if (backupAt && dayOf(new Date(backupAt)) === dayOf(now)) return false;
  return !backupAt || countChangesSince(journal, backupAt) > 0;
}

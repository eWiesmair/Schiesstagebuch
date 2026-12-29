// Ende-zu-Ende-Verschlüsselung für den Cloud-Abgleich (Web Crypto API, ohne DOM).
// Siehe docs/Firebase-Sync-Konzept.md, Abschnitt 5.
//
// Aufbau: Ein zufälliger Datenschlüssel (AES-GCM 256) verschlüsselt die Datensätze. Er wird mit einem
// aus dem Sync-Passwort abgeleiteten Schlüssel (PBKDF2-SHA-256) verpackt; nur dieser „Schlüsselbund“
// (verpackter Datenschlüssel + Salz + Iterationen) liegt in der Cloud. Passwort ändern = neu verpacken,
// die Datensätze bleiben unverändert. Ohne Passwort ist nichts lesbar – auch nicht für Google.

const KEYRING_VERSION = 1;
const KEYRING_ALG = 'PBKDF2-SHA256/AES-GCM-256';
export const DEFAULT_ITERATIONS = 600000; // Empfehlung OWASP für PBKDF2-SHA-256
export const MIN_ITERATIONS = 100000;
const MIN_PASSPHRASE_LENGTH = 10;

export class CryptoError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'CryptoError';
    this.code = code; // 'unavailable' | 'weak-passphrase' | 'bad-keyring' | 'wrong-passphrase' | 'decrypt-failed'
  }
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function subtle() {
  const s = globalThis.crypto && globalThis.crypto.subtle;
  if (!s) throw new CryptoError('unavailable', 'Verschlüsselung wird von diesem Browser nicht unterstützt (nur über https verfügbar).');
  return s;
}

const randomBytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));

export function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(bin);
}

export function base64ToBytes(b64) {
  const bin = atob(String(b64 || ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// '' = in Ordnung, sonst Hinweistext
export function validatePassphrase(passphrase) {
  const p = String(passphrase || '');
  if (p.trim().length < MIN_PASSPHRASE_LENGTH) return `Das Sync-Passwort benötigt mindestens ${MIN_PASSPHRASE_LENGTH} Zeichen.`;
  return '';
}

async function deriveWrappingKey(passphrase, salt, iterations) {
  const base = await subtle().importKey('raw', textEncoder.encode(String(passphrase).normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

async function wrapDataKey(dataKey, passphrase, iterations) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const kek = await deriveWrappingKey(passphrase, salt, iterations);
  const wrapped = new Uint8Array(await subtle().wrapKey('raw', dataKey, kek, { name: 'AES-GCM', iv }));
  return {
    v: KEYRING_VERSION,
    alg: KEYRING_ALG,
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    wrapped: bytesToBase64(wrapped)
  };
}

// Gespeicherten Schlüsselbund prüfen (null = unbrauchbar)
export function sanitizeKeyring(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== KEYRING_VERSION || raw.alg !== KEYRING_ALG) return null;
  const iterations = Number(raw.iterations);
  if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > 10000000) return null;
  try {
    const salt = base64ToBytes(raw.salt);
    const iv = base64ToBytes(raw.iv);
    const wrapped = base64ToBytes(raw.wrapped);
    if (salt.length < 16 || iv.length !== 12 || wrapped.length < 32) return null;
  } catch {
    return null;
  }
  return { v: KEYRING_VERSION, alg: KEYRING_ALG, iterations, salt: raw.salt, iv: raw.iv, wrapped: raw.wrapped };
}

/**
 * Neuer Schlüsselbund für ein neues Konto/Projekt.
 * Liefert { keyring (für die Cloud), key (Datenschlüssel, nicht exportierbar – für dieses Gerät) }.
 */
export async function createKeyring(passphrase, { iterations = DEFAULT_ITERATIONS } = {}) {
  const weak = validatePassphrase(passphrase);
  if (weak) throw new CryptoError('weak-passphrase', weak);
  const rounds = Math.max(MIN_ITERATIONS, Math.round(iterations));
  const dataKey = await subtle().generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const keyring = await wrapDataKey(dataKey, passphrase, rounds);
  const raw = await subtle().exportKey('raw', dataKey);
  const key = await subtle().importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  return { keyring, key };
}

// Datenschlüssel mit dem Sync-Passwort entsperren. Falsches Passwort → CryptoError 'wrong-passphrase'.
export async function unlockKeyring(keyring, passphrase, { extractable = false } = {}) {
  const k = sanitizeKeyring(keyring);
  if (!k) throw new CryptoError('bad-keyring', 'Der Schlüsselbund in der Cloud ist beschädigt oder stammt von einer neueren App-Version.');
  const kek = await deriveWrappingKey(passphrase, base64ToBytes(k.salt), k.iterations);
  try {
    return await subtle().unwrapKey(
      'raw', base64ToBytes(k.wrapped), kek, { name: 'AES-GCM', iv: base64ToBytes(k.iv) },
      { name: 'AES-GCM' }, extractable, ['encrypt', 'decrypt']
    );
  } catch {
    throw new CryptoError('wrong-passphrase', 'Das Sync-Passwort ist falsch.');
  }
}

// Sync-Passwort ändern: gleicher Datenschlüssel, neu verpackt (neues Salz)
export async function changePassphrase(keyring, oldPassphrase, newPassphrase) {
  const weak = validatePassphrase(newPassphrase);
  if (weak) throw new CryptoError('weak-passphrase', weak);
  const dataKey = await unlockKeyring(keyring, oldPassphrase, { extractable: true });
  return wrapDataKey(dataKey, newPassphrase, sanitizeKeyring(keyring).iterations);
}

/**
 * Wert (JSON) verschlüsseln. aad bindet das Chiffrat an seinen Platz (z. B. "session:<id>"):
 * ein in ein anderes Dokument kopiertes Chiffrat lässt sich dort nicht entschlüsseln.
 * Ergebnis: Base64 aus IV (12 Byte) + Chiffrat.
 */
export async function encryptJson(key, value, aad = '') {
  return bytesToBase64(await encryptBytes(key, textEncoder.encode(JSON.stringify(value)), aad));
}

/** Bytes verschlüsseln → IV (12 Byte) + Chiffrat */
export async function encryptBytes(key, data, aad = '') {
  const iv = randomBytes(12);
  const cipher = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: textEncoder.encode(aad) }, key, data));
  const out = new Uint8Array(iv.length + cipher.length);
  out.set(iv, 0);
  out.set(cipher, iv.length);
  return out;
}

export async function decryptBytes(key, bytes, aad = '') {
  try {
    if (bytes.length < 12 + 16) throw new Error('zu kurz');
    return new Uint8Array(await subtle().decrypt(
      { name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: textEncoder.encode(aad) },
      key,
      bytes.subarray(12)
    ));
  } catch {
    throw new CryptoError('decrypt-failed', 'Daten konnten nicht entschlüsselt werden.');
  }
}

export async function decryptJson(key, b64, aad = '') {
  try {
    return JSON.parse(textDecoder.decode(await decryptBytes(key, base64ToBytes(b64), aad)));
  } catch {
    throw new CryptoError('decrypt-failed', 'Datensatz konnte nicht entschlüsselt werden.');
  }
}

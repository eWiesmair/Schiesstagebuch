import { describe, expect, it } from 'vitest';
import {
  base64ToBytes, bytesToBase64, changePassphrase, createKeyring, CryptoError, decryptJson,
  encryptJson, MIN_ITERATIONS, sanitizeKeyring, unlockKeyring, validatePassphrase
} from '../src/js/core/crypto.js';

// Tests mit der Mindestzahl an Iterationen (schneller); die App nutzt DEFAULT_ITERATIONS
const FAST = { iterations: MIN_ITERATIONS };
const PASS = 'richtig-langes-passwort';

const expectCode = async (promise, code) => {
  const err = await promise.then(() => null, e => e);
  expect(err).toBeInstanceOf(CryptoError);
  expect(err.code).toBe(code);
};

describe('Base64', () => {
  it('wandelt Bytes verlustfrei hin und zurück (auch große Mengen)', () => {
    const bytes = new Uint8Array(100000).map((_, i) => (i * 7) % 256);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  });
});

describe('Sync-Passwort', () => {
  it('verlangt mindestens 10 Zeichen', () => {
    expect(validatePassphrase('kurz')).toMatch(/mindestens 10/);
    expect(validatePassphrase('          ')).toMatch(/mindestens 10/);
    expect(validatePassphrase(PASS)).toBe('');
  });

  it('zu schwaches Passwort wird abgelehnt', async () => {
    await expectCode(createKeyring('kurz', FAST), 'weak-passphrase');
  });
});

describe('Schlüsselbund', () => {
  it('Datensatz verschlüsseln, mit Passwort auf anderem Gerät entsperren und lesen', async () => {
    const { keyring, key } = await createKeyring(PASS, FAST);
    expect(keyring).toMatchObject({ v: 1, alg: 'PBKDF2-SHA256/AES-GCM-256', iterations: MIN_ITERATIONS });
    expect(JSON.stringify(keyring)).not.toContain(PASS);

    const record = { id: 's1', weaponName: 'Glock 17', note: 'Ä Ö Ü ß ✓' };
    const cipher = await encryptJson(key, record, 'session:s1');
    expect(cipher).not.toContain('Glock');

    const otherDevice = await unlockKeyring(keyring, PASS);
    expect(await decryptJson(otherDevice, cipher, 'session:s1')).toEqual(record);
  });

  it('gleicher Inhalt ergibt jedes Mal ein anderes Chiffrat (zufälliger IV)', async () => {
    const { key } = await createKeyring(PASS, FAST);
    expect(await encryptJson(key, { a: 1 }, 'x')).not.toBe(await encryptJson(key, { a: 1 }, 'x'));
  });

  it('falsches Passwort wird erkannt', async () => {
    const { keyring } = await createKeyring(PASS, FAST);
    await expectCode(unlockKeyring(keyring, 'falsches-passwort-123'), 'wrong-passphrase');
  });

  it('Chiffrat an anderem Platz, verändert oder mit fremdem Schlüssel → nicht lesbar', async () => {
    const { key } = await createKeyring(PASS, FAST);
    const { key: otherKey } = await createKeyring(PASS, FAST);
    const cipher = await encryptJson(key, { a: 1 }, 'session:s1');
    await expectCode(decryptJson(key, cipher, 'session:s2'), 'decrypt-failed');
    await expectCode(decryptJson(otherKey, cipher, 'session:s1'), 'decrypt-failed');
    const bytes = base64ToBytes(cipher);
    bytes[bytes.length - 1] ^= 1;
    await expectCode(decryptJson(key, bytesToBase64(bytes), 'session:s1'), 'decrypt-failed');
    await expectCode(decryptJson(key, 'kaputt', 'session:s1'), 'decrypt-failed');
  });

  it('Passwort ändern: alte Daten bleiben lesbar, altes Passwort gilt nicht mehr', async () => {
    const { keyring, key } = await createKeyring(PASS, FAST);
    const cipher = await encryptJson(key, { a: 1 }, 'weapon:w1');
    const next = await changePassphrase(keyring, PASS, 'ganz-neues-passwort');
    expect(next.salt).not.toBe(keyring.salt);
    await expectCode(unlockKeyring(next, PASS), 'wrong-passphrase');
    const unlocked = await unlockKeyring(next, 'ganz-neues-passwort');
    expect(await decryptJson(unlocked, cipher, 'weapon:w1')).toEqual({ a: 1 });
    await expectCode(changePassphrase(keyring, PASS, 'kurz'), 'weak-passphrase');
  });

  it('entsperrter Schlüssel ist auf dem Gerät nicht exportierbar', async () => {
    const { keyring, key } = await createKeyring(PASS, FAST);
    expect(key.extractable).toBe(false);
    expect((await unlockKeyring(keyring, PASS)).extractable).toBe(false);
  });

  it('beschädigter oder fremder Schlüsselbund wird abgelehnt', async () => {
    const { keyring } = await createKeyring(PASS, FAST);
    expect(sanitizeKeyring(keyring)).toEqual(keyring);
    expect(sanitizeKeyring(null)).toBeNull();
    expect(sanitizeKeyring({ ...keyring, v: 2 })).toBeNull();
    expect(sanitizeKeyring({ ...keyring, iterations: 1000 })).toBeNull();
    expect(sanitizeKeyring({ ...keyring, iv: 'AAAA' })).toBeNull();
    expect(sanitizeKeyring({ ...keyring, salt: '%%%' })).toBeNull();
    await expectCode(unlockKeyring({ ...keyring, iterations: 10 }, PASS), 'bad-keyring');
  });
});

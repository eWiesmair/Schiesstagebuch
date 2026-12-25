import { describe, expect, it } from 'vitest';
import { changePassphrase, createKeyring } from '../src/js/core/crypto.js';
import { backupMessage, isBackupDue, listVersions, openBackup, openBackupWithKeys, packBackup, parseBackupFile, unlockBackup } from '../src/js/core/githubBackup.js';
import { getBackupReminder } from '../src/js/core/storage.js';

const PASS = 'langes Passwort 1';
const FAST = { iterations: 100000 };
const backup = { app: 'SchiessTagebuch', sessions: Array.from({ length: 200 }, (_, i) => ({ id: `s${i}`, notes: 'Schießstand Übung ß' })) };
const savedAt = '2026-12-25T08:00:00.000Z';
const pack = (keys) => packBackup({ text: JSON.stringify(backup), entries: 200, savedAt, ...keys });

describe('Backup-Datei', () => {
  it('Rundreise: gepackt, nichts im Klartext, mit Schlüssel und allein mit dem Passwort lesbar', async () => {
    const keys = await createKeyring(PASS, FAST);
    const text = await pack(keys);
    expect(text).not.toMatch(/sessions|Schieß|Übung/);
    expect(JSON.parse(text)).toMatchObject({ savedAt, entries: 200, zip: true });
    expect(text.length).toBeLessThan(JSON.stringify(backup).length / 2);
    const file = parseBackupFile(text);
    expect(await openBackup(file, keys.key)).toEqual(backup);
    expect(await openBackup(file, await unlockBackup(file, PASS))).toEqual(backup);
    await expect(unlockBackup(file, 'falsches Passwort')).rejects.toMatchObject({ code: 'wrong-passphrase' });
  });

  it('nach geändertem Passwort: neuer Stand mit dem neuen, alter mit dem alten, das Gerät öffnet beide', async () => {
    const keys = await createKeyring(PASS, FAST);
    const keyring = await changePassphrase(keys.keyring, PASS, 'neues Passwort 2');
    const old = parseBackupFile(await pack(keys));
    const next = parseBackupFile(await pack({ key: keys.key, keyring }));
    expect(await openBackup(next, await unlockBackup(next, 'neues Passwort 2'))).toEqual(backup);
    await expect(unlockBackup(next, PASS)).rejects.toMatchObject({ code: 'wrong-passphrase' });
    expect(await openBackup(old, await unlockBackup(old, PASS))).toEqual(backup);
    const other = await createKeyring(PASS, FAST);
    expect(await openBackupWithKeys(old, [other.key, keys.key])).toEqual(backup);
    expect(await openBackupWithKeys(old, [other.key])).toBe(null);
  });

  it('Unlesbares und neuere Versionen: null; veränderter Inhalt fällt auf', async () => {
    const keys = await createKeyring(PASS, FAST);
    const raw = JSON.parse(await pack(keys));
    expect(parseBackupFile('kaputt')).toBe(null);
    expect(parseBackupFile('null')).toBe(null);
    expect(parseBackupFile(JSON.stringify({ ...raw, v: 2 }))).toBe(null);
    expect(parseBackupFile(JSON.stringify({ ...raw, keyring: null }))).toBe(null);
    await expect(openBackup(parseBackupFile(JSON.stringify({ ...raw, data: `AAAA${raw.data.slice(4)}` })), keys.key)).rejects.toMatchObject({ code: 'decrypt-failed' });
  });
});

describe('Stände und Fälligkeit', () => {
  it('Commits → Stände', () => {
    const commit = (sha, message, date = savedAt) => ({ sha, commit: { message, committer: { date } } });
    expect(listVersions([commit('abcdef1', backupMessage(148)), commit('abcdef2', backupMessage(1)), commit('abcdef3', 'von Hand'), commit('x', 'y'), {}]))
      .toEqual([{ sha: 'abcdef1', savedAt, entries: 148 }, { sha: 'abcdef2', savedAt, entries: 1 }, { sha: 'abcdef3', savedAt, entries: null }]);
    expect(listVersions(null)).toEqual([]);
  });

  it('höchstens einmal am Tag, nur nach Änderungen, nie aus einer leeren App', () => {
    const sessions = [{ id: 's' }];
    const now = new Date(2026, 11, 26, 9);
    const yesterday = new Date(2026, 11, 25, 9).toISOString();
    const journal = (at) => ({ entries: { 'session:s': { u: at } } });
    const changed = journal(new Date(2026, 11, 25, 10).toISOString());
    expect(isBackupDue({ backupAt: '', journal: changed, sessions, now })).toBe(true);
    expect(isBackupDue({ backupAt: '', journal: changed, sessions: [], now })).toBe(false);
    expect(isBackupDue({ backupAt: yesterday, journal: changed, sessions, now })).toBe(true);
    expect(isBackupDue({ backupAt: yesterday, journal: journal(new Date(2026, 11, 25, 8).toISOString()), sessions, now })).toBe(false);
    expect(isBackupDue({ backupAt: new Date(2026, 11, 26, 0, 1).toISOString(), journal: journal(now.toISOString()), sessions, now })).toBe(false);
  });

  it('„Backup fällig“ mit GitHub-Ablage nur, wenn es seit Tagen nicht klappt', () => {
    const now = new Date('2026-12-26T09:00:00Z');
    const remind = (failedAt, options) => getBackupReminder('2026-10-01T09:00:00Z', [{ id: 's' }], now, { changes: 40, github: true, failedAt, ...options });
    expect(remind('').due).toBe(false);
    expect(remind('2026-12-24T09:00:00Z').due).toBe(false);
    expect(remind('2026-12-22T09:00:00Z')).toMatchObject({ due: true, reason: expect.stringContaining('seit 4 Tagen') });
    expect(remind('2026-12-22T09:00:00Z', { enabled: false }).due).toBe(false);
    expect(remind('', { github: false }).due).toBe(true);
  });
});

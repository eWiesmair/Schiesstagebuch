import { describe, expect, it } from 'vitest';
import { describeImportPlan, normalizeImportedSession, planImport } from '../src/js/core/backup.js';
import { cloneSessionToEditor, createNewEditorState } from '../src/js/core/model.js';
import { clampFutureTimestamps, toStoredSession } from '../src/js/core/session.js';
import { countChangesSince, describeStorageLocation, detectBrowser, getBackupReminder } from '../src/js/core/storage.js';

const stored = (id, updatedAt, extra = {}) =>
  toStoredSession(createNewEditorState({ weaponName: 'W', ...extra }), { id, createdAt: '2026-01-01T00:00:00.000Z', updatedAt });

describe('Speicherort', () => {
  it('unterscheidet lokale Datei, GitHub-Seite und andere Adressen', () => {
    expect(describeStorageLocation({ protocol: 'file:', hostname: '' }).kind).toBe('file');
    expect(describeStorageLocation({ protocol: 'https:', hostname: 'ewiesmair.github.io' }).kind).toBe('github');
    expect(describeStorageLocation({ protocol: 'http:', hostname: 'localhost' })).toMatchObject({ kind: 'web', label: 'localhost' });
  });

  it('erkennt gängige Browser', () => {
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const android = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
    expect(detectBrowser(iphone)).toBe('Safari');
    expect(detectBrowser(android)).toBe('Chrome');
    expect(detectBrowser('… SamsungBrowser/26.0 Chrome/122 …')).toBe('Samsung Internet');
  });
});

describe('Backup-Erinnerung', () => {
  const now = new Date('2026-12-07T12:00:00Z');
  it('ist ohne Einträge nie fällig', () => {
    expect(getBackupReminder(null, [], now).due).toBe(false);
  });

  it('erinnert, wenn noch nie gesichert wurde', () => {
    const r = getBackupReminder(null, [stored('a', '2026-12-01T00:00:00Z')], now);
    expect(r.due).toBe(true);
    expect(r.reason).toContain('Noch kein Backup');
  });

  it('erinnert nach 14 Tagen nur bei ungesicherten Änderungen', () => {
    const sessions = [stored('a', '2026-11-01T00:00:00Z')];
    expect(getBackupReminder('2026-11-02T00:00:00Z', sessions, now).due).toBe(false);
    sessions.push(stored('b', '2026-11-10T00:00:00Z'));
    const r = getBackupReminder('2026-11-02T00:00:00Z', sessions, now);
    expect(r).toMatchObject({ due: true, unsaved: 1, daysSince: 35 });
  });

  it('erinnert ab 5 ungesicherten Einträgen sofort', () => {
    const sessions = ['a', 'b', 'c', 'd', 'e'].map(id => stored(id, '2026-12-06T00:00:00Z'));
    expect(getBackupReminder('2026-12-05T00:00:00Z', sessions, now)).toMatchObject({ due: true, unsaved: 5 });
    expect(getBackupReminder('2026-12-05T00:00:00Z', sessions.slice(0, 4), now).due).toBe(false);
  });
});

describe('Backup-Erinnerung: alle Daten, mit/ohne Cloud, abschaltbar', () => {
  const now = new Date('2026-12-07T12:00:00Z');
  const LAST = '2026-11-01T00:00:00.000Z'; // 36 Tage vor „jetzt“
  const journal = (entries) => ({ version: 1, deviceId: 'd', seq: 9, entries });
  const sessions = [stored('a', '2026-10-01T00:00:00Z')];

  it('countChangesSince zählt neue, geänderte und gelöschte Datensätze aller Arten – Einstellungen nicht', () => {
    const j = journal({
      'session:alt': { u: '2026-10-01T00:00:00Z', h: 'x', r: 1 },
      'session:neu': { u: '2026-11-20T00:00:00Z', h: 'x', r: 2 },
      'ammo:m1': { u: '2026-11-02T00:00:00Z', h: 'x', r: 3 },
      'weapon:w1': { u: '2026-10-01T00:00:00Z', h: '', r: 4, d: '2026-12-01T00:00:00Z' }, // gelöscht nach dem Backup
      'range:alt-geloescht': { u: '2026-09-01T00:00:00Z', h: '', r: 5, d: '2026-09-02T00:00:00Z' },
      'setting:mantisEnabled': { u: '2026-12-01T00:00:00Z', h: 'x', r: 6 }
    });
    expect(countChangesSince(j, LAST)).toBe(3);
    // ohne Backup: alle vorhandenen Datensätze (Gelöschte und Einstellungen nicht)
    expect(countChangesSince(j, null)).toBe(3);
    expect(countChangesSince(null, LAST)).toBe(0);
    expect(countChangesSince({}, null)).toBe(0);
  });

  it('abgeschaltet: nie fällig', () => {
    expect(getBackupReminder(null, sessions, now, { enabled: false }).due).toBe(false);
    expect(getBackupReminder(LAST, sessions, now, { enabled: false, changes: 50 }).due).toBe(false);
    expect(getBackupReminder(LAST, sessions, now, { enabled: false, changes: 50 }).unsaved).toBe(50);
  });

  it('ohne Cloud: Stammdaten-Änderungen zählen – nach 14 Tagen oder ab 5 Änderungen', () => {
    expect(getBackupReminder(LAST, sessions, now, { changes: 1 })).toMatchObject({ due: true, unsaved: 1, daysSince: 36 });
    expect(getBackupReminder(LAST, sessions, now, { changes: 0 }).due).toBe(false);
    const recent = '2026-12-05T00:00:00.000Z';
    expect(getBackupReminder(recent, sessions, now, { changes: 4 }).due).toBe(false);
    const five = getBackupReminder(recent, sessions, now, { changes: 5 });
    expect(five.due).toBe(true);
    expect(five.reason).toContain('5 Änderungen');
  });

  it('mit Cloud: höchstens einmal im Monat und nur bei Änderungen; viele Änderungen lösen nichts sofort aus', () => {
    const cloud = { cloud: true };
    expect(getBackupReminder('2026-12-05T00:00:00.000Z', sessions, now, { ...cloud, changes: 40 }).due).toBe(false);
    expect(getBackupReminder('2026-11-20T00:00:00.000Z', sessions, now, { ...cloud, changes: 3 }).due).toBe(false); // 17 Tage
    expect(getBackupReminder(LAST, sessions, now, { ...cloud, changes: 0 }).due).toBe(false);
    const due = getBackupReminder(LAST, sessions, now, { ...cloud, changes: 2 });
    expect(due).toMatchObject({ due: true, unsaved: 2, daysSince: 36 });
    expect(due.reason).toContain('Die Cloud ersetzt kein eigenes Backup');
  });

  it('noch nie gesichert: auch mit Cloud einmal – aber nur mit Einträgen (Standard-Vorlagen allein nicht)', () => {
    expect(getBackupReminder(null, sessions, now, { cloud: true, changes: 4 }).due).toBe(true);
    expect(getBackupReminder(null, [], now, { changes: 12 }).due).toBe(false); // frische App: nur Standard-Wertungsmodi/-Scheiben
  });

  it('nach einem Backup genügen auch reine Stammdaten-Änderungen (z. B. viele Munitionsvarianten)', () => {
    const r = getBackupReminder(LAST, [], now, { changes: 6 });
    expect(r).toMatchObject({ due: true, unsaved: 6 });
    expect(getBackupReminder(LAST, [], now, { cloud: true, changes: 6 }).due).toBe(true);
    expect(getBackupReminder(LAST, [], now, { changes: 0 }).due).toBe(false);
  });
});

describe('Import mit Zusammenführen', () => {
  const existing = [stored('a', '2026-11-01T00:00:00.000Z'), stored('b', '2026-11-05T00:00:00.000Z'), stored('c', '2026-11-05T00:00:00.000Z')];

  it('ergänzt neue, aktualisiert neuere und behält neuere vorhandene Stände', () => {
    const incoming = [
      stored('a', '2026-11-03T00:00:00.000Z', { location: 'neuer' }), // neuer -> aktualisieren
      stored('b', '2026-11-01T00:00:00.000Z', { location: 'älter' }), // älter -> überspringen
      stored('c', '2026-11-05T00:00:00.000Z'),                     // gleich -> unverändert
      stored('d', '2026-11-06T00:00:00.000Z'),                     // neu
      'kaputt', null
    ];
    const { toWrite, stats } = planImport(existing, incoming);
    expect(stats).toEqual({ added: 1, updated: 1, unchanged: 1, skippedOlder: 1, invalid: 2 });
    expect(toWrite.map(s => s.id).sort()).toEqual(['a', 'd']);
    expect(toWrite.find(s => s.id === 'a').location).toBe('neuer');
    expect(describeImportPlan(stats)).toBe('1 neu • 1 aktualisiert • 1 unverändert • 1 übersprungen (älter als vorhanden) • 2 ungültig');
  });

  it('nimmt bei doppelten Einträgen in der Datei den neuesten Stand', () => {
    const { toWrite, stats } = planImport([], [
      stored('x', '2026-11-02T00:00:00.000Z', { location: 'neu' }), stored('x', '2026-11-01T00:00:00.000Z', { location: 'alt' })
    ]);
    expect(toWrite).toHaveLength(1);
    expect(toWrite[0].location).toBe('neu');
    expect(stats).toMatchObject({ added: 1, skippedOlder: 1 });
  });

  it('bereinigt manipulierte Felder', () => {
    const { toWrite } = planImport([], [{
      id: 'x"><img src=x onerror=alert(1)>', weaponName: 42, date: '<script>', weaponIcon: 'evil', targetType: '?',
      location: { a: 1 }, updatedAt: 'kein Datum'
    }], '2026-12-07T00:00:00.000Z');
    const s = toWrite[0];
    expect(typeof s.weaponName).toBe('string');
    expect(s.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(s.weaponIcon).toBe('pistol');
    expect(s.targetType).toBe('target');
    expect(typeof s.location).toBe('string');
    expect(s.updatedAt).toBe('2026-12-07T00:00:00.000Z');
    expect(cloneSessionToEditor(s).id).toBe(s.id);
  });
});

describe('Zeitstempel in der Zukunft', () => {
  const now = '2026-12-08T12:00:00.000Z';

  it('werden auf "jetzt" gekürzt, vergangene bleiben', () => {
    const s = { createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2030-05-05T00:00:00Z' };
    expect(clampFutureTimestamps(s, now)).toBe(true);
    expect(s).toEqual({ createdAt: now, updatedAt: now });
    const past = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-12-08T11:59:59.000Z' };
    expect(clampFutureTimestamps(past, now)).toBe(false);
    expect(past.updatedAt).toBe('2026-12-08T11:59:59.000Z');
    expect(clampFutureTimestamps({ updatedAt: 'kaputt' }, now)).toBe(false);
  });

  it('werden beim Import auf den Importzeitpunkt gesetzt', () => {
    const imported = normalizeImportedSession({ id: 'x', weaponName: 'W', createdAt: '2027-03-01T00:00:00Z', updatedAt: '2027-03-01T00:00:00Z' }, now);
    expect(imported).toMatchObject({ createdAt: now, updatedAt: now });
  });

  it('gelten nach einem Backup nicht mehr als ungesichert', () => {
    const sessions = Array.from({ length: 60 }, (_, i) => normalizeImportedSession(
      { id: `i${i}`, weaponName: 'W', createdAt: '2027-01-01T00:00:00Z', updatedAt: '2027-01-01T00:00:00Z' }, now));
    expect(getBackupReminder(null, sessions, new Date(now)).due).toBe(true);
    // Backup eine Minute nach dem Import
    expect(getBackupReminder('2026-12-08T12:01:00.000Z', sessions, new Date('2026-12-08T12:02:00Z'))).toMatchObject({ due: false, unsaved: 0 });
  });
});

import { describe, expect, it } from 'vitest';
import {
  authorityResultLabel, authorityTypeLabel, isFollowUpDue, listAuthorities, mergeAuthorityLog,
  sanitizeAuthorityEntry, sanitizeAuthorityLog, summarizeAuthorityLog
} from '../src/js/core/authority.js';
import { buildBackupObject } from '../src/js/core/backup.js';

const NOW = '2026-12-08T10:00:00.000Z';
const entry = (extra) => ({ date: '2026-03-10', authority: 'BH Linz-Land', ...extra });

describe('Behördenkontakte: Einzeleintrag', () => {
  it('braucht Datum und Behörde', () => {
    expect(sanitizeAuthorityEntry(null)).toBeNull();
    expect(sanitizeAuthorityEntry({ date: '2026-03-10' })).toBeNull();
    expect(sanitizeAuthorityEntry({ authority: 'BH' })).toBeNull();
    expect(sanitizeAuthorityEntry({ date: '10.03.2026', authority: 'BH' })).toBeNull();
  });

  it('bereinigt Felder und setzt Standardwerte', () => {
    const e = sanitizeAuthorityEntry(entry({
      type: 'xyz', result: 'nope', followUp: 'morgen', person: '  RevInsp.   Huber ',
      note: '  Zeile 1  \r\n\r\n\r\n\r\nZeile   2 ', extra: 1
    }), NOW);
    expect(e).toEqual({
      id: e.id, date: '2026-03-10', type: 'other', authority: 'BH Linz-Land', person: 'RevInsp. Huber',
      reference: '', subject: '', result: '', followUp: '', note: 'Zeile 1\n\nZeile 2', updatedAt: NOW
    });
    expect(e.id).toMatch(/^a_/);
    const k = sanitizeAuthorityEntry(entry({ id: 'x1', type: 'check', result: 'ok', followUp: '2027-01-31', updatedAt: '2026-03-10T08:00:00Z' }), NOW);
    expect([k.id, k.type, k.result, k.followUp, k.updatedAt]).toEqual(['x1', 'check', 'ok', '2027-01-31', '2026-03-10T08:00:00Z']);
  });

  it('liefert Beschriftungen', () => {
    expect(authorityTypeLabel('check')).toBe('Kontrolle / Überprüfung');
    expect(authorityTypeLabel('unbekannt')).toBe('Sonstiges');
    expect(authorityTypeLabel('letter', true)).toBe('Schreiben');
    expect(authorityResultLabel('issue')).toBe('Mit Beanstandung');
    expect(authorityResultLabel('')).toBe('Keine Angabe');
  });
});

describe('Behördenkontakte: Liste', () => {
  it('sortiert neueste zuerst und behält bei doppelter ID den neueren Stand', () => {
    const list = sanitizeAuthorityLog([
      entry({ id: 'a', date: '2025-05-01', updatedAt: '2025-05-01T00:00:00Z' }),
      entry({ id: 'b', date: '2026-01-15' }),
      entry({ id: 'a', date: '2025-05-02', updatedAt: '2025-06-01T00:00:00Z' }),
      { id: 'kaputt' }
    ], NOW);
    expect(list.map(e => [e.id, e.date])).toEqual([['b', '2026-01-15'], ['a', '2025-05-02']]);
    expect(sanitizeAuthorityLog('kein Array')).toEqual([]);
  });

  it('führt beim Import zusammen: neu ergänzt, nur neuere Stände ersetzt', () => {
    const existing = [entry({ id: 'a', subject: 'alt', updatedAt: '2026-01-01T00:00:00Z' }), entry({ id: 'b', subject: 'lokal', updatedAt: '2026-05-01T00:00:00Z' })];
    const incoming = [
      entry({ id: 'a', subject: 'neu', updatedAt: '2026-02-01T00:00:00Z' }),
      entry({ id: 'b', subject: 'älter', updatedAt: '2026-04-01T00:00:00Z' }),
      entry({ id: 'c', date: '2026-11-11', updatedAt: '2026-11-11T00:00:00Z' })
    ];
    const { list, added, updated } = mergeAuthorityLog(existing, incoming, NOW);
    expect([added, updated]).toEqual([1, 1]);
    expect(Object.fromEntries(list.map(e => [e.id, e.subject]))).toEqual({ a: 'neu', b: 'lokal', c: '' });
    expect(list[0].id).toBe('c');
    expect(mergeAuthorityLog(existing, undefined, NOW)).toMatchObject({ added: 0, updated: 0 });
  });

  it('erkennt fällige Fristen und fasst zusammen', () => {
    const today = '2026-12-08';
    const list = sanitizeAuthorityLog([
      entry({ id: 'k1', type: 'check', date: '2024-06-01', result: 'ok' }),
      entry({ id: 'k2', type: 'check', date: '2026-02-01', authority: 'Polizei', result: 'ok', followUp: '2026-03-01' }),
      entry({ id: 'f1', type: 'letter', date: '2026-10-01', followUp: '2026-12-08' }),
      entry({ id: 'f2', type: 'application', date: '2026-11-01', result: 'pending', followUp: '2027-01-15' })
    ], NOW);
    expect(isFollowUpDue(list.find(e => e.id === 'f1'), today)).toBe(true);
    expect(isFollowUpDue(list.find(e => e.id === 'f2'), today)).toBe(false);
    expect(isFollowUpDue(list.find(e => e.id === 'k2'), today)).toBe(false); // ohne Beanstandung erledigt
    const sum = summarizeAuthorityLog(list, today);
    expect(sum.count).toBe(4);
    expect(sum.lastCheck.id).toBe('k2');
    expect(sum.nextFollowUp.id).toBe('f1');
    expect(sum.dueCount).toBe(1);
    expect(summarizeAuthorityLog([], today)).toEqual({ count: 0, lastCheck: null, nextFollowUp: null, dueCount: 0 });
  });

  it('schlägt bisherige Behörden ohne Dubletten vor', () => {
    const list = sanitizeAuthorityLog([entry({ authority: 'Polizei' }), entry({ authority: 'bh linz-land' }), entry({})], NOW);
    expect(listAuthorities(list)).toHaveLength(2);
    expect(listAuthorities(list)[1]).toBe('Polizei');
  });

  it('ist im JSON-Backup enthalten', () => {
    const log = sanitizeAuthorityLog([entry({ id: 'a' })], NOW);
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], authorityLog: log, sessions: [] }).authorityLog).toEqual(log);
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [] }).authorityLog).toEqual([]);
  });
});

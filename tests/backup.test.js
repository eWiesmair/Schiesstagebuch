import { describe, expect, it } from 'vitest';
import {
  buildBackupObject, buildCsv, CSV_HEADER, extractBackupSessions, normalizeImportedSession
} from '../src/js/core/backup.js';
import { SESSION_SCHEMA_VERSION } from '../src/js/core/constants.js';
import { createNewEditorState } from '../src/js/core/model.js';
import { buildSummary, getSessionSummary, toStoredSession } from '../src/js/core/session.js';
import { computeStatistics } from '../src/js/core/stats.js';

function sampleSession(overrides = {}) {
  const st = createNewEditorState({ date: '2026-11-02', weaponName: 'CZ SHADOW 2 - 9×19', distance: '15m', ...overrides });
  st.ringRounds[0] = ['X', '10', '9', '8', '7'];
  return toStoredSession(st, { id: 'id-1', createdAt: '2026-11-02T10:00:00.000Z', updatedAt: '2026-11-02T10:00:00.000Z' });
}

describe('Gespeichertes Format', () => {
  it('rundet die Kennzahlen auf zwei Stellen', () => {
    const st = createNewEditorState();
    st.ringRounds[0] = ['10', '9', '9', '', ''];
    expect(buildSummary(computeStatistics(st))).toEqual({
      totalScore: 28, maxTotal: 500, totalShots: 3, xCount: 0, avgSeries: 28, avgShot: 9.33
    });
  });

  it('enthält ID, Zeitstempel, Schema-Version und Kennzahlen', () => {
    const s = sampleSession();
    expect(Object.keys(s).slice(0, 3)).toEqual(['id', 'createdAt', 'updatedAt']);
    expect(s.schemaVersion).toBe(SESSION_SCHEMA_VERSION);
    expect(s.summary.totalScore).toBe(44);
    expect(s.summary.xCount).toBe(1);
  });

  it('berechnet fehlende Kennzahlen bei alten Einträgen nach', () => {
    const { summary, ...old } = sampleSession();
    expect(getSessionSummary(old)).toEqual(summary);
  });
});

describe('JSON-Backup', () => {
  it('erkennt Backup-Objekt und reines Array', () => {
    expect(extractBackupSessions({ sessions: [1] })).toEqual([1]);
    expect(extractBackupSessions([2])).toEqual([2]);
    expect(extractBackupSessions({})).toBeNull();
    expect(extractBackupSessions(null)).toBeNull();
  });

  it('übersteht einen Export-Import-Durchlauf unverändert', () => {
    const s = sampleSession();
    const backup = JSON.parse(JSON.stringify(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [s] })));
    expect(backup).toMatchObject({ app: 'SchiessTagebuch', schemaVersion: 1 });
    expect(normalizeImportedSession(backup.sessions[0])).toEqual(s);
  });

  it('ergänzt beim Import fehlende ID und Zeitstempel', () => {
    const imported = normalizeImportedSession({ weaponName: 'Test' }, '2026-01-01T00:00:00.000Z');
    expect(imported.id).toBeTruthy();
    expect(imported.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(imported.summary.totalShots).toBe(0);
    expect(normalizeImportedSession('kaputt')).toBeNull();
  });
});

describe('CSV-Export', () => {
  it('schreibt BOM, Kopfzeile und eine Zeile je Training', () => {
    const csv = buildCsv([sampleSession({ notes: 'Wind; böig "stark"' })]);
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe(CSV_HEADER.join(';'));
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('2026-11-02;CZ SHADOW 2 - 9×19;15m;rings;;44;500;5;1;44,0;8,8;');
    expect(lines[1]).toContain('"Wind; böig ""stark"""');
    expect(lines[1]).toContain(';44 (X,10,9,8,7);0 ()');
  });
});

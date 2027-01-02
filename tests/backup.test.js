import { describe, expect, it } from 'vitest';
import { buildBackupObject, extractBackupSessions, normalizeImportedSession, sanitizeBackupSettings } from '../src/js/core/backup.js';
import { SESSION_SCHEMA_VERSION } from '../src/js/core/constants.js';
import { createNewEditorState } from '../src/js/core/model.js';
import {
  buildSummary, chronological, getSessionSummary, SUMMARY_VERSION, summaryAvgPerShot, toStoredSession,
  upgradeSessionSummary
} from '../src/js/core/session.js';
import { computeStatistics } from '../src/js/core/stats.js';
import { GRID_TARGET_TEMPLATES, sanitizeTarget, TARGET_TEMPLATES } from '../src/js/core/targets.js';

function sampleSession(overrides = {}) {
  const st = createNewEditorState({ date: '2026-11-02', weaponName: 'CZ SHADOW 2 - 9×19', distance: '15m', ...overrides });
  st.rounds[0] = ['X', '10', '9', '8', '7'];
  return toStoredSession(st, { id: 'id-1', createdAt: '2026-11-02T10:00:00.000Z', updatedAt: '2026-11-02T10:00:00.000Z' });
}

describe('Gespeichertes Format', () => {
  it('rundet die Kennzahlen auf zwei Stellen', () => {
    const st = createNewEditorState();
    st.rounds[0] = ['10', '9', '9', '', ''];
    const summary = buildSummary(computeStatistics(st));
    expect(summary).toEqual({
      v: SUMMARY_VERSION, totalScore: 28, maxTotal: 500, totalShots: 3, xCount: 0, avgSeries: 28, avgShot: 9.33,
      penalties: 0, hitFactor: null, hitFactorManual: false, hitPoints: 28, activeRoundsCount: 1,
      performancePct: (28 / 30) * 100
    });
    expect(summaryAvgPerShot(summary)).toBeCloseTo(28 / 3, 10);
    expect(summaryAvgPerShot({ ...summary, totalShots: 0 })).toBe(0);
  });

  it('enthält ID, Zeitstempel, Schema-Version und Kennzahlen', () => {
    const s = sampleSession();
    expect(Object.keys(s).slice(0, 3)).toEqual(['id', 'createdAt', 'updatedAt']);
    expect(s.schemaVersion).toBe(SESSION_SCHEMA_VERSION);
    expect(s.summary.totalScore).toBe(44);
    expect(s.summary.xCount).toBe(1);
  });

  it('30 Schuss je Runde bleiben über Speichern und Backup ganz erhalten', () => {
    const row = Array.from({ length: 30 }, (_, i) => String(10 - (i % 3)));
    const st = createNewEditorState({ date: '2027-02-27', roundsCount: 2, shotsPerRound: 30 });
    st.rounds = [row, row];
    const s = toStoredSession(st, { id: 'id-30', createdAt: '2027-02-27T14:00:00.000Z', updatedAt: '2027-02-27T14:00:00.000Z' });
    const back = normalizeImportedSession(JSON.parse(JSON.stringify(s)));
    expect(back).toMatchObject({ roundsCount: 2, shotsPerRound: 30, rounds: [row, row], summary: { totalShots: 60 } });
  });

  it('bestätigte Grenzfälle im Trefferbild (shotPlots[].ok) bleiben über Speichern und Backup erhalten', () => {
    const target = sanitizeTarget(TARGET_TEMPLATES.find(t => t.id === 'tg_precision'));
    const st = createNewEditorState({ date: '2027-03-01', scoringMode: 'rings', targetType: 'target', target, withFormat: true, roundsCount: 1, shotsPerRound: 2, plotCaliberMm: 9 });
    st.rounds = [['9', 'X']];
    st.shotPlots = [{ r: 0, s: 0, x: 55, y: 0, ok: true }, { r: 0, s: 1, x: 0, y: 0 }];
    const s = toStoredSession(st, { id: 'id-ok', createdAt: '2027-03-01T10:00:00.000Z', updatedAt: '2027-03-01T10:00:00.000Z' });
    expect(s.shotPlots).toEqual(st.shotPlots);
    const [raw] = extractBackupSessions(JSON.parse(JSON.stringify(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [s] }))));
    expect(normalizeImportedSession(raw).shotPlots).toEqual([{ r: 0, s: 0, x: 55, y: 0, ok: true }, { r: 0, s: 1, x: 0, y: 0 }]);
  });

  it('berechnet fehlende Kennzahlen bei alten Einträgen nach', () => {
    const { summary, ...old } = sampleSession();
    expect(getSessionSummary(old)).toEqual(summary);
  });

  it('upgradeSessionSummary: fehlende/alte Kennzahlen neu, aktuelle und neuere bleiben', () => {
    const fresh = sampleSession();
    const { summary, ...noSummary } = fresh;
    expect(upgradeSessionSummary(noSummary)).toBe(true);
    expect(noSummary.summary).toEqual(summary);
    const old = { ...fresh, summary: { totalScore: 1 } };
    expect(upgradeSessionSummary(old)).toBe(true);
    expect(old.summary).toEqual(summary);
    expect(upgradeSessionSummary(fresh)).toBe(false);
    const newer = { ...fresh, summary: { v: SUMMARY_VERSION + 1, totalScore: 1 } };
    expect(upgradeSessionSummary(newer)).toBe(false);
    expect(newer.summary.totalScore).toBe(1);
    expect(upgradeSessionSummary(null)).toBe(false);
  });

  it('aktuelle gespeicherte Kennzahlen werden direkt verwendet', () => {
    const s = sampleSession();
    expect(getSessionSummary(s)).toBe(s.summary);
  });

  it('veraltete Kennzahlen (ohne/alte Version) werden neu berechnet und je Stand gemerkt', () => {
    const fresh = sampleSession();
    const s = { ...fresh, summary: { totalScore: 1, maxTotal: 1, totalShots: 1 } };
    const first = getSessionSummary(s);
    expect(first).toEqual(fresh.summary);
    expect(getSessionSummary(s)).toBe(first); // gemerkt
    s.rounds = [['10', '10', '', '', ''], ...s.rounds.slice(1)];
    expect(getSessionSummary(s)).toBe(first); // gleicher Stand (updatedAt) → gemerkter Wert
    s.updatedAt = '2026-11-03T10:00:00.000Z';
    expect(getSessionSummary(s).totalScore).toBe(20); // neuer Stand → neu berechnet
  });
});

describe('Reihenfolge', () => {
  it('sortiert nach Datum und bei gleichem Datum nach Erstellung', () => {
    const list = [
      { id: 'c', date: '2026-12-07', createdAt: '2026-12-07T12:00:00Z' },
      { id: 'a', date: '2026-12-01', createdAt: '2026-12-01T08:00:00Z' },
      { id: 'b', date: '2026-12-07', createdAt: '2026-12-07T09:00:00Z' }
    ];
    expect([...list].sort(chronological).map(s => s.id)).toEqual(['a', 'b', 'c']);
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
    expect(backup).toMatchObject({ app: 'SchiessTagebuch', schemaVersion: 3, changedAt: {} });
    expect(normalizeImportedSession(backup.sessions[0])).toEqual(s);
  });
  it('Streuung mit Rasterscheibe (Format 24): Wertung, Lage, Fehlschuss und Streukreis bleiben erhalten', () => {
    const st = createNewEditorState({
      date: '2026-11-02', distance: '100m', scoringMode: 'group', target: GRID_TARGET_TEMPLATES[0], roundsCount: 1, shotsPerRound: 3,
      rounds: [['T', 'T', '0']], shotPlots: [{ r: 0, s: 0, x: 0, y: 0 }, { r: 0, s: 1, x: 12, y: 0 }], plotCaliberMm: 7.8
    });
    const s = toStoredSession(st, { id: 'id-g', createdAt: '2026-11-02T10:00:00.000Z', updatedAt: '2026-11-02T10:00:00.000Z' });
    const backup = JSON.parse(JSON.stringify(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [s] })));
    const back = normalizeImportedSession(backup.sessions[0]);
    expect(back).toEqual(s);
    expect(back).toMatchObject({ scoringMode: 'group', rounds: [['T', 'T', '0']], target: { kind: 'grid', id: 'tg_mrad_grid' }, summary: { avgSpread: 12, bestSpread: 12 } });
  });

  it('enthält die MantisX-IDs gelöschter Einträge (bereinigt, sortiert)', () => {
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [], mantisDeletedIds: ['200', 'x', '100', '200'] }).mantisDeletedIds)
      .toEqual(['100', '200']);
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [] }).mantisDeletedIds).toEqual([]);
  });
  it('sichert die Einstellungen (nur gültige Werte)', () => {
    const backup = buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [], mantisEnabled: true, afterSaveOffer: false, recordOptions: { period: 'year' }, activeView: 'backup' });
    // afterSaveOffer: entfernte Einstellung – wird nicht mehr gesichert
    expect(backup.settings).toEqual({ mantisEnabled: true, recordOptions: expect.objectContaining({ period: 'year', showResults: true }) });
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [] }).settings).toEqual({});
    expect(sanitizeBackupSettings({ mantisEnabled: 'ja', recordOptions: [], autoSync: false })).toEqual({});
    expect(sanitizeBackupSettings(null)).toEqual({});
  });
  it('vermerkt die App-Version, mit der das Backup erstellt wurde', () => {
    const buildInfo = { version: 'a3f9c01b7e22', commit: '', date: '2026-12-08T13:11:57+01:00', pr: '' };
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [], buildInfo }))
      .toMatchObject({ appVersion: 'a3f9c01b7e22', appBuildDate: '2026-12-08T13:11:57+01:00' });
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [] }))
      .toMatchObject({ appVersion: null, appBuildDate: null });
  });

  it('ergänzt beim Import fehlende ID und Zeitstempel', () => {
    const imported = normalizeImportedSession({ weaponName: 'Test' }, '2026-01-01T00:00:00.000Z');
    expect(imported.id).toBeTruthy();
    expect(imported.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(imported.summary.totalShots).toBe(0);
    expect(normalizeImportedSession('kaputt')).toBeNull();
  });
});

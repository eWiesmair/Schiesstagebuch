import { describe, expect, it } from 'vitest';
import {
  buildBackupObject, buildCsv, buildCsvHeader, extractBackupSessions, normalizeImportedSession
} from '../src/js/core/backup.js';
import { SESSION_SCHEMA_VERSION } from '../src/js/core/constants.js';
import { createNewEditorState } from '../src/js/core/model.js';
import { buildSummary, chronological, getSessionSummary, toStoredSession } from '../src/js/core/session.js';
import { computeStatistics } from '../src/js/core/stats.js';

function sampleSession(overrides = {}) {
  const st = createNewEditorState({ date: '2026-11-02', weaponName: 'CZ SHADOW 2 - 9×19', distance: '15m', ...overrides });
  st.rounds[0] = ['X', '10', '9', '8', '7'];
  return toStoredSession(st, { id: 'id-1', createdAt: '2026-11-02T10:00:00.000Z', updatedAt: '2026-11-02T10:00:00.000Z' });
}

describe('Gespeichertes Format', () => {
  it('rundet die Kennzahlen auf zwei Stellen', () => {
    const st = createNewEditorState();
    st.rounds[0] = ['10', '9', '9', '', ''];
    expect(buildSummary(computeStatistics(st))).toEqual({
      totalScore: 28, maxTotal: 500, totalShots: 3, xCount: 0, avgSeries: 28, avgShot: 9.33, penalties: 0, hitFactor: null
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
    expect(backup).toMatchObject({ app: 'SchiessTagebuch', schemaVersion: 1 });
    expect(normalizeImportedSession(backup.sessions[0])).toEqual(s);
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

describe('CSV-Export', () => {
  it('schreibt BOM, Kopfzeile und eine Zeile je Training', () => {
    const csv = buildCsv([sampleSession({ location: 'SV Nord; "Halle 2"', notes: 'alt', position: 'alt' })]);
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe(buildCsvHeader(10).join(';'));
    expect(lines[0]).toContain(';R01;');
    expect(lines[0].endsWith(';R10')).toBe(true);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('2026-11-02;Training;CZ SHADOW 2 - 9×19;;15m;rings;;44;500;5;1;44,0;8,8;');
    expect(lines[0]).toContain('Datum;Art;Waffe;Kaliber;Distanz;');
    expect(lines[1]).toContain(';"SV Nord; ""Halle 2""";10;5;');
    expect(lines[0]).not.toContain('Notizen');
    expect(lines[0]).not.toContain('Anschlag');
    expect(lines[1]).toContain(';10;5;;10;;;;;;;;;;44 (X,10,9,8,7);0 ()');
  });

  it('Siegerehrung: Gesamtergebnis in „Gesamt“ bzw. „IPSC_Hit_Factor“, ohne Schussdaten', () => {
    const rings = toStoredSession(createNewEditorState({
      date: '2026-11-30', sessionType: 'ceremony', competitionName: 'Landescup', placement: 2, participants: 30, awardResult: '1124,5', weaponName: 'LG'
    }), { id: 'c1' });
    const ipsc = toStoredSession(createNewEditorState({ date: '2026-12-01', sessionType: 'ceremony', scoringMode: 'ipsc', awardResult: 5.5 }), { id: 'c2' });
    const course = toStoredSession(createNewEditorState({ date: '2026-12-02', sessionType: 'course', competitionName: 'Kurs', competitionReport: 'Inhalte', shotCount: 80 }), { id: 'c3' });
    const lines = buildCsv([rings, ipsc, course]).slice(1).split('\r\n');
    expect(new Set(lines.map(l => l.split(';').length)).size).toBe(1);
    expect(lines[1]).toContain('2026-11-30;Siegerehrung;LG;;;rings;;1124,5;;;;;;;;;;;;Landescup;2;30;;');
    const withMax = toStoredSession(createNewEditorState({ date: '2026-11-30', sessionType: 'ceremony', awardResult: '1124', awardMax: '1200' }), { id: 'c4' });
    expect(buildCsv([withMax]).split('\r\n')[1]).toContain('2026-11-30;Siegerehrung;;;;rings;;1124;1200;;;;;');
    expect(lines[2]).toContain('2026-12-01;Siegerehrung;;;;ipsc;minor;;;;;;;;;;;;;;;;;;;;;5,5000');
    expect(lines[3]).toContain('2026-12-02;Weiterbildung;;;;;;;;80;;;;;;;;;;Kurs;;;Inhalte;');
    expect(lines[3].endsWith(';;;;;;;;;;')).toBe(true); // keine Runden
  });

  it('richtet die Rundenspalten nach dem längsten Ablauf aus', () => {
    const short = createNewEditorState({ date: '2026-11-29', sessionType: 'competition', roundsCount: 4, shotsPerRound: 3, ringMax: 11 });
    short.rounds[0] = ['11', '10', '9'];
    const long = sampleSession({ roundsCount: 12, shotsPerRound: 5 });
    const lines = buildCsv([toStoredSession(short, { id: 'k' }), long]).slice(1).split('\r\n');
    expect(lines[0].endsWith(';R11;R12')).toBe(true);
    const cols = lines.map(l => l.split(';').length);
    expect(new Set(cols).size).toBe(1);
    expect(lines[1]).toContain(';Bewerb;');
    expect(lines[1]).toContain(';30;132;3;0;');
    expect(lines[1].endsWith(';4;3;;11;;;;;;;;;;30 (11,10,9);0 ();0 ();0 ();;;;;;;;')).toBe(true);
  });

  it('schreibt IPSC-Zeit, Strafen und Hit Factor', () => {
    const st = createNewEditorState({ date: '2026-12-01', scoringMode: 'ipsc', paperTargets: 2, ipscTime: 10, ipscNoShoots: 1 });
    st.rounds = [['A', 'A'], ['A', 'C']]; // 18 Punkte (Minor) - 10 (1 No-Shoot) = 8 -> HF 0,8
    const lines = buildCsv([toStoredSession(st, { id: 'i' })]).slice(1).split('\r\n');
    expect(lines[0]).toContain(';IPSC_Zeit_s;IPSC_No_Shoots;IPSC_Verfahrensfehler;IPSC_Strafpunkte;IPSC_Hit_Factor;');
    expect(lines[1]).toContain(';ipsc;minor;8;20;');
    expect(lines[1]).toContain(';10,00;1;0;10;0,8000;');
  });

  it('schreibt Bewerbsname, Platz, Teilnehmer und Bericht nur bei Bewerben', () => {
    const comp = createNewEditorState({
      date: '2026-11-29', sessionType: 'competition', competitionName: 'VM KK', placement: 3, participants: 18,
      competitionReport: 'Wind; böig'
    });
    const training = createNewEditorState({ date: '2026-11-30', competitionName: 'alt', placement: 1 });
    const lines = buildCsv([toStoredSession(comp, { id: 'a' }), toStoredSession(training, { id: 'b' })]).slice(1).split('\r\n');
    expect(lines[0]).toContain(';Bewerb;Platz;Teilnehmer;Bewerbsbericht;IPSC_Zeit_s;');
    expect(lines[1]).toContain(';VM KK;3;18;"Wind; böig";');
    expect(lines[2]).toContain(';10;5;;10;;;;;;;;;;');
  });
});

import { describe, expect, it } from 'vitest';
import { MAX_SENSOR_RUNS } from '../src/js/core/constants.js';
import { readMantisSessions } from '../src/js/core/mantisImport.js';
import { localIsoDate, parseCsv, parseMantisCsv, parseMantisTime } from '../src/js/core/sensorCsv.js';
import {
  addDeletedMantisIds, describeImportDay, describeMantisPlan, groupMantisSessions, matchMantisWeapon, planMantisImport
} from '../src/js/core/sensorImportPlan.js';
import { createSensorRun, describeSensorProblems, describeSensorRun, summarizeSensor } from '../src/js/core/sensor.js';
import { describeEntryDetails } from '../src/js/core/entry.js';
import { cloneSessionToEditor, getShotsFired } from '../src/js/core/model.js';
import { computeStatistics } from '../src/js/core/stats.js';

// Aufbau wie ein MantisX-Export, Werte erfunden/anonymisiert (11./12.11.2026)
const SESSIONS_CSV = `Username,demo
Sessions,4
Shots,16
Average Score,73.8

ID,Date,Score,Fire Type,Gun Type,Firearm,Drill Name,Shot Count,Notes,Comments,Handedness
10000500,2026-11-12 17:45:38 UTC,0.0,dry practice,pistol,Muster P1 .9mm,Holster-Ziehen-Analyse,3,,,Right
10000400,2026-11-12 17:39:16 UTC,81.4,dry practice,pistol,Muster P1 .9mm,Nur Schießhand,3,"Notiz, mit Komma",,Right
10000300,2026-11-11 19:43:24 UTC,85.3,dry practice,pistol,Muster P1 .9mm,Open Training,3,,,Right
10000200,2026-11-11 19:37:52 UTC,80.2,live fire,pistol,Muster P1 .9mm,Nur Schießhand,3,,,Right
`;
const SHOTS_CSV = `Username,demo
Sessions,4
Shots,12
Average Score,73.8

Session ID,Date,Time Stamp,Score,Split,Angle,Problem,Recovery Time,Recoil Angle,Recoil Width,Muzzle Rise,Holster-Time to Grip,Holster-Time to Pull,Holster-Time to Horizontal,Holster-Time to Target,Holster-Time to Shot,Holster-Total Time
10000500,2026-11-12 17:45:38+00:00,2026-11-12 17:45:57.573000+00:00,89.1,2.77,58.39,HEELING,,,,,0.49,0.38,0.33,0.21,1.3599998,2.77
10000500,2026-11-12 17:45:38+00:00,2026-11-12 17:46:09.200000+00:00,77.4,3.53,259.49,PUSHING FORWARD,,,,,0.75,0.0,0.74,0.0,2.04,3.53
10000500,2026-11-12 17:45:38+00:00,2026-11-12 17:46:21.495000+00:00,87.1,3.40,260.01,PUSHING FORWARD,,,,,0.72,0.0,0.65,0.0,2.03,3.4
10000400,2026-11-12 17:39:16+00:00,2026-11-12 17:39:30.000000+00:00,80.0,0.00,283.12,TIGHTENING GRIP,,,,,,,,,,
10000400,2026-11-12 17:39:16+00:00,2026-11-12 17:39:40.000000+00:00,82.0,10.00,254.88,TIGHTENING GRIP,,,,,,,,,,
10000400,2026-11-12 17:39:16+00:00,2026-11-12 17:40:16.500000+00:00,82.2,36.50,241.91,GREAT SHOT,,,,,,,,,,
10000300,2026-11-11 19:43:24+00:00,2026-11-11 19:43:30.000000+00:00,84.0,0.00,283.12,PUSHING FORWARD,,,,,,,,,,
10000300,2026-11-11 19:43:24+00:00,2026-11-11 19:43:33.000000+00:00,86.0,3.00,283.12,GREAT SHOT,,,,,,,,,,
10000300,2026-11-11 19:43:24+00:00,2026-11-11 19:43:36.000000+00:00,85.9,3.00,283.12,GREAT SHOT,,,,,,,,,,
10000200,2026-11-11 19:37:52+00:00,2026-11-11 19:38:00.000000+00:00,80.0,0.00,283.12,PUSHING,,,,,,,,,,
10000200,2026-11-11 19:37:52+00:00,2026-11-11 19:38:10.000000+00:00,80.2,10.00,283.12,PUSHING,,,,,,,,,,
10000200,2026-11-11 19:37:52+00:00,2026-11-11 19:38:20.000000+00:00,80.4,10.00,283.12,HEELING,,,,,,,,,,
`;
const TZ = { timeZone: 'Europe/Vienna' };
const NOW = '2026-12-10T12:00:00.000Z';
const MUSTER = { id: 'w_muster', name: 'Muster P1', icon: 'pistol', calibers: ['9 mm Luger'] };
const CZ = { id: 'w_cz', name: 'CZ Shadow 2', icon: 'pistol', calibers: [] };
const WEAPONS = [CZ, MUSTER];

const read = () => readMantisSessions(parseMantisCsv(SESSIONS_CSV).rows, parseMantisCsv(SHOTS_CSV).rows, TZ);
const plan = (existing = [], options = {}) => planMantisImport(read(), existing, {
  weaponFor: (f) => matchMantisWeapon(WEAPONS, f), nowIso: NOW, ...options
});

describe('MantisX-CSV lesen', () => {
  it('CSV mit Anführungszeichen, Kommas und Zeilenumbrüchen in Feldern', () => {
    expect(parseCsv('a,"b, c","d ""x"""\r\n1,"zwei\nZeilen",3')).toEqual([['a', 'b, c', 'd "x"'], ['1', 'zwei\nZeilen', '3']]);
  });

  it('erkennt Session- und Schuss-Datei, überspringt die Angaben vor der Kopfzeile', () => {
    const sessions = parseMantisCsv(`\uFEFF${SESSIONS_CSV}`);
    expect(sessions.kind).toBe('sessions');
    expect(sessions.rows).toHaveLength(4);
    expect(sessions.rows[1]).toMatchObject({ ID: '10000400', 'Drill Name': 'Nur Schießhand', Notes: 'Notiz, mit Komma' });
    const shots = parseMantisCsv(SHOTS_CSV);
    expect(shots.kind).toBe('shots');
    expect(shots.rows).toHaveLength(12);
    expect(shots.rows[0]['Holster-Total Time']).toBe('2.77');
  });

  it('andere Dateien → null', () => {
    expect(parseMantisCsv('Datum,Ringe\n2026-01-01,95')).toBeNull();
    expect(parseMantisCsv('ID,Name\n1,x')).toBeNull(); // Kopfzeile ohne MantisX-Spalten
    expect(parseMantisCsv('')).toBeNull();
  });

  it('Zeitangaben: UTC, Offset, Mikrosekunden; Datum in der Zeitzone des Geräts', () => {
    expect(parseMantisTime('2026-11-12 17:48:31 UTC')).toBe(Date.parse('2026-11-12T17:48:31Z'));
    expect(parseMantisTime('2026-11-12 17:48:48.890000+00:00')).toBe(Date.parse('2026-11-12T17:48:48.890Z'));
    expect(parseMantisTime('2026-11-12 19:48:48+0200')).toBe(Date.parse('2026-11-12T17:48:48Z'));
    expect(parseMantisTime('12.11.2026')).toBeNaN();
    // 23:30 UTC ist in Wien schon der nächste Tag
    expect(localIsoDate(Date.parse('2026-11-12T23:30:00Z'), 'Europe/Vienna')).toBe('2026-11-13');
    expect(localIsoDate(Date.parse('2026-11-12T22:30:00Z'), 'Europe/Vienna')).toBe('2026-11-12');
  });
});

describe('MantisX-Sessions → Durchgänge', () => {
  it('Ziehübung: Ø Score aus den Schüssen (Session-Score 0,0), beste und Ø Ziehzeit, Fehlerbilder', () => {
    const holster = read().find(i => i.mantisId === '10000500');
    expect(holster).toMatchObject({ date: '2026-11-12', live: false, firearm: 'Muster P1 .9mm' });
    expect(holster.run).toEqual({
      drill: 'Holster-Ziehen-Analyse', shots: 3, score: 84.5, time: 2.77, avgTime: 3.23, timeKind: 'draw',
      problems: { HEELING: 1, 'PUSHING FORWARD': 2 }, mantisId: '10000500',
      mantisShots: [
        { s: 89.1, sp: 2.77, a: 58.4, dr: 2.77, p: 'HEELING' },
        { s: 77.4, sp: 3.53, a: 259.5, dr: 3.53, p: 'PUSHING FORWARD' },
        { s: 87.1, sp: 3.4, a: 260, dr: 3.4, p: 'PUSHING FORWARD' }
      ]
    });
  });

  it('Einzelschüsse in Zeitfolge; Split 0 (erster Schuss) entfällt', () => {
    const run = read().find(i => i.mantisId === '10000400').run;
    expect(run.mantisShots).toEqual([
      { s: 80, a: 283.1, p: 'TIGHTENING GRIP' }, { s: 82, sp: 10, a: 254.9, p: 'TIGHTENING GRIP' }, { s: 82.2, sp: 36.5, a: 241.9, p: 'GREAT SHOT' }
    ]);
  });

  it('übrige Übungen: Dauer vom Start bis zum letzten Schuss', () => {
    const run = read().find(i => i.mantisId === '10000400').run;
    expect(run).toMatchObject({ drill: 'Nur Schießhand', score: 81.4, time: 60.5, timeKind: 'duration' });
    expect(run).not.toHaveProperty('avgTime');
  });

  it('ohne Schuss-Datei: Score aus der Session-Liste (0 → leer), ohne Zeit und Fehlerbilder', () => {
    const items = readMantisSessions(parseMantisCsv(SESSIONS_CSV).rows, [], TZ);
    expect(items.map(i => i.run.score)).toEqual([80.2, 85.3, 81.4, '']);
    expect(items[0].run).toEqual({ drill: 'Nur Schießhand', shots: 3, score: 80.2, time: '', timeKind: 'duration', mantisId: '10000200' });
  });

  it('nach Startzeit sortiert; Zeilen ohne ID/Datum und doppelte IDs entfallen', () => {
    const rows = parseMantisCsv(SESSIONS_CSV).rows;
    const items = readMantisSessions([...rows, { ...rows[0] }, { ...rows[1], ID: '' }, { ...rows[1], ID: '1', Date: 'gestern' }], [], TZ);
    expect(items.map(i => i.mantisId)).toEqual(['10000200', '10000300', '10000400', '10000500']);
  });

  it('Gruppen je Tag, Art (live fire → Training) und Waffe', () => {
    expect(groupMantisSessions(read()).map(g => [g.date, g.sessionType, g.items.length])).toEqual([
      ['2026-11-11', 'training', 1], ['2026-11-11', 'dryfire', 1], ['2026-11-12', 'dryfire', 2]
    ]);
  });

  it('Waffe aus den Stammdaten: alle Wörter des Namens im MantisX-Namen', () => {
    expect(matchMantisWeapon(WEAPONS, 'Muster P1 .9mm')).toBe(MUSTER);
    expect(matchMantisWeapon(WEAPONS, 'CZ-USA CZ Shadow 2 9x19mm')).toBe(CZ);
    expect(matchMantisWeapon([...WEAPONS, { id: 'w3', name: 'Muster' }], 'Muster P1 .9mm')).toBe(MUSTER); // mehr Wörter gewinnt
    expect(matchMantisWeapon(WEAPONS, 'Glock 17')).toBeNull();
    expect(matchMantisWeapon(WEAPONS, '')).toBeNull();
  });
});

describe('MantisX-Import planen', () => {
  it('ohne vorhandene Einträge: DryFire je Tag, scharfe Sessions als Training ohne Ablauf', () => {
    const { toWrite, days, stats } = plan();
    expect(stats).toMatchObject({ created: 3, updated: 0, unchanged: 0, runsAdded: 4 });
    expect(describeMantisPlan(stats)).toBe('3 neu');
    expect(days.map(d => [d.date, d.sessionType, d.action, d.added, d.weaponName])).toEqual([
      ['2026-11-11', 'training', 'new', 1, 'Muster P1'], ['2026-11-11', 'dryfire', 'new', 1, 'Muster P1'],
      ['2026-11-12', 'dryfire', 'new', 2, 'Muster P1']
    ]);
    const dry = toWrite.find(s => s.date === '2026-11-12');
    expect(dry).toMatchObject({ sessionType: 'dryfire', weaponId: 'w_muster', weaponName: 'Muster P1', sensor: 'mantisx', createdAt: NOW, updatedAt: NOW });
    expect(dry.sensorRuns.map(r => r.mantisId)).toEqual(['10000400', '10000500']);
    const training = toWrite.find(s => s.sessionType === 'training');
    expect(training).toMatchObject({ withFormat: false, shotCount: 3, sensor: 'mantisx' });
    expect(getShotsFired(training, computeStatistics(training).totalShots)).toBe(3);
  });

  it('erneuter Import ändert nichts', () => {
    const first = plan();
    const again = plan(first.toWrite);
    expect(again.toWrite).toEqual([]);
    expect(describeMantisPlan(again.stats)).toBe('3 unverändert');
  });

  it('scharf: Durchgang kommt zum Training des Tages mit gleicher Waffe, Treffer bleiben', () => {
    const training = { id: 't1', sessionType: 'training', date: '2026-11-11', weaponId: 'w_muster', weaponName: 'Muster P1',
      rounds: [['10', '9', '8', '10', '9']], createdAt: '2026-11-11T20:00:00Z', updatedAt: '2026-11-11T20:00:00Z' };
    const other = { ...training, id: 't0', weaponId: 'w_cz', weaponName: 'CZ Shadow 2' };
    const { toWrite, stats } = plan([other, training]);
    expect(stats).toMatchObject({ created: 2, updated: 1 });
    const updated = toWrite.find(s => s.id === 't1');
    expect(updated).toMatchObject({ createdAt: '2026-11-11T20:00:00Z', updatedAt: NOW, sensor: 'mantisx' });
    expect(updated.rounds[0]).toEqual(['10', '9', '8', '10', '9']);
    expect(updated.sensorRuns.map(r => r.mantisId)).toEqual(['10000200']);
    expect(toWrite.some(s => s.id === 't0')).toBe(false);
  });

  it('Training mit anderer Waffe bekommt nichts, es entsteht ein neues', () => {
    const other = { id: 't0', sessionType: 'training', date: '2026-11-11', weaponId: 'w_cz', createdAt: NOW, updatedAt: NOW };
    const { toWrite } = plan([other]);
    expect(toWrite.some(s => s.id === 't0')).toBe(false);
    expect(toWrite.filter(s => s.sessionType === 'training')).toHaveLength(1);
  });

  it('von Hand eingetragener Durchgang (gleiche Übung und Schusszahl) wird ersetzt, andere bleiben', () => {
    const manual = { id: 'd1', sessionType: 'dryfire', date: '2026-11-11', weaponId: 'w_muster', sensor: 'mantisx',
      sensorRuns: [{ drill: 'open training', shots: 3, score: 85 }, { drill: 'Magazinwechsel', shots: 5 }],
      createdAt: '2026-11-11T20:00:00Z', updatedAt: '2026-11-11T20:00:00Z' };
    const { toWrite, days } = plan([manual]);
    const day = days.find(d => d.sessionType === 'dryfire' && d.date === '2026-11-11');
    expect(day).toMatchObject({ action: 'update', replaced: 1, added: 0 });
    expect(toWrite.find(s => s.id === 'd1').sensorRuns.map(r => [r.drill, r.mantisId || ''])).toEqual([
      ['Open Training', '10000300'], ['Magazinwechsel', '']
    ]);
  });

  it('Eintrag im Editor offen → übersprungen', () => {
    const open = { id: 'd1', sessionType: 'dryfire', date: '2026-11-12', weaponId: 'w_muster', createdAt: NOW, updatedAt: NOW };
    const { toWrite, days, stats } = plan([open], { editorId: 'd1' });
    expect(days.find(d => d.date === '2026-11-12').action).toBe('blocked');
    expect(toWrite.some(s => s.id === 'd1')).toBe(false);
    expect(describeMantisPlan(stats)).toBe('2 neu · 1 im Editor offen (übersprungen)');
  });

  // Stand vor dem Einzelschuss-Import: importierte Durchgänge ohne mantisShots
  const withoutShots = (sessions) => sessions.map(x => ({
    ...x, updatedAt: '2026-11-13T08:00:00.000Z', sensorRuns: x.sensorRuns.map(({ mantisShots, ...r }) => r) // eslint-disable-line no-unused-vars
  }));

  it('bereits importierte Durchgänge ohne Einzelschüsse: nur diese werden nachgetragen', () => {
    const old = withoutShots(plan().toWrite);
    const { toWrite, days, stats } = plan(old);
    expect(stats).toMatchObject({ created: 0, updated: 3, unchanged: 0, runsAdded: 0, runsFilled: 4 });
    expect(describeMantisPlan(stats)).toBe('3 ergänzt · Einzelschüsse bei 4 Durchgängen nachgetragen');
    expect(days.map(d => [d.date, d.action, d.filled])).toEqual([
      ['2026-11-11', 'filled', 1], ['2026-11-11', 'filled', 1], ['2026-11-12', 'filled', 2]
    ]);
    const before = old.find(x => x.date === '2026-11-12');
    const after = toWrite.find(x => x.id === before.id);
    expect(after.updatedAt).toBe(NOW);
    expect(after.sensorRuns.map(({ mantisShots, ...r }) => r)).toEqual(before.sensorRuns); // eslint-disable-line no-unused-vars
    expect(after.sensorRuns.map(r => r.mantisShots.length)).toEqual([3, 3]);
    expect(plan(toWrite).toWrite).toEqual([]); // danach nichts mehr zu tun
  });

  it('Einzelschüsse nachtragen: von Hand geänderte Werte bleiben, Eintrag im Editor offen → nicht nachgetragen', () => {
    const old = withoutShots(plan().toWrite);
    const dry = old.find(x => x.date === '2026-11-12');
    dry.sensorRuns[0] = { ...dry.sensorRuns[0], drill: 'Umbenannt', score: 50 };
    const filled = plan(old).toWrite.find(x => x.id === dry.id);
    expect(filled.sensorRuns[0]).toMatchObject({ drill: 'Umbenannt', score: 50, mantisId: '10000400' });
    expect(filled.sensorRuns[0].mantisShots).toHaveLength(3);
    const blocked = plan(old, { editorId: dry.id });
    expect(blocked.toWrite.some(x => x.id === dry.id)).toBe(false);
    expect(blocked.days.find(d => d.date === '2026-11-12')).toMatchObject({ action: 'unchanged', filled: 0, fillBlocked: 2 });
  });

  it('Einzelschüsse nachtragen und neue Session am selben Tag: ein gemeinsamer Eintrag', () => {
    const old = withoutShots(plan().toWrite);
    const dry = old.find(x => x.date === '2026-11-12');
    dry.sensorRuns = dry.sensorRuns.filter(r => r.mantisId === '10000400');
    const { toWrite, days } = plan(old);
    const day = days.find(d => d.date === '2026-11-12');
    expect(day).toMatchObject({ action: 'update', added: 1, filled: 1 });
    const saved = toWrite.filter(x => x.date === '2026-11-12');
    expect(saved).toHaveLength(1);
    expect(saved[0].sensorRuns.map(r => [r.mantisId, r.mantisShots.length])).toEqual([['10000400', 3], ['10000500', 3]]);
  });

  it('höchstens 30 Durchgänge je Eintrag', () => {
    const full = { id: 'd1', sessionType: 'dryfire', date: '2026-11-12', weaponId: 'w_muster', sensor: 'mantisx',
      sensorRuns: Array.from({ length: 30 }, (_, i) => ({ drill: `Übung ${i}`, shots: 1 })), createdAt: NOW, updatedAt: NOW };
    const { days, toWrite } = plan([full]);
    expect(days.find(d => d.date === '2026-11-12')).toMatchObject({ action: 'unchanged', skipped: 2 });
    expect(toWrite.some(s => s.id === 'd1')).toBe(false);
  });

  it('nach dem Import geändert (Training → DryFire, anderes Datum, Werte): gilt weiter als importiert', () => {
    const first = plan().toWrite;
    const training = first.find(s => s.sessionType === 'training');
    const moved = cloneSessionToEditor({ ...training, sessionType: 'dryfire', date: '2026-11-10' });
    moved.sensorRuns[0].score = 50;
    const changed = first.map(s => (s.id === training.id ? { ...moved, id: s.id } : s));
    const { toWrite, days, stats } = plan(changed);
    expect(toWrite).toEqual([]);
    expect(describeMantisPlan(stats)).toBe('3 unverändert');
    expect(days.find(d => d.firearm && d.date === '2026-11-10')).toMatchObject({ action: 'unchanged', sessionType: 'dryfire', removed: 0 });
  });

  it('entfernter Durchgang wird gemerkt und nicht erneut importiert, auch bei Wechsel auf Art ohne Sensor', () => {
    const first = plan().toWrite;
    const dry = first.find(s => s.date === '2026-11-12');
    const edited = cloneSessionToEditor(dry);
    edited.sensorRuns = edited.sensorRuns.slice(1); // wie ✕ im Editor (dort zusätzlich rememberRemovedMantisRuns)
    const saved = cloneSessionToEditor(edited);
    expect(saved.mantisSkipped).toBeUndefined(); // ohne Vermerk ginge die ID verloren …
    edited.mantisSkipped = ['10000400'];
    expect(cloneSessionToEditor(edited).mantisSkipped).toEqual(['10000400']);
    const training = first.find(s => s.sessionType === 'training');
    const award = cloneSessionToEditor({ ...training, sessionType: 'ceremony' }); // Siegerehrung: ohne Sensor-Daten
    expect(award.sensorRuns).toEqual([]);
    expect(award.mantisSkipped).toEqual(['10000200']);
    const list = first.map(s => (s.id === dry.id ? { ...cloneSessionToEditor(edited), id: s.id } : s.id === training.id ? { ...award, id: s.id } : s));
    const { toWrite, days } = plan(list);
    expect(toWrite).toEqual([]);
    expect(days.find(d => d.date === '2026-11-12')).toMatchObject({ action: 'unchanged', unchanged: 2, removed: 1, deleted: false });
  });

  it('gelöschter Eintrag: aus dem Papierkorb oder der gemerkten Liste nicht erneut importiert', () => {
    const first = plan().toWrite;
    const training = first.find(s => s.sessionType === 'training');
    const rest = first.filter(s => s.id !== training.id);
    expect(plan(rest).stats.created).toBe(1);
    expect(plan(rest, { trash: [{ id: training.id, deletedAt: NOW, session: training }] }).toWrite).toEqual([]);
    const deletedIds = addDeletedMantisIds(['1'], [training, null]);
    expect(deletedIds).toEqual(['1', '10000200']);
    expect(addDeletedMantisIds(deletedIds, [{ id: 'x' }])).toBe(deletedIds);
    const { toWrite, days } = plan(rest, { deletedIds });
    expect(toWrite).toEqual([]);
    expect(days.find(d => d.sessionType === 'training')).toMatchObject({ action: 'unchanged', removed: 1, deleted: true });
  });

  it('neue Session am Tag eines geänderten Eintrags: kommt zum Eintrag mit den schon importierten', () => {
    const first = plan().toWrite;
    const dry = first.find(s => s.date === '2026-11-12');
    const without = cloneSessionToEditor(dry);
    without.sensorRuns = without.sensorRuns.filter(r => r.mantisId !== '10000500'); // noch nicht im Export gewesen
    const moved = { ...cloneSessionToEditor({ ...without, sessionType: 'training' }), id: dry.id, createdAt: NOW, updatedAt: NOW };
    const list = first.map(s => (s.id === dry.id ? moved : s));
    const { toWrite, days } = plan(list);
    expect(toWrite.map(s => s.id)).toEqual([dry.id]);
    expect(toWrite[0].sensorRuns.map(r => r.mantisId)).toEqual(['10000400', '10000500']);
    expect(days.find(d => d.date === '2026-11-12')).toMatchObject({ action: 'update', added: 1, unchanged: 1 });
  });

  it('ohne Waffe: neuer Eintrag ohne Waffe', () => {
    const { toWrite } = plan([], { weaponFor: () => null });
    expect(toWrite.every(s => s.weaponId === '' && s.weaponName === '')).toBe(true);
  });
});

describe('Vorschau-Zeile je Tag', () => {
  const day = (over) => describeImportDay({
    date: '2026-11-12', sessionType: 'dryfire', weaponName: '', action: 'new', added: 0, replaced: 0, skipped: 0, unchanged: 0,
    removed: 0, filled: 0, fillBlocked: 0, ...over
  });

  it('Kopf: Datum, Art und Waffe', () => {
    expect(day({ added: 1 }).head).toBe('12.11.2026 · DryFire');
    expect(day({ added: 1, sessionType: 'training', weaponName: 'Muster P1' }).head).toBe('12.11.2026 · Training · Muster P1');
  });

  it('neu und ergänzt, mit ersetzten, schon importierten und entfallenen Durchgängen', () => {
    expect(day({ added: 1 })).toMatchObject({ detail: 'neu, 1 Durchgang', muted: false });
    expect(day({ action: 'update', added: 2, replaced: 1, unchanged: 3, skipped: 4 }).detail)
      .toBe(`ergänzt: +2 Durchgänge, 1 manuell eingetragene ersetzt, 3 bereits importiert, 4 über dem Höchstwert von ${MAX_SENSOR_RUNS} entfallen`);
  });

  it('nichts zu tun: schon importiert, entfernt oder gelöscht', () => {
    expect(day({ action: 'unchanged', unchanged: 2 })).toMatchObject({ detail: 'bereits importiert', muted: true });
    expect(day({ action: 'unchanged', unchanged: 2, removed: 1 }).detail).toBe('bereits importiert (1 entfernt)');
    expect(day({ action: 'unchanged', unchanged: 2, removed: 2, deleted: true }).detail).toBe('bereits importiert, gelöscht');
  });

  it('im Editor offen; Einzelschüsse nachgetragen bzw. nicht', () => {
    expect(day({ action: 'blocked', unchanged: 1 }).detail).toBe('im Editor geöffnet, bitte zuerst speichern oder schließen');
    expect(day({ action: 'filled', unchanged: 2, filled: 2 })).toMatchObject({ detail: 'bereits importiert, Einzelschüsse bei 2 Durchgängen nachgetragen', muted: false });
    expect(day({ action: 'unchanged', unchanged: 1, fillBlocked: 1 }).detail)
      .toBe('bereits importiert, Einzelschüsse bei 1 Durchgang nicht nachgetragen (im Editor offen)');
  });
});

describe('Durchgänge aus dem Import in der App', () => {
  const imported = () => plan().toWrite.find(s => s.date === '2026-11-12');

  it('Zusatzfelder bleiben beim Bearbeiten und Speichern erhalten, unbrauchbare entfallen', () => {
    const run = createSensorRun({ drill: 'x', mantisId: ' 123 ', avgTime: '3,234', problems: { 'great shot': 2, HEELING: 0, 'A<b': 1 } });
    expect(run).toMatchObject({ mantisId: '123', avgTime: 3.23, problems: { 'GREAT SHOT': 2 } });
    expect(createSensorRun({ mantisId: 'abc', problems: [] })).toEqual(createSensorRun());
    expect(cloneSessionToEditor(imported()).sensorRuns).toEqual(imported().sensorRuns);
  });

  it('Summen: Ø Ziehzeit und Fehlerbilder; Ansicht mit Fehlerbildern und häufigstem Fehler je Durchgang', () => {
    const d = summarizeSensor(imported());
    expect(d.avgDraw).toBe(3.23);
    expect(d.problems).toEqual({ HEELING: 1, 'PUSHING FORWARD': 2, 'TIGHTENING GRIP': 2, 'GREAT SHOT': 1 });
    expect(describeSensorProblems(d.problems)).toBe('Griff verkrampft 33 % · Nach vorn drücken 33 % · Guter Schuss 17 % · Handballen drückt 17 %');
    expect(describeSensorRun(d.runs[1])).toBe('Holster-Ziehen-Analyse: 3 Schuss · Score 84,5 · 2,77 s Ziehzeit · Ø 3,23 s · Nach vorn drücken (2×)');
    const rows = describeEntryDetails(imported()).map(r => [r.label, r.value]);
    expect(rows).toContainEqual(['Ø Ziehzeit', '3,23 s']);
    expect(rows).toContainEqual(['Fehlerbilder', 'Griff verkrampft 33 % · Nach vorn drücken 33 % · Guter Schuss 17 % · Handballen drückt 17 %']);
  });

  it('nur „Guter Schuss“: kein häufigster Fehler', () => {
    expect(describeSensorRun(createSensorRun({ drill: 'Open Training', shots: 2, problems: { 'GREAT SHOT': 2 } }))).toBe('Open Training: 2 Schuss');
    expect(describeSensorProblems({})).toBe('');
  });
});

import { describe, expect, it } from 'vitest';
import {
  addDeletedMantisIds, describeMantisPlan, groupMantisSessions, localIsoDate, matchMantisWeapon, parseCsv, parseMantisCsv,
  parseMantisTime, planMantisImport, readMantisSessions
} from '../src/js/core/mantisImport.js';
import { createSensorRun, describeSensorProblems, describeSensorRun, summarizeSensor } from '../src/js/core/sensor.js';
import { describeEntryDetails } from '../src/js/core/entry.js';
import { cloneSessionToEditor, getShotsFired } from '../src/js/core/model.js';
import { computeStatistics } from '../src/js/core/stats.js';

// Auszug aus einem echten MantisX-Export (28./29.10.2026)
const SESSIONS_CSV = `Username,demo
Sessions,4
Shots,16
Average Score,73.8

ID,Date,Score,Fire Type,Gun Type,Firearm,Drill Name,Shot Count,Notes,Comments,Handedness
35825165,2026-10-29 17:45:38 UTC,0.0,dry practice,pistol,Titan 700 .9mm,Holster-Ziehen-Analyse,3,,,Right
35825101,2026-10-29 17:39:16 UTC,81.4,dry practice,pistol,Titan 700 .9mm,Nur Schießhand,3,"Notiz, mit Komma",,Right
35813259,2026-10-28 19:43:24 UTC,85.3,dry practice,pistol,Titan 700 .9mm,Open Training,3,,,Right
35813177,2026-10-28 19:37:52 UTC,80.2,live fire,pistol,Titan 700 .9mm,Nur Schießhand,3,,,Right
`;
const SHOTS_CSV = `Username,demo
Sessions,4
Shots,12
Average Score,73.8

Session ID,Date,Time Stamp,Score,Split,Angle,Problem,Recovery Time,Recoil Angle,Recoil Width,Muzzle Rise,Holster-Time to Grip,Holster-Time to Pull,Holster-Time to Horizontal,Holster-Time to Target,Holster-Time to Shot,Holster-Total Time
35825165,2026-10-29 17:45:38+00:00,2026-10-29 17:45:57.573000+00:00,89.1,2.77,58.39,HEELING,,,,,0.49,0.38,0.33,0.21,1.3599998,2.77
35825165,2026-10-29 17:45:38+00:00,2026-10-29 17:46:09.200000+00:00,77.4,3.53,259.49,PUSHING FORWARD,,,,,0.75,0.0,0.74,0.0,2.04,3.53
35825165,2026-10-29 17:45:38+00:00,2026-10-29 17:46:21.495000+00:00,87.1,3.40,260.01,PUSHING FORWARD,,,,,0.72,0.0,0.65,0.0,2.03,3.4
35825101,2026-10-29 17:39:16+00:00,2026-10-29 17:39:30.000000+00:00,80.0,0.00,283.12,TIGHTENING GRIP,,,,,,,,,,
35825101,2026-10-29 17:39:16+00:00,2026-10-29 17:39:40.000000+00:00,82.0,10.00,254.88,TIGHTENING GRIP,,,,,,,,,,
35825101,2026-10-29 17:39:16+00:00,2026-10-29 17:40:16.500000+00:00,82.2,36.50,241.91,GREAT SHOT,,,,,,,,,,
35813259,2026-10-28 19:43:24+00:00,2026-10-28 19:43:30.000000+00:00,84.0,0.00,283.12,PUSHING FORWARD,,,,,,,,,,
35813259,2026-10-28 19:43:24+00:00,2026-10-28 19:43:33.000000+00:00,86.0,3.00,283.12,GREAT SHOT,,,,,,,,,,
35813259,2026-10-28 19:43:24+00:00,2026-10-28 19:43:36.000000+00:00,85.9,3.00,283.12,GREAT SHOT,,,,,,,,,,
35813177,2026-10-28 19:37:52+00:00,2026-10-28 19:38:00.000000+00:00,80.0,0.00,283.12,PUSHING,,,,,,,,,,
35813177,2026-10-28 19:37:52+00:00,2026-10-28 19:38:10.000000+00:00,80.2,10.00,283.12,PUSHING,,,,,,,,,,
35813177,2026-10-28 19:37:52+00:00,2026-10-28 19:38:20.000000+00:00,80.4,10.00,283.12,HEELING,,,,,,,,,,
`;
const TZ = { timeZone: 'Europe/Vienna' };
const NOW = '2026-12-10T12:00:00.000Z';
const TITAN = { id: 'w_titan', name: 'Titan 700', icon: 'pistol', calibers: ['9 mm Luger'] };
const CZ = { id: 'w_cz', name: 'CZ Shadow 2', icon: 'pistol', calibers: [] };
const WEAPONS = [CZ, TITAN];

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
    expect(sessions.rows[1]).toMatchObject({ ID: '35825101', 'Drill Name': 'Nur Schießhand', Notes: 'Notiz, mit Komma' });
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
    expect(parseMantisTime('2026-10-29 17:48:31 UTC')).toBe(Date.parse('2026-10-29T17:48:31Z'));
    expect(parseMantisTime('2026-10-29 17:48:48.890000+00:00')).toBe(Date.parse('2026-10-29T17:48:48.890Z'));
    expect(parseMantisTime('2026-10-29 19:48:48+0200')).toBe(Date.parse('2026-10-29T17:48:48Z'));
    expect(parseMantisTime('29.10.2026')).toBeNaN();
    // 23:30 UTC ist in Wien schon der nächste Tag
    expect(localIsoDate(Date.parse('2026-10-29T23:30:00Z'), 'Europe/Vienna')).toBe('2026-10-30');
    expect(localIsoDate(Date.parse('2026-10-29T22:30:00Z'), 'Europe/Vienna')).toBe('2026-10-29');
  });
});

describe('MantisX-Sessions → Durchgänge', () => {
  it('Ziehübung: Ø Score aus den Schüssen (Session-Score 0,0), beste und Ø Ziehzeit, Fehlerbilder', () => {
    const holster = read().find(i => i.mantisId === '35825165');
    expect(holster).toMatchObject({ date: '2026-10-29', live: false, firearm: 'Titan 700 .9mm' });
    expect(holster.run).toEqual({
      drill: 'Holster-Ziehen-Analyse', shots: 3, score: 84.5, time: 2.77, avgTime: 3.23, timeKind: 'draw',
      problems: { HEELING: 1, 'PUSHING FORWARD': 2 }, mantisId: '35825165'
    });
  });

  it('übrige Übungen: Dauer vom Start bis zum letzten Schuss', () => {
    const run = read().find(i => i.mantisId === '35825101').run;
    expect(run).toMatchObject({ drill: 'Nur Schießhand', score: 81.4, time: 60.5, timeKind: 'duration' });
    expect(run).not.toHaveProperty('avgTime');
  });

  it('ohne Schuss-Datei: Score aus der Session-Liste (0 → leer), ohne Zeit und Fehlerbilder', () => {
    const items = readMantisSessions(parseMantisCsv(SESSIONS_CSV).rows, [], TZ);
    expect(items.map(i => i.run.score)).toEqual([80.2, 85.3, 81.4, '']);
    expect(items[0].run).toEqual({ drill: 'Nur Schießhand', shots: 3, score: 80.2, time: '', timeKind: 'duration', mantisId: '35813177' });
  });

  it('nach Startzeit sortiert; Zeilen ohne ID/Datum und doppelte IDs entfallen', () => {
    const rows = parseMantisCsv(SESSIONS_CSV).rows;
    const items = readMantisSessions([...rows, { ...rows[0] }, { ...rows[1], ID: '' }, { ...rows[1], ID: '1', Date: 'gestern' }], [], TZ);
    expect(items.map(i => i.mantisId)).toEqual(['35813177', '35813259', '35825101', '35825165']);
  });

  it('Gruppen je Tag, Art (live fire → Training) und Waffe', () => {
    expect(groupMantisSessions(read()).map(g => [g.date, g.sessionType, g.items.length])).toEqual([
      ['2026-10-28', 'training', 1], ['2026-10-28', 'dryfire', 1], ['2026-10-29', 'dryfire', 2]
    ]);
  });

  it('Waffe aus den Stammdaten: alle Wörter des Namens im MantisX-Namen', () => {
    expect(matchMantisWeapon(WEAPONS, 'Titan 700 .9mm')).toBe(TITAN);
    expect(matchMantisWeapon(WEAPONS, 'CZ-USA CZ Shadow 2 9x19mm')).toBe(CZ);
    expect(matchMantisWeapon([...WEAPONS, { id: 'w3', name: 'Titan' }], 'Titan 700 .9mm')).toBe(TITAN); // mehr Wörter gewinnt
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
      ['2026-10-28', 'training', 'new', 1, 'Titan 700'], ['2026-10-28', 'dryfire', 'new', 1, 'Titan 700'],
      ['2026-10-29', 'dryfire', 'new', 2, 'Titan 700']
    ]);
    const dry = toWrite.find(s => s.date === '2026-10-29');
    expect(dry).toMatchObject({ sessionType: 'dryfire', weaponId: 'w_titan', weaponName: 'Titan 700', sensor: 'mantisx', createdAt: NOW, updatedAt: NOW });
    expect(dry.sensorRuns.map(r => r.mantisId)).toEqual(['35825101', '35825165']);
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
    const training = { id: 't1', sessionType: 'training', date: '2026-10-28', weaponId: 'w_titan', weaponName: 'Titan 700',
      rounds: [['10', '9', '8', '10', '9']], createdAt: '2026-10-28T20:00:00Z', updatedAt: '2026-10-28T20:00:00Z' };
    const other = { ...training, id: 't0', weaponId: 'w_cz', weaponName: 'CZ Shadow 2' };
    const { toWrite, stats } = plan([other, training]);
    expect(stats).toMatchObject({ created: 2, updated: 1 });
    const updated = toWrite.find(s => s.id === 't1');
    expect(updated).toMatchObject({ createdAt: '2026-10-28T20:00:00Z', updatedAt: NOW, sensor: 'mantisx' });
    expect(updated.rounds[0]).toEqual(['10', '9', '8', '10', '9']);
    expect(updated.sensorRuns.map(r => r.mantisId)).toEqual(['35813177']);
    expect(toWrite.some(s => s.id === 't0')).toBe(false);
  });

  it('Training mit anderer Waffe bekommt nichts, es entsteht ein neues', () => {
    const other = { id: 't0', sessionType: 'training', date: '2026-10-28', weaponId: 'w_cz', createdAt: NOW, updatedAt: NOW };
    const { toWrite } = plan([other]);
    expect(toWrite.some(s => s.id === 't0')).toBe(false);
    expect(toWrite.filter(s => s.sessionType === 'training')).toHaveLength(1);
  });

  it('von Hand eingetragener Durchgang (gleiche Übung und Schusszahl) wird ersetzt, andere bleiben', () => {
    const manual = { id: 'd1', sessionType: 'dryfire', date: '2026-10-28', weaponId: 'w_titan', sensor: 'mantisx',
      sensorRuns: [{ drill: 'open training', shots: 3, score: 85 }, { drill: 'Magazinwechsel', shots: 5 }],
      createdAt: '2026-10-28T20:00:00Z', updatedAt: '2026-10-28T20:00:00Z' };
    const { toWrite, days } = plan([manual]);
    const day = days.find(d => d.sessionType === 'dryfire' && d.date === '2026-10-28');
    expect(day).toMatchObject({ action: 'update', replaced: 1, added: 0 });
    expect(toWrite.find(s => s.id === 'd1').sensorRuns.map(r => [r.drill, r.mantisId || ''])).toEqual([
      ['Open Training', '35813259'], ['Magazinwechsel', '']
    ]);
  });

  it('Aktivität im Editor offen → übersprungen', () => {
    const open = { id: 'd1', sessionType: 'dryfire', date: '2026-10-29', weaponId: 'w_titan', createdAt: NOW, updatedAt: NOW };
    const { toWrite, days, stats } = plan([open], { editorId: 'd1' });
    expect(days.find(d => d.date === '2026-10-29').action).toBe('blocked');
    expect(toWrite.some(s => s.id === 'd1')).toBe(false);
    expect(describeMantisPlan(stats)).toBe('2 neu · 1 im Editor offen (übersprungen)');
  });

  it('höchstens 30 Durchgänge je Aktivität', () => {
    const full = { id: 'd1', sessionType: 'dryfire', date: '2026-10-29', weaponId: 'w_titan', sensor: 'mantisx',
      sensorRuns: Array.from({ length: 30 }, (_, i) => ({ drill: `Übung ${i}`, shots: 1 })), createdAt: NOW, updatedAt: NOW };
    const { days, toWrite } = plan([full]);
    expect(days.find(d => d.date === '2026-10-29')).toMatchObject({ action: 'unchanged', skipped: 2 });
    expect(toWrite.some(s => s.id === 'd1')).toBe(false);
  });

  it('nach dem Import geändert (Training → DryFire, anderes Datum, Werte): gilt weiter als importiert', () => {
    const first = plan().toWrite;
    const training = first.find(s => s.sessionType === 'training');
    const moved = cloneSessionToEditor({ ...training, sessionType: 'dryfire', date: '2026-10-27' });
    moved.sensorRuns[0].score = 50;
    const changed = first.map(s => (s.id === training.id ? { ...moved, id: s.id } : s));
    const { toWrite, days, stats } = plan(changed);
    expect(toWrite).toEqual([]);
    expect(describeMantisPlan(stats)).toBe('3 unverändert');
    expect(days.find(d => d.firearm && d.date === '2026-10-27')).toMatchObject({ action: 'unchanged', sessionType: 'dryfire', removed: 0 });
  });

  it('entfernter Durchgang wird gemerkt und nicht erneut importiert, auch bei Wechsel auf Art ohne Sensor', () => {
    const first = plan().toWrite;
    const dry = first.find(s => s.date === '2026-10-29');
    const edited = cloneSessionToEditor(dry);
    edited.sensorRuns = edited.sensorRuns.slice(1); // wie ✕ im Editor (dort zusätzlich rememberRemovedMantisRuns)
    const saved = cloneSessionToEditor(edited);
    expect(saved.mantisSkipped).toBeUndefined(); // ohne Vermerk ginge die ID verloren …
    edited.mantisSkipped = ['35825101'];
    expect(cloneSessionToEditor(edited).mantisSkipped).toEqual(['35825101']);
    const training = first.find(s => s.sessionType === 'training');
    const award = cloneSessionToEditor({ ...training, sessionType: 'ceremony' }); // Siegerehrung: ohne Sensor-Daten
    expect(award.sensorRuns).toEqual([]);
    expect(award.mantisSkipped).toEqual(['35813177']);
    const list = first.map(s => (s.id === dry.id ? { ...cloneSessionToEditor(edited), id: s.id } : s.id === training.id ? { ...award, id: s.id } : s));
    const { toWrite, days } = plan(list);
    expect(toWrite).toEqual([]);
    expect(days.find(d => d.date === '2026-10-29')).toMatchObject({ action: 'unchanged', unchanged: 2, removed: 1, deleted: false });
  });

  it('gelöschter Eintrag: aus dem Papierkorb oder der gemerkten Liste nicht erneut importiert', () => {
    const first = plan().toWrite;
    const training = first.find(s => s.sessionType === 'training');
    const rest = first.filter(s => s.id !== training.id);
    expect(plan(rest).stats.created).toBe(1);
    expect(plan(rest, { trash: [{ id: training.id, deletedAt: NOW, session: training }] }).toWrite).toEqual([]);
    const deletedIds = addDeletedMantisIds(['1'], [training, null]);
    expect(deletedIds).toEqual(['1', '35813177']);
    expect(addDeletedMantisIds(deletedIds, [{ id: 'x' }])).toBe(deletedIds);
    const { toWrite, days } = plan(rest, { deletedIds });
    expect(toWrite).toEqual([]);
    expect(days.find(d => d.sessionType === 'training')).toMatchObject({ action: 'unchanged', removed: 1, deleted: true });
  });

  it('neue Session am Tag einer geänderten Aktivität: kommt zur Aktivität mit den schon importierten', () => {
    const first = plan().toWrite;
    const dry = first.find(s => s.date === '2026-10-29');
    const without = cloneSessionToEditor(dry);
    without.sensorRuns = without.sensorRuns.filter(r => r.mantisId !== '35825165'); // noch nicht im Export gewesen
    const moved = { ...cloneSessionToEditor({ ...without, sessionType: 'training' }), id: dry.id, createdAt: NOW, updatedAt: NOW };
    const list = first.map(s => (s.id === dry.id ? moved : s));
    const { toWrite, days } = plan(list);
    expect(toWrite.map(s => s.id)).toEqual([dry.id]);
    expect(toWrite[0].sensorRuns.map(r => r.mantisId)).toEqual(['35825101', '35825165']);
    expect(days.find(d => d.date === '2026-10-29')).toMatchObject({ action: 'update', added: 1, unchanged: 1 });
  });

  it('ohne Waffe: neue Aktivität ohne Waffe', () => {
    const { toWrite } = plan([], { weaponFor: () => null });
    expect(toWrite.every(s => s.weaponId === '' && s.weaponName === '')).toBe(true);
  });
});

describe('Durchgänge aus dem Import in der App', () => {
  const imported = () => plan().toWrite.find(s => s.date === '2026-10-29');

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

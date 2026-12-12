import { describe, expect, it } from 'vitest';
import { LASER_SESSIONS, LASER_SHOTS } from '../e2e/laserCsv.js';
import {
  assignLaserTarget, findUnknownLaserTargets, isLaserTutorial, readLaserSessions, readLaserTargets
} from '../src/js/core/laserImport.js';
import {
  getLaserTarget, laserRingGeometryMm, laserShotToMm, normalizeLaserInfo, normalizeLaserShots, summarizeLaserShots
} from '../src/js/core/laser.js';
import { fillImportName, parseMantisCsv, planMantisImport, readMantisSessions } from '../src/js/core/mantisImport.js';
import {
  createSensorRun, describeSensorRun, getMantisIds, getSensorKpis, getSensorName, isLaserRun, normalizeMantisId, summarizeSensor
} from '../src/js/core/sensor.js';
import { mergeMantisDeletedIds } from '../src/js/core/journal.js';
import { buildBackupObject, normalizeImportedSession } from '../src/js/core/backup.js';
import { describeEntryDetails, summarizeEntry } from '../src/js/core/entry.js';
import { cloneSessionToEditor } from '../src/js/core/model.js';
import { sanitizeTarget } from '../src/js/core/targets.js';

const TZ = 'Europe/Vienna';
const sessionsCsv = parseMantisCsv(LASER_SESSIONS);
const shotsCsv = parseMantisCsv(LASER_SHOTS);
const items = () => readLaserSessions(sessionsCsv.rows, shotsCsv.rows, { timeZone: TZ });
const byId = (id) => items().find(i => i.mantisId === `la:${id}`);

describe('Laser Academy: CSV erkennen', () => {
  it('erkennt Session- und Schuss-Datei als Laser Academy', () => {
    expect(sessionsCsv).toMatchObject({ kind: 'sessions', source: 'laser' });
    expect(shotsCsv).toMatchObject({ kind: 'shots', source: 'laser' });
    expect(sessionsCsv.rows).toHaveLength(4);
    expect(shotsCsv.rows).toHaveLength(16);
  });

  it('MantisX-Dateien bleiben MantisX, Fremdes wird abgelehnt', () => {
    const mx = parseMantisCsv('ID,Date,Score,Fire Type,Drill Name,Shot Count\n1,2026-11-12 17:45:38 UTC,0,dry practice,X,1\n');
    expect(mx).toMatchObject({ kind: 'sessions', source: 'mantisx' });
    expect(parseMantisCsv('ID,Date,Targets\n1,2,3\n')).toBeNull();
  });

  it('liest die Scheiben aus der Spalte „Targets“ (JSON), ungültiges JSON → leer', () => {
    expect(readLaserTargets(sessionsCsv.rows[1].Targets)).toEqual(['40-43', '28-31', '4-7']);
    expect(readLaserTargets('kaputt')).toEqual([]);
    expect(readLaserTargets('[{"ID": "x"}]')).toEqual([]);
  });
});

describe('Laser Academy: Sessions → Durchgänge', () => {
  it('Startzeit statt Exportdatum, Dauer, Entfernung in m, ID mit Präfix „la:“, nach Start sortiert', () => {
    const list = items();
    expect(list.map(i => i.mantisId)).toEqual(['la:30000001', 'la:30000002', 'la:30000003', 'la:30000004']);
    const multi = byId(30000003);
    expect(multi).toMatchObject({ date: '2026-11-21', live: false, firearm: '', drill: 'Open Shooting - Multi-Target', tutorial: false });
    expect(multi.run).toMatchObject({ drill: 'Open Shooting - Multi-Target', shots: 6, score: '', time: 150, timeKind: 'duration', mantisId: 'la:30000003' });
    expect(multi.run.laser).toEqual({ targets: ['40-43', '28-31', '4-7'], dist: 3 });
    expect(byId(30000001).run.laser.dist).toBe(0.91);
    expect(byId(30000001).tutorial).toBe(true);
  });

  it('Schüsse nach Index, Lage als Anteil, Zeit seit dem vorigen Schuss; 0/0 = nicht erkannt (ohne Lage)', () => {
    const shots = byId(30000003).run.laserShots;
    expect(shots.map(s => s.s)).toEqual([10, 1, 1, 0, 0, 9]);
    expect(shots[0]).toEqual({ t: '4-7', s: 10, x: 0.49, y: 0.5, d: 4.4 });
    expect(shots[4]).toEqual({ t: '', s: 0, d: 3.3 }); // Laser nicht erkannt
    const bull = byId(30000002).run.laserShots;
    expect(bull.map(s => s.s)).toEqual([10, 9, 9, 8, 10]); // Index 0 … 4, nicht Dateireihenfolge
  });

  it('Scheibe nur, wenn eindeutig: 2–10 Punkte → Ringscheibe; 1/0 Punkte bei mehreren Scheiben → offen', () => {
    const wall = ['40-43', '28-31', '4-7'];
    expect(assignLaserTarget(wall, 10, true)).toBe('4-7');
    expect(assignLaserTarget(wall, 1, true)).toBe('');
    expect(assignLaserTarget(wall, 0, true)).toBe('');
    expect(assignLaserTarget(wall, 9, false)).toBe('');
    expect(assignLaserTarget(['40-43'], 0, true)).toBe('40-43'); // nur eine Scheibe
    expect(assignLaserTarget(['4-7', '900-903'], 10, true)).toBe(''); // unbekannte Scheibe könnte auch Ringe haben
    expect(byId(30000004).run.laserShots.map(s => s.t)).toEqual(['', '', '']);
  });

  it('erkennt Tutorials und meldet unbekannte Scheiben mit Sessions und Schüssen', () => {
    expect(isLaserTutorial('Tutorial - Basics')).toBe(true);
    expect(isLaserTutorial('Bullseye 5-Shot')).toBe(false);
    expect(findUnknownLaserTargets(items())).toEqual([{ id: '900-903', sessions: 1, shots: 3 }]);
    expect(findUnknownLaserTargets(items().filter(i => i.mantisId !== 'la:30000004'))).toEqual([]);
  });
});

describe('Laser-Schüsse und Scheiben', () => {
  it('normalisiert Laser-Schüsse (gültige Punkte, Lage 0–1 auf 4 Stellen, Zeit) und Angaben der Session', () => {
    expect(normalizeLaserShots([
      { t: '4-7', s: 10, x: 0.123456, y: 0.5, d: 1.234 },
      { t: 'falsch', s: 1, x: 2, y: 0.5 },
      { s: 11 }, { s: 'x' }, null
    ])).toEqual([{ t: '4-7', s: 10, x: 0.1235, y: 0.5, d: 1.23 }, { t: '', s: 1 }]);
    expect(normalizeLaserShots([])).toBeNull();
    expect(normalizeLaserShots('x')).toBeNull();
    expect(normalizeLaserInfo({ targets: ['4-7', '4-7', 'x'], dist: 3.004 })).toEqual({ targets: ['4-7'], dist: 3 });
    expect(normalizeLaserInfo({ dist: -1 })).toBeNull();
  });

  it('Ringscheibe in mm: verkleinerte Präzisionsscheibe, Mitte = 0/0, oben = positiv', () => {
    const ring = getLaserTarget('4-7');
    expect(laserRingGeometryMm(ring)).toEqual({ rings: 10, topDiameter: 19.6, ringWidth: 9.8, innerDiameter: 9.8, blackFrom: 7 });
    expect(laserShotToMm(ring, { x: 0.5, y: 254 / 512 })).toEqual({ x: 0, y: 0 });
    expect(laserShotToMm(ring, { x: 0.5, y: 236 / 512 })).toEqual({ x: 0, y: 9.8 }); // 18 px höher = 1 Ringbreite
    expect(laserShotToMm(ring, { s: 0 })).toBeNull();
    expect(laserShotToMm(getLaserTarget('40-43'), { x: 0.5, y: 0.5 })).toBeNull();
  });

  it('die Vorlage „Laser Ringscheibe“ passt zu den vermessenen Maßen', async () => {
    const fs = await import('node:fs');
    const template = JSON.parse(fs.readFileSync(new URL('../public/vorlagen/stammdaten.json', import.meta.url), 'utf8'));
    const t = sanitizeTarget(template.targets.find(x => x.id === 'tg_laser_ring'));
    expect(t).toMatchObject({ scaled: true, ringMax: 10, innerScoring: 'x', ...laserRingGeometryMm(getLaserTarget('4-7')) });
  });

  it('Kennzahlen: Punkte, Ringtreffer mit Ø, 1-Punkt-Treffer, daneben, nicht erkannt', () => {
    expect(summarizeLaserShots(byId(30000003).run.laserShots)).toEqual({
      shots: 6, points: 21, ringHits: 2, ringAvg: 9.5, hits1: 2, misses: 1, unseen: 1
    });
    expect(summarizeLaserShots([])).toMatchObject({ shots: 0, ringAvg: null });
  });
});

describe('Laser-Durchgang im Eintrag', () => {
  it('createSensorRun behält Laser-Angaben, IDs mit „la:“ sind gültig', () => {
    const run = createSensorRun(byId(30000002).run);
    expect(run.laserShots).toHaveLength(5);
    expect(run.laser).toEqual({ targets: ['40-43', '28-31', '4-7'], dist: 3 });
    expect(isLaserRun(run)).toBe(true);
    expect(normalizeMantisId('la:30000002')).toBe('la:30000002');
    expect(normalizeMantisId('la:x')).toBe('');
    expect(getMantisIds([run, { mantisId: '10000100' }])).toEqual(['la:30000002', '10000100']);
  });

  it('Summen und Texte: Ø Ring statt Score, Punkte je Durchgang', () => {
    const state = { sessionType: 'dryfire', sensor: 'mantisx', sensorRuns: [byId(30000002).run, byId(30000003).run] };
    const sum = summarizeSensor(state);
    expect(sum.avgScore).toBeNull();
    expect(sum.laser).toMatchObject({ points: 67, ringHits: 7 });
    expect(getSensorKpis(sum)[0]).toEqual({ value: '9,3', label: 'Ø Ring' });
    expect(describeSensorRun(byId(30000002).run)).toBe('Bullseye 5-Shot: 5 Schuss · 46 Punkte · Ring Ø 9,2 · 60 s Dauer');
  });

  it('Wertung heißt „Laser Academy“, wenn alle Durchgänge aus der Laser Academy stammen', () => {
    const laser = byId(30000002).run;
    expect(getSensorName({ sessionType: 'dryfire', sensor: 'mantisx', sensorRuns: [laser] })).toBe('Laser Academy');
    expect(getSensorName({ sessionType: 'dryfire', sensor: 'mantisx', sensorRuns: [laser, { drill: 'Open Training', shots: 5 }] })).toBe('MantisX');
    expect(getSensorName({ sessionType: 'dryfire', sensor: 'mantisx', sensorRuns: [] })).toBe('MantisX');
    expect(getSensorName({ sessionType: 'dryfire', sensor: '' })).toBe('');
  });

  it('gelöschte IDs: Laser-IDs bleiben in der Liste, nach MantisX-IDs sortiert', () => {
    expect(mergeMantisDeletedIds(['la:30000002', '200', 'la:0030000001', '100', 'la:x']))
      .toEqual(['100', '200', 'la:30000001', 'la:30000002']);
  });
});

describe('Laser Academy: Import planen', () => {
  const plan = (existing = [], opts = {}) => planMantisImport(items().filter(i => !i.tutorial), existing, { source: 'laser', nowIso: '2026-12-01T10:00:00.000Z', ...opts });

  it('je Tag ein neuer DryFire-Eintrag mit den Laser-Durchgängen', () => {
    const p = plan();
    expect(p.stats).toMatchObject({ created: 2, updated: 0 });
    expect(p.days.map(d => [d.date, d.sessionType, d.action, d.added])).toEqual([['2026-11-21', 'dryfire', 'new', 2], ['2026-11-22', 'dryfire', 'new', 1]]);
    const day = p.toWrite.find(s => s.date === '2026-11-21');
    expect(day).toMatchObject({ sessionType: 'dryfire', sensor: 'mantisx' });
    expect(day.sensorRuns.map(r => r.mantisId)).toEqual(['la:30000002', 'la:30000003']);
    expect(day.sensorRuns[1].laserShots).toHaveLength(6);
    expect(day.competitionName).toBe('Laser Academy'); // Übung / Programm = Quelle
  });

  it('Import-Name: neue MantisX-DryFire-Einträge heißen „MantisX“, bestehende behalten ihren Namen', () => {
    const mxItems = readMantisSessions(parseMantisCsv(`ID,Date,Score,Fire Type,Gun Type,Firearm,Drill Name,Shot Count
10000900,2026-11-21 16:00:00 UTC,80.0,dry practice,pistol,,Open Training,3
`).rows, [], { timeZone: TZ });
    const mx = planMantisImport(mxItems, [], { nowIso: '2026-12-01T09:00:00.000Z' }).toWrite;
    expect(mx[0].competitionName).toBe('MantisX');
    // Eintrag ohne Namen (z. B. von Hand geleert) bekommt beim Ergänzen keinen
    const cleared = { ...mx[0], competitionName: '' };
    const mx2 = readMantisSessions(parseMantisCsv(`ID,Date,Score,Fire Type,Gun Type,Firearm,Drill Name,Shot Count
10000901,2026-11-21 16:30:00 UTC,82.0,dry practice,pistol,,Open Training,2
`).rows, [], { timeZone: TZ });
    const again = planMantisImport(mx2, [cleared], { nowIso: '2026-12-01T11:00:00.000Z' });
    expect(again.toWrite[0].competitionName).toBe('');
  });

  it('Tagebuch-Karte: Name als Titel, Quelle nicht doppelt darunter', () => {
    const day = plan().toWrite.find(s => s.date === '2026-11-21');
    const card = summarizeEntry(cloneSessionToEditor(day));
    expect(card.title).toBe('Laser Academy');
    expect(card.subtitle).not.toContain('Laser Academy');
    const own = summarizeEntry(cloneSessionToEditor({ ...day, competitionName: 'Ziehen' }));
    expect(own.title).toBe('Ziehen');
    expect(own.subtitle).toContain('Laser Academy');
  });

  it('Import-Name nachtragen: nur DryFire mit importierten Durchgängen und leerem Namen', () => {
    const laser = plan().toWrite.map(s => ({ ...s, competitionName: '' }));
    const s = laser[0];
    expect(fillImportName(s)).toBe(true);
    expect(s.competitionName).toBe('Laser Academy');
    expect(s.updatedAt).toBe(laser[0].updatedAt);
    expect(fillImportName(s)).toBe(false); // schon benannt
    const mantis = { ...s, competitionName: '', sensorRuns: [{ drill: 'Open', shots: 3, mantisId: '123' }, ...s.sensorRuns] };
    expect(fillImportName(mantis)).toBe(true);
    expect(mantis.competitionName).toBe('MantisX');
    const own = { ...s, competitionName: 'Ziehen' };
    expect(fillImportName(own)).toBe(false);
    expect(own.competitionName).toBe('Ziehen');
    expect(fillImportName({ ...s, competitionName: '', sensorRuns: [{ drill: 'Hand', shots: 5 }] })).toBe(false);
    expect(fillImportName({ ...s, competitionName: '', sessionType: 'training' })).toBe(false);
  });

  it('erneuter Import: nichts zu tun; gelöschte Laser-IDs werden nicht wieder angelegt', () => {
    const first = plan().toWrite;
    expect(plan(first).stats).toMatchObject({ created: 0, updated: 0, unchanged: 2 });
    expect(plan([], { deletedIds: ['la:30000004'] }).stats).toMatchObject({ created: 1, unchanged: 1 });
  });

  it('getrennt von MantisX: Laser kommt nie in einen MantisX-Eintrag und umgekehrt', () => {
    const mxCsv = parseMantisCsv(`ID,Date,Score,Fire Type,Gun Type,Firearm,Drill Name,Shot Count
10000900,2026-11-21 16:00:00 UTC,80.0,dry practice,pistol,,Open Training,2
`);
    const mxItems = readMantisSessions(mxCsv.rows, [], { timeZone: TZ });
    const mx = planMantisImport(mxItems, [], { nowIso: '2026-12-01T09:00:00.000Z' }).toWrite;
    const laser = plan(mx);
    expect(laser.stats).toMatchObject({ created: 2, updated: 0 }); // eigener Eintrag am 21.11.
    const all = [...mx, ...laser.toWrite];
    const mx2 = readMantisSessions(parseMantisCsv(`ID,Date,Score,Fire Type,Gun Type,Firearm,Drill Name,Shot Count
10000901,2026-11-21 16:30:00 UTC,82.0,dry practice,pistol,,Open Training,2
`).rows, [], { timeZone: TZ });
    const again = planMantisImport(mx2, all, { nowIso: '2026-12-01T11:00:00.000Z' });
    expect(again.stats).toMatchObject({ created: 0, updated: 1 });
    expect(again.toWrite[0].id).toBe(mx[0].id); // in den MantisX-Eintrag, nicht in den Laser-Eintrag
  });
});

describe('Laser-Daten in Backup und Ansicht', () => {
  const stored = () => planMantisImport(items().filter(i => !i.tutorial), [], { source: 'laser', nowIso: '2026-12-01T10:00:00.000Z' })
    .toWrite.find(s => s.date === '2026-11-21');

  it('übersteht einen Backup-Export-Import-Durchlauf unverändert (inkl. Laser-Schüsse)', () => {
    const s = stored();
    const backup = JSON.parse(JSON.stringify(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [s] })));
    expect(normalizeImportedSession(backup.sessions[0])).toEqual(s);
    expect(backup.sessions[0].sensorRuns[0].laserShots[0]).toEqual({ t: '4-7', s: 10, x: 0.5, y: 0.496, d: 7 });
  });

  it('Eckdaten zeigen Laser-Punkte und Ø Ring', () => {
    const rows = Object.fromEntries(describeEntryDetails(stored()).map(r => [r.label, r.value]));
    expect(rows.Wertung).toBe('Laser Academy');
    expect(rows['Laser-Punkte']).toBe('67');
    expect(rows['Laser Ø Ring']).toBe('9,3 (7 Ringtreffer)');
    expect(rows['Durchgang 2']).toContain('21 Punkte');
  });
});

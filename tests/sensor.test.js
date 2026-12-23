import { describe, expect, it } from 'vitest';
import {
  createSensorRun, getSensorName, getSensorPrefix, isLaserEntry, describeImportExtras, describeSensorRun, filledRuns, formatSensorSeconds, getSensorKpis, hasSensor, isEmptySensorRun,
  normalizeSensorRuns, normalizeSensorScore, normalizeSensorTime, summarizeSensor
} from '../src/js/core/sensor.js';
import { describeEntryDetails, summarizeEntry } from '../src/js/core/entry.js';
import { cloneSessionToEditor, getShotsFired } from '../src/js/core/model.js';
import { computeStatistics } from '../src/js/core/stats.js';

// Abend vom 11.11.: drei Durchgänge aus der MantisX-App
const RUNS = [
  { drill: 'Holster-Ziehen-Analyse', shots: 5, time: '3,01', timeKind: 'draw' },
  { drill: 'Open Training', shots: 11, score: '85,3', time: '56,3', timeKind: 'duration' },
  { drill: 'Nur Schießhand', shots: 10, score: 83.5 }
];
const dryfire = (overrides = {}) => cloneSessionToEditor({
  sessionType: 'dryfire', date: '2026-11-11', weaponName: 'Muster P1', location: 'Zuhause',
  sensor: 'mantisx', sensorRuns: RUNS, ...overrides
});

describe('DryFire: Eingaben', () => {
  it('Score 0–100 mit 1 Nachkommastelle, Zeit > 0 mit 2', () => {
    expect(normalizeSensorScore('85,34')).toBe(85.3);
    expect(normalizeSensorScore('0')).toBe(0);
    expect(normalizeSensorScore('100,1')).toBe('');
    expect(normalizeSensorScore('abc')).toBe('');
    expect(normalizeSensorTime('3,014')).toBe(3.01);
    expect(normalizeSensorTime('0')).toBe('');
    expect(normalizeSensorTime('-2')).toBe('');
  });

  it('Durchgang: Standardwerte, unbekannte Zeit-Art -> Dauer, leer erkennbar', () => {
    expect(createSensorRun()).toEqual({ drill: '', shots: '', score: '', time: '', timeKind: 'duration' });
    expect(createSensorRun({ timeKind: 'xyz', shots: '2.5' })).toMatchObject({ timeKind: 'duration', shots: '' });
    expect(isEmptySensorRun(createSensorRun({ drill: '  ' }))).toBe(true);
    expect(isEmptySensorRun(createSensorRun({ score: 80 }))).toBe(false);
    expect(normalizeSensorRuns([null, 'x', {}])).toHaveLength(1);
    expect(normalizeSensorRuns(Array.from({ length: 40 }, () => ({})))).toHaveLength(30);
  });
});

describe('DryFire: Datenmodell', () => {
  it('Sensor-Daten nur bei DryFire und Training, Durchgänge nur mit Sensor', () => {
    const st = dryfire();
    expect(st.sensor).toBe('mantisx');
    expect(st.sensorRuns).toHaveLength(3);
    expect(hasSensor(st)).toBe(true);
    const training = cloneSessionToEditor({ ...st, sessionType: 'training' });
    expect(training.sensorRuns).toHaveLength(3);
    expect(hasSensor(training)).toBe(true);
    expect(hasSensor(cloneSessionToEditor({ ...st, sessionType: 'training', withFormat: false }))).toBe(true);
    for (const sessionType of ['competition', 'course', 'ceremony']) {
      expect(cloneSessionToEditor({ ...st, sessionType })).toMatchObject({ sensor: '', sensorRuns: [] });
    }
    expect(cloneSessionToEditor({ ...st, sensor: '' }).sensorRuns).toEqual([]);
    expect(cloneSessionToEditor({ ...st, sensor: 'unbekannt' }).sensor).toBe('');
  });

  it('liest Einträge mit den alten Feldnamen dryfireSensor/dryfireRuns', () => {
    const old = cloneSessionToEditor({ sessionType: 'dryfire', dryfireSensor: 'mantisx', dryfireRuns: RUNS });
    expect(old.sensor).toBe('mantisx');
    expect(old.sensorRuns).toHaveLength(3);
    expect(old).not.toHaveProperty('dryfireRuns');
  });

  it('Trockenschüsse zählen nicht als abgegebene Schuss', () => {
    const st = dryfire();
    expect(getShotsFired(st, computeStatistics(st).totalShots)).toBe(0);
  });
});

describe('DryFire: Summen', () => {
  it('Schuss gesamt, Ø Score nach Schusszahl gewichtet, beste Ziehzeit, Dauer', () => {
    const d = summarizeSensor(dryfire());
    expect(d.shots).toBe(26);
    expect(d.avgScore).toBeCloseTo((11 * 85.3 + 10 * 83.5) / 21, 6);
    expect(d.bestDraw).toBe(3.01);
    expect(d.bestSplit).toBeNull();
    expect(d.duration).toBe(56.3);
    expect(getSensorKpis(d)).toEqual([
      { value: '84,4', label: 'Ø Score' }, { value: '26', label: 'Schuss' },
      { value: '3,01 s', label: 'Beste Ziehzeit' }, { value: '3', label: 'Durchgänge' }
    ]);
  });

  it('ohne Schusszahl bei einem Score: einfacher Mittelwert; leere Durchgänge zählen nicht', () => {
    const d = summarizeSensor(dryfire({ sensorRuns: [{ score: 80 }, { score: 90, shots: 30 }, {}] }));
    expect(d.runs).toHaveLength(2);
    expect(d.avgScore).toBe(85);
  });

  it('Zeit-Kennzahl: Ziehzeit, sonst Split, sonst Dauer; ohne Werte „–“', () => {
    const kpi = (runs) => getSensorKpis(summarizeSensor(dryfire({ sensorRuns: runs })))[2];
    expect(kpi([{ time: 0.31, timeKind: 'split' }, { time: 0.28, timeKind: 'split' }])).toEqual({ value: '0,28 s', label: 'Bester Split' });
    expect(kpi([{ time: 60, timeKind: 'duration' }, { time: 360, timeKind: 'duration' }])).toEqual({ value: '420 s', label: 'Dauer' });
    expect(getSensorKpis(summarizeSensor(dryfire({ sensorRuns: [] })))).toEqual([
      { value: '–', label: 'Ø Score' }, { value: '–', label: 'Schuss' }, { value: '–', label: 'Zeit' }, { value: '0', label: 'Durchgänge' }
    ]);
    expect(formatSensorSeconds(56.3)).toBe('56,3 s');
  });

  it('ohne Sensor-Wertung keine Summen', () => {
    expect(summarizeSensor(dryfire({ sensor: '' })).runs).toEqual([]);
  });
});

describe('DryFire: Tagebuch', () => {
  it('Karte: Ø Score als Hauptwert, Schuss als Zweitwert, MantisX bei den Angaben', () => {
    expect(summarizeEntry(dryfire({ competitionName: 'Abendtraining' }))).toMatchObject({
      type: 'DryFire', primary: 'Ø 84,4', secondary: '26 Schuss', title: 'Abendtraining', subtitle: 'Muster P1 · MantisX · Zuhause'
    });
    // ohne Sensor wie bisher
    expect(summarizeEntry(dryfire({ sensor: '' }))).toMatchObject({ primary: '', secondary: '', subtitle: 'Zuhause' });
  });

  it('Ansicht: Kennzahlen und Durchgänge', () => {
    expect(describeEntryDetails(dryfire()).map(r => [r.label, r.value])).toEqual([
      ['Datum', '11.11.2026'], ['Art', 'DryFire'], ['Waffe', 'Muster P1'], ['Wertung', 'MantisX'], ['Schießstand', 'Zuhause'],
      ['Ø Score', '84,4'], ['Schuss', '26 (trocken)'], ['Beste Ziehzeit', '3,01 s'], ['Dauer', '56,3 s'],
      ['Durchgang 1', 'Holster-Ziehen-Analyse: 5 Schuss · 3,01 s Ziehzeit'],
      ['Durchgang 2', 'Open Training: 11 Schuss · Score 85,3 · 56,3 s Dauer'],
      ['Durchgang 3', 'Nur Schießhand: 10 Schuss · Score 83,5']
    ]);
    expect(describeSensorRun(createSensorRun({}))).toBe('Durchgang');
  });
});

describe('Training mit MantisX (scharf)', () => {
  const training = (overrides = {}) => {
    const st = cloneSessionToEditor({
      date: '2026-10-30', weaponName: 'Muster P1', distance: '15m', location: 'SV Nord', roundsCount: 1, shotsPerRound: 5,
      sensor: 'mantisx', sensorRuns: [{ drill: 'Open Training', shots: 24, score: '89,9', time: 420, timeKind: 'duration' }], ...overrides
    });
    st.rounds[0] = ['10', '9', '9', '8', '10'];
    return st;
  };

  it('Karte: Treffer bleiben das Ergebnis, MantisX mit Ø Score bei den Angaben', () => {
    expect(summarizeEntry(training())).toMatchObject({
      type: 'Training', primary: '46 / 50', secondary: 'Ø 9,2', title: 'Ringe 0–10 · 15m', subtitle: 'Muster P1 · MantisX Ø 89,9 · SV Nord'
    });
  });

  it('Ansicht: Trefferzeilen, danach die MantisX-Zeilen', () => {
    const rows = describeEntryDetails(training()).map(r => [r.label, r.value]);
    expect(rows.slice(-4)).toEqual([
      ['MantisX Ø Score', '89,9'], ['MantisX Schuss', '24'], ['MantisX Dauer', '420 s'],
      ['Durchgang 1', 'Open Training: 24 Schuss · Score 89,9 · 420 s Dauer']
    ]);
    expect(rows.map(r => r[0])).toContain('Ergebnis');
  });

  it('MantisX-Schüsse ändern die abgegebenen Schuss nicht', () => {
    const st = training();
    expect(getShotsFired(st, computeStatistics(st).totalShots)).toBe(5);
  });
});

describe('Eingetragene Durchgänge und Import-Zusatzwerte', () => {
  it('filledRuns: leere entfallen, Reihenfolge und Objekte bleiben (auch ungeprüfte Angaben)', () => {
    const a = { drill: 'A' };
    const b = createSensorRun({ shots: 0 });
    expect(filledRuns([createSensorRun(), a, null, { drill: ' ', shots: 'x', score: 200, time: 0 }, b])).toEqual([a, b]);
    expect(filledRuns([a])[0]).toBe(a);
    expect(filledRuns(undefined)).toEqual([]);
  });

  it('describeImportExtras: ohne Import leer, MantisX mit Ziehzeit und Fehlerbildern, Laser Academy mit Punkten', () => {
    expect(describeImportExtras(createSensorRun({ drill: 'Hand', shots: 5 }))).toBe('');
    expect(describeImportExtras(createSensorRun({ mantisId: '5' }))).toBe('MantisX-Import');
    expect(describeImportExtras(createSensorRun({ mantisId: '5', avgTime: 3.23, problems: { HEELING: 1, 'PUSHING FORWARD': 2 } })))
      .toBe('MantisX-Import · Ø Ziehzeit 3,23 s · Nach vorn drücken 67 % · Handballen drückt 33 %');
    expect(describeImportExtras(createSensorRun({
      mantisId: 'la:7', laser: { targets: ['4-7'], dist: 3 },
      laserShots: [{ t: '4-7', s: 9, x: 0.5, y: 0.5 }, { t: '', s: 1, x: 0.1, y: 0.1 }, { t: '', s: 0, x: 0.9, y: 0.9 }, { t: '', s: 0 }]
    }))).toBe('Laser-Academy-Import · 10 Punkte · 1 Ringtreffer, Ø 9,0 · 1× Formen/Zahlen · 1× daneben · 1× nicht erkannt · 3 m');
  });
});

describe('Programm eines Eintrags', () => {
  const entry = (...sensorRuns) => ({ sensor: 'mantisx', sensorRuns });
  const laser = { drill: 'Bullseye', mantisId: 'la:1' };
  const mantis = { drill: 'Open Training', mantisId: '5' };

  it('Laser Academy nur, wenn alle eingetragenen Durchgänge daher stammen; vermischt, leer oder ohne Sensor nicht', () => {
    expect(isLaserEntry(entry(laser, createSensorRun()))).toBe(true);
    expect(isLaserEntry(entry(laser, mantis))).toBe(false);
    expect(isLaserEntry(entry())).toBe(false);
    expect(isLaserEntry({ sensor: '', sensorRuns: [laser] })).toBe(false);
    expect(isLaserEntry(null)).toBe(false);
  });

  it('Name und Wortteil', () => {
    expect([getSensorName(entry(laser)), getSensorPrefix(entry(laser))]).toEqual(['Laser Academy', 'Laser-Academy']);
    expect([getSensorName(entry(mantis)), getSensorPrefix(entry(mantis))]).toEqual(['MantisX', 'MantisX']);
    expect([getSensorName(null), getSensorPrefix(null)]).toEqual(['', 'MantisX']);
  });

  it('erste Kennzahl: Laser ohne Ringtreffer „– Ø Ring“, MantisX ohne Score „– Ø Score“', () => {
    const first = (st) => getSensorKpis(summarizeSensor(st))[0];
    const shot = (t, s) => ({ t, s, x: 0.5, y: 0.5 });
    expect(first(entry({ ...laser, laserShots: [{ t: '', s: 0 }] }))).toEqual({ value: '–', label: 'Ø Ring' });
    expect(first(entry(laser))).toEqual({ value: '–', label: 'Ø Ring' });
    expect(first(entry({ ...laser, laser: { targets: ['4-7'] }, laserShots: [shot('4-7', 9)] })).label).toBe('Ø Ring');
    expect(first(entry(mantis))).toEqual({ value: '–', label: 'Ø Score' });
    expect(first(entry(laser, { ...mantis, score: 80, shots: 5 }))).toEqual({ value: '80,0', label: 'Ø Score' });
  });
});

import { describe, expect, it } from 'vitest';
import {
  createDryfireRun, describeDryfireRun, formatDryfireSeconds, getDryfireKpis, hasDryfireSensor, isEmptyDryfireRun,
  normalizeDryfireRuns, normalizeDryfireScore, normalizeDryfireTime, summarizeDryfire
} from '../src/js/core/dryfire.js';
import { describeEntryDetails, summarizeEntry } from '../src/js/core/entry.js';
import { cloneSessionToEditor, getShotsFired } from '../src/js/core/model.js';
import { computeStatistics } from '../src/js/core/stats.js';

// Abend vom 28.10.: drei Durchgänge aus der MantisX-App
const RUNS = [
  { drill: 'Holster-Ziehen-Analyse', shots: 5, time: '3,01', timeKind: 'draw' },
  { drill: 'Open Training', shots: 11, score: '85,3', time: '56,3', timeKind: 'duration' },
  { drill: 'Nur Schießhand', shots: 10, score: 83.5 }
];
const dryfire = (overrides = {}) => cloneSessionToEditor({
  sessionType: 'dryfire', date: '2026-10-28', weaponName: 'Titan 700', location: 'Zuhause',
  dryfireSensor: 'mantisx', dryfireRuns: RUNS, ...overrides
});

describe('DryFire: Eingaben', () => {
  it('Score 0–100 mit 1 Nachkommastelle, Zeit > 0 mit 2', () => {
    expect(normalizeDryfireScore('85,34')).toBe(85.3);
    expect(normalizeDryfireScore('0')).toBe(0);
    expect(normalizeDryfireScore('100,1')).toBe('');
    expect(normalizeDryfireScore('abc')).toBe('');
    expect(normalizeDryfireTime('3,014')).toBe(3.01);
    expect(normalizeDryfireTime('0')).toBe('');
    expect(normalizeDryfireTime('-2')).toBe('');
  });

  it('Durchgang: Standardwerte, unbekannte Zeit-Art -> Dauer, leer erkennbar', () => {
    expect(createDryfireRun()).toEqual({ drill: '', shots: '', score: '', time: '', timeKind: 'duration' });
    expect(createDryfireRun({ timeKind: 'xyz', shots: '2.5' })).toMatchObject({ timeKind: 'duration', shots: '' });
    expect(isEmptyDryfireRun(createDryfireRun({ drill: '  ' }))).toBe(true);
    expect(isEmptyDryfireRun(createDryfireRun({ score: 80 }))).toBe(false);
    expect(normalizeDryfireRuns([null, 'x', {}])).toHaveLength(1);
    expect(normalizeDryfireRuns(Array.from({ length: 40 }, () => ({})))).toHaveLength(30);
  });
});

describe('DryFire: Datenmodell', () => {
  it('Sensor-Wertung und Durchgänge nur bei DryFire, Durchgänge nur mit Sensor', () => {
    const st = dryfire();
    expect(st.dryfireSensor).toBe('mantisx');
    expect(st.dryfireRuns).toHaveLength(3);
    expect(hasDryfireSensor(st)).toBe(true);
    expect(cloneSessionToEditor({ ...st, sessionType: 'training' })).toMatchObject({ dryfireSensor: '', dryfireRuns: [] });
    expect(cloneSessionToEditor({ ...st, dryfireSensor: '' }).dryfireRuns).toEqual([]);
    expect(cloneSessionToEditor({ ...st, dryfireSensor: 'unbekannt' }).dryfireSensor).toBe('');
  });

  it('Trockenschüsse zählen nicht als abgegebene Schuss', () => {
    const st = dryfire();
    expect(getShotsFired(st, computeStatistics(st).totalShots)).toBe(0);
  });
});

describe('DryFire: Summen', () => {
  it('Schuss gesamt, Ø Score nach Schusszahl gewichtet, beste Ziehzeit, Dauer', () => {
    const d = summarizeDryfire(dryfire());
    expect(d.shots).toBe(26);
    expect(d.avgScore).toBeCloseTo((11 * 85.3 + 10 * 83.5) / 21, 6);
    expect(d.bestDraw).toBe(3.01);
    expect(d.bestSplit).toBeNull();
    expect(d.duration).toBe(56.3);
    expect(getDryfireKpis(d)).toEqual([
      { value: '84,4', label: 'Ø Score' }, { value: '26', label: 'Schuss' },
      { value: '3,01 s', label: 'Beste Ziehzeit' }, { value: '3', label: 'Durchgänge' }
    ]);
  });

  it('ohne Schusszahl bei einem Score: einfacher Mittelwert; leere Durchgänge zählen nicht', () => {
    const d = summarizeDryfire(dryfire({ dryfireRuns: [{ score: 80 }, { score: 90, shots: 30 }, {}] }));
    expect(d.runs).toHaveLength(2);
    expect(d.avgScore).toBe(85);
  });

  it('Zeit-Kennzahl: Ziehzeit, sonst Split, sonst Dauer; ohne Werte „–“', () => {
    const kpi = (runs) => getDryfireKpis(summarizeDryfire(dryfire({ dryfireRuns: runs })))[2];
    expect(kpi([{ time: 0.31, timeKind: 'split' }, { time: 0.28, timeKind: 'split' }])).toEqual({ value: '0,28 s', label: 'Bester Split' });
    expect(kpi([{ time: 60, timeKind: 'duration' }, { time: 360, timeKind: 'duration' }])).toEqual({ value: '420 s', label: 'Dauer' });
    expect(getDryfireKpis(summarizeDryfire(dryfire({ dryfireRuns: [] })))).toEqual([
      { value: '–', label: 'Ø Score' }, { value: '–', label: 'Schuss' }, { value: '–', label: 'Zeit' }, { value: '0', label: 'Durchgänge' }
    ]);
    expect(formatDryfireSeconds(56.3)).toBe('56,3 s');
  });

  it('ohne Sensor-Wertung keine Summen', () => {
    expect(summarizeDryfire(dryfire({ dryfireSensor: '' })).runs).toEqual([]);
  });
});

describe('DryFire: Tagebuch', () => {
  it('Karte: Ø Score als Hauptwert, Schuss als Zweitwert, MantisX bei den Angaben', () => {
    expect(summarizeEntry(dryfire({ competitionName: 'Abendtraining' }))).toMatchObject({
      type: 'DryFire', primary: 'Ø 84,4', secondary: '26 Schuss', title: 'Abendtraining', subtitle: 'Titan 700 · MantisX · Zuhause'
    });
    // ohne Sensor wie bisher
    expect(summarizeEntry(dryfire({ dryfireSensor: '' }))).toMatchObject({ primary: '', secondary: '', subtitle: 'Zuhause' });
  });

  it('Ansicht: Kennzahlen und Durchgänge', () => {
    expect(describeEntryDetails(dryfire()).map(r => [r.label, r.value])).toEqual([
      ['Datum', '28.10.2026'], ['Art', 'DryFire'], ['Waffe', 'Titan 700'], ['Wertung', 'MantisX'], ['Schießstand', 'Zuhause'],
      ['Ø Score', '84,4'], ['Schuss', '26 (trocken)'], ['Beste Ziehzeit', '3,01 s'], ['Dauer', '56,3 s'],
      ['Durchgang 1', 'Holster-Ziehen-Analyse: 5 Schuss · 3,01 s Ziehzeit'],
      ['Durchgang 2', 'Open Training: 11 Schuss · Score 85,3 · 56,3 s Dauer'],
      ['Durchgang 3', 'Nur Schießhand: 10 Schuss · Score 83,5']
    ]);
    expect(describeDryfireRun(createDryfireRun({}))).toBe('Durchgang');
  });
});

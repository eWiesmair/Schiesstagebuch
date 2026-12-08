import { describe, expect, it } from 'vitest';
import { buildCsv } from '../src/js/core/backup.js';
import { formatAwardResult } from '../src/js/core/competition.js';
import { IPSC_TILE_STYLES } from '../src/js/core/constants.js';
import { describeEntryDetails, summarizeEntry } from '../src/js/core/entry.js';
import {
  applyProfileToState, DEFAULT_SCORING_PROFILES, describeProfile, findProfileForState, sanitizeScoringProfile, sanitizeScoringProfileList
} from '../src/js/core/masterdata.js';
import { cloneSessionToEditor, getTargetPlan } from '../src/js/core/model.js';
import {
  describeFormatLong, describeScoring, getScoreUnit, getTileStyle, isRingsCountedAsRings
} from '../src/js/core/scoring.js';
import { computeStatistics, getDisplayRow, getShotValueForMode } from '../src/js/core/stats.js';

const profiles = sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES);

// 2 Runden × 5 Fallscheiben: 4 + 2 Treffer, 3 Fehler, 1 Scheibe offen
function platesEntry(overrides = {}) {
  const st = cloneSessionToEditor({
    date: '2026-12-08', weaponName: 'CZ Shadow 2', distance: '10m', scoringMode: 'plates', targetType: 'plate',
    roundsCount: 2, shotsPerRound: 5, ...overrides
  });
  st.rounds = [['S', 'S', 'M', 'S', 'S'], ['S', 'M', 'S', 'M', '']];
  return st;
}

describe('Fallscheiben – Wertung', () => {
  it('Treffer = 1, Fehler = 0, sonst nichts', () => {
    expect(getShotValueForMode('S', 'plates')).toBe(1);
    expect(getShotValueForMode('M', 'plates')).toBe(0);
    ['A', 'X', '10', '1', ''].forEach(t => expect(getShotValueForMode(t, 'plates')).toBeNull());
  });

  it('zählt Treffer, Fehler und Trefferquote ohne Strafe', () => {
    const st = computeStatistics(platesEntry());
    expect(st).toMatchObject({ totalScore: 6, maxTotal: 10, maxPerShot: 1, totalShots: 9, misses: 3, penalties: 0, xCount: 0, hitFactor: null });
    expect(st.performancePct).toBeCloseTo(6 / 9 * 100);
    expect(st.roundStats.map(r => r.sum)).toEqual([4, 2]);
  });

  it('Kacheln wie IPSC-Stahl (S/M), andere Werte ungültig', () => {
    expect(getTileStyle('S', 'plates')).toBe(IPSC_TILE_STYLES.S);
    expect(getTileStyle('M', 'plates')).toBe(IPSC_TILE_STYLES.M);
    expect(getTileStyle('A', 'plates')).toBeNull();
    expect(getTileStyle('10', 'plates')).toBeNull();
  });

  it('Einheit „Treffer“, Ablauf in Runden × Fallscheiben, kein Höchstwert', () => {
    const st = platesEntry();
    expect(getScoreUnit(st)).toMatchObject({ long: 'Treffer', canvasTotal: 'GESAMTTREFFER' });
    expect(isRingsCountedAsRings(st)).toBe(false);
    expect(describeScoring(st)).toBe('Fallscheiben');
    expect(describeFormatLong(st)).toBe('2 Runden × 5 Fallscheiben');
    expect(describeFormatLong({ ...st, roundsCount: 1, shotsPerRound: 1 })).toBe('1 Runde × 1 Fallscheibe');
    expect(getTargetPlan(st).map(r => r.kind)).toEqual(['round', 'round']);
  });

  it('sortiert Treffer vor Fehler nur auf Wunsch', () => {
    expect(getDisplayRow(['M', 'S', '', 'S'], { sortRoundHitsDesc: true, scoringMode: 'plates' })).toEqual(['S', 'S', 'M', '']);
    expect(getDisplayRow(['M', 'S'], { sortRoundHitsDesc: false, scoringMode: 'plates' })).toEqual(['M', 'S']);
  });
});

describe('Fallscheiben – Datenmodell & Wertungsmodus', () => {
  it('bleibt beim Normalisieren erhalten (Icon Fallscheibe, ohne X, mit Distanz)', () => {
    const ed = cloneSessionToEditor({ scoringMode: 'plates', distance: '10m' });
    expect(ed).toMatchObject({ scoringMode: 'plates', targetType: 'plate', targetFace: '', showXCount: false, distance: '10m', roundsCount: 10, shotsPerRound: 5 });
    expect(cloneSessionToEditor({ scoringMode: 'unbekannt' }).scoringMode).toBe('rings');
  });

  it('Standard-Wertungsmodus „Fallscheiben“ und Profil-Bereinigung', () => {
    const p = profiles.find(x => x.mode === 'plates');
    expect(p).toMatchObject({ name: 'Fallscheiben', targetType: 'plate', showXCount: false });
    expect(sanitizeScoringProfile({ name: 'F', mode: 'plates' })).toMatchObject({ mode: 'plates', targetType: 'plate', targetFace: '', showXCount: false });
    expect(describeProfile(p)).toBe('Fallscheiben (Treffer/Fehler) • Fallscheibe');
    expect(findProfileForState(profiles, { scoringMode: 'plates', targetType: 'plate' }).id).toBe(p.id);
  });

  it('Wechsel Ringe → Fallscheiben leert Treffer und Ablauf', () => {
    const st = cloneSessionToEditor({ roundsCount: 4, shotsPerRound: 3 });
    st.rounds[0] = ['10', '9', 'X'];
    applyProfileToState(st, profiles.find(x => x.mode === 'plates'));
    expect(st).toMatchObject({ scoringMode: 'plates', targetType: 'plate', roundsCount: 10, shotsPerRound: 5 });
    expect(st.rounds.flat().every(t => t === '')).toBe(true);
  });
});

describe('Fallscheiben – Anzeige & Export', () => {
  it('Tagebuch-Karte: Treffer / Scheiben und Trefferquote', () => {
    const s = summarizeEntry(platesEntry(), profiles);
    expect(s).toMatchObject({ primary: '6 / 10', secondary: '67 %', title: 'CZ Shadow 2' });
    expect(s.subtitle).toBe('10m · Fallscheiben');
  });

  it('Eintrag-Ansicht: Ergebnis, Fehler, Trefferquote', () => {
    const map = Object.fromEntries(describeEntryDetails(platesEntry(), profiles).map(r => [r.label, r.value]));
    expect(map).toMatchObject({
      Ablauf: '2 Runden × 5 Fallscheiben', Wertung: 'Fallscheiben', Ergebnis: '6 / 10 Treffer', Fehler: '3', Trefferquote: '67 %', Distanz: '10m'
    });
    expect(map.Innenzehner).toBeUndefined();
  });

  it('Siegerehrung: Gesamtergebnis in Treffern', () => {
    expect(formatAwardResult(cloneSessionToEditor({ sessionType: 'ceremony', scoringMode: 'plates', awardResult: '48', awardMax: '50' })))
      .toBe('48 / 50 Treffer');
  });

  it('CSV: Modus „plates“, ohne Höchstwert', () => {
    const lines = buildCsv([platesEntry()]).replace('﻿', '').split('\r\n');
    const header = lines[0].split(';');
    const row = lines[1].split(';');
    const col = (name) => row[header.indexOf(name)];
    expect(col('Modus')).toBe('plates');
    expect(col('Gesamt')).toBe('6');
    expect(col('Maximum')).toBe('10');
    expect(col('Hoechstwert')).toBe('');
    expect(col('R01')).toBe('4 (S,S,M,S,S)');
  });
});

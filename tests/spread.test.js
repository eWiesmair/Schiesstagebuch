// Wertungsart „Streuung“ (Nutzer 2027-01-02): Rasterscheibe im Tagebuch, Streukreis je Runde statt Punkten. Erfundene Testdaten.
import { describe, expect, it } from 'vitest';
import { describeSpreadBox } from '../src/js/core/canvas/spread.js';
import { hasShotPlotImage } from '../src/js/core/canvas/plot.js';
import { getAwardColumns, getSummaryColumns } from '../src/js/core/canvas/summary.js';
import { profileFitsCard } from '../src/js/core/cards.js';
import { formatAwardResult } from '../src/js/core/competition.js';
import { groupByDiscipline } from '../src/js/core/disciplines.js';
import { describeEntryDetails, summarizeEntry } from '../src/js/core/entry.js';
import { planMasterRemoval } from '../src/js/core/masterRemoval.js';
import { cloneSessionToEditor, createNewEditorState } from '../src/js/core/model.js';
import { addMiss, addShot, chooseToken, createPlotEdit, describePlotEdit, describeSelected, getBorderStatus, plotEditResult, setCaliber } from '../src/js/core/plotEdit.js';
import {
  applyProfileToState, applyTargetToState, DEFAULT_SCORING_PROFILES, describeProfile, findProfileForState, getProfileTarget, ringMaxForProfile,
  sanitizeScoringProfile, sanitizeScoringProfileList
} from '../src/js/core/profiles.js';
import { insertRound, removeRound } from '../src/js/core/rounds.js';
import { describeFormatLong, describeScoring, getKeypadTokens, getScoreUnit, getTileStyle, tokenForKey } from '../src/js/core/scoring.js';
import { getSessionSummary, toStoredSession } from '../src/js/core/session.js';
import { getGroupAngles, computeGroupStats, getPlotFace } from '../src/js/core/shotPlot.js';
import { parseShotLink, prepareStateForLink } from '../src/js/core/shotLink.js';
import { describeRoundSpread, formatAvgSpread, formatSpread, formatSpreadMoa } from '../src/js/core/spread.js';
import { computeStatistics, getDisplayRow, getShotValueForMode } from '../src/js/core/stats.js';
import { defaultTargets, GRID_TARGET_TEMPLATES, sanitizeTarget } from '../src/js/core/targets.js';

const GRID = sanitizeTarget(GRID_TARGET_TEMPLATES[0]);
const OTHER = sanitizeTarget({ kind: 'grid', id: 'tg_own', name: 'Eigenes Raster', halfMm: 50, stepMm: 5 });
const targets = [...defaultTargets(), GRID, OTHER];
const profiles = sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES);
const GROUP = profiles.find(p => p.mode === 'group');

// 3 Runden × 3 Schuss auf 100 m: Streukreis 20 mm, 10 mm (mit Fehlschuss) und eine Runde mit einem Treffer
const PLOTS = [
  { r: 0, s: 0, x: 0, y: 0 }, { r: 0, s: 1, x: 20, y: 0 }, { r: 0, s: 2, x: 10, y: 5 },
  { r: 1, s: 0, x: 0, y: 10 }, { r: 1, s: 1, x: 10, y: 10 },
  { r: 2, s: 0, x: 5, y: 5 }
];
const META = { id: 'g1', createdAt: '2026-12-08T10:00:00.000Z', updatedAt: '2026-12-08T10:00:00.000Z' };
const entry = (overrides = {}) => cloneSessionToEditor({
  date: '2026-12-08', weaponName: 'Demo-Büchse', distance: '100m', scoringMode: 'group', targetType: 'target', target: GRID,
  roundsCount: 3, shotsPerRound: 3, rounds: [['T', 'T', 'T'], ['T', 'T', '0'], ['T', '', '']], shotPlots: PLOTS, ...overrides
});

describe('Streuung – Eintrag', () => {
  it('Treffer gibt es nur mit Lage: T mit, Fehlschuss 0 ohne, anderes fällt weg', () => {
    expect(entry().rounds).toEqual([['T', 'T', 'T'], ['T', 'T', '0'], ['T', '', '']]);
    expect(entry({ rounds: [['10', 'X', '9'], ['T', 'T', 'M'], ['T', 'T', 'T']] }).rounds).toEqual([['T', 'T', 'T'], ['T', 'T', ''], ['T', '', '']]);
    expect(entry({ shotPlots: [] }).rounds).toEqual([['', '', ''], ['', '', '0'], ['', '', '']]);
  });

  it('immer mit Rasterscheibe: fehlt sie oder ist es eine Ringscheibe, gilt die Vorlage', () => {
    expect(entry().target).toEqual(GRID);
    expect(entry({ target: null }).target).toEqual(GRID);
    expect(entry({ target: defaultTargets()[0] }).target).toEqual(GRID);
    expect(entry({ target: OTHER }).target.id).toBe('tg_own');
    expect(getPlotFace(entry())).toMatchObject({ kind: 'grid', step: 10 });
    expect(entry()).toMatchObject({ targetFace: 'grid', innerScoring: '' });
  });

  it('keine Punkte, kein Tastenfeld, Reihenfolge wie geschossen', () => {
    const st = entry();
    expect(getKeypadTokens(st)).toEqual([]);
    ['5', 'X', 'T', '0'].forEach(key => expect(tokenForKey(key, st)).toBeNull());
    expect(getShotValueForMode('T', 'group')).toBeNull();
    expect(getDisplayRow(['0', 'T', '', 'T'], { sortRoundHitsDesc: true, scoringMode: 'group' })).toEqual(['0', 'T', '', 'T']);
    expect(getTileStyle('T', 'group')).toBeTruthy();
    expect(getTileStyle('0', 'group')).not.toEqual(getTileStyle('T', 'group'));
    expect(getTileStyle('10', 'group')).toBeNull();
    expect(describeScoring(st)).toBe('Streuung');
    expect(describeFormatLong(st)).toBe('3 Runden × 3 Schuss');
    expect(getScoreUnit(st).long).toBe('mm');
  });

  it('Runde löschen und wiederherstellen nimmt die Lage mit', () => {
    const st = entry();
    const change = removeRound(st, 0);
    const less = cloneSessionToEditor({ ...st, ...change.fields });
    expect(less.rounds).toEqual([['T', 'T', '0'], ['T', '', '']]);
    expect(computeStatistics(less).avgSpread).toBe(10);
    const back = cloneSessionToEditor({ ...less, ...insertRound(less, change.removed) });
    expect(back.rounds).toEqual(st.rounds);
    expect(computeStatistics(back).avgSpread).toBe(15);
  });
});

describe('Streuung – Kennzahlen', () => {
  it('Streukreis je Runde ab 2 Treffern, Ø und beste Runde; Fehlschuss zählt als Schuss, nicht im Streukreis', () => {
    const st = computeStatistics(entry());
    expect(st).toMatchObject({ avgSpread: 15, bestSpread: 10, misses: 1, totalShots: 7, totalScore: 0, maxTotal: 0, performancePct: 0, hitFactor: null });
    expect(st.roundStats.map(r => r.spread)).toEqual([20, 10, null]);
    expect(st.roundStats.map(r => r.count)).toEqual([3, 3, 1]);
    expect(st.roundStats.map(r => r.isAboveAvg)).toEqual([false, true, false]); // kleiner ist besser
    Object.values(st).filter(v => typeof v === 'number').forEach(v => expect(Number.isFinite(v)).toBe(true));
  });

  it('ohne Streukreis null statt 0', () => {
    expect(computeStatistics(entry({ rounds: [], shotPlots: [] }))).toMatchObject({ avgSpread: null, bestSpread: null, totalShots: 0 });
    expect(computeStatistics(entry({ rounds: [], shotPlots: [] })).roundStats.some(r => r.isAboveAvg)).toBe(false);
  });

  it('gespeicherte Kennzahlen: Streukreis nur bei Streuung, sonst bleibt die Form wie bisher', () => {
    expect(getSessionSummary(toStoredSession(entry(), META))).toMatchObject({ avgSpread: 15, bestSpread: 10, totalScore: 0 });
    expect(Object.keys(toStoredSession(createNewEditorState({}), META).summary)).not.toContain('avgSpread');
  });

  it('Texte: mm zuerst, MOA mit lesbarer Distanz', () => {
    expect(formatSpread(17.4)).toBe('17 mm');
    expect(formatSpread(null)).toBe('–');
    expect(formatSpreadMoa(entry(), 15)).toBe('0,5 MOA');
    expect(formatSpreadMoa(entry({ distance: '' }), 15)).toBe('');
    expect(formatAvgSpread({ avgSpread: null })).toBe('');
    const [a, b, c] = computeStatistics(entry()).roundStats.map(r => describeRoundSpread(entry(), r));
    expect(a).toEqual({ value: '20 mm', note: '0,7 MOA', misses: '' });
    expect(b).toEqual({ value: '10 mm', note: '0,3 MOA', misses: '1 Fehlschuss' });
    expect(c).toEqual({ value: '–', note: 'ab 2 Treffern', misses: '' });
  });

  it('Tagebuch, Eckdaten und Grafik', () => {
    const st = entry();
    expect(summarizeEntry(toStoredSession(st, META), profiles)).toMatchObject({ primary: 'Ø 15 mm', secondary: '0,5 MOA', title: `${GROUP.name} · 100m` });
    const rows = Object.fromEntries(describeEntryDetails(st, profiles).map(d => [d.label, d.value]));
    expect(rows).toMatchObject({
      Wertung: GROUP.name, Ablauf: '3 Runden × 3 Schuss', 'Ø Streukreis': '15 mm · 0,5 MOA · 0,15 mrad', 'Beste Runde': '10 mm · 0,3 MOA · 0,10 mrad',
      Treffpunkt: '8 mm rechts, 5 mm hoch', 'Fehlschüsse': '1 Fehlschuss'
    });
    expect(getSummaryColumns(computeStatistics(st), st).map(c => [c.value, c.label])).toEqual([
      ['Ø 15 mm', 'STREUKREIS  •  0,5 MOA'], ['10 mm', 'BESTE RUNDE  •  0,3 MOA'], ['7', 'SCHÜSSE GESAMT']
    ]);
    const box = describeSpreadBox(computeStatistics(st), st);
    expect(box.rows.map(r => [r.label, r.value, r.note])).toEqual([
      ['RUNDE 01', '20 mm', '0,7 MOA'], ['RUNDE 02', '10 mm', '0,3 MOA · 1 Fehlschuss'], ['RUNDE 03', '–', 'ab 2 Treffern']
    ]);
    expect(new Set(box.shots.map(s => s.color)).size).toBe(3);
    expect(box.footer).toBe('✚ Treffpunkt 8 mm rechts, 5 mm hoch  ·  1 Fehlschuss');
    expect(hasShotPlotImage(st)).toBe(false); // ein Bild genügt (E7 A)
  });

  it('Siegerehrung: Streukreis in mm ohne Höchstwert', () => {
    const st = entry({ sessionType: 'ceremony', awardResult: 14.5, awardMax: 600, rounds: [], shotPlots: [] });
    expect(formatAwardResult(st)).toBe('14,5 mm');
    expect(getAwardColumns(st)[1]).toMatchObject({ value: '14,5', suffix: '', label: 'STREUKREIS IN MM' });
  });

  it('Visierkorrektur aus dem Trefferbild auch mit Rasterscheibe', () => {
    const st = entry({ weaponIcon: 'precision' });
    expect(getGroupAngles(st, computeGroupStats(st.shotPlots)).correction).toBeTruthy();
  });
});

describe('Streuung – Trefferbild-Dialog', () => {
  it('Treffer ohne Ringwert und Grenzfall, Fehlschuss, Streukreis in mm und MOA', () => {
    const edit = createPlotEdit(entry({ rounds: [], shotPlots: [] }));
    addShot(edit, { x: 0, y: 0 });
    expect(describePlotEdit(edit).stats).toBe('Runde 01: Streukreis ab 2 Treffern');
    addShot(edit, { x: 20, y: 0 });
    expect(describeSelected(edit)).toMatchObject({ text: 'Schuss 2 · 20 mm von der Mitte', options: [] });
    expect(getBorderStatus(edit, edit.shots.get('0:1'))).toBeNull();
    addMiss(edit);
    setCaliber(edit, 7.8);
    chooseToken(edit, 'T');
    const info = describePlotEdit(edit);
    expect(info.stats).toBe('Runde 01: Streukreis 20 mm (0,7 MOA) · 1 Fehlschuss · Treffpunkt 10 mm rechts');
    expect(info).toMatchObject({ openTotal: 0, slots: [null, null, 'miss'] });
    const { fields, next } = plotEditResult(edit);
    expect(fields.rounds[0]).toEqual(['T', 'T', '0']);
    expect(fields.shotPlots).toHaveLength(2);
    expect(fields.plotCaliberMm).toBe(7.8);
    expect(next).toEqual({ round: 1, shot: 0 });
  });
});

describe('Streuung – Wertungsmodus', () => {
  it('prüft die Angaben: Rasterscheibe, keine Punkte, keine Sortierung', () => {
    expect(GROUP).toMatchObject({ mode: 'group', targetId: 'tg_mrad_grid', innerScoring: '', ringMax: null, sortRoundHitsDesc: false, showXCount: false });
    expect(sanitizeScoringProfile({ name: 'R', mode: 'group', targetId: 'tg_own', sortRoundHitsDesc: true }).sortRoundHitsDesc).toBe(false);
    expect(getProfileTarget(GROUP, targets).id).toBe('tg_mrad_grid');
    expect(getProfileTarget({ ...GROUP, targetId: 'tg_precision' }, targets)).toBeNull(); // nur Rasterscheiben (E2 A)
    expect(describeProfile(GROUP, targets)).toBe('Streuung (Streukreis) • Zielscheibe • MRAD-Raster 26 × 26 cm');
    expect(describeProfile(GROUP, [])).toContain('Scheibe fehlt');
  });

  it('in den Eintrag übernehmen und wiederfinden (je Rasterscheibe ein eigener)', () => {
    const own = sanitizeScoringProfile({ id: 'sp_own', name: 'Eigenes Raster', mode: 'group', targetId: 'tg_own' });
    const list = [...profiles, own];
    const st = applyProfileToState(createNewEditorState({ distance: '100m' }), GROUP, targets);
    expect(st).toMatchObject({ scoringMode: 'group', target: { id: 'tg_mrad_grid' } });
    expect(findProfileForState(list, { ...st, scoringProfileId: '' }).id).toBe('sp_group');
    applyProfileToState(st, own, targets);
    expect(st.target.id).toBe('tg_own');
    expect(findProfileForState(list, { ...st, scoringProfileId: '' }).id).toBe('sp_own');
  });

  it('Wechsel der Scheibe behält die Treffer, Wechsel der Wertungsart nicht; Gesamtergebnis ist nicht umrechenbar', () => {
    const own = sanitizeScoringProfile({ id: 'sp_own', name: 'Eigenes Raster', mode: 'group', targetId: 'tg_own' });
    expect(applyProfileToState(entry(), own, targets).shotPlots).toHaveLength(6);
    expect(ringMaxForProfile(entry(), own, targets).lost).toBe(0);
    const rings = applyProfileToState(entry(), profiles[0], targets);
    expect(rings).toMatchObject({ scoringMode: 'rings', target: { id: 'tg_precision' }, ringMax: 10, shotPlots: [] });
    expect(rings.rounds.flat().some(Boolean)).toBe(false);
    const ceremony = createNewEditorState({ sessionType: 'ceremony', awardResult: 1124, awardMax: 1200 });
    expect(applyProfileToState(ceremony, GROUP, targets)).toMatchObject({ awardResult: '', awardMax: '' });
  });

  it('fehlt die Scheibe in den Stammdaten, behält der Eintrag seine', () => {
    expect(applyProfileToState(entry({ target: OTHER }), GROUP, []).target.id).toBe('tg_own');
  });

  it('Rasterscheibe ohne Wertungsmodus (Termin „Scheibe:“): Eintrag mit Streuung', () => {
    const st = applyTargetToState(createNewEditorState({}), GRID, { profiles: [], targets });
    expect(st).toMatchObject({ scoringMode: 'group', target: { id: 'tg_mrad_grid' } });
    expect(applyTargetToState(createNewEditorState({}), GRID, { profiles, targets }).scoringProfileId).toBe('sp_group');
  });

  it('verwendete Rasterscheibe ist gegen Löschen gesperrt wie eine Ringscheibe', () => {
    const plan = (profile) => JSON.stringify(planMasterRemoval('target', GRID.id, { scoringProfiles: [profile], sessions: [] }));
    expect(plan(GROUP)).toContain(GROUP.name);
    expect(plan({ ...GROUP, targetId: 'tg_own' })).not.toContain(GROUP.name);
  });
});

// Kommen mit dem zweiten Schritt dazu (docs/Offene-Themen.md)
describe('Streuung – noch nicht überall', () => {
  it('Analyse lässt die Einträge aus, Scheibenkarten nehmen den Wertungsmodus nicht an', () => {
    const stored = toStoredSession(entry(), META);
    expect(groupByDiscipline([stored])).toEqual([]);
    expect(groupByDiscipline([stored, toStoredSession(createNewEditorState({}), { ...META, id: 'r1' })])).toHaveLength(1);
    expect(profileFitsCard(GROUP, targets)).toBe(false);
  });

  it('Treffer-Link einer Ringscheibe landet nie in einem Eintrag mit Streuung', () => {
    const link = parseShotLink('#treffer?v=1&scheibe=praezision&t=0,0;10,10');
    const next = prepareStateForLink(entry({ rounds: [], shotPlots: [] }), link, { targets, profiles, today: '2026-12-08' });
    expect(JSON.stringify(next)).not.toContain('"scoringMode":"group"');
  });
});

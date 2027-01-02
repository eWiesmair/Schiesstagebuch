// Wertungsart „Streuung“ (Nutzer 2027-01-02): Rasterscheibe im Tagebuch, Streukreis je Runde statt Punkten. Erfundene Testdaten.
import { describe, expect, it } from 'vitest';
import { describeSpreadBox } from '../src/js/core/canvas/spread.js';
import { hasShotPlotImage } from '../src/js/core/canvas/plot.js';
import { getAwardColumns, getSummaryColumns } from '../src/js/core/canvas/summary.js';
import { createStateFromCard, matchesCardOn, profileFitsCard, resolveCard, sanitizeCard } from '../src/js/core/cards.js';
import { formatAwardResult } from '../src/js/core/competition.js';
import {
  averageSpread, centeringGain, collectPlot, compareAmmo, describeDiscipline, disciplineTrend, groupByDiscipline, seriesAverages, shortVerdict
} from '../src/js/core/disciplines.js';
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
import { acceptsLinkShots, buildPhotoInstructions, describeLinkFormat, parseShotLink, planLinkFormat, prepareStateForLink } from '../src/js/core/shotLink.js';
import { averageRadius, describeRoundSpread, formatAvgSpread, formatSpread, formatSpreadMoa, measureRounds } from '../src/js/core/spread.js';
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

describe('Streuung – Analyse (E5 A)', () => {
  // Runde mit n Treffern im Kreis mit Radius r um (x, y)
  const circle = (round, n, r, { x = 0, y = 0 } = {}) => Array.from({ length: n }, (_, s) => (
    { r: round, s, x: x + r * Math.cos((2 * Math.PI * s) / n), y: y + r * Math.sin((2 * Math.PI * s) / n) }));
  const shoot = (i, r, { shots = 4, ...rest } = {}) => {
    const shotPlots = [0, 1].flatMap(round => circle(round, shots, r, { x: round * 10, y: 20 }));
    const rounds = [0, 1].map(() => Array(shots).fill('T'));
    return toStoredSession(entry({ roundsCount: 2, shotsPerRound: shots, rounds, shotPlots, date: `2026-11-${10 + i}`, ...rest }), { ...META, id: `s${i}` });
  };

  it('mittlerer Abstand je Runde um ihren eigenen Treffpunkt, Schusszahl herausgerechnet, nach Treffern gewichtet', () => {
    const rounds = [['T', 'T', '', ''], ['T', 'T', 'T', 'T'], ['T', '0', '', '']];
    const shotPlots = [...circle(0, 2, 10, { x: 30 }), ...circle(1, 4, 10), { r: 2, s: 0, x: 0, y: 0 }];
    const list = measureRounds({ scoringMode: 'group', rounds, shotPlots });
    expect(list.map(m => [m.r, m.hits])).toEqual([[0, 2], [1, 4]]); // unter 2 Treffern keine Streuung
    expect(list[0].radius).toBeCloseTo(10 * Math.sqrt(2));
    expect(list[1].radius).toBeCloseTo(10 * Math.sqrt(4 / 3));
    expect(list.map(m => Math.round(m.spread))).toEqual([20, 20]);
    expect(averageRadius(list)).toBeCloseTo((2 * 10 * Math.sqrt(2) + 4 * 10 * Math.sqrt(4 / 3)) / 6);
    expect(averageRadius([])).toBeNull();
    expect(measureRounds({ rounds: [['10']], shotPlots: [] })).toEqual([]);
  });

  it('gleich gute Schützen liefern mit 3, 5 und 10 Schuss denselben Wert (bis auf Zufall)', () => {
    let seed = 7;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed + 1) / 4294967297; };
    const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
    const mean = (n) => averageRadius(Array.from({ length: 3000 }, () => {
      const shotPlots = Array.from({ length: n }, (_, s) => ({ r: 0, s, x: gauss() * 5, y: gauss() * 5 }));
      return measureRounds({ rounds: [Array(n).fill('T')], shotPlots })[0];
    }));
    [3, 5, 10].forEach(n => expect(Math.abs(mean(n) - 5 * Math.sqrt(Math.PI / 2)), `${n} Schuss`).toBeLessThan(0.15));
  });

  it('eigene Disziplin je Rasterscheibe; kleiner ist besser', () => {
    const list = [9, 9, 9, 6, 6, 6].map((r, i) => shoot(i, r));
    const groups = groupByDiscipline([...list, shoot(8, 9, { target: OTHER, scoringProfileId: '' }), toStoredSession(createNewEditorState({}), { ...META, id: 'r1' })]);
    expect(groups.map(g => g.mode).sort()).toEqual(['group', 'group', 'rings']);
    const d = groups.find(g => g.items.length === 6);
    expect(d.subtitle).toBe('MRAD-Raster 26 × 26 cm, Streuung');
    const trend = disciplineTrend(d);
    expect(trend).toMatchObject({ verdict: 'better' });
    expect(trend.recentAvg).toBeCloseTo(6 * Math.sqrt(4 / 3), 1);
    const { title, lines } = describeDiscipline(d, trend);
    expect(title).toBe('▲ Du wirst besser: Ø Abstand 10,4 mm → 6,9 mm');
    expect(lines.join(' ')).toContain('Treffpunkt');
    expect(lines.join(' ')).not.toMatch(/Ringe|Streuung/); // die Streuung steht schon im Urteil
    expect(shortVerdict(trend)).toBe('▲ besser');
    expect(disciplineTrend({ ...d, items: [...d.items].reverse() }).verdict).toBe('worse');
  });

  it('Trefferlage auf dem Raster, Serien und Vergleich der Munition mit Streukreis', () => {
    const [d] = groupByDiscipline([shoot(0, 6, { ammo: 'Sorte A' }), shoot(1, 9, { ammo: 'Sorte B' }), shoot(2, 6, { shots: 1, ammo: 'Sorte A' })]);
    const plot = collectPlot(d, d.items);
    expect(plot).toMatchObject({ face: { kind: 'grid' } });
    expect(plot.center.meanY).toBeCloseTo(20);
    expect(centeringGain(plot)).toBeNull();
    expect(d.items.map(i => i.value === null)).toEqual([false, false, true]); // je Runde nur ein Treffer
    expect(seriesAverages(d, d.items).map(s => [s.index, s.value.toFixed(1)])).toEqual([[1, '8.7'], [2, '8.7']]);
    expect(averageSpread(d.items)).toBeCloseTo(15);
    expect(averageSpread([])).toBeNull();
    const rows = compareAmmo(d);
    expect(rows.map(r => [r.name, Math.round(r.avgSpread)])).toEqual(expect.arrayContaining([['Sorte A', 12], ['Sorte B', 18]]));
  });
});

describe('Streuung – Scheibenkarte', () => {
  const card = sanitizeCard({ id: 'k1', name: 'DB-308-DS-100-STR', rangeId: 'r1', weaponId: 'w1', caliber: '.308 Win', distance: '100', profileId: 'sp_group' });
  const refs = {
    ranges: [{ id: 'r1', name: 'Stand Nord' }], weapons: [{ id: 'w1', name: 'Demo-Büchse', icon: 'precision', calibers: ['.308 Win'] }], profiles, targets, ammo: []
  };

  it('nimmt den Wertungsmodus an, solange es die Rasterscheibe gibt', () => {
    expect(profileFitsCard(GROUP, targets)).toBe(true);
    expect(profileFitsCard(GROUP, defaultTargets())).toBe(false);
    expect(resolveCard(card, refs)).toMatchObject({ missing: [], target: { id: GRID.id } });
    expect(resolveCard(card, { ...refs, targets: defaultTargets() }).missing).toEqual(['Scheibe im Wertungsmodus']);
  });

  it('legt einen Eintrag mit Streuung an und findet ihn wieder; der KI-Auftrag nennt die Karte', () => {
    const state = createStateFromCard(card, refs, { day: '2026-12-08', shots: 7 });
    expect(state).toMatchObject({ scoringMode: 'group', target: { id: GRID.id }, distance: '100m', shotsPerRound: 7, scoringProfileId: 'sp_group' });
    expect(matchesCardOn(state, card, refs, '2026-12-08')).toBe(true);
    expect(matchesCardOn({ ...state, innerScoring: 'plus' }, card, refs, '2026-12-08')).toBe(true); // Punkte zählen hier nicht
    expect(matchesCardOn({ ...state, target: OTHER }, card, refs, '2026-12-08')).toBe(false);
    expect(buildPhotoInstructions('https://example.org/app.html', targets, [card], profiles)).toContain('Meine Karten: DB-308-DS-100-STR (scheibe=mradraster).');
  });
});

describe('Streuung – angetippter KI-Link (E6 A)', () => {
  const today = '2026-12-08';
  const grid = parseShotLink('#treffer?v=1&scheibe=mradraster&max=10&t=0,0;10,10');
  const ring = parseShotLink('#treffer?v=1&scheibe=praezision&t=0,0;10,10');
  const prepare = (state, link) => prepareStateForLink(state, link, { targets, profiles, today });
  const empty = (extra) => createNewEditorState({ withFormat: true, date: today, target: targets[0], ...extra });

  it('leerer Eintrag bekommt den Wertungsmodus zur Rasterscheibe; ein Höchstwert im Link stört nicht', () => {
    const state = empty();
    expect(prepare(state, grid)).toBe(state);
    expect(state).toMatchObject({ scoringMode: 'group', scoringProfileId: 'sp_group', target: { id: GRID.id } });
    expect(prepare(state, ring)).toBe(state); // und zurück
    expect(state).toMatchObject({ scoringMode: 'rings', target: { code: 'praezision' } });
  });

  it('Ringe und Streuung kommen nie in denselben Eintrag: mit Treffern der anderen Art entsteht ein neuer', () => {
    const ringHits = empty({ rounds: [['9', '', '', '', '']] });
    expect(acceptsLinkShots(ringHits, today, grid, targets)).toBe(false);
    expect(acceptsLinkShots(ringHits, today, ring, targets)).toBe(true);
    const next = prepare(ringHits, grid);
    expect(next).not.toBe(ringHits);
    expect(next).toMatchObject({ scoringMode: 'group', target: { id: GRID.id } });
    const spreadHits = entry({ date: today, withFormat: true });
    expect(acceptsLinkShots(spreadHits, today, grid, targets)).toBe(true);
    expect(prepare(spreadHits, grid)).toBe(spreadHits);
    expect(prepare(spreadHits, ring)).toMatchObject({ scoringMode: 'rings', target: { code: 'praezision' } });
    expect(spreadHits.scoringMode).toBe('group');
  });

  it('mehr Treffer als Schuss je Runde: Die Frage nennt den Streukreis statt der Summe', () => {
    const many = parseShotLink(`#treffer?v=1&scheibe=mradraster&t=${Array.from({ length: 12 }, (_, i) => `${i},0`).join(';')}`);
    const state = prepare(empty({ shotsPerRound: 5 }), many);
    const { message } = describeLinkFormat(planLinkFormat(state, many));
    expect(message).toContain('Streukreis je Runde');
    expect(message).not.toContain('Summe');
  });
});

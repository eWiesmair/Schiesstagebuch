import { describe, expect, it } from 'vitest';
import { describeSessionChanges } from '../src/js/core/backupPlan.js';
import { MAX_STAGES } from '../src/js/core/constants.js';
import { describeEntryDetails } from '../src/js/core/entry.js';
import { cloneSessionToEditor, createNewEditorState, pickTemplateFields } from '../src/js/core/model.js';
import { DEFAULT_SCORING_PROFILES, applyProfileToState, sanitizeScoringProfileList } from '../src/js/core/profiles.js';
import { toStoredSession } from '../src/js/core/session.js';
import { getDuration, normalizeDuration } from '../src/js/core/stages.js';
import { computeStatistics } from '../src/js/core/stats.js';
import {
  applyWatchShots, buildWatchLink, countOverwritten, createStateFromWatch, describeOverwrite, extractWatchLink, findWatchEntries, getWatchDay,
  isWatchLink, parseWatchLink, sumShots
} from '../src/js/core/watchLink.js';

const TODAY = '2026-12-29';
const LINK = '#uhr?v=1&datum=2026-12-29&dauer=42&s=24,12,32,19';
const AT = '2026-12-29T10:00:00.000Z';
const ipsc = (over = {}) => createNewEditorState({ scoringMode: 'ipsc', sessionType: 'training', date: TODAY, ...over });
const stored = (over = {}, id = 's1') => toStoredSession(ipsc(over), { id, createdAt: AT, updatedAt: AT });

describe('Link von der Uhr lesen', () => {
  it('liest Schüsse je Stage, Dauer und Datum; bauen und lesen passen zusammen', () => {
    const link = parseWatchLink(LINK);
    expect(link).toEqual({ ok: true, shots: [24, 12, 32, 19], dropped: 0, duration: 42, date: TODAY });
    expect(sumShots(link)).toBe(87);
    expect(buildWatchLink('https://x.test/app.html', { shots: [24, 12, 32, 19], duration: 42, date: TODAY })).toBe(`https://x.test/app.html${LINK}`);
    expect(buildWatchLink('', { shots: [5] })).toBe('#uhr?v=1&s=5');
    expect(parseWatchLink('#uhr?s=5')).toMatchObject({ ok: true, shots: [5], duration: null, date: '' });
  });

  it('erkennt nur den eigenen Link und findet ihn in eingefügtem Text', () => {
    expect([LINK, '#UHR?s=1', '#uhr', '#uhrzeit?s=1', '#treffer?v=1', '#start?karte=x', '', null].map(isWatchLink)).toEqual([true, true, false, false, false, false, false, false]);
    expect(extractWatchLink(`Hier: https://x.test/app.html${LINK} fertig`)).toBe(LINK);
    expect(extractWatchLink(LINK.replace(/&/g, '&amp;'))).toBe(LINK);
    expect(extractWatchLink('https://x.test/app.html#treffer?v=1')).toBe('');
    expect(parseWatchLink('#uhr?s=24%2C12').shots).toEqual([24, 12]); // Komma verschlüsselt
  });

  it('verwirft Links ohne Schüsse, mit unlesbarer Zahl und aus neueren Versionen ganz', () => {
    const error = (hash) => parseWatchLink(hash).error;
    ['#uhr?v=1', '#uhr?v=1&s=', '#uhr?v=1&s=0,0'].forEach(h => expect(error(h)).toContain('keine Schüsse'));
    ['#uhr?s=24,,32', '#uhr?s=24,x', '#uhr?s=24,-3', '#uhr?s=2.5', '#uhr?s=24,100000', '#uhr?s=24,'].forEach(h => expect(error(h)).toContain('beschädigt'));
    expect(error('#uhr?v=2&s=24')).toContain('neueren Uhr-App');
    expect(parseWatchLink('#uhr?s=24,0,12').shots).toEqual([24, 0, 12]); // eine leere Stage ist erlaubt
  });

  it('kürzt auf die höchste Zahl an Stages und sagt, wie viele fehlen', () => {
    const link = parseWatchLink(`#uhr?s=${Array(MAX_STAGES + 2).fill(1).join(',')}`);
    expect([link.shots.length, link.dropped]).toEqual([MAX_STAGES, 2]);
  });

  it('Tag: gültig und nicht in der Zukunft, sonst heute mit Hinweis; unbrauchbare Dauer fehlt', () => {
    const day = (date) => getWatchDay({ date }, TODAY);
    expect(day('')).toEqual({ day: TODAY, note: '' });
    expect(day(TODAY)).toEqual({ day: TODAY, note: '' });
    expect(day('2026-12-27')).toEqual({ day: '2026-12-27', note: '' });
    ['2026-12-30', '2026-02-31', 'gestern'].forEach(d => expect(day(d)).toEqual({ day: TODAY, note: `Datum „${d}“ aus dem Link ist ungültig. Das heutige Datum wird verwendet.` }));
    expect(['0', '-5', 'x', '1441'].map(d => parseWatchLink(`#uhr?s=1&dauer=${d}`).duration)).toEqual([null, null, null, null]);
  });
});

describe('Schüsse in einen Eintrag schreiben', () => {
  const link = parseWatchLink(LINK);

  it('überschreibt Schusszahlen der Reihe nach, behält alles andere und ergänzt fehlende Stages', () => {
    const state = ipsc({ duration: 90, stages: [{ name: 'Bahn', shots: 20, time: 18.5, paperTargets: 2, steelTargets: 1, rounds: [['A', 'C']], noShoots: 1 }, { shots: 12, time: 9 }] });
    const [first, second] = structuredClone(state.stages);
    expect(countOverwritten(state, link)).toBe(1); // Stage 2 hat schon 12
    expect(describeOverwrite(state, link)).toBe('überschreibt 1 Schusszahl');
    applyWatchShots(state, link);
    expect(state.stages.map(s => s.shots)).toEqual([24, 12, 32, 19]);
    expect(state.stages[0]).toEqual({ ...first, shots: 24 });
    expect(state.stages[1]).toEqual(second);
    expect(state.duration).toBe(42);
    expect(cloneSessionToEditor(state).stages).toEqual(state.stages); // ergänzte Stages haben das volle Format
    expect(computeStatistics(state).totalShots).toBe(87);
  });

  it('weniger Schüsse als Stages: die übrigen bleiben; ohne Dauer im Link bleibt die eingetragene', () => {
    const state = applyWatchShots(ipsc({ duration: 90, stages: [{ shots: 1 }, { shots: 2 }, { shots: 3 }] }), parseWatchLink('#uhr?s=9'));
    expect(state.stages.map(s => s.shots)).toEqual([9, 2, 3]);
    expect(state.duration).toBe(90);
    expect(describeOverwrite(ipsc(), link)).toBe(''); // leerer Eintrag: nichts zu überschreiben
  });

  it('findet IPSC-Einträge des Tages, den offenen ungespeicherten zuerst und nie doppelt', () => {
    const a = stored({}, 'a');
    const sessions = [a, stored({ date: '2026-12-28' }, 'b'), stored({ scoringMode: 'rings' }, 'c'), stored({}, 'd')];
    const find = (over) => findWatchEntries({ state: ipsc(), isDirty: false, sessions, day: TODAY, ...over });
    expect(find().map(f => [f.entry.id, f.open])).toEqual([['a', false], ['d', false]]);
    const state = cloneSessionToEditor(a);
    expect(find({ state, isDirty: true }).map(f => [f.entry.id, f.open])).toEqual([['a', true], ['d', false]]);
    expect(find({ state: ipsc(), isDirty: true })).toHaveLength(3);
    expect(find({ state: ipsc({ date: '2026-12-28' }), isDirty: true })).toHaveLength(2);
    expect(find({ sessions: null })).toEqual([]);
  });

  it('neuer Eintrag: Waffe, Stand und Wertung vom letzten IPSC-Eintrag, ohne Name, Ziele, Ergebnis und Dauer', () => {
    const last = stored({ sessionType: 'competition', competitionName: 'Match', weaponName: 'Pistole', location: 'SV Nord', ipscFactor: 'major', duration: 200, matchPercent: 70, stages: [{ name: 'Bahn', shots: 30, paperTargets: 8 }] });
    const state = createStateFromWatch(parseWatchLink('#uhr?s=24,12'), { sessionType: 'training', day: TODAY, sessions: [stored({ scoringMode: 'rings', weaponName: 'Gewehr' }, 'r'), last] });
    expect(state).toMatchObject({ id: null, sessionType: 'training', scoringMode: 'ipsc', ipscFactor: 'major', weaponName: 'Pistole', location: 'SV Nord', competitionName: '', date: TODAY });
    expect(state.stages.map(s => [s.name, s.shots, s.paperTargets])).toEqual([['', 24, 0], ['', 12, 0]]);
    expect(state).not.toHaveProperty('duration');
    expect(state).not.toHaveProperty('matchPercent');
  });

  it('neuer Eintrag ohne früheren IPSC-Eintrag: erster IPSC-Wertungsmodus, auch ganz ohne Stammdaten', () => {
    const profiles = sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES);
    const state = createStateFromWatch(link, { sessionType: 'competition', day: '2026-12-27', profiles });
    expect(state).toMatchObject({ sessionType: 'competition', scoringMode: 'ipsc', date: '2026-12-27', duration: 42, scoringProfileId: profiles.find(p => p.mode === 'ipsc').id });
    expect(state.stages.map(s => s.shots)).toEqual([24, 12, 32, 19]);
    expect(createStateFromWatch(link, { sessionType: 'training', day: TODAY }).stages).toHaveLength(4);
  });
});

describe('Dauer am IPSC-Eintrag', () => {
  it('nimmt ganze Minuten von 1 bis 1440', () => {
    expect([1, '42', 42.4, '1440', 0, -1, 1441, '', 'x', null, undefined].map(normalizeDuration)).toEqual([1, 42, 42, 1440, ...Array(7).fill(null)]);
  });

  it('nur bei IPSC mit Stages; ohne Angabe fehlt das Feld (Prüfsumme älterer Einträge bleibt gleich)', () => {
    expect(ipsc()).not.toHaveProperty('duration');
    expect(ipsc({ duration: 42 }).duration).toBe(42);
    expect(createNewEditorState({ scoringMode: 'rings', duration: 42 })).not.toHaveProperty('duration');
    expect(getDuration({ scoringMode: 'rings', duration: 42 })).toBeNull();
    const rings = sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES).find(p => p.mode === 'rings');
    expect(applyProfileToState(ipsc({ duration: 42 }), rings)).not.toHaveProperty('duration');
    expect(pickTemplateFields(ipsc({ duration: 42 }))).not.toHaveProperty('duration');
  });

  it('steht in den Eckdaten vor dem Schießstand und im Abgleich-Dialog', () => {
    const rows = describeEntryDetails(ipsc({ duration: 42, location: 'SV Nord' }));
    const at = rows.findIndex(r => r.label === 'Dauer');
    expect(rows[at]).toMatchObject({ value: '42 min' });
    expect(rows[at + 1].label).toBe('Schießstand');
    expect(describeEntryDetails(ipsc()).map(r => r.label)).not.toContain('Dauer');
    expect(describeSessionChanges(stored(), stored({ duration: 42 }))).toEqual([{ field: 'duration', label: 'Dauer', from: '—', to: '42 min' }]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  aggregateByWeapon, entryYear, getEntryFilterOptions, matchesEntryFilter, scoreRatio, summarizeAnalysis
} from '../src/js/core/analysis.js';
import { createNewEditorState } from '../src/js/core/model.js';
import { getSessionSummary } from '../src/js/core/session.js';

// Gespeicherter Eintrag (Ringe, 2 Runden × 2 Schuss, Höchstwert 10) mit Treffern
function session(id, { date = '2026-05-01', weaponName = 'CZ', weaponCaliber = '9×19', distance = '25m', rounds = [['10', '9'], ['', '']], ...rest } = {}) {
  const st = createNewEditorState({ roundsCount: 2, shotsPerRound: 2, ringMax: 10, ...rest });
  return { ...st, id, date, weaponName, weaponCaliber, distance, rounds, updatedAt: `${date}T10:00:00.000Z` };
}

const items = (list) => list.map(s => ({ session: s, stats: getSessionSummary(s) }));

describe('Tagebuch-Filter', () => {
  const a = session('a', { date: '2025-03-01', distance: '25m', location: 'Stand Nord' });
  const b = session('b', { date: '2026-04-01', weaponName: 'Glock', weaponCaliber: '9×19', distance: '50m', sessionType: 'competition', competitionName: 'Landesmeisterschaft' });
  const c = session('c', { date: '2026-05-02', weaponName: '', weaponCaliber: '', distance: '100m', scoringMode: 'ipsc' });

  it('liefert Jahre, Waffen und Distanzen für die Auswahllisten', () => {
    expect(entryYear(b)).toBe('2026');
    const opts = getEntryFilterOptions([a, b, c, a]);
    expect(opts.years).toEqual(['2026', '2025']);
    expect(opts.weapons).toEqual(['CZ · 9×19', 'Glock · 9×19']);
    expect(opts.distances).toEqual(['25m', '50m', '100m']);
  });

  it('filtert nach Jahr, Waffe, Distanz, Wertung, Art und Suchtext', () => {
    const all = [a, b, c];
    const ids = (filter) => all.filter(s => matchesEntryFilter(s, filter)).map(s => s.id);
    expect(ids({})).toEqual(['a', 'b', 'c']);
    expect(ids({ year: '2026' })).toEqual(['b', 'c']);
    expect(ids({ weapon: 'Glock · 9×19' })).toEqual(['b']);
    expect(ids({ distance: '25m' })).toEqual(['a']);
    expect(ids({ mode: 'ipsc' })).toEqual(['c']);
    expect(ids({ type: 'competition' })).toEqual(['b']);
    expect(ids({ query: 'landesmeister' })).toEqual(['b']);
    expect(ids({ query: 'nord' })).toEqual(['a']);
    expect(ids({ query: '01.03.2025' })).toEqual(['a']); // Datum wie angezeigt
    expect(ids({ year: '2026', distance: '25m' })).toEqual([]);
  });
});

describe('Kennzahlen der Analyse', () => {
  it('rechnet Summen, besten Eintrag und Durchschnitte bei gleicher Wertung', () => {
    const list = items([
      session('a', { rounds: [['10', '9'], ['8', '']] }), // 27 / 40, 3 Schuss, 2 Runden
      session('b', { rounds: [['X', '10'], ['', '']] }) // 20 / 40
    ]);
    const kpi = summarizeAnalysis(list);
    expect(kpi.count).toBe(2);
    expect(kpi.totalShots).toBe(5);
    expect(kpi.sameMode).toBe(true);
    expect(scoreRatio(list[0].stats)).toBeCloseTo(27 / 40);
    expect(kpi.best.session.id).toBe('a');
    expect(kpi.avgShot).toBeCloseTo((list[0].stats.totalScore + list[1].stats.totalScore) / 5);
    expect(kpi.avgSeries).toBeCloseTo((list[0].stats.totalScore + list[1].stats.totalScore) / 3);
    expect(kpi.xCount).toBe(1);
  });

  it('ohne gemeinsame Wertung keinen Vergleich – außer die Wertung ist im Filter gewählt', () => {
    const list = items([session('a'), session('b', { scoringMode: 'plates', rounds: [['S', 'M'], ['', '']] })]);
    const mixed = summarizeAnalysis(list);
    expect(mixed.sameMode).toBe(false);
    expect(mixed.best).toBeNull();
    expect(mixed.avgShot).toBeNull();
    expect(mixed.totalShots).toBe(list[0].stats.totalShots + list[1].stats.totalShots);
    expect(summarizeAnalysis(list, { modeFiltered: true }).best).not.toBeNull();
    expect(summarizeAnalysis([])).toMatchObject({ count: 0, totalShots: 0, best: null });
  });

  it('fasst die Waffen-Tabelle zusammen (nur Training und Bewerb, meiste Schuss zuerst)', () => {
    const rows = aggregateByWeapon([
      session('a', { date: '2026-01-01', rounds: [['10', '9'], ['', '']] }),
      session('b', { date: '2026-03-01', rounds: [['8', ''], ['', '']] }),
      session('c', { weaponName: 'Glock', rounds: [['10', '10'], ['10', '10']] }),
      session('d', { weaponName: 'Glock', sessionType: 'dryfire' }),
      session('e', { weaponName: 'Walther', rounds: [['10', ''], ['', '']] }),
      session('f', { weaponName: 'Walther', scoringMode: 'plates', rounds: [['S', ''], ['', '']] })
    ]);
    expect(rows.map(r => r.weapon)).toEqual(['Glock · 9×19', 'CZ · 9×19', 'Walther · 9×19']);
    const [glock, cz, walther] = rows;
    expect(glock).toMatchObject({ count: 1, shots: 4, avgShot: 10, best: { totalScore: 40, maxTotal: 40 } });
    expect(cz).toMatchObject({ count: 2, shots: 3, best: { totalScore: 19 }, lastDate: '2026-03-01' });
    expect(cz.avgShot).toBeCloseTo(27 / 3);
    expect(walther).toMatchObject({ count: 2, avgShot: null, best: null }); // gemischte Wertung
    expect(aggregateByWeapon([])).toEqual([]);
  });
});

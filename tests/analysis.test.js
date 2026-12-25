import { describe, expect, it } from 'vitest';
import { aggregateByWeapon, entryYear, getEntryFilterOptions, matchesEntryFilter } from '../src/js/core/analysis.js';
import { createNewEditorState } from '../src/js/core/model.js';

// Gespeicherter Eintrag (Ringe, 2 Runden × 2 Schuss, Höchstwert 10) mit Treffern
function session(id, { date = '2026-05-01', weaponName = 'CZ', weaponCaliber = '9×19', distance = '25m', rounds = [['10', '9'], ['', '']], ...rest } = {}) {
  const st = createNewEditorState({ roundsCount: 2, shotsPerRound: 2, ringMax: 10, ...rest });
  return { ...st, id, date, weaponName, weaponCaliber, distance, rounds, updatedAt: `${date}T10:00:00.000Z` };
}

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

describe('Waffen-Tabelle der Analyse', () => {
  it('fasst je Waffe zusammen (Training, Bewerb – auch ohne Ablauf – und Weiterbildung, meiste Schuss zuerst)', () => {
    const rows = aggregateByWeapon([
      session('a', { date: '2026-01-01', rounds: [['10', '9'], ['', '']] }),
      session('b', { date: '2026-03-01', rounds: [['8', ''], ['', '']] }),
      session('c', { weaponName: 'Glock', rounds: [['10', '10'], ['10', '10']] }),
      session('d', { weaponName: 'Glock', sessionType: 'dryfire' }),
      session('e', { weaponName: 'STI', date: '2026-04-01', withFormat: false, shotCount: 150 }),
      session('f', { weaponName: 'STI', date: '2026-04-02', sessionType: 'course', shotCount: 40 }),
      session('g', { weaponName: 'STI', date: '2026-04-03', sessionType: 'ceremony', shotCount: 300 })
    ]);
    expect(rows).toEqual([
      { weapon: 'STI · 9×19', count: 2, shots: 190, lastDate: '2026-04-02' },
      { weapon: 'Glock · 9×19', count: 1, shots: 4, lastDate: '2026-05-01' },
      { weapon: 'CZ · 9×19', count: 2, shots: 3, lastDate: '2026-03-01' }
    ]);
    expect(aggregateByWeapon([])).toEqual([]);
  });
});

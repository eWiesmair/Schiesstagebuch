import { describe, expect, it } from 'vitest';
import {
  averageValue, centeringGain, collectPlot, compareAmmo, compareCenters, compareSpread, describeDiscipline, disciplineTrend, filterDiscipline,
  groupByDiscipline, measuredItems, recentTrends, seriesAverages, shortVerdict
} from '../src/js/core/disciplines.js';
import { createNewEditorState } from '../src/js/core/model.js';
import { scoreShot } from '../src/js/core/shotPlot.js';
import { defaultTargets, getTargetGeometry } from '../src/js/core/targets.js';

const targets = defaultTargets();
const PRECISION = targets.find(t => t.id === 'tg_precision');
const DUEL = targets.find(t => t.id === 'tg_duel');
let nr = 0;

// Eintrag (Ringe, 2 Runden × 5 Schuss) – Datum läuft weiter
function session({ rounds = [['9', '9'], ['9', '9']], ...rest } = {}) {
  nr += 1;
  const date = new Date(Date.UTC(2026, 0, nr)).toISOString().slice(0, 10);
  const st = createNewEditorState({ roundsCount: 2, shotsPerRound: 5, target: PRECISION, distance: '25m', weaponId: 'w1', weaponName: 'Glock 17', weaponCaliber: '9 mm', ...rest });
  return { ...st, id: `s${nr}`, date, rounds, updatedAt: `${date}T10:00:00.000Z` };
}

// Kreuzmuster aus 10 Treffern im Abstand r um (x, y); Ringwerte aus der Lage
function plotted(x, y, r = 20, rest = {}) {
  const pts = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.5, 0], [-0.5, 0]]
    .map(([a, b], i) => ({ r: Math.floor(i / 5), s: i % 5, x: x + a * r, y: y + b * r }));
  const face = getTargetGeometry(rest.target || PRECISION, rest.innerScoring);
  const rounds = [0, 1].map(n => pts.filter(p => p.r === n).map(p => scoreShot(face, p.x, p.y, 9).token));
  return { ...session({ rounds, ...rest }), shotPlots: pts };
}

const only = (list) => { const g = groupByDiscipline(list); expect(g).toHaveLength(1); return g[0]; };

describe('Disziplinen bilden', () => {
  it('trennt Waffe, Kaliber, Distanz, Scheibe und Punkte – Schreibweisen und Munition nicht', () => {
    const base = session();
    const list = [
      base,
      session({ distance: '25 m', weaponCaliber: '9×19', ammo: 'Geco' }), // gleiche Disziplin
      session({ distance: '50m' }),
      session({ weaponCaliber: '.22 lr' }),
      session({ weaponId: 'w2', weaponName: 'CZ' }),
      session({ innerScoring: 'plus' }),
      session({ target: DUEL })
    ];
    const groups = groupByDiscipline(list);
    expect(groups.map(g => g.items.length).sort()).toEqual([1, 1, 1, 1, 1, 2]);
    expect(groups[0]).toMatchObject({ weapon: 'Glock 17 · 9 mm', title: '25 m', subtitle: 'Schnellfeuer 1–10 + X' }); // zuletzt geschossen
  });

  it('IPSC nach Faktor ohne Distanz, Fallscheiben nach Distanz; ohne Ablauf und DryFire bleiben außen vor', () => {
    const groups = groupByDiscipline([
      session({ scoringMode: 'ipsc', ipscFactor: 'minor', stages: [{ paperTargets: 1, rounds: [['A', 'A']], time: 10 }] }),
      session({ scoringMode: 'ipsc', ipscFactor: 'major', stages: [{ paperTargets: 1, rounds: [['A', 'A']] }] }),
      session({ scoringMode: 'plates', rounds: [['S', 'M']] }),
      session({ sessionType: 'dryfire' }),
      session({ withFormat: false })
    ]);
    expect(groups.map(g => `${g.title}/${g.subtitle}`)).toEqual(['25 m/Fallscheiben', 'IPSC/Major', 'IPSC/Minor']);
    expect(groups[0].items[0].value).toBe(50);
    expect(measuredItems(groups[1])).toEqual([]); // ohne Zeit kein Hit Factor
    expect(groups[2].items[0].value).toBeGreaterThan(0);
  });

  it('Einträge ohne Distanz oder Waffe bilden eigene Disziplinen', () => {
    const groups = groupByDiscipline([session({ distance: '' }), session({ weaponId: '', weaponName: '', weaponCaliber: '' })]);
    expect(groups.map(g => [g.weapon, g.title])).toEqual([['Ohne Waffe', '25 m'], ['Glock 17 · 9 mm', 'ohne Distanz']]);
  });

  it('Kaliber fehlt im Eintrag: das einzige Kaliber der Waffe gilt', () => {
    const weapons = [{ id: 'w1', name: 'Glock 17', calibers: ['9 mm'] }];
    expect(groupByDiscipline([session({ weaponCaliber: '' }), session()], weapons)).toHaveLength(1);
  });
});

describe('Analysen der Startseite (recentTrends)', () => {
  const many = (n, extra) => Array.from({ length: n }, () => session(extra));

  it('zuletzt geschossene mit genug Einträgen, höchstens max; einmalige Kombinationen verdrängen nichts', () => {
    const list = [...many(6, { distance: '10m' }), ...many(9, { distance: '25m' }), ...many(6, { distance: '50m' }), session({ distance: '100m' })];
    const titles = (max) => recentTrends(list, [], max).map(r => r.discipline.title);
    expect(titles(3)).toEqual(['50 m', '25 m', '10 m']);
    expect(titles(1)).toEqual(['50 m']);
    expect(titles(0)).toEqual([]);
    expect(recentTrends(list, [], 1)[0].trend.verdict).toBe('stable');
  });

  it('noch keine mit genug Einträgen: leer (Startseite zeigt den Hinweis); Einträge ohne Treffer zählen nicht', () => {
    expect(recentTrends([])).toEqual([]);
    expect(recentTrends([...many(5), ...many(5, { distance: '50m' }), ...many(9, { distance: '100m', rounds: [['', '']] })])).toEqual([]);
    expect(recentTrends([...many(5), session({ rounds: [['', '']] }), session()])).toHaveLength(1);
  });
});

describe('Entwicklung einer Disziplin', () => {
  it('mischt keine anderen Disziplinen ein', () => {
    const good = () => session({ distance: '10m', rounds: [['10', '10'], ['10', '10']] });
    const list = [];
    ['10', '10', '10', '8', '8', '8'].forEach(v => list.push(session({ rounds: [[v, v], [v, v]] }), good(), good()));
    const [ten, twentyfive] = groupByDiscipline(list);
    expect(disciplineTrend(ten).verdict).toBe('stable');
    expect(disciplineTrend(twentyfive)).toMatchObject({ verdict: 'worse', previousAvg: 10, recentAvg: 8 });
    expect(shortVerdict(disciplineTrend(twentyfive))).toBe('▼ schwächer');
  });

  it('gewichtet nach Schüssen, zählt bis zur ersten Einschätzung herunter und filtert nach Art', () => {
    const d = only([session({ rounds: [['10'], []] }), session({ rounds: [['7', '7'], ['7']], sessionType: 'competition' })]);
    expect(averageValue(d.items)).toBeCloseTo(31 / 4);
    expect(averageValue([])).toBeNull();
    expect(shortVerdict(disciplineTrend(d))).toBe('noch 4 Einträge');
    expect(filterDiscipline(d, 'competition').items).toHaveLength(1);
    expect(filterDiscipline(d, '').items).toHaveLength(2);
  });
});

describe('Trefferlage über mehrere Einträge', () => {
  const centered = () => [0, 1, 2].map(() => plotted(0, 0));

  it('sammelt nur Treffer mit Lage und gleichen Scheibenmaßen', () => {
    const other = plotted(0, 0, 20, { target: { ...PRECISION, ringWidth: 20 } });
    const d = only([other, plotted(10, -20), session()]); // Maße des neuesten Eintrags gelten
    const plot = collectPlot(d, d.items);
    expect(plot).toMatchObject({ entries: 1, shots: 24 });
    expect(plot.center).toMatchObject({ count: 10 });
    expect(plot.center.meanX).toBeCloseTo(10);
    expect(plot.center.meanY).toBeCloseTo(-20);
  });

  it('erkennt einen gewanderten Treffpunkt, Zufall nicht', () => {
    const d = only([...centered(), ...[0, 1, 2].map(() => plotted(-20, -30))]);
    const [before, now] = [collectPlot(d, d.items.slice(0, 3)), collectPlot(d, d.items.slice(3))];
    expect(compareCenters(before, now)).toMatchObject({ moved: true });
    expect(compareCenters(before, now).distance).toBeCloseTo(Math.hypot(20, 30), 1);
    // Treffpunkt schwankt von Tag zu Tag stark: kein klares Wandern
    const noisy = only([plotted(-40, 0), plotted(40, 0), plotted(0, 5), plotted(-30, 10), plotted(45, 0), plotted(20, 5)]);
    expect(compareCenters(collectPlot(noisy, noisy.items.slice(0, 3)), collectPlot(noisy, noisy.items.slice(3))).moved).toBe(false);
    expect(compareCenters(collectPlot(d, d.items.slice(0, 1)), now)).toBeNull(); // zu wenige Treffer
  });

  it('vergleicht die Streuung', () => {
    const d = only([...centered(), ...[0, 1, 2].map(() => plotted(0, 0, 12))]);
    const [wide, tight] = [collectPlot(d, d.items.slice(0, 3)), collectPlot(d, d.items.slice(3))];
    expect(compareSpread(wide, tight)).toBe('tighter');
    expect(compareSpread(tight, wide)).toBe('wider');
    expect(compareSpread(wide, wide)).toBe('same');
  });

  it('rechnet, was ein mittiger Treffpunkt bringt', () => {
    const off = only([0, 1].map(() => plotted(-60, 0, 10)));
    const gain = centeringGain(collectPlot(off, off.items), 10);
    expect(gain).toBeCloseTo(10 - averageValue(off.items));
    const mid = only(centered());
    expect(centeringGain(collectPlot(mid, mid.items), 10)).toBeNull();
  });

  it('beschreibt Ergebnis, Lage und Visier in Worten', () => {
    const rifle = { weaponId: 'w3', weaponName: 'AR15', weaponIcon: 'ar', distance: '100m' };
    const d = only([...[0, 1, 2].map(() => plotted(0, 0, 20, rifle)), ...[0, 1, 2].map(() => plotted(-40, -40, 20, rifle))]);
    const { title, lines } = describeDiscipline(d, disciplineTrend(d));
    expect(title).toMatch(/^▼ Zuletzt schwächer: Ø Ringe \d+,\d\d → \d+,\d\d$/);
    expect(lines[0]).toMatch(/^Die Streuung ist etwa gleich/);
    expect(lines[1]).toBe('Dein Treffpunkt ist 57 mm gewandert und liegt jetzt 40 mm links, 40 mm tief.');
    expect(lines[2]).toMatch(/^Bei mittiger Trefferlage wären es \d+,\d Ringe mehr auf 10 Schuss\.$/);
    expect(lines[3]).toBe('Visier (100 m): ↑ 0,40 mrad (1,4 MOA) · → 0,40 mrad (1,4 MOA)');
  });

  it('sagt, was für eine Aussage fehlt', () => {
    const one = only([plotted(0, 0)]);
    expect(describeDiscipline(one, disciplineTrend(one))).toEqual({
      title: 'Einschätzung ab 6 Einträgen (aktuell 1)',
      lines: ['Für eine Aussage zur Trefferlage sind erforderlich: 15 Treffer mit Lage (aktuell 10).']
    });
    const none = only([session()]);
    expect(describeDiscipline(none, disciplineTrend(none)).lines).toEqual(['Ohne Trefferbild ist keine Aussage zur Trefferlage möglich.']);
    const plates = only([session({ scoringMode: 'plates', rounds: [['S']] })]);
    expect(collectPlot(plates, plates.items)).toBeNull();
    expect(describeDiscipline(plates, disciplineTrend(plates)).lines).toEqual([]);
  });
});

describe('Serien und Munition', () => {
  it('Ø je Serie; Serien, die selten vorkommen, fallen weg', () => {
    const d = only([
      session({ rounds: [['10', '9'], ['8']] }), session({ rounds: [['9', 'X'], ['', '']] }), session({ rounds: [['9'], ['6'], ['5']] })
    ]);
    expect(seriesAverages(d, d.items)).toEqual([{ index: 1, value: 47 / 5 }, { index: 2, value: 7 }]);
    const plates = only([session({ scoringMode: 'plates', rounds: [['S', 'M'], ['S', 'S']] })]);
    expect(seriesAverages(plates, plates.items).map(s => s.value)).toEqual([50, 100]);
  });

  it('Munition je Sorte, meiste Schuss zuerst', () => {
    const d = only([
      session({ ammo: 'Geco', ammoId: 'a1', rounds: [['10', '8']] }),
      plotted(0, 0, 20, { ammo: 'S&B', ammoId: 'a2' }), plotted(0, 0, 20, { ammo: 'S&B', ammoId: 'a2' }),
      session({ rounds: [['7']] })
    ]);
    const rows = compareAmmo(d);
    expect(rows.map(r => [r.name, r.shots])).toEqual([['S&B', 20], ['Geco', 2], ['ohne Angabe', 1]]);
    expect(rows[0].meanRadius).toBeGreaterThan(0);
    expect(rows[1]).toMatchObject({ value: 9, meanRadius: null });
  });
});

describe('Innenzone als X und als eigene Zahl (Einstellungen → Analyse)', () => {
  const PLUS = { innerScoring: 'plus' };
  const groups = (list, innerZone) => groupByDiscipline(list, [], { innerZone });

  it('Standard: Ringe je Wertung getrennt, die Trefferlage zählt beide', () => {
    const list = [plotted(-20, 0), plotted(-20, 0, 20, PLUS), plotted(-20, 0), plotted(-20, 0, 20, PLUS)];
    const [plus, x] = groups(list, 'plot');
    expect([x.subtitle, plus.subtitle]).toEqual(['Präzision 1–10 + X', 'Präzision 1–11']);
    expect([x.items.length, plus.items.length, x.converted]).toEqual([2, 2, '']);
    const plot = collectPlot(x, x.items);
    expect(plot).toMatchObject({ entries: 4, shots: 40, others: { points: 20, label: '1–11' } });
    expect(plot.center.count).toBe(40);
    expect(collectPlot(plus, plus.items).others).toEqual({ points: 20, label: '1–10 + X' });
    // ohne Einstellung wie Standard
    expect(groupByDiscipline(list).map(d => d.key)).toEqual(groups(list, 'plot').map(d => d.key));
  });

  it('Standard: die Lage der anderen Wertung zählt im selben Zeitraum und nach Art', () => {
    // x: 3 alt, 3 neu (Vergleich 3 gegen 3) · dazwischen und danach Einträge mit 1–11
    const list = [plotted(0, 0), plotted(0, 0), plotted(0, 0), plotted(0, 0, 20, PLUS), plotted(-40, 0), plotted(-40, 0), plotted(-40, 0),
      plotted(-40, 0, 20, { ...PLUS, sessionType: 'competition' })];
    const x = groups(list, 'plot').find(d => d.innerScoring === 'x');
    const trend = disciplineTrend(x);
    expect(collectPlot(x, trend.previous).entries).toBe(4); // bis vor den ersten neuen Eintrag, ältere ohne Grenze
    expect(collectPlot(x, trend.recent).entries).toBe(4); // ab dem ersten neuen bis heute
    expect(collectPlot(x, measuredItems(x)).entries).toBe(8);
    const training = filterDiscipline(x, 'training');
    expect(collectPlot(training, measuredItems(training)).entries).toBe(7);
  });

  it('Standard: Streuung je Munition aus beiden Wertungen', () => {
    const list = [plotted(0, 0), plotted(0, 0, 20, PLUS)];
    const x = groups(list, 'plot').find(d => d.innerScoring === 'x');
    expect(compareAmmo(x)).toMatchObject([{ shots: 10 }]); // Ringe nur aus der eigenen Wertung
    expect(compareAmmo(x)[0].meanRadius).toBeGreaterThan(0); // 20 Treffer mit Lage
  });

  it('alles gemeinsam, Innenzone als eigene Zahl: eine Disziplin, jedes X einen Ring mehr', () => {
    const list = [session({ rounds: [['X', '9'], ['X', '10']] }), session({ ...PLUS, rounds: [['11', '9'], ['10', '10']] })];
    const [d] = groups(list, 'plus');
    expect(groups(list, 'plus')).toHaveLength(1);
    expect(d).toMatchObject({ subtitle: 'Präzision 1–11', converted: 'inkl. 1–10 + X, umgerechnet', otherScoring: '1–10 + X', innerScoring: 'plus', ringMax: 11 });
    expect(d.items.map(i => i.value)).toEqual([10.25, 10]);
    expect(seriesAverages(d, d.items)).toEqual([{ index: 1, value: 10 }, { index: 2, value: 10.25 }]);
  });

  it('alles gemeinsam, Innenzone als X: jede eigene Zahl der Innenzone zählt wie der höchste Ring', () => {
    const list = [session({ rounds: [['X', '9'], ['X', '10']] }), session({ ...PLUS, rounds: [['11', '9'], ['10', '10']] })];
    const [d] = groups(list, 'x');
    expect(groups(list, 'x')).toHaveLength(1);
    expect(d).toMatchObject({ subtitle: 'Präzision 1–10 + X', converted: 'inkl. 1–11, umgerechnet', innerScoring: 'x', ringMax: 10 });
    expect(d.items.map(i => i.value)).toEqual([9.75, 9.75]);
    expect(seriesAverages(d, d.items)).toEqual([{ index: 1, value: 9.5 }, { index: 2, value: 10 }]);
    // nur eine Wertung: nichts umgerechnet
    expect(groups([list[0]], 'x')[0]).toMatchObject({ converted: '', otherScoring: '' });
    const [both] = groups([plotted(0, 0), plotted(0, 0, 20, PLUS)], 'x');
    expect(collectPlot(both, both.items).others).toMatchObject({ points: 10, label: '1–11' });
  });

  it('andere Scheiben, Distanzen und Scheiben ohne Innenzone bleiben getrennt', () => {
    const NO_INNER = { ...PRECISION, id: 'tg_own', name: 'Eigene', innerDiameter: 0 };
    const list = [session(), session({ target: DUEL, ...PLUS }), session({ distance: '50m', ...PLUS }), session({ target: NO_INNER })];
    expect(groups(list, 'plus')).toHaveLength(4);
    expect(groups([session({ target: NO_INNER }), session({ target: NO_INNER })], 'plus')[0].subtitle).toBe('Eigene 1–10');
  });

  it('Startseite folgt der Einstellung', () => {
    const list = [0, 1, 2].flatMap(() => [session(), session(PLUS)]);
    expect(recentTrends(list, [], 3)).toHaveLength(0); // je Wertung nur 3 Einträge
    expect(recentTrends(list, [], 3, { innerZone: 'plus' })).toHaveLength(1);
  });
});

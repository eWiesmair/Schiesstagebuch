import { describe, expect, it } from 'vitest';
import { layoutActivityCard } from '../src/js/core/canvas/activity.js';
import { GRID_AREA } from '../src/js/core/canvas/grid.js';
import { layoutCompetitionReport } from '../src/js/core/canvas/report.js';
import { FONT, PAGE } from '../src/js/core/canvas/style.js';
import { getAwardColumns, getSensorColumns, getSummaryColumns } from '../src/js/core/canvas/summary.js';
import { measureWith } from '../src/js/core/canvas/text.js';
import { computeStageLayout, getStageRows } from '../src/js/core/canvas/stageTable.js';
import { BODY_LINE, TEXT, joinMeta, layoutTextBox, linesThatFit, textBoxHeight } from '../src/js/core/canvas/textBox.js';
import { MAX_STAGES } from '../src/js/core/constants.js';
import { createNewEditorState } from '../src/js/core/model.js';
import { computeStatistics } from '../src/js/core/stats.js';

// Feste Textbreite: jedes Zeichen halb so breit wie die Schriftgröße
const ctx = () => {
  const c = { font: '' };
  c.measureText = (text) => ({ width: text.length * Number(c.font.match(/(\d+)px/)[1]) / 2 });
  return c;
};
const entry = (over = {}) => createNewEditorState({ date: '2026-12-01', weaponId: 'w', weaponName: 'Testpistole', ...over });
const filled = (over, hit) => {
  const state = entry(over);
  state.rounds = state.rounds.map((row, r) => row.map((_, s) => hit(r, s)));
  return state;
};
const words = (n) => Array.from({ length: n }, () => 'Wort').join(' ');
const BOTTOM = PAGE.height - PAGE.bottom;

describe('Textkasten', () => {
  it('teilt Titel und Eckdaten auf und begrenzt ihre Zeilen', () => {
    const one = layoutTextBox(ctx(), { boxY: 432, title: 'KURZ', titleMax: 2, meta: 'Ort' });
    expect(one).toMatchObject({ titleLines: ['KURZ'], metaLines: ['Ort'], titleTop: 510, metaTop: 586, dividerY: 648, bodyTop: 704 });
    const many = layoutTextBox(ctx(), { boxY: 432, title: words(200), titleMax: 2, meta: words(400) });
    expect(many.titleLines).toHaveLength(2);
    expect(many.metaLines).toHaveLength(2);
    expect(many.bodyTop).toBe(one.bodyTop + 70 + 44);
    // ohne Eckdaten rückt der Text nach oben
    expect(layoutTextBox(ctx(), { boxY: 432, title: 'KURZ', titleMax: 2, meta: '' }).bodyTop).toBe(one.bodyTop - 44);
  });

  it('Höhe und passende Zeilen gehören zusammen', () => {
    const box = layoutTextBox(ctx(), { boxY: 432, title: 'X', titleMax: 2, meta: '' });
    expect(textBoxHeight(box, 0)).toBe(textBoxHeight(box, 1));
    [1, 5, 12].forEach(n => expect(linesThatFit(box.bodyTop, box.boxY + textBoxHeight(box, n))).toBe(n + 1));
  });

  it('verbindet Eckdaten ohne leere Angaben', () => {
    expect(joinMeta(['A', '', null, ' B ', undefined])).toBe('A  •  B');
  });
});

describe('Bewerbsbericht', () => {
  const report = (text) => layoutCompetitionReport(ctx(), entry({ sessionType: 'competition', competitionName: 'Cup', competitionReport: text }));

  it('wächst mit der Länge des Textes, mindestens 1080 px', () => {
    expect(report('').height).toBe(1080);
    expect(report('').bodyLines).toEqual([]);
    const long = report(words(500));
    expect(long.height).toBe(Math.ceil(PAGE.boxY + long.boxH + PAGE.bottom));
    expect(long.height).toBeGreaterThan(1080);
    expect(long.bodyLines.join(' ')).toBe(words(500));
  });
});

describe('Eckdaten-Grafik: Durchgänge und Notiz', () => {
  const runs = (n) => Array.from({ length: n }, (_, i) => ({ drill: `Übung ${i + 1}`, shots: 5, score: 80 }));
  const dry = (n, note = '') => layoutActivityCard(ctx(), entry({ sessionType: 'dryfire', sensor: 'mantisx', sensorRuns: runs(n), competitionReport: note }));
  const course = (note) => layoutActivityCard(ctx(), entry({ sessionType: 'course', competitionReport: note }));
  const lastLine = (l) => l.notesTop + (l.bodyLines.length - 1) * BODY_LINE;

  it('Kasten beginnt ohne Kennzahlen weiter oben', () => {
    expect(course('').boxY).toBe(PAGE.statsY);
    expect(dry(1).boxY).toBe(PAGE.boxY);
    expect(layoutActivityCard(ctx(), entry({ sessionType: 'ceremony' })).boxY).toBe(PAGE.boxY);
  });

  it('kürzt eine lange Notiz mit „…“, eine kurze bleibt', () => {
    expect(course('Kurze Notiz').bodyLines).toEqual(['Kurze Notiz']);
    const long = course(words(3000));
    const last = long.bodyLines[long.bodyLines.length - 1];
    expect(last.endsWith('…')).toBe(true);
    expect(measureWith(ctx(), FONT.body)(last)).toBeLessThanOrEqual(TEXT.width);
    expect(lastLine(long)).toBeLessThan(BOTTOM);
  });

  it('zu viele Durchgänge: „+ N weitere“ in der letzten Zeile, keine Notiz mehr', () => {
    const few = dry(2, 'Notiz');
    expect([few.runRows.length, few.moreRuns, few.bodyLines]).toEqual([2, 0, ['Notiz']]);
    const many = dry(30, 'Notiz');
    expect(many.runRows.length + many.moreRuns).toBe(30);
    expect(many.moreRuns).toBeGreaterThan(1);
    expect(many.bodyTop + many.runRows.length * BODY_LINE).toBeLessThan(BOTTOM);
    expect(many.bodyLines).toEqual([]);
    // genau so viele, wie hineinpassen: keine Sammelzeile
    const max = many.runRows.length + 1;
    expect(dry(max).moreRuns).toBe(0);
    expect(dry(max + 1).moreRuns).toBe(2);
  });
});

describe('Kennzahlen je Wertungsart', () => {
  const columns = (state) => getSummaryColumns(computeStatistics(state), state);
  const labels = (state) => columns(state).map(c => c.label);

  it('Ringe: Schusszahl und Durchschnitte, Innenzehner im Gesamtergebnis', () => {
    const state = filled({ roundsCount: 2, shotsPerRound: 5 }, () => '10');
    expect(columns(state).map(c => c.value + (c.suffix || ''))).toEqual(['100 / 100', '10', '50,0', '10,0']);
    expect(labels(state).slice(1)).toEqual(['SCHÜSSE GESAMT', 'Ø RINGE / SERIE', 'Ø RINGE / SCHUSS']);
    const withX = filled({ roundsCount: 1, shotsPerRound: 2, showXCount: true }, () => 'X');
    expect(labels(withX)[0]).toContain('2×');
    expect(labels({ ...withX, showXCount: false })[0]).not.toContain('2×');
  });

  it('IPSC: Strafen, Zeit und Hit Factor', () => {
    const stage = { paperTargets: 2, steelTargets: 0, hitsPerPaper: 2, time: '10', rounds: [['A', 'A'], ['A', 'A']] };
    const ipsc = (...stages) => entry({ scoringMode: 'ipsc', stages });
    const clean = columns(ipsc(stage));
    expect(clean.map(c => c.value)).toEqual(['20', '0', '10,00', '2,0000']);
    expect(clean[1].label).toBe('STRAFEN');
    const withMiss = columns(ipsc({ ...stage, noShoots: 1, rounds: [['M', 'A'], ['A', 'A']] }));
    expect(withMiss[1].label).toBe('STRAFEN  •  1 M • 1 NS');
    expect(withMiss[1].value).toMatch(/^−\d+$/);
    expect(columns(ipsc({ ...stage, time: '', rounds: [] }))[2]).toMatchObject({ value: '–', suffix: '' });
  });

  it('IPSC mit mehreren Stages: Schüsse dazu; Match-Prozent beim Platz oder als eigene Spalte', () => {
    const match = (over) => entry({
      scoringMode: 'ipsc', sessionType: 'competition', competitionName: 'Match', matchPercent: '71,4',
      stages: [{ paperTargets: 1, time: 5, rounds: [['A', 'A']] }, { shots: 12, time: 9.5 }], ...over
    });
    expect(columns(match({ placement: 9, participants: 42 })).map(c => [c.label, c.value + (c.suffix || '')])).toEqual([
      ['GESAMTPUNKTE', '10 / 10'], ['SCHÜSSE', '14'], ['STRAFEN', '0'], ['ZEIT', '14,50 s'], ['HIT FACTOR', '2,0000'], ['PLATZ  •  71,40 %', '9 / 42']
    ]);
    expect(labels(match())).toContain('MATCH-PROZENT');
    expect(labels(match({ matchPercent: '' }))).not.toContain('MATCH-PROZENT');
  });

  it('Fallscheiben: Trefferquote, ohne Treffer „–“', () => {
    expect(labels(entry({ scoringMode: 'plates' })).slice(1)).toEqual(['SCHEIBEN GESAMT', 'FEHLER', 'TREFFERQUOTE']);
    expect(columns(entry({ scoringMode: 'plates' }))[3]).toMatchObject({ value: '–', suffix: '' });
  });

  it('Platzierung und Ø Score als zusätzliche Spalten', () => {
    const comp = entry({ sessionType: 'competition', placement: 2, participants: 31 });
    expect(columns(comp)[4]).toMatchObject({ value: '2', suffix: ' / 31', label: 'PLATZIERUNG' });
    const training = entry({ sensor: 'mantisx', sensorRuns: [{ drill: 'x', shots: 5, score: 80 }] });
    expect(columns(training)).toHaveLength(5);
    expect(columns(training)[4]).toMatchObject({ value: '80,0', label: 'MANTISX Ø SCORE' });
  });

  it('Siegerehrung und DryFire', () => {
    const award = getAwardColumns(entry({ sessionType: 'ceremony', awardResult: '345', awardMax: '400' }));
    expect(award[0]).toEqual({ value: '–', label: 'PLATZIERUNG' });
    expect(award[1]).toMatchObject({ value: '345', suffix: ' / 400' });
    const dry = entry({ sessionType: 'dryfire', sensor: 'mantisx', sensorRuns: [{ drill: 'x', shots: 5, score: 80 }] });
    expect(getSensorColumns(dry).map(c => c.label)).toEqual(['Ø SCORE', 'SCHUSS', 'ZEIT', 'DURCHGANG']);
  });
});

describe('Tabelle der Stages', () => {
  it('passt für 1 bis 30 Zeilen in die Fläche des Treffer-Rasters', () => {
    for (let n = 1; n <= MAX_STAGES; n++) {
      const L = computeStageLayout(n);
      expect(L.cols * L.rows, `${n} Stages`).toBeGreaterThanOrEqual(n);
      expect(L.startY, `${n} Stages`).toBeGreaterThanOrEqual(GRID_AREA.y - 0.01);
      expect(L.startY + 38 + L.rows * L.rowH + (L.rows - 1) * L.rowGap, `${n} Stages`).toBeLessThanOrEqual(GRID_AREA.y + GRID_AREA.h + 0.01);
      expect(L.rowH, `${n} Stages`).toBeGreaterThan(35);
    }
  });

  it('Werte überlappen bei keiner Anzahl (Breite je Schriftgröße gemessen: 100 · 126,10 · 160 · 12,4820)', () => {
    const widths = [1.19, 2.12, 1.18, 2.76];
    for (let n = 1; n <= MAX_STAGES; n++) {
      const { colW, size, edges } = computeStageLayout(n);
      const left = edges.map((edge, i) => edge * colW - widths[i] * size);
      expect(left[0] - 0.43 * colW, `${n} Stages, Name`).toBeGreaterThan(8);
      for (let i = 1; i < edges.length; i++) expect(left[i] - edges[i - 1] * colW, `${n} Stages, Wert ${i}`).toBeGreaterThan(8);
    }
  });

  it('nennt Nummer, Name und Schießhand, „–“ ohne Angabe', () => {
    const state = entry({
      scoringMode: 'ipsc', sessionType: 'competition',
      stages: [{ name: 'Bahn', paperTargets: 1, time: 5, rounds: [['A', 'C']] }, { shots: 12, hand: 'weak' }, { time: 4, hitFactor: '5,5' }]
    });
    expect(getStageRows(computeStatistics(state), state)).toEqual([
      { label: '1 · Bahn', hand: '', handShort: '', values: ['2', '5,00', '8', '1,6000'] },
      { label: 'Stage 2', hand: 'Weak Hand', handShort: 'WH', values: ['12', '–', '–', '–'] },
      { label: 'Stage 3', hand: '', handShort: '', values: ['–', '4,00', '–', '5,5000'] }
    ]);
  });
});

import { describe, expect, it } from 'vitest';
import { computeGridLayout } from '../src/js/core/canvas/grid.js';
import { IPSC_TILE_STYLES, RING_TILE_STYLES } from '../src/js/core/constants.js';
import { createNewEditorState } from '../src/js/core/model.js';
import { describeFormat, describeFormatLong, describeScoring, getKeypadTokens, getRingTokens, getRoundLabel, getRowLabel, getScoreUnit, getTileStyle, isStandardFormat, offersX, tokenForKey } from '../src/js/core/scoring.js';
import { computeStatistics, getDisplayRow, getShotValueForMode } from '../src/js/core/stats.js';
import { getSessionTypeLabel } from '../src/js/core/sessionType.js';

describe('Frei wählbarer Höchstwert', () => {
  it('wertet bis zum Höchstwert, X zählt wie der Höchstwert', () => {
    expect(getShotValueForMode('11', 'rings', 'minor', 11)).toBe(11);
    expect(getShotValueForMode('X', 'rings', 'minor', 11)).toBe(11);
    expect(getShotValueForMode('11', 'rings', 'minor', 10)).toBeNull();
    expect(getShotValueForMode('6', 'rings', 'minor', 5)).toBeNull();
  });

  it('liefert die Tasten X, Höchstwert … 0, N/A', () => {
    expect(getRingTokens(11)).toEqual(['X', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0', 'N/A']);
    expect(getRingTokens(3)).toEqual(['X', '3', '2', '1', '0', 'N/A']);
  });

  it('bietet kein X an, wenn die Innenzone als eigene Zahl zählt (höchster Ring + 1)', () => {
    expect(getRingTokens(11, false)).toEqual(['11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0', 'N/A']);
    expect(offersX({ innerScoring: 'plus' })).toBe(false);
    expect(offersX({ innerScoring: 'x' })).toBe(true);
    expect(offersX({ target: null })).toBe(true);
  });

  it('färbt N/A bei Zielscheiben wie bei IPSC (nicht gewertet)', () => {
    expect(getTileStyle('N/A', 'rings', 10)).toBe(IPSC_TILE_STYLES['N/A']);
    expect(getShotValueForMode('N/A', 'rings', 'minor', 10)).toBeNull();
  });

  it('färbt bei 0–10 exakt wie bisher', () => {
    for (let v = 0; v <= 10; v++) expect(getTileStyle(String(v), 'rings', 10)).toBe(RING_TILE_STYLES[String(v)]);
    expect(getTileStyle('X', 'rings', 10)).toBe(RING_TILE_STYLES.X);
  });

  it('färbt den Höchstwert gold und Werte darüber gar nicht', () => {
    expect(getTileStyle('11', 'rings', 11)).toBe(RING_TILE_STYLES['10']);
    expect(getTileStyle('10', 'rings', 11)).toBe(RING_TILE_STYLES['9']);
    expect(getTileStyle('1', 'rings', 11)).toBe(RING_TILE_STYLES['1']);
    expect(getTileStyle('12', 'rings', 11)).toBeNull();
  });

  it('sortiert zweistellige Werte korrekt', () => {
    expect(getDisplayRow(['9', '11', 'X', '10', ''], { sortRoundHitsDesc: true, scoringMode: 'rings' }))
      .toEqual(['X', '11', '10', '9', '']);
  });
});

describe('Statistik mit eigenem Ablauf', () => {
  it('rechnet 4 × 3 mit Wertung 0–11', () => {
    const st = createNewEditorState({ roundsCount: 4, shotsPerRound: 3, ringMax: 11 });
    st.rounds = [['11', '10', '10'], ['11', '11', '9'], ['10', '10', '8'], ['11', '10', 'X']];
    const stats = computeStatistics(st);
    expect(stats.maxTotal).toBe(4 * 3 * 11);
    expect(stats.totalScore).toBe(31 + 31 + 28 + 32);
    expect(stats.totalShots).toBe(12);
    expect(stats.xCount).toBe(1);
    expect(stats.roundStats).toHaveLength(4);
    expect(stats.avgPerSeriesExact).toBe(30.5);
  });

  it('rechnet IPSC mit Papier- und Stahlzielen (Stahl S = 5 Punkte)', () => {
    const st = createNewEditorState({ scoringMode: 'ipsc', ipscFactor: 'major', stages: [{ paperTargets: 2, hitsPerPaper: 2, steelTargets: 2, rounds: [['A', 'C'], ['D', 'M'], ['S'], ['M']] }] });
    // Trefferpunkte 16, zwei Fehler (M) = 20 Strafpunkte -> 0 (nie negativ)
    expect(computeStatistics(st)).toMatchObject({ maxTotal: 30, hitPoints: 16, misses: 2, penalties: 20, totalScore: 0, totalShots: 6 });
  });
});

describe('Beschriftungen', () => {
  it('nennt die Einheit "Ringe" nur bei 0–10, sonst "Punkte"', () => {
    expect(getScoreUnit({ scoringMode: 'rings', ringMax: 10 }).canvasTotal).toBe('GESAMTRINGE');
    expect(getScoreUnit({ scoringMode: 'rings', ringMax: 11 }).canvasTotal).toBe('GESAMTPUNKTE');
    expect(getScoreUnit({ scoringMode: 'ipsc' }).short).toBe('Pkt');
  });

  it('beschreibt IPSC über Ziele', () => {
    const st = createNewEditorState({ scoringMode: 'ipsc', paperTargets: 8, steelTargets: 4 });
    expect(describeFormat(st)).toBe('8 Papier + 4 Stahl');
    expect(describeFormatLong(st)).toBe('8 Papierziele à 2 Treffer + 4 Stahlziele');
    expect(describeFormatLong(createNewEditorState({ scoringMode: 'ipsc', paperTargets: 0, steelTargets: 1 }))).toBe('1 Stahlziel');
    expect(getRoundLabel(st)).toBe('Ziel');
    expect(getRowLabel({ kind: 'steel', index: 3 })).toEqual({ long: 'Stahl 03', short: 'S03' });
    expect(isStandardFormat(createNewEditorState({ scoringMode: 'ipsc' }))).toBe(true);
  });

  it('beschreibt Ablauf, Wertung und Art', () => {
    const st = { roundsCount: 4, shotsPerRound: 3, scoringMode: 'rings', ringMax: 11, sessionType: 'competition' };
    expect(describeFormat(st)).toBe('4 × 3');
    expect(describeScoring(st)).toBe('Punkte 0–11');
    expect(describeScoring({ scoringMode: 'ipsc', ipscFactor: 'major' })).toBe('IPSC Major');
    expect(getSessionTypeLabel(st)).toBe('Bewerb');
    expect(getSessionTypeLabel({})).toBe('Training');
    expect(isStandardFormat(st)).toBe(false);
    expect(isStandardFormat(createNewEditorState())).toBe(true);
  });
});

describe('Grafik-Layout', () => {
  const AREA = { x: 50, y: 478, w: 1820, h: 554 };

  it('ergibt für 10 × 5 exakt das bisherige Layout', () => {
    const L = computeGridLayout(10, 5);
    expect(L).toMatchObject({ cols: 2, rows: 5, scale: 1, rowH: 98, rowGap: 16, colW: 892, tileW: 70, tileH: 68, tileGap: 12 });
    expect(L.startX).toBe(50);
    expect(L.startY).toBe(478);
  });

  it('passt jede Kombination 1–20 × 1–30 in den Grafikbereich', () => {
    for (let r = 1; r <= 20; r++) {
      for (let s = 1; s <= 30; s++) {
        const L = computeGridLayout(r, s);
        const gridW = L.cols * L.colW + (L.cols - 1) * L.colGap;
        const gridH = L.rows * L.rowH + (L.rows - 1) * L.rowGap;
        expect(L.cols * L.rows).toBeGreaterThanOrEqual(r);
        expect(L.startX).toBeGreaterThanOrEqual(AREA.x - 0.01);
        expect(L.startX + gridW).toBeLessThanOrEqual(AREA.x + AREA.w + 0.01);
        expect(L.startY + gridH).toBeLessThanOrEqual(AREA.y + AREA.h + 0.01);
        expect(L.tileW).toBeGreaterThan(14);
        expect(L.perLine).toBeLessThanOrEqual(10);
        expect(L.lines * L.perLine).toBeGreaterThanOrEqual(s);
        expect(L.lines * L.tileH + (L.lines - 1) * L.tileGap).toBeLessThan(L.rowH);
      }
    }
  });

  it('passt bei IPSC bis zu 50 Ziele (30 Papier à 3 + 20 Stahl) in den Grafikbereich', () => {
    for (let t = 1; t <= 50; t++) {
      const L = computeGridLayout(t, 3);
      expect(L.cols * L.rows).toBeGreaterThanOrEqual(t);
      expect(L.startY + L.rows * L.rowH + (L.rows - 1) * L.rowGap).toBeLessThanOrEqual(AREA.y + AREA.h + 0.01);
      expect(L.tileH).toBeGreaterThan(20);
    }
  });
});

describe('Tastenfeld und Tastatur', () => {
  it('bietet je Wertungsart die passenden Tasten an', () => {
    expect(getKeypadTokens(createNewEditorState({ ringMax: 10 }))).toEqual(getRingTokens(10, true));
    expect(getKeypadTokens(createNewEditorState({ scoringMode: 'plates' }))).toEqual(['S', 'M']);
    const ipsc = createNewEditorState({ scoringMode: 'ipsc' });
    expect(getKeypadTokens(ipsc)).toEqual(['A', 'C', 'D', 'M', 'N/A']);
    expect(getKeypadTokens(ipsc, 'steel')).toEqual(['S', 'M']);
  });

  it('übersetzt Tasten bei Ringwertung bis zum Höchstwert', () => {
    const st = createNewEditorState({ ringMax: 10 });
    expect(tokenForKey('7', st)).toBe('7');
    expect(tokenForKey('x', st)).toBe('X');
    expect(tokenForKey('t', st)).toBe('10');
    expect(tokenForKey('+', st)).toBe('10');
    expect(tokenForKey('*', st)).toBe('10');
    expect(tokenForKey('n', st)).toBe('N/A');
    expect(tokenForKey('e', st)).toBeNull(); // 11 liegt über dem Höchstwert
    expect(tokenForKey('e', createNewEditorState({ ringMax: 11 }))).toBe('11');
    expect(tokenForKey('a', st)).toBeNull();
    expect(tokenForKey('9', { ...st, ringMax: 5 })).toBeNull();
  });

  it('übersetzt Tasten bei Fallscheiben und IPSC', () => {
    const plates = createNewEditorState({ scoringMode: 'plates' });
    expect(['s', 't', '1'].map(k => tokenForKey(k, plates))).toEqual(['S', 'S', 'S']);
    expect(['m', 'f', '0'].map(k => tokenForKey(k, plates))).toEqual(['M', 'M', 'M']);
    expect(tokenForKey('n', plates)).toBeNull();
    const ipsc = createNewEditorState({ scoringMode: 'ipsc' });
    expect(tokenForKey('c', ipsc)).toBe('C');
    expect(tokenForKey('n', ipsc)).toBe('N/A');
    expect(tokenForKey('s', ipsc)).toBeNull();
    expect(tokenForKey('s', ipsc, 'steel')).toBe('S');
    expect(tokenForKey('a', ipsc, 'steel')).toBeNull();
    expect(tokenForKey('', ipsc)).toBeNull();
  });
});

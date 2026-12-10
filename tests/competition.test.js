import { describe, expect, it } from 'vitest';
import {
  fitText, formatAwardResult, formatPlacement, getAwardResultParts, getCompetitionName, getManualHitFactor, getPlacementColor, getPlacementParts, getReportTitle,
  hasCompetitionReport, normalizeAwardResult, normalizeCompetitionFields, normalizePlacementNumber, wrapText
} from '../src/js/core/competition.js';
import { buildReportFilename } from '../src/js/core/format.js';
import { cloneSessionToEditor, createNewEditorState } from '../src/js/core/model.js';

const measure = (t) => t.length; // 1 Zeichen = 1 Einheit

describe('Bewerbsdaten', () => {
  it('normalisiert Platz und Teilnehmer', () => {
    expect(normalizePlacementNumber('3')).toBe(3);
    expect(normalizePlacementNumber(' 24 ')).toBe(24);
    expect(normalizePlacementNumber('0')).toBe('');
    expect(normalizePlacementNumber('2,5')).toBe('');
    expect(normalizePlacementNumber('abc')).toBe('');
    expect(normalizePlacementNumber(null)).toBe('');
  });

  it('begrenzt Name und Bericht', () => {
    const f = normalizeCompetitionFields({ competitionName: 'x'.repeat(200), competitionReport: 'y'.repeat(5000) });
    expect(f.competitionName).toHaveLength(80);
    expect(f.competitionReport).toHaveLength(3000);
  });

  it('zeigt Bewerbsdaten nur bei Bewerben', () => {
    const base = { competitionName: ' VM KK ', placement: 3, participants: 24, competitionReport: 'Text' };
    expect(getCompetitionName({ ...base, sessionType: 'competition' })).toBe('VM KK');
    expect(getCompetitionName({ ...base, sessionType: 'training' })).toBe('');
    expect(formatPlacement({ ...base, sessionType: 'competition' })).toBe('Platz 3 von 24');
    expect(formatPlacement({ ...base, sessionType: 'competition', participants: '' })).toBe('Platz 3');
    expect(formatPlacement({ ...base, sessionType: 'training' })).toBe('');
    expect(hasCompetitionReport({ ...base, sessionType: 'competition' })).toBe(true);
    expect(hasCompetitionReport({ ...base, sessionType: 'competition', competitionReport: '  ' })).toBe(false);
  });

  it('liefert Teile und Farbe für die Platzierung in der Grafik', () => {
    expect(getPlacementParts({ sessionType: 'competition', placement: 1, participants: 12 }))
      .toEqual({ rank: '1', of: ' / 12', rankNumber: 1 });
    expect(getPlacementParts({ sessionType: 'competition', placement: 7 }).of).toBe('');
    expect(getPlacementParts({ sessionType: 'competition' })).toBeNull();
    expect(getPlacementColor(1)).not.toBe(getPlacementColor(4));
  });

  it('bleibt beim Speichern und Laden erhalten', () => {
    const st = createNewEditorState({ sessionType: 'competition', competitionName: 'LM', placement: '2', participants: 30, competitionReport: 'Gut' });
    expect(cloneSessionToEditor(st)).toMatchObject({ competitionName: 'LM', placement: 2, participants: 30, competitionReport: 'Gut' });
    expect(cloneSessionToEditor({})).toMatchObject({ competitionName: '', placement: '', participants: '', competitionReport: '' });
  });

  it('benennt die Bericht-Datei nach dem Bewerb', () => {
    expect(buildReportFilename({ date: '2026-11-29', competitionName: 'Vereinsmeisterschaft KK', weaponName: 'X' }))
      .toBe('2026-11-29_Bewerbsbericht_Vereinsmeisterschaft-KK.png');
    expect(buildReportFilename({ date: '', weaponName: '' })).toBe('bewerb_Bewerbsbericht_Bewerb.png');
  });
});

describe('Textumbruch für den Bericht', () => {
  it('bricht nach Wörtern um und erhält Absätze', () => {
    expect(wrapText('eins zwei drei vier', 9, measure)).toEqual(['eins zwei', 'drei vier']);
    expect(wrapText('a b\n\nc', 10, measure)).toEqual(['a b', '', 'c']);
    expect(wrapText('', 10, measure)).toEqual([]);
  });

  it('trennt überlange Wörter hart', () => {
    expect(wrapText('abcdefghij', 4, measure)).toEqual(['abcd', 'efgh', 'ij']);
  });

  it('kürzt einzeilige Texte mit Auslassungszeichen', () => {
    expect(fitText('kurz', 10, measure)).toBe('kurz');
    expect(fitText('Vereinsmeisterschaft', 8, measure)).toBe('Vereins…');
  });
});

describe('Siegerehrung & weitere Arten', () => {
  it('Gesamtergebnis: Komma, Leerzeichen, Grenzen', () => {
    expect(normalizeAwardResult('1124')).toBe(1124);
    expect(normalizeAwardResult('1 124,5')).toBe(1124.5);
    expect(normalizeAwardResult('5,123456')).toBe(5.1235);
    expect(normalizeAwardResult(5.5)).toBe(5.5);
    ['', null, undefined, 'abc', '-1', '100000'].forEach(v => expect(normalizeAwardResult(v)).toBe(''));
  });

  it('Gesamtergebnis: Tausenderpunkt bei Ringen/Punkten, Dezimalpunkt beim Hit Factor', () => {
    expect(normalizeAwardResult('1.200')).toBe(1200);
    expect(normalizeAwardResult('1.024,5')).toBe(1024.5);
    expect(normalizeAwardResult('12.345')).toBe(12345);
    expect(normalizeAwardResult('512.5')).toBe(512.5);
    expect(normalizeAwardResult('1.2')).toBe(1.2);
    expect(normalizeAwardResult('5.123', { hitFactor: true })).toBe(5.123);
    expect(normalizeAwardResult('5,123', { hitFactor: true })).toBe(5.123);
    expect(normalizeAwardResult(5.123)).toBe(5.123); // gespeicherte Zahl bleibt
    expect(normalizeCompetitionFields({ awardResult: '1.124', awardMax: '1.200' })).toMatchObject({ awardResult: 1124, awardMax: 1200 });
    expect(normalizeCompetitionFields({ scoringMode: 'ipsc', awardResult: '5.123', manualHitFactor: '6.789' }))
      .toMatchObject({ awardResult: 5.123, manualHitFactor: 6.789 });
  });

  it('Gesamtergebnis nur bei der Siegerehrung, mit Einheit je Wertung', () => {
    expect(formatAwardResult({ sessionType: 'ceremony', awardResult: 512 })).toBe('512 Ringe');
    expect(formatAwardResult({ sessionType: 'ceremony', awardResult: 512, ringMax: 11 })).toBe('512 Punkte');
    expect(formatAwardResult({ sessionType: 'ceremony', awardResult: 5.5, scoringMode: 'ipsc' })).toBe('HF 5,5000');
    expect(formatAwardResult({ sessionType: 'ceremony', awardResult: 5.5, scoringMode: 'ipsc' }, { withUnit: false })).toBe('5,5000');
    expect(formatAwardResult({ sessionType: 'competition', awardResult: 512 })).toBe('');
    expect(formatAwardResult({ sessionType: 'ceremony', awardResult: '' })).toBe('');
  });

  it('Siegerehrung ohne IPSC: Höchstwert der Gesamtwertung (optional)', () => {
    expect(formatAwardResult({ sessionType: 'ceremony', awardResult: 1124.5, awardMax: 1200 })).toBe('1124,5 / 1200 Ringe');
    expect(formatAwardResult({ sessionType: 'ceremony', awardResult: 1124, awardMax: 1200 }, { withUnit: false })).toBe('1124 / 1200');
    expect(getAwardResultParts({ sessionType: 'ceremony', awardResult: 512, awardMax: '550', ringMax: 11 })).toEqual({ value: '512', max: '550' });
    // IPSC: kein Höchstwert; ohne Ergebnis auch kein Höchstwert
    expect(formatAwardResult({ sessionType: 'ceremony', scoringMode: 'ipsc', awardResult: 5.5, awardMax: 9 })).toBe('HF 5,5000');
    expect(getAwardResultParts({ sessionType: 'ceremony', awardResult: '', awardMax: 1200 })).toBeNull();
    // Speichern: Höchstwert nur bei der Siegerehrung ohne IPSC
    expect(cloneSessionToEditor({ sessionType: 'ceremony', awardResult: '1124', awardMax: '1200' }).awardMax).toBe(1200);
    expect(cloneSessionToEditor({ sessionType: 'ceremony', scoringMode: 'ipsc', awardMax: '1200' }).awardMax).toBe('');
    expect(cloneSessionToEditor({ sessionType: 'competition', awardMax: '1200' }).awardMax).toBe('');
  });

  it('Hit Factor von Hand nur beim IPSC-Bewerb', () => {
    expect(getManualHitFactor({ sessionType: 'competition', scoringMode: 'ipsc', manualHitFactor: '5,12345' })).toBe(5.1235);
    expect(getManualHitFactor({ sessionType: 'competition', scoringMode: 'ipsc', manualHitFactor: '' })).toBeNull();
    expect(getManualHitFactor({ sessionType: 'training', scoringMode: 'ipsc', manualHitFactor: 5 })).toBeNull();
    expect(getManualHitFactor({ sessionType: 'competition', manualHitFactor: 5 })).toBeNull();
    expect(cloneSessionToEditor({ sessionType: 'competition', scoringMode: 'ipsc', manualHitFactor: '4,2' }).manualHitFactor).toBe(4.2);
    expect(cloneSessionToEditor({ sessionType: 'training', scoringMode: 'ipsc', manualHitFactor: '4,2' }).manualHitFactor).toBe('');
    expect(cloneSessionToEditor({ sessionType: 'competition', manualHitFactor: '4,2' }).manualHitFactor).toBe('');
  });

  it('Name, Platz und Notiz je Art', () => {
    const st = (sessionType) => ({ sessionType, competitionName: ' Cup ', placement: 1, participants: 9, competitionReport: 'Text' });
    expect(getCompetitionName(st('training'))).toBe('');
    ['competition', 'dryfire', 'course', 'ceremony'].forEach(t => expect(getCompetitionName(st(t))).toBe('Cup'));
    expect(formatPlacement(st('ceremony'))).toBe('Platz 1 von 9');
    expect(formatPlacement(st('dryfire'))).toBe('');
    expect(hasCompetitionReport(st('course'))).toBe(true);
    expect(hasCompetitionReport(st('training'))).toBe(false);
    expect(getReportTitle(st('competition'))).toBe('Bewerbsbericht');
    expect(getReportTitle(st('ceremony'))).toBe('Notiz');
  });
});

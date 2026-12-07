import { describe, expect, it } from 'vitest';
import {
  fitText, formatPlacement, getCompetitionName, getPlacementColor, getPlacementParts, hasCompetitionReport,
  normalizeCompetitionFields, normalizePlacementNumber, wrapText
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
      .toEqual({ rank: '1.', of: ' / 12', rankNumber: 1 });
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

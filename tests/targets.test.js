import { describe, expect, it } from 'vitest';
import {
  defaultTargets, describeScoredTarget, describeScoring, describeTarget, getInnerLabel, getTargetGeometry, iconFaceForTarget, resolveScoring,
  sanitizeTarget, sanitizeTargetList, scoringOptions, TARGET_TEMPLATES, targetCodeFromName, templateForGeometry
} from '../src/js/core/targets.js';
import { ringRadius } from '../src/js/core/shotPlot.js';

const byId = (id) => defaultTargets().find(t => t.id === id);
const X = { innerScoring: 'x' };
const PLUS = { innerScoring: 'plus' };

describe('Scheiben (Stammdaten)', () => {
  it('Vorlagen: übliche Scheiben, nur Maße', () => {
    expect(defaultTargets().map(t => [t.id, t.name])).toEqual([
      ['tg_precision', 'Präzision'], ['tg_duel', 'Schnellfeuer'], ['tg_lp', 'Luftpistole'], ['tg_lp10', 'Luftpistole 10 m (ISSF)']
    ]);
    expect(defaultTargets()).toEqual(TARGET_TEMPLATES);
    defaultTargets().forEach(t => ['scaled', 'ringMax', 'innerScoring'].forEach(field => expect(t).not.toHaveProperty(field)));
    expect(describeTarget(byId('tg_precision'))).toBe('Ø 500 mm, Ringbreite 25 mm · 10 Ringe');
    expect(describeTarget(byId('tg_lp'))).toBe('Ø 120 mm, Ringbreite 5 mm · 11 Ringe');
    expect(describeTarget(null)).toBe('');
  });
  it('Maße der Luftpistole 10 m (ISSF)', () => {
    const issf = getTargetGeometry(byId('tg_lp10'));
    expect(ringRadius(issf, 1) * 2).toBe(155.5);
    expect(ringRadius(issf, 7) * 2).toBe(59.5);
    expect(issf.border).toBe(0.8);
  });
  it('prüft Eingaben', () => {
    expect(sanitizeTarget({ name: '' })).toBeNull();
    const t = sanitizeTarget({ name: 'Eigene', rings: '9', topDiameter: '30,5', ringWidth: 'x', innerDiameter: 999, blackFrom: 50 });
    expect(t).toMatchObject({ rings: 9, topDiameter: 30.5, ringWidth: 25, innerDiameter: 30.5, blackFrom: 9, code: 'eigene' });
    expect(sanitizeTarget({ name: 'Alt ohne Maße', scaled: false, ringMax: 10 })).toBeNull();
    expect(targetCodeFromName('Präzision 1–11')).toBe('praezision111');
  });
  it('Vorlage zu gleichen Maßen, auch unter anderem Namen', () => {
    expect(templateForGeometry({ ...byId('tg_duel'), id: 'x', name: 'Y', code: 'z' }).id).toBe('tg_duel');
    expect(templateForGeometry({ ...byId('tg_duel'), ringWidth: 41 })).toBeNull();
  });
  it('Kaliber: fehlend oder leer = 9 mm, sonst 4–13 mm', () => {
    const tg = (caliber) => sanitizeTarget({ name: 'K', scaled: true, rings: 10, caliber }).caliber;
    expect(tg(undefined)).toBe(9);
    expect(tg('')).toBe(9);
    expect(tg('  ')).toBe(9);
    expect(tg(null)).toBe(9);
    expect(tg('4,5')).toBe(4.5);
    expect(tg(5.6)).toBe(5.6);
    expect(tg(2)).toBe(4);   // Untergrenze
    expect(tg(20)).toBe(13); // Obergrenze
    expect(tg('x')).toBe(9); // ungültig → Standard
    expect(tg(4)).toBe(4);   // gespeicherte 4 mm bleiben
  });
  it('Liste: doppelte Namen und IDs', () => {
    const list = sanitizeTargetList([{ id: 'a', name: 'A' }, { id: 'a', name: 'B' }, { id: 'c', name: 'a' }, null]);
    expect(list.map(t => t.name)).toEqual(['A', 'B']);
    expect(list[1].id).not.toBe('a');
  });
});

describe('Punkte einer Ringwertung', () => {
  it('Höchstwert folgt aus den Ringen, Innenzone als X oder eigene Zahl', () => {
    expect(resolveScoring(byId('tg_precision'), X)).toEqual({ innerScoring: 'x', ringMax: 10 });
    expect(resolveScoring(byId('tg_precision'), { ...PLUS, ringMax: 5 })).toEqual({ innerScoring: 'plus', ringMax: 11 });
    expect(resolveScoring(byId('tg_lp'), PLUS).ringMax).toBe(12);
    // ohne Innenzone keine eigene Zahl
    expect(resolveScoring({ ...byId('tg_precision'), innerDiameter: 0 }, PLUS)).toEqual({ innerScoring: 'x', ringMax: 10 });
  });
  it('ohne Scheibe zählt der angegebene Höchstwert (1 bis 20, sonst 10)', () => {
    expect([5, '7', 99, 0, '', null, 'x'].map(ringMax => resolveScoring(null, { ...PLUS, ringMax }).ringMax)).toEqual([5, 7, 20, 10, 10, 10, 10]);
    expect(resolveScoring(null, PLUS).innerScoring).toBe('x');
  });
  it('als Kurztext, mit und ohne Namen der Scheibe', () => {
    expect(describeScoring(byId('tg_precision'), X)).toBe('1–10 + X');
    expect(describeScoring(byId('tg_precision'), PLUS)).toBe('1–11');
    expect(describeScoring({ ...byId('tg_precision'), innerDiameter: 0 }, X)).toBe('1–10');
    expect(describeScoring(null, { ringMax: 5 })).toBe('0–5');
    expect(describeScoredTarget(byId('tg_lp'), PLUS)).toBe('Luftpistole 1–12');
    expect(describeScoredTarget({ ...byId('tg_lp'), name: 'Vereinsscheibe 1–12' }, PLUS)).toBe('Vereinsscheibe 1–12');
    expect(describeScoredTarget(null, { ringMax: 10 })).toBe('Ringe 0–10');
    expect(scoringOptions(byId('tg_lp')).map(o => o.ringMax)).toEqual([11, 12]);
    expect(scoringOptions({ ...byId('tg_lp'), innerDiameter: 0 })).toHaveLength(1);
  });
  it('Eintrag der Innenzone: X bzw. eigene Zahl; ohne Scheibe keine Maße', () => {
    expect(getTargetGeometry(byId('tg_precision')).innerToken).toBe('X');
    expect(getTargetGeometry(byId('tg_precision'), 'plus').innerToken).toBe('11');
    expect(getTargetGeometry(byId('tg_lp'), 'plus')).toMatchObject({ innerToken: '12', ringMax: 12 });
    expect(getTargetGeometry(null)).toBeNull();
  });
  it('Bezeichnung und Symbol', () => {
    expect(getInnerLabel(byId('tg_lp'))).toEqual({ long: 'Mitte', short: 'Mitte' });
    expect(getInnerLabel(byId('tg_duel'))).toEqual({ long: 'Innenzehner', short: 'X' });
    expect(getInnerLabel(null)).toEqual({ long: 'Innenzehner', short: 'X' });
    expect(['tg_duel', 'tg_lp', 'tg_lp10', 'tg_precision', 'keine'].map(id => iconFaceForTarget(byId(id) || null))).toEqual(['duel', 'lp', 'lp', 'precision', 'precision']);
  });
});

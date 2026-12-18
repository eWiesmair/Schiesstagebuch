import { describe, expect, it } from 'vitest';
import {
  defaultTargets, describeTarget, describeTargetScoring, findTargetForLink, getInnerLabel, getTargetGeometry, iconFaceForTarget,
  legacyProfileTargetId, legacySessionTarget, sanitizeTarget, sanitizeTargetList, TARGET_TEMPLATES, targetCodeFromName
} from '../src/js/core/targets.js';
import { getPlotFace, ringRadius, scoreShot } from '../src/js/core/shotPlot.js';
import { createNewEditorState } from '../src/js/core/model.js';

const byId = (id) => defaultTargets().find(t => t.id === id);

describe('Scheiben (Stammdaten)', () => {
  it('Vorlagen: übliche Scheiben mit Wertung', () => {
    const names = defaultTargets().map(t => t.name);
    expect(names).toEqual(TARGET_TEMPLATES.map(t => t.name));
    expect(byId('tg_precision_x')).toMatchObject({ scaled: true, rings: 10, ringMax: 10, innerScoring: 'x', code: 'praezision' });
    expect(byId('tg_precision_11')).toMatchObject({ ringMax: 11, innerScoring: 'plus' });
    expect(byId('tg_lp_mitte')).toMatchObject({ rings: 11, ringMax: 11, innerLabel: 'Mitte' });
    expect(byId('tg_lp_12').ringMax).toBe(12);
    expect(byId('tg_rings_10')).toMatchObject({ scaled: false, ringMax: 10, rings: null });
  });
  it('Wertung als Kurztext', () => {
    expect(describeTargetScoring(byId('tg_precision_x'))).toBe('1–10 + X');
    expect(describeTargetScoring(byId('tg_precision_11'))).toBe('1–11');
    expect(describeTargetScoring(byId('tg_lp_mitte'))).toBe('1–11 + X');
    expect(describeTargetScoring(byId('tg_lp_12'))).toBe('1–12');
    expect(describeTargetScoring(sanitizeTarget({ name: 'Wild', scaled: false, ringMax: 5 }))).toBe('0–5');
    expect(describeTarget(byId('tg_precision_x'))).toBe('Wertung 1–10 + X · Ø 500 mm, Ringbreite 25 mm');
    expect(describeTarget(byId('tg_lp_mitte'))).toBe('Wertung 1–11 + X · Ø 120 mm, Ringbreite 5 mm');
  });
  it('Maße wie die bisherigen Scheiben des Trefferbilds', () => {
    const state = (face, ringMax) => createNewEditorState({ scoringMode: 'rings', ringMax, targetType: 'target', targetFace: face });
    [['tg_precision_x', 'precision', 10], ['tg_duel_x', 'duel', 10], ['tg_lp_mitte', 'lp', 11]].forEach(([id, face, max]) => {
      const geo = getTargetGeometry(byId(id));
      const old = getPlotFace(state(face, max));
      ['top', 'rTop', 'step', 'rX', 'blackFrom', 'border', 'caliber'].forEach(k => expect(geo[k]).toBe(old[k]));
      expect(scoreShot(geo, 0, 51, 9).token).toBe(scoreShot(old, 0, 51, 9).token);
    });
    const issf = getTargetGeometry(byId('tg_lp10_x'));
    expect(ringRadius(issf, 1) * 2).toBe(155.5);
    expect(ringRadius(issf, 7) * 2).toBe(59.5);
    expect(issf.border).toBe(0.8);
    expect(getTargetGeometry(byId('tg_rings_10'))).toBeNull();
  });
  it('prüft Eingaben und leitet den Höchstwert ab', () => {
    expect(sanitizeTarget({ name: '' })).toBeNull();
    const t = sanitizeTarget({ name: 'Eigene', scaled: true, rings: '9', topDiameter: '30,5', ringWidth: 'x', innerDiameter: 999, blackFrom: 50, innerScoring: 'plus' });
    expect(t).toMatchObject({ rings: 9, topDiameter: 30.5, ringWidth: 25, innerDiameter: 30.5, blackFrom: 9, ringMax: 10, code: 'eigene' });
    // ohne Innenzone keine eigene Zahl
    expect(sanitizeTarget({ name: 'Ohne', scaled: true, rings: 10, innerDiameter: 0, innerScoring: 'plus' })).toMatchObject({ ringMax: 10, innerScoring: 'x' });
    expect(sanitizeTarget({ name: 'Wild', scaled: false, ringMax: 99 }).ringMax).toBe(20);
    expect(targetCodeFromName('Präzision 1–11')).toBe('praezision111');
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

describe('Scheiben in Wertungsmodus, Aktivität und Foto-Link', () => {
  it('Eintrag der Innenzone: X bzw. eigene Zahl', () => {
    expect(getTargetGeometry(byId('tg_precision_x')).innerToken).toBe('X');
    expect(getTargetGeometry(byId('tg_precision_11')).innerToken).toBe('11');
    expect(getTargetGeometry(byId('tg_lp_12'))).toMatchObject({ innerToken: '12', ringMax: 12 });
  });
  it('Bezeichnung und Symbol', () => {
    expect(getInnerLabel(byId('tg_lp_mitte'))).toEqual({ long: 'Mitte', short: 'Mitte' });
    expect(getInnerLabel(byId('tg_duel_x'))).toEqual({ long: 'Innenzehner', short: 'X' });
    expect(getInnerLabel(null)).toEqual({ long: 'Innenzehner', short: 'X' });
    expect(iconFaceForTarget(byId('tg_duel_11'))).toBe('duel');
    expect(iconFaceForTarget(byId('tg_lp_12'))).toBe('lp');
    expect(iconFaceForTarget(byId('tg_precision_x'))).toBe('precision');
    expect(iconFaceForTarget(byId('tg_rings_10'))).toBe('precision');
  });
  it('alte Daten: Art + Höchstwert → Vorlage, Sonderwerte → Standard der Art', () => {
    expect(legacyProfileTargetId('target', 'duel')).toBe('tg_duel_x');
    expect(legacyProfileTargetId('wild', 'duel')).toBe('tg_rings_10');
    expect(legacySessionTarget('target', 'precision', 11).id).toBe('tg_precision_11');
    expect(legacySessionTarget('target', 'lp', 10).id).toBe('tg_lp_mitte');
    expect(legacySessionTarget('wild', '', 10).id).toBe('tg_rings_10');
    expect(legacySessionTarget('wild', '', 5)).toMatchObject({ id: 'tg_rings_5', scaled: false, ringMax: 5 });
  });
  it('Scheibe zum Link: Kürzel, Höchstwert, bevorzugt die der Aktivität bzw. „als X“', () => {
    const list = defaultTargets();
    expect(findTargetForLink(list, 'praezision').id).toBe('tg_precision_x');
    expect(findTargetForLink(list, 'praezision', 11).id).toBe('tg_precision_11');
    expect(findTargetForLink(list, 'lp', null, 'tg_lp_12').id).toBe('tg_lp_12');
    expect(findTargetForLink(list, 'lp', 13)).toBeNull();
    expect(findTargetForLink(list, 'ringe')).toBeNull(); // ohne Maße nie
    expect(findTargetForLink(list, 'gibtsnicht')).toBeNull();
  });
});

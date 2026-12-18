import { describe, expect, it } from 'vitest';
import { dopeSourceLabel, entryDopePoint, entryGroup, entryPointOf, putEntryPoint, rankCombosForEntry } from '../src/js/core/ballistics/entryDope.js';
import { sanitizeCombo } from '../src/js/core/combos.js';
import { createNewEditorState } from '../src/js/core/model.js';
import { sanitizeTarget, TARGET_TEMPLATES } from '../src/js/core/targets.js';

// Erfundene Beispieldaten (keine echten Messwerte)
const tpl = (id) => sanitizeTarget(TARGET_TEMPLATES.find(t => t.id === id));
const entry = (extra = {}, ys = [-30, -20, -25, -15, -10]) => createNewEditorState({
  scoringMode: 'rings', targetType: 'target', target: tpl('tg_precision_x'), date: '2026-11-08', distance: '100 m',
  rounds: [ys.map(() => '9')],
  shotPlots: ys.map((y, s) => ({ r: 0, s, x: 0, y })),
  ...extra
});
const combo = (extra = {}) => sanitizeCombo({ weaponId: 'w1', caliber: '.22 lr', opticId: 'o1', ammoId: 'a1', sightHeightMm: 55, zeroDistanceM: 50, ...extra });

describe('Messpunkt aus dem Trefferbild', () => {
  it('Gruppe: Distanz in ganzen Metern, Lage in cm (+ = hoch), erst ab 3 Treffern', () => {
    expect(entryGroup(entry())).toEqual({ distanceM: 100, offsetCm: -2, count: 5 });
    expect(entryGroup(entry({ distance: '100 yd' }))).toMatchObject({ distanceM: 91 });
    expect(entryGroup(entry({ distance: '' }))).toEqual({ reason: 'distance' });
    expect(entryGroup(entry({}, [-10, -12]))).toEqual({ reason: 'shots' });
    expect(entryGroup(entry({ shotPlots: [] }))).toEqual({ reason: 'shots' });
  });

  it('Kombination: Waffe vor Kaliber vor Munition', () => {
    const a = combo({ id: 'a', weaponId: 'w2' });
    const b = combo({ id: 'b', ammoId: 'a2' });
    const c = combo({ id: 'c' });
    expect(rankCombosForEntry([a, b, c], { weaponId: 'w1', weaponCaliber: '.22 lr', ammoId: 'a1' }).map(x => x.id)).toEqual(['c', 'b', 'a']);
    expect(rankCombosForEntry([a, b, c], {}).map(x => x.id)).toEqual(['a', 'b', 'c']);
  });

  it('Punkt: gedrehte Klicks + Gruppe tief → mehr Höhe nötig; Fleck-Wetter; ersetzt den Punkt desselben Eintrags', () => {
    const c = combo({ zeroTempC: 12, zeroPressureHpa: 990 });
    const group = entryGroup(entry());
    const p = entryDopePoint({ state: entry(), sessionId: 's1', combo: c, group, clicks: 23, clickMrad: 0.1 });
    expect(p).toMatchObject({ date: '2026-11-08', distanceM: 100, upMrad: 2.5, clicks: 23, offsetCm: -2, tempC: 12, pressureHpa: 990, sessionId: 's1', use: true });
    const once = putEntryPoint(c, p);
    expect(entryPointOf(once, 's1')).toEqual(p);
    const again = putEntryPoint(once, entryDopePoint({ state: entry(), sessionId: 's1', combo: c, group, clicks: 25, clickMrad: 0.1 }));
    expect(again.dope).toHaveLength(1);
    expect(again.dope[0].clicks).toBe(25);
    expect(entryPointOf(again, 'anderer')).toBeNull();
    // Winkel statt Klicks (Optik ohne Klickwert): keine Klickzahl gespeichert
    expect(entryDopePoint({ state: entry(), sessionId: 's1', combo: c, group, clicks: 2.3, clickMrad: 1, isClicks: false })).toMatchObject({ clicks: null, upMrad: 2.5 });
    expect(entryDopePoint({ state: entry(), sessionId: 's1', combo: c, group, clicks: NaN, clickMrad: 0.1 })).toBeNull();
  });

  it('Herkunft in der Liste: Rechner leer, Eintrag vorhanden „aus dem Tagebuch“, gelöscht „aus gelöschtem Eintrag“', () => {
    const ids = new Set(['s_1']);
    const has = (id) => ids.has(id);
    expect(dopeSourceLabel({ sessionId: '' }, has)).toBe('');
    expect(dopeSourceLabel({ sessionId: 's_1' }, has)).toBe('aus dem Tagebuch');
    expect(dopeSourceLabel({ sessionId: 's_2' }, has)).toBe('aus gelöschtem Eintrag');
    // Eintrag aus dem Papierkorb zurück (gleiche id) → wieder „aus dem Tagebuch“
    ids.add('s_2');
    expect(dopeSourceLabel({ sessionId: 's_2' }, has)).toBe('aus dem Tagebuch');
  });
});

// Grafik-Kopf: Zeile „DISTANZ“ je nach Art (Siegerehrung nur, wenn eingetragen; nie bei IPSC)
import { describe, expect, it } from 'vitest';
import { drawHeader } from '../src/js/core/canvas/header.js';
import { createNewEditorState } from '../src/js/core/model.js';

// Zeichenfläche, die nur die geschriebenen Texte festhält
function recordingContext() {
  const texts = [];
  const noop = () => {};
  const target = {
    fillText: (t) => texts.push(String(t)),
    measureText: (t) => ({ width: String(t).length * 20 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop })
  };
  const c = new Proxy(target, {
    get: (obj, key) => (key in obj ? obj[key] : noop),
    set: (obj, key, value) => { obj[key] = value; return true; }
  });
  return { c, texts };
}

const distanceLine = (state) => {
  const { c, texts } = recordingContext();
  drawHeader(c, state);
  return texts.find(t => /^(DISTANZ|ANSCHLAG|SCHIESSHAND)/.test(t)) || null;
};

const st = (extra) => createNewEditorState({ date: '2026-12-07', weaponName: 'Glock 17', ...extra });

describe('Grafik-Kopf: Distanz', () => {
  it('Training und Bewerb: immer, leer mit „–“', () => {
    expect(distanceLine(st({ distance: '25m' }))).toBe('DISTANZ: 25m');
    expect(distanceLine(st({ sessionType: 'competition', distance: '' }))).toBe('DISTANZ: –');
  });

  it('Siegerehrung: nur wenn eingetragen, nicht bei IPSC', () => {
    expect(distanceLine(st({ sessionType: 'ceremony', competitionName: 'Landescup', distance: '50m' }))).toBe('DISTANZ: 50m');
    expect(distanceLine(st({ sessionType: 'ceremony', competitionName: 'Landescup', distance: '' }))).toBeNull();
    expect(distanceLine(st({ sessionType: 'ceremony', scoringMode: 'ipsc', distance: '50m' }))).toBeNull();
  });

  it('DryFire und Weiterbildung: keine Distanz', () => {
    expect(distanceLine(st({ sessionType: 'dryfire', distance: '25m' }))).toBeNull();
    expect(distanceLine(st({ sessionType: 'course', distance: '25m' }))).toBeNull();
  });

  it('Langwaffe mit Anschlag: hinter der Distanz, ohne Distanz allein', () => {
    const rifle = { weaponIcon: 'precision', position: 'prone' };
    expect(distanceLine(st({ ...rifle, distance: '100m' }))).toBe('DISTANZ: 100m · Liegend');
    expect(distanceLine(st({ ...rifle, supportFront: 'bipod', distance: '100m' }))).toBe('DISTANZ: 100m · Liegend · Zweibein');
    expect(distanceLine(st({ ...rifle, distance: '' }))).toBe('ANSCHLAG: Liegend');
    expect(distanceLine(st({ ...rifle, sessionType: 'dryfire' }))).toBe('ANSCHLAG: Liegend');
    expect(distanceLine(st({ ...rifle, weaponIcon: 'pistol', distance: '100m' }))).toBe('DISTANZ: 100m');
  });

  it('IPSC: Schießhand nur bei einer Stage mit Zielen (sonst steht sie in der Tabelle)', () => {
    const ipsc = (...stages) => distanceLine(st({ scoringMode: 'ipsc', stages }));
    const stage = { paperTargets: 2, hand: 'strong' };
    expect(ipsc(stage)).toBe('SCHIESSHAND: Strong Hand');
    expect(ipsc({ paperTargets: 2 })).toBeNull();
    expect(ipsc({ shots: 6, hand: 'strong' })).toBeNull();
    expect(ipsc(stage, stage)).toBeNull();
  });
});

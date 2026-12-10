import { describe, expect, it } from 'vitest';
import { cloneSessionToEditor, createNewEditorState } from '../src/js/core/model.js';
import {
  computeGroupStats, DEFAULT_CALIBER_MM, describeOffset, getInnerToken, getPlotCaliberMm, getPlotFace, getPlotScorings, getViewRadius,
  isSamePlotValue, normalizeCaliberMm,
  normalizeShotPlots, parseCaliberMm, PLOT_FACES, ringRadius, scoreShot
} from '../src/js/core/shotPlot.js';
import { buildPhotoInstructions, buildShotLink, extractShotLink, isShotLink, parseShotLink } from '../src/js/core/shotLink.js';
import { describeShotPlotImage, hasShotPlotImage } from '../src/js/core/canvas/plot.js';
import { buildPlotFilename } from '../src/js/core/format.js';

const P = PLOT_FACES.precision;
const D = PLOT_FACES.duel;
const ringState = (extra = {}) => createNewEditorState({ scoringMode: 'rings', ringMax: 10, targetType: 'target', targetFace: 'precision', ...extra });

describe('Scheibenmaße', () => {
  it('Präzision: Zehn r 25 mm, Ringabstand 25 mm, Ring 1 = 250 mm', () => {
    expect(ringRadius(P, 10)).toBe(25);
    expect(ringRadius(P, 9)).toBe(50);
    expect(ringRadius(P, 7)).toBe(100);
    expect(ringRadius(P, 1)).toBe(250);
  });
  it('Duell: Zehn r 50 mm, Ringabstand 40 mm, Spiegel bis Ring 5 (250 mm)', () => {
    expect(ringRadius(D, 10)).toBe(50);
    expect(ringRadius(D, 5)).toBe(250);
  });
  it('nur Ringwertung 0–10 mit Präzisions- oder Duellscheibe', () => {
    expect(getPlotFace(ringState()).id).toBe('precision');
    expect(getPlotFace(ringState({ targetFace: 'duel' })).id).toBe('duel');
    // Luftpistole 1–11 + Mitte: Höchstwert 11 (Mitte = 11) oder 12 (Mitte = 12)
    expect(getPlotFace(ringState({ targetFace: 'lp', ringMax: 11 })).id).toBe('lp');
    expect(getPlotFace(ringState({ targetFace: 'lp', ringMax: 12 })).id).toBe('lp');
    expect(getPlotFace(ringState({ targetFace: 'lp', ringMax: 10 }))).toBeNull();
    // Bewerbe, in denen der Innenzehner 11 zählt: gleiche Scheibe, X zählt den Höchstwert
    expect(getPlotFace(ringState({ ringMax: 11 })).id).toBe('precision');
    expect(getPlotFace(ringState({ targetFace: 'duel', ringMax: 11 })).id).toBe('duel');
    expect(getPlotFace(ringState({ ringMax: 12 }))).toBeNull();
    expect(getPlotFace(ringState({ ringMax: 9 }))).toBeNull();
    expect(getPlotFace(ringState({ targetType: 'wild' }))).toBeNull();
    expect(getPlotFace(createNewEditorState({ scoringMode: 'ipsc' }))).toBeNull();
  });
});

describe('Ringwert aus Lage und Kaliber', () => {
  it('Linienberührung zählt: Lochrand statt Lochmitte', () => {
    // 51 mm von der Mitte: Lochmitte im 8er, mit 9 mm Kaliber berührt der Rand die 9er-Linie (50 mm)
    expect(scoreShot(P, 51, 0, 9).token).toBe('9');
    expect(scoreShot(P, 60, 0, 9).token).toBe('8');
    // genau auf der Linie gilt als berührt
    expect(scoreShot(P, 54.5, 0, 9).token).toBe('9');
    expect(scoreShot(P, 54.6, 0, 9).token).toBe('8');
  });
  it('Innenzehn, Zehn und daneben', () => {
    expect(scoreShot(P, 0, 0, 9).token).toBe('X');
    expect(scoreShot(P, 0, 17, 9).token).toBe('X');   // 17 − 4,5 = 12,5
    expect(scoreShot(P, 0, -18, 9).token).toBe('10');
    expect(scoreShot(P, 200, 140, 9).token).toBe('1'); // 244,1 − 4,5 = 239,6 ≤ 250
    expect(scoreShot(P, 260, 0, 9).token).toBe('0');
  });
  it('rechnet in beide Richtungen gleich (Abstand)', () => {
    const a = scoreShot(P, -30, -40, 9);
    const b = scoreShot(P, 30, 40, 9);
    expect(a.token).toBe(b.token);
    expect(a.distance).toBe(50);
  });
  it('markiert Grenzfälle unter 2 mm mit beiden Werten', () => {
    const sc = scoreShot(P, 55.5, 0, 9); // wirksam 51 mm → 8, 1 mm neben der 9er-Linie
    expect(sc.token).toBe('8');
    expect(sc.borderline).toEqual({ options: ['9', '8'], gap: 1 });
    expect(scoreShot(P, 65, 0, 9).borderline).toBeNull();
    expect(scoreShot(P, 0, 16, 9).borderline.options).toEqual(['X', '10']);
  });
  it('Wertung top + 1: Innenzehner/Mitte als Zahl statt X, gleiche Kreise', () => {
    expect(scoreShot(P, 0, 0, 9, 11).token).toBe('11');
    expect(scoreShot(P, 0, -18, 9, 11).token).toBe('10');
    expect(scoreShot(P, 0, 16, 9, 11).borderline.options).toEqual(['11', '10']);
    expect(scoreShot(PLOT_FACES.lp, 0, 0, 4.5, 12).token).toBe('12');
    expect(scoreShot(PLOT_FACES.lp, 0, 0, 4.5, 11).token).toBe('X');
    expect(getInnerToken(D, 10)).toBe('X');
    expect(isSamePlotValue(P, 'X', '11')).toBe(true);
    expect(isSamePlotValue(P, '10', '11')).toBe(false);
    expect(getPlotScorings(P)).toEqual([{ ringMax: 10, label: '1–10 + X' }, { ringMax: 11, label: '1–11' }]);
    expect(getPlotScorings(PLOT_FACES.lp)).toEqual([{ ringMax: 11, label: '1–11 + Mitte' }, { ringMax: 12, label: '1–12' }]);
  });
  it('Luftpistolenscheibe 1–11 + Mitte (5-mm-Ringe, 4,5 mm Kaliber)', () => {
    const L = PLOT_FACES.lp;
    expect(ringRadius(L, 11)).toBe(10);
    expect(ringRadius(L, 10)).toBe(15);
    expect(ringRadius(L, 1)).toBe(60);
    expect(scoreShot(L, 0, 0, 4.5).token).toBe('X');      // Mitte
    expect(scoreShot(L, 7.2, 0, 4.5).token).toBe('X');    // 7,2 − 2,25 = 4,95 ≤ 5
    expect(scoreShot(L, 7.5, 0, 4.5).token).toBe('11');
    expect(scoreShot(L, 0, -17, 4.5).token).toBe('10');   // 14,75 ≤ 15
    expect(scoreShot(L, 0, -17.5, 4.5).token).toBe('9');
    expect(scoreShot(L, 62, 0, 4.5).token).toBe('1');
    expect(scoreShot(L, 63, 0, 4.5).token).toBe('0');
    // Grenzfall erst unter 0,5 mm
    expect(scoreShot(L, 0, -17.5, 4.5).borderline).toEqual({ options: ['10', '9'], gap: 0.3 });
    expect(scoreShot(L, 0, -18.5, 4.5).borderline).toBeNull();
    // ohne Kaliber-Angabe: 4,5 mm
    expect(getPlotCaliberMm(ringState({ targetFace: 'lp', ringMax: 11 }))).toBe(4.5);
    expect(getPlotCaliberMm(ringState())).toBe(DEFAULT_CALIBER_MM);
  });
  it('Duellscheibe', () => {
    expect(scoreShot(D, 0, 50, 9).token).toBe('10');
    expect(scoreShot(D, 0, 94, 9).token).toBe('9'); // 89,5 ≤ 90
    expect(scoreShot(D, 0, 100, 9).token).toBe('8'); // 95,5 > 90
  });
});

describe('Kaliber', () => {
  it('erkennt gängige Bezeichnungen', () => {
    expect(parseCaliberMm('9 mm Luger')).toBe(9);
    expect(parseCaliberMm('9x19')).toBe(9);
    expect(parseCaliberMm('9×19')).toBe(9);
    expect(parseCaliberMm('.22 lr')).toBe(5.6);
    expect(parseCaliberMm('22lr')).toBe(5.6);
    expect(parseCaliberMm('.38 Special')).toBe(9.1);
    expect(parseCaliberMm('.357 Magnum')).toBe(9.1);
    expect(parseCaliberMm('.45 ACP')).toBe(11.5);
    expect(parseCaliberMm('.32 S&W long')).toBe(7.9);
    expect(parseCaliberMm('7,65 Browning')).toBe(7.7);
    expect(parseCaliberMm('10mm Auto')).toBe(10);
    expect(parseCaliberMm('')).toBeNull();
    expect(parseCaliberMm('Schrot')).toBeNull();
  });
  it('begrenzt Eingaben und nimmt sonst 9 mm', () => {
    expect(normalizeCaliberMm('5,6')).toBe(5.6);
    expect(normalizeCaliberMm(50)).toBe(13);
    expect(normalizeCaliberMm('abc')).toBe(DEFAULT_CALIBER_MM);
  });
  it('Kaliber der Aktivität: gespeichert, sonst aus Waffe/Munition', () => {
    expect(getPlotCaliberMm({ weaponCaliber: '.22 lr' })).toBe(5.6);
    expect(getPlotCaliberMm({ weaponCaliber: '', ammo: 'Geco 9mm Luger FMJ' })).toBe(DEFAULT_CALIBER_MM);
    expect(getPlotCaliberMm({ plotCaliberMm: 11.5, weaponCaliber: '.22' })).toBe(11.5);
    expect(getPlotCaliberMm({})).toBe(DEFAULT_CALIBER_MM);
  });
});

describe('Lagen im Datenmodell', () => {
  it('behält nur gültige Felder mit Wert, je Feld einmal, gerundet', () => {
    const rounds = [['9', '', '10'], ['8']];
    const out = normalizeShotPlots([
      { r: 0, s: 0, x: 1.234, y: -5.678 },
      { r: 0, s: 0, x: 9, y: 9 },          // doppelt
      { r: 0, s: 1, x: 1, y: 1 },          // Feld leer
      { r: 2, s: 0, x: 1, y: 1 },          // Runde fehlt
      { r: 1, s: 0, x: 999, y: 0 },        // begrenzt
      { r: 0, s: 2, x: 'a', y: 1 },        // ungültig
      null
    ], rounds);
    expect(out).toEqual([{ r: 0, s: 0, x: 1.2, y: -5.7 }, { r: 1, s: 0, x: 400, y: 0 }]);
  });
  it('cloneSessionToEditor übernimmt Lagen nur bei passender Scheibe', () => {
    const src = { ...ringState({ roundsCount: 2, shotsPerRound: 2 }), rounds: [['9', '8'], ['', '']], shotPlots: [{ r: 0, s: 0, x: 40, y: 10 }], plotCaliberMm: 5.6 };
    const st = cloneSessionToEditor(src);
    expect(st.shotPlots).toEqual([{ r: 0, s: 0, x: 40, y: 10 }]);
    expect(st.plotCaliberMm).toBe(5.6);
    expect(cloneSessionToEditor({ ...src, targetFace: 'lp', ringMax: 11 }).shotPlots).toEqual([{ r: 0, s: 0, x: 40, y: 10 }]);
    expect(cloneSessionToEditor({ ...src, ringMax: 12 }).shotPlots).toEqual([]);
    expect(cloneSessionToEditor({ ...src, sessionType: 'dryfire' }).shotPlots).toEqual([]);
    const noPlots = cloneSessionToEditor({ ...src, shotPlots: [] });
    expect(noPlots.plotCaliberMm).toBe('');
  });
});

describe('Gruppe', () => {
  it('mittlerer Treffpunkt, größter Abstand, Beschreibung', () => {
    const g = computeGroupStats([{ x: -10, y: -20 }, { x: -30, y: -20 }, { x: -20, y: -50 }]);
    expect(g.count).toBe(3);
    expect(g.meanX).toBe(-20);
    expect(g.meanY).toBe(-30);
    expect(g.spread).toBe(31.6);
    expect(describeOffset(g.meanX, g.meanY)).toBe('20 mm links, 30 mm tief');
    expect(describeOffset(2, -1)).toBe('mittig');
    expect(describeOffset(12, 4)).toBe('12 mm rechts, 4 mm hoch');
    expect(computeGroupStats([])).toBeNull();
  });
  it('Ausschnitt zeigt Spiegel und alle Treffer, höchstens die ganze Scheibe', () => {
    expect(getViewRadius(P, [])).toBe(125 + 10);
    expect(getViewRadius(P, [{ x: 0, y: -160 }])).toBe(175 + 10);
    expect(getViewRadius(P, [{ x: 0, y: 380 }])).toBe(250 + 10);
    expect(getViewRadius(P, [], { full: true })).toBe(260);
  });
});

describe('Treffer-Link', () => {
  const base = 'https://ewiesmair.github.io/Schiesstagebuch/Schiesstagebuch.html';
  it('Luftpistolenscheibe: scheibe=lp (auch „luftpistole“) hin und zurück', () => {
    const link = buildShotLink(base, { faceId: 'lp', caliberMm: 4.5, shots: [{ x: 1, y: -2 }] });
    expect(link).toContain('scheibe=lp&kal=4.5');
    expect(parseShotLink(link.slice(link.indexOf('#'))).faceId).toBe('lp');
    expect(parseShotLink('#treffer?scheibe=Luftpistole&t=0,0').faceId).toBe('lp');
    expect(buildPhotoInstructions(base)).toContain('scheibe = praezision, duell oder lp');
    expect(parseShotLink('#treffer?scheibe=lp&max=12&t=0,0').ringMax).toBe(12);
    expect(parseShotLink('#treffer?t=0,0').ringMax).toBeNull();
    expect(parseShotLink('#treffer?max=abc&t=0,0').ringMax).toBeNull();
    expect(buildShotLink(base, { faceId: 'duel', ringMax: 11, shots: [{ x: 0, y: 0 }] })).toContain('scheibe=duell&max=11');
  });
  it('liest Scheibe, Kaliber, Serie und Treffer', () => {
    const link = buildShotLink(base, { faceId: 'precision', caliberMm: 9, series: 2, shots: [{ x: -12.5, y: 30 }, { x: 40, y: -5 }] });
    const hash = link.slice(base.length);
    expect(hash).toBe('#treffer?v=1&scheibe=praezision&kal=9&serie=2&t=-12.5,30;40,-5');
    expect(isShotLink(hash)).toBe(true);
    expect(parseShotLink(hash)).toEqual({ ok: true, faceId: 'precision', ringMax: null, caliberMm: 9, series: 2, shots: [{ x: -12.5, y: 30 }, { x: 40, y: -5 }], dropped: 0 });
  });
  it('verträgt kodierte Zeichen, fehlende Angaben und ungültige Treffer', () => {
    const r = parseShotLink('#treffer?scheibe=duell&t=1%2C2%3B3,4;x,5;900,1');
    expect(r.ok).toBe(true);
    expect(r.faceId).toBe('duel');
    expect(r.caliberMm).toBeNull();
    expect(r.series).toBeNull();
    expect(r.shots).toEqual([{ x: 1, y: 2 }, { x: 3, y: 4 }]);
    expect(r.dropped).toBe(2);
    expect(parseShotLink('#treffer?t=1,2&serie=99').series).toBeNull();
  });
  it('meldet Fehler', () => {
    expect(parseShotLink('#treffer?t=').ok).toBe(false);
    expect(parseShotLink('#treffer?v=2&t=1,2').error).toMatch(/neueren App-Version/);
    expect(isShotLink('#home')).toBe(false);
    expect(parseShotLink('#home').ok).toBe(false);
  });
  it('höchstens 20 Treffer', () => {
    const t = Array.from({ length: 25 }, (_, i) => `${i},0`).join(';');
    const r = parseShotLink(`#treffer?t=${t}`);
    expect(r.shots).toHaveLength(20);
    expect(r.dropped).toBe(5);
  });
  it('Auftrag (Claude-Projekt / Gemini-Gem) enthält App-Adresse, Link-Format und Codeblock-Rückfall', () => {
    const text = buildPhotoInstructions(base);
    expect(text).toContain(`${base}#treffer?v=1&scheibe=SCHEIBE&max=HOECHSTWERT`);
    expect(text).toContain('Pflaster');
    expect(text).toContain('y positiv = oben');
    expect(text).toContain('Codeblock');
  });
});

describe('Treffer-Link aus eingefügtem Text', () => {
  const link = '#treffer?v=1&kal=9&t=1,2;3.5,-4';
  it('ganze Adresse, nur Hash oder ohne #', () => {
    expect(extractShotLink(`https://x.github.io/Schiesstagebuch.html${link}`)).toBe(link);
    expect(extractShotLink(link)).toBe(link);
    expect(extractShotLink(link.slice(1))).toBe(link);
  });
  it('mitten in einer KI-Antwort (Markdown-Link, Satzzeichen, &amp;)', () => {
    expect(extractShotLink(`Summe 47. [Im Schießtagebuch übernehmen](https://a.b/S.html${link}).`)).toBe(link);
    expect(extractShotLink('```\nhttps://a.b/S.html#treffer?v=1&amp;t=1,2\n```')).toBe('#treffer?v=1&t=1,2');
  });
  it('kodiert in einer Weiterleitung', () => {
    const wrapped = `https://www.google.com/url?q=${encodeURIComponent(`https://a.b/S.html${link}`)}&sa=D`;
    const out = extractShotLink(wrapped);
    expect(parseShotLink(out).shots).toEqual([{ x: 1, y: 2 }, { x: 3.5, y: -4 }]);
  });
  it('ohne Treffer-Link leer', () => {
    expect(extractShotLink('Hallo')).toBe('');
    expect(extractShotLink('')).toBe('');
  });
});

describe('Trefferbild als PNG', () => {
  const withPlots = () => cloneSessionToEditor({
    ...ringState({ roundsCount: 2, shotsPerRound: 2, withFormat: true }),
    date: '2026-12-10', weaponName: 'CZ Shadow 2',
    rounds: [['10', '9'], ['8', '']],
    shotPlots: [{ r: 0, s: 0, x: 10, y: 0 }, { r: 0, s: 1, x: -40, y: 0 }, { r: 1, s: 0, x: 0, y: -60 }]
  });
  it('nur mit Treffern mit Lage', () => {
    expect(hasShotPlotImage(withPlots())).toBe(true);
    expect(hasShotPlotImage(ringState())).toBe(false);
    expect(hasShotPlotImage({ ...withPlots(), scoringMode: 'ipsc' })).toBe(false);
  });
  it('Farben je Runde, Legende mit Ringsumme, Kennzahlen', () => {
    const d = describeShotPlotImage(withPlots());
    expect(d.shots).toHaveLength(3);
    expect(d.shots[0].color).toBe(d.shots[1].color);
    expect(d.shots[2].color).not.toBe(d.shots[0].color);
    expect(d.legend.map(l => [l.label, l.sum])).toEqual([['R01', 19], ['R02', 8]]);
    expect(d.kpis[0].value).toBe('10 mm links, 20 mm tief');
    expect(d.info[0]).toBe('3 von 3 Treffern mit Lage');
  });
  it('Dateiname', () => {
    expect(buildPlotFilename(withPlots())).toBe('2026-12-10_Trefferbild_CZ-Shadow-2.png');
  });
});

import { describe, expect, it } from 'vitest';
import { cloneSessionToEditor, createNewEditorState } from '../src/js/core/model.js';
import {
  computeGroupStats, DEFAULT_CALIBER_MM, describeGroupAngles, describeOffset, describeTargetFace, getGroupAngles, getPlotCaliberMm, getPlotFace,
  getViewRadius, isSamePlotValue, isSightCorrectionWeapon, MOA_PER_MRAD, normalizeCaliberMm,
  normalizeShotPlots, parseCaliberMm, parseDistance, ringRadius, scoreShot, TARGET_COLORS
} from '../src/js/core/shotPlot.js';
import { getTargetGeometry, sanitizeTarget, TARGET_TEMPLATES } from '../src/js/core/targets.js';
import {
  acceptsLinkShots, buildPhotoInstructions, buildShotLink, describeLinkFormat, extractShotLink, getLinkDay, isShotLink, parseShotLink, planLinkFormat,
  prepareStateForLink
} from '../src/js/core/shotLink.js';
import { describeShotPlotImage, hasShotPlotImage } from '../src/js/core/canvas/plot.js';
import { buildPlotFilename } from '../src/js/core/format.js';

const tpl = (id) => sanitizeTarget(TARGET_TEMPLATES.find(t => t.id === id));
const P = getTargetGeometry(tpl('tg_precision'));
const P11 = getTargetGeometry(tpl('tg_precision'), 'plus');
const D = getTargetGeometry(tpl('tg_duel'));
const L = getTargetGeometry(tpl('tg_lp'));
const ringState = (extra = {}) => createNewEditorState({ scoringMode: 'rings', targetType: 'target', target: tpl('tg_precision'), ...extra });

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
  it('Trefferbild mit jeder Scheibe (Ringwertung), nicht ohne Scheibe', () => {
    expect(getPlotFace(ringState()).id).toBe('tg_precision');
    expect(getPlotFace(ringState({ target: tpl('tg_duel'), innerScoring: 'plus' }))).toMatchObject({ id: 'tg_duel', ringMax: 11, innerToken: '11' });
    expect(getPlotFace(ringState({ target: tpl('tg_lp'), innerScoring: 'plus' }))).toMatchObject({ top: 11, ringMax: 12, innerToken: '12' });
    expect(getPlotFace(ringState({ target: tpl('tg_lp') }))).toMatchObject({ top: 11, ringMax: 11, innerToken: 'X' });
    expect(getPlotFace(ringState({ target: null, innerScoring: 'x' }))).toBeNull();
    expect(getPlotFace(ringState({ targetType: 'wild', target: null, innerScoring: undefined }))).toBeNull(); // alte Wildscheibe: Ringe 0–10 ohne Maße
    expect(getPlotFace(createNewEditorState({ scoringMode: 'ipsc' }))).toBeNull();
    // alte Einträge: Art + Höchstwert → Vorlage
    expect(getPlotFace(cloneSessionToEditor({ targetFace: 'lp', ringMax: 12 }))).toMatchObject({ id: 'tg_lp', ringMax: 12 });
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
  it('Wertung „1–11“: Innenzehner/Mitte als Zahl statt X, gleiche Kreise', () => {
    expect(scoreShot(P11, 0, 0, 9).token).toBe('11');
    expect(scoreShot(P11, 0, -18, 9).token).toBe('10');
    expect(scoreShot(P11, 0, 16, 9).borderline.options).toEqual(['11', '10']);
    expect(scoreShot(getTargetGeometry(tpl('tg_lp'), 'plus'), 0, 0, 4.5).token).toBe('12');
    expect(scoreShot(L, 0, 0, 4.5).token).toBe('X');
    expect(isSamePlotValue(P, 'X', '11')).toBe(true);
    expect(isSamePlotValue(P, '10', '11')).toBe(false);
  });
  it('eigene Scheibe ohne Innenzehner: Mitte zählt den höchsten Ring', () => {
    const own = getTargetGeometry(sanitizeTarget({ name: 'Eigene', rings: 5, topDiameter: 20, ringWidth: 10, innerDiameter: 0 }));
    expect(scoreShot(own, 0, 0, 4.5).token).toBe('5');
    expect(scoreShot(own, 0, 15, 4.5).token).toBe('4');
  });
  it('Luftpistolenscheibe 1–11 + X (5-mm-Ringe, 4,5 mm Kaliber)', () => {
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
    expect(getPlotCaliberMm(ringState({ target: tpl('tg_lp') }))).toBe(4.5);
    expect(getPlotCaliberMm(ringState())).toBe(DEFAULT_CALIBER_MM);
    expect(getPlotCaliberMm({ scoringMode: 'ipsc' })).toBe(DEFAULT_CALIBER_MM);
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
  it('Kaliber des Eintrags: gespeichert, sonst aus Waffe/Munition', () => {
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
  it('behält „Grenzfall bestätigt“ nur als true', () => {
    const rounds = [['9', '8', '7']];
    const out = normalizeShotPlots([{ r: 0, s: 0, x: 1, y: 1, ok: true }, { r: 0, s: 1, x: 2, y: 2, ok: false }, { r: 0, s: 2, x: 3, y: 3, ok: 'ja' }], rounds);
    expect(out).toEqual([{ r: 0, s: 0, x: 1, y: 1, ok: true }, { r: 0, s: 1, x: 2, y: 2 }, { r: 0, s: 2, x: 3, y: 3 }]);
  });
  it('cloneSessionToEditor übernimmt Lagen nur bei passender Scheibe', () => {
    const src = { ...ringState({ roundsCount: 2, shotsPerRound: 2 }), rounds: [['9', '8'], ['', '']], shotPlots: [{ r: 0, s: 0, x: 40, y: 10 }], plotCaliberMm: 5.6 };
    const st = cloneSessionToEditor(src);
    expect(st.shotPlots).toEqual([{ r: 0, s: 0, x: 40, y: 10 }]);
    expect(st.plotCaliberMm).toBe(5.6);
    expect(cloneSessionToEditor({ ...src, target: tpl('tg_lp'), innerScoring: 'plus' }).shotPlots).toEqual([{ r: 0, s: 0, x: 40, y: 10 }]);
    expect(cloneSessionToEditor({ ...src, target: null }).shotPlots).toEqual([]);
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
    const link = buildShotLink(base, { code: 'lp', caliberMm: 4.5, shots: [{ x: 1, y: -2 }] });
    expect(link).toContain('scheibe=lp&kal=4.5');
    expect(parseShotLink(link.slice(link.indexOf('#'))).code).toBe('lp');
    expect(parseShotLink('#treffer?scheibe=Luftpistole&t=0,0').code).toBe('lp');
    expect(parseShotLink('#treffer?scheibe=Präzision&t=0,0').code).toBe('praezision');
    expect(parseShotLink('#treffer?scheibe=Meine-Scheibe&t=0,0').code).toBe('meinescheibe');
    expect(parseShotLink('#treffer?t=0,0').code).toBe('');
    expect(parseShotLink('#treffer?scheibe=lp&max=12&t=0,0').ringMax).toBe(12);
    expect(parseShotLink('#treffer?t=0,0').ringMax).toBeNull();
    expect(parseShotLink('#treffer?max=abc&t=0,0').ringMax).toBeNull();
    expect(buildShotLink(base, { code: 'duel', ringMax: 11, shots: [{ x: 0, y: 0 }] })).toContain('scheibe=duell&max=11');
  });
  it('liest Scheibe, Kaliber, Serie und Treffer', () => {
    const link = buildShotLink(base, { code: 'praezision', caliberMm: 9, series: 2, shots: [{ x: -12.5, y: 30 }, { x: 40, y: -5 }] });
    const hash = link.slice(base.length);
    expect(hash).toBe('#treffer?v=1&scheibe=praezision&kal=9&serie=2&t=-12.5,30;40,-5');
    expect(isShotLink(hash)).toBe(true);
    expect(parseShotLink(hash)).toEqual({ ok: true, code: 'praezision', ringMax: null, caliberMm: 9, series: 2, shots: [{ x: -12.5, y: 30 }, { x: 40, y: -5 }], dropped: 0 });
  });
  it('verträgt kodierte Zeichen, fehlende Angaben und ungültige Treffer', () => {
    const r = parseShotLink('#treffer?scheibe=duell&t=1%2C2%3B3,4;x,5;900,1');
    expect(r.ok).toBe(true);
    expect(r.code).toBe('duell');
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
  it('höchstens 600 Treffer (20 Runden × 30 Schuss); mehr sind „extra“, nicht ungültig', () => {
    const link = (n) => `#treffer?t=${Array.from({ length: n }, (_, i) => `${i % 300},0`).join(';')}`;
    expect(parseShotLink(link(61))).toMatchObject({ shots: { length: 61 }, dropped: 0 });
    expect(parseShotLink(link(61))).not.toHaveProperty('extra');
    const r = parseShotLink(`${link(605)};x,1`);
    expect(r.shots).toHaveLength(600);
    expect([r.extra, r.dropped]).toEqual([5, 1]);
  });
  it('KI-Auftrag enthält App-Adresse, Link-Format, Codeblock-Rückfall und die Regeln gegen erfundene Treffer', () => {
    const text = buildPhotoInstructions(base);
    expect(text).toContain(`${base}#treffer?v=1&scheibe=SCHEIBE&max=HOECHSTWERT`);
    expect(text).toContain('Pflaster');
    expect(text).toContain('y positiv = oben');
    expect(text).toContain('Codeblock');
    ['Erfinde nie einen Treffer', 'bitte um ein neues Foto', 'genau so viele Treffer wie in der Liste'].forEach(t => expect(text).toContain(t));
    expect(text).not.toMatch(/undefined|null|NaN/);
  });
  it('Karte und Datum (optional); ohne beide bleibt das Ergebnis unverändert', () => {
    const link = buildShotLink(base, { shots: [{ x: 1, y: 2 }], card: 'g17-25', date: '2026-12-22' });
    expect(parseShotLink(link.slice(link.indexOf('#')))).toMatchObject({ ok: true, card: 'G17-25', date: '2026-12-22' });
    expect(Object.keys(parseShotLink('#treffer?t=0,0'))).not.toContain('card');
    const today = '2026-12-23';
    expect(getLinkDay({}, today)).toEqual({ day: today, note: '' });
    expect(getLinkDay({ date: today }, today).note).toBe('');
    expect(getLinkDay({ date: '2026-12-22' }, today)).toMatchObject({ day: '2026-12-22', note: expect.stringContaining('Eintrag vom') });
    ['2026-12-24', '2026-02-31', 'DATUM'].forEach(date => {
      expect(getLinkDay({ date }, today)).toMatchObject({ day: today, note: expect.stringContaining('ist ungültig') });
    });
  });
  it('Auftrag nennt Karten mit Kürzel und Scheibe, nie Waffe oder Stand', () => {
    expect(buildPhotoInstructions(base)).not.toContain('karte');
    expect(buildPhotoInstructions(base)).toContain('&datum=DATUM&t=');
    const cards = [{ name: 'K1', profileId: 'p', weaponId: 'w', rangeId: 'r' }];
    const text = buildPhotoInstructions(base, undefined, cards, [{ id: 'p', mode: 'rings', targetId: 'tg_duel', innerScoring: 'x' }]);
    expect(text).toContain('Meine Karten: K1 (scheibe=duell).');
    expect(text).toContain('&serie=SERIE&karte=KARTE&datum=DATUM&t=');
    expect(text).toContain('- karte: Kürzel der Karte');
  });
  it('Auftrag beschreibt die Scheiben aus den Stammdaten (je Kürzel mit Radien und Wertungen)', () => {
    const text = buildPhotoInstructions(base);
    expect(text).toContain('- praezision („Präzision“): Ringe 1–10');
    expect(text).toContain('Innenzehner 12,5 mm · 10 = 25 mm · 7 = 100 mm (Rand des Spiegels)');
    expect(text).toContain('Wertungen: 1–11 + X (max=11), 1–12 (max=12)');
    const own = buildPhotoInstructions(base, [sanitizeTarget({ name: 'Meine 25', code: 'meine', rings: 10, topDiameter: 40, ringWidth: 20, innerDiameter: 0, blackFrom: 0 })]);
    expect(own).toContain('- meine („Meine 25“): Ringe 1–10, ohne schwarzen Spiegel. 10 = 20 mm · jeder weitere Ring +20 mm · 1 = 200 mm');
    expect(own).not.toContain('praezision');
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

describe('Eintrag für den Treffer-Link', () => {
  const today = '2026-12-23';
  const targets = ['tg_precision', 'tg_duel'].map(tpl);
  const open = (extra = {}) => ringState({ withFormat: true, date: today, ...extra });
  const link = (extra = {}) => ({ code: '', ringMax: null, ...extra });
  const prepare = (state, l, extra = {}) => prepareStateForLink(state, l, { targets, today, ...extra });

  it('offener Eintrag passt nur von heute, mit Ablauf und Scheibe', () => {
    expect(acceptsLinkShots(open(), today)).toBe(true);
    expect(acceptsLinkShots(open({ date: '2026-12-01' }), today)).toBe(false);
    expect(acceptsLinkShots(open({ withFormat: false }), today)).toBe(false);
    expect(acceptsLinkShots(open({ target: null, innerScoring: 'x' }), today)).toBe(false);
    expect(acceptsLinkShots(open({ sessionType: 'dryfire' }), today)).toBe(false);
  });
  it('offener Eintrag geht weiter; andere Scheibe nur, solange er leer ist', () => {
    const empty = open();
    expect(prepare(empty, link({ code: 'praezision', ringMax: 11 }))).toBe(empty);
    expect(empty).toMatchObject({ target: { id: 'tg_precision' }, innerScoring: 'plus', ringMax: 11 });
    const started = open({ rounds: [['9', '', '', '', '']] });
    expect(prepare(started, link({ code: 'duell' }))).toBe(started);
    expect(started.target.id).toBe('tg_precision');
  });
  it('sonst neuer Eintrag von heute mit denselben Einstellungen und der Scheibe aus dem Link', () => {
    const old = open({ date: '2026-12-01', sessionType: 'competition', rounds: [['9', '', '', '', '']] });
    const next = prepare(old, link({ code: 'duell' }));
    expect(next).not.toBe(old);
    expect(next).toMatchObject({ date: today, sessionType: 'competition', withFormat: true, target: { id: 'tg_duel' } });
    expect(next.rounds.flat().every(v => !v)).toBe(true);
    expect(old.rounds[0][0]).toBe('9');
  });
  it('Wertungsmodus mit dieser Scheibe geht vor; ohne eigene Scheibe gilt die eingebaute Vorlage', () => {
    const profiles = [{ id: 'sp_duell', mode: 'rings', targetId: 'tg_duel', innerScoring: 'x', targetType: 'target', ipscFactor: 'minor', sortRoundHitsDesc: false, showXCount: true }];
    expect(prepare(open(), link({ code: 'duell' }), { profiles })).toMatchObject({ scoringProfileId: 'sp_duell', target: { id: 'tg_duel' } });
    expect(prepare(open(), link({ code: 'lp' }), { targets: [] }).target.code).toBe('lp');
    // Höchstwert im Link wählt den Modus mit diesen Punkten; fehlt einer, gelten sie nur im Eintrag
    const two = [...profiles, { ...profiles[0], id: 'sp_duell11', innerScoring: 'plus' }];
    expect(prepare(open(), link({ code: 'duell', ringMax: 11 }), { profiles: two })).toMatchObject({ scoringProfileId: 'sp_duell11', ringMax: 11 });
    expect(prepare(open(), link({ code: 'duell', ringMax: 11 }), { profiles })).toMatchObject({ scoringProfileId: '', ringMax: 11 });
  });
});

describe('Ablauf für viele Treffer (Sammelscheibe)', () => {
  const shots = (n) => Array.from({ length: n }, () => ({ x: 0, y: 0 }));
  const state = (extra = {}) => ringState({ withFormat: true, roundsCount: 10, shotsPerRound: 5, ...extra });

  it('61 Treffer, 5 Schuss je Runde: erhöhen auf 30 (3 Runden) oder bei 5 bleiben (13 Runden)', () => {
    const plan = planLinkFormat(state(), { shots: shots(61) });
    expect(plan).toEqual({
      count: 61, perRound: 5,
      options: [{ roundsCount: 3, shotsPerRound: 30, lost: 0 }, { roundsCount: 13, shotsPerRound: 5, lost: 0 }]
    });
    const text = describeLinkFormat(plan);
    expect(text.choices.map(c => c.label)).toEqual(['Auf 30 Schuss erhöhen (3 Runden)', 'Bei 5 Schuss bleiben (13 Runden)']);
    expect(text.choices[0].format).toEqual({ roundsCount: 3, shotsPerRound: 30 });
    expect(text.message).toContain('Der Link enthält 61 Treffer, eine Runde hat 5 Schuss.');
  });
  it('weniger als 30: so viele Schuss wie Treffer; ab der Serie; höchstens 20 Runden', () => {
    expect(planLinkFormat(state(), { shots: shots(12) }).options[0]).toEqual({ roundsCount: 1, shotsPerRound: 12, lost: 0 });
    expect(planLinkFormat(state(), { shots: shots(12), series: 2 }).options[1]).toEqual({ roundsCount: 4, shotsPerRound: 5, lost: 0 });
    const many = planLinkFormat(state(), { shots: shots(150) });
    expect(many.options[1]).toEqual({ roundsCount: 20, shotsPerRound: 5, lost: 50 });
    expect(describeLinkFormat(many).choices[1].label).toBe('Bei 5 Schuss bleiben (20 Runden, 50 Treffer fehlen)');
    expect(planLinkFormat(state(), { shots: shots(600), extra: 3 }).options[0]).toMatchObject({ roundsCount: 20, lost: 3 });
  });
  it('keine Frage: Treffer passen, Eintrag hat schon Treffer, ohne Trefferbild', () => {
    expect(planLinkFormat(state(), { shots: shots(5) })).toBeNull();
    expect(planLinkFormat(state({ rounds: [['9', '', '', '', '']] }), { shots: shots(61) })).toBeNull();
    expect(planLinkFormat(state({ target: null, innerScoring: 'x' }), { shots: shots(61) })).toBeNull();
  });
  it('schon 30 Schuss je Runde: nur „bleiben“, und nur wenn sich die Rundenzahl ändert', () => {
    expect(planLinkFormat(state({ shotsPerRound: 30, roundsCount: 2 }), { shots: shots(61) }).options)
      .toEqual([{ roundsCount: 3, shotsPerRound: 30, lost: 0 }]);
    expect(planLinkFormat(state({ shotsPerRound: 30, roundsCount: 3 }), { shots: shots(61) })).toBeNull();
  });
});

describe('Winkel: Visierkorrektur und Streuung', () => {
  const group = (meanX, meanY, { count = 5, spread = 26 } = {}) => ({ count, meanX, meanY, spread, meanRadius: 10 });
  const st = (extra = {}) => ({ distance: '50m', weaponId: '', weaponName: '', weaponIcon: 'pistol', ...extra });

  it('Distanz aus dem Freitext lesen', () => {
    expect(parseDistance('50m')).toEqual({ meters: 50, label: '50 m' });
    expect(parseDistance(' 50 m ')).toEqual({ meters: 50, label: '50 m' });
    expect(parseDistance('25 Meter')).toEqual({ meters: 25, label: '25 m' });
    expect(parseDistance('100')).toEqual({ meters: 100, label: '100 m' });
    expect(parseDistance('12,5m')).toEqual({ meters: 12.5, label: '12,5 m' });
    expect(parseDistance('100 yd').meters).toBeCloseTo(91.44, 6);
    expect(parseDistance('100 Yards').label).toBe('100 yd');
    expect(parseDistance('')).toBeNull();
    expect(parseDistance(undefined)).toBeNull();
    expect(parseDistance('25m Halle')).toBeNull();
    expect(parseDistance('25/50m')).toBeNull();
    expect(parseDistance('0m')).toBeNull();
    expect(parseDistance('5000 m')).toBeNull();
  });

  it('1 MOA = 1/60°: 1 mrad ≈ 3,4377 MOA', () => {
    expect(MOA_PER_MRAD).toBeCloseTo(3.4377, 4);
  });

  it('Korrektur zeigt, wohin der Treffpunkt verlegt wird – alle vier Richtungen', () => {
    // Treffpunkt links unten → hoch und rechts
    const a = getGroupAngles(st(), group(-18, -25));
    expect(a.correction.up).toEqual({ arrow: '↑', mrad: '0,50', moa: '1,7' });
    expect(a.correction.right).toEqual({ arrow: '→', mrad: '0,36', moa: '1,2' });
    // Treffpunkt rechts oben → tief und links
    const b = getGroupAngles(st(), group(18, 25));
    expect(b.correction.up.arrow).toBe('↓');
    expect(b.correction.right.arrow).toBe('←');
    // links oben / rechts unten
    expect(getGroupAngles(st(), group(-18, 25)).correction.up.arrow).toBe('↓');
    expect(getGroupAngles(st(), group(-18, 25)).correction.right.arrow).toBe('→');
    expect(getGroupAngles(st(), group(18, -25)).correction.up.arrow).toBe('↑');
    expect(getGroupAngles(st(), group(18, -25)).correction.right.arrow).toBe('←');
  });

  it('ohne Abweichung kein Pfeil, Streuung in mrad und MOA', () => {
    const a = getGroupAngles(st({ distance: '100m' }), group(0.2, 0, { spread: 30 }));
    expect(a.correction.up).toEqual({ arrow: '', mrad: '0,00', moa: '0,0' });
    expect(a.correction.right).toEqual({ arrow: '', mrad: '0,00', moa: '0,0' });
    expect(a.spread).toEqual({ mrad: '0,30', moa: '1,0' });
  });

  it('Texte für Editor und Eintrag', () => {
    expect(describeGroupAngles(getGroupAngles(st(), group(-18, -25)))).toEqual([
      'Visier (50 m): ↑ 0,50 mrad (1,7 MOA) · → 0,36 mrad (1,2 MOA)',
      'Streuung 0,52 mrad = 1,8 MOA'
    ]);
    expect(describeGroupAngles(null)).toEqual([]);
  });

  it('Visierzeile nur bei Langwaffen oder ohne Waffe, ab 3 Treffern', () => {
    expect(isSightCorrectionWeapon(st())).toBe(true);
    expect(isSightCorrectionWeapon(st({ weaponName: 'Ruger', weaponIcon: 'precision' }))).toBe(true);
    expect(isSightCorrectionWeapon(st({ weaponName: 'AR15', weaponIcon: 'ar' }))).toBe(true);
    expect(isSightCorrectionWeapon(st({ weaponName: 'CZ Shadow 2', weaponIcon: 'pistol' }))).toBe(false);
    const pistol = getGroupAngles(st({ weaponName: 'CZ Shadow 2', distance: '25m' }), group(-18, -25));
    expect(pistol.correction).toBeNull();
    expect(describeGroupAngles(pistol)).toEqual(['Streuung 1,04 mrad = 3,6 MOA']);
    expect(getGroupAngles(st(), group(-18, -25, { count: 2 })).correction).toBeNull();
    expect(getGroupAngles(st(), group(-18, -25, { count: 1 }))).toBeNull();
  });

  it('ohne lesbare Distanz keine Winkel', () => {
    expect(getGroupAngles(st({ distance: '' }), group(-18, -25))).toBeNull();
    expect(getGroupAngles(st({ distance: 'Halle' }), group(-18, -25))).toBeNull();
    expect(getGroupAngles(st(), null)).toBeNull();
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
    expect(d.kpis).toHaveLength(3); // ohne Distanz keine Winkel
  });
  it('Fehlschüsse (0 ohne Lage) zählen nicht als Treffer', () => {
    const info = (rounds) => describeShotPlotImage(cloneSessionToEditor({ ...withPlots(), rounds })).info[0];
    expect(info([['10', '9'], ['8', '0']])).toBe('3 Treffer  •  1 Fehlschuss');
    expect(info([['10', '9'], ['8', '7']])).toBe('3 von 4 Treffern mit Lage');
    expect(info([['0', '9'], ['8', '']])).toBe('3 von 3 Treffern mit Lage'); // Loch neben den Ringen
    const more = cloneSessionToEditor({ ...withPlots(), roundsCount: 3, rounds: [['10', '9'], ['8', '0'], ['7', '0']] });
    expect(describeShotPlotImage(more).info[0]).toBe('3 von 4 Treffern mit Lage  •  2 Fehlschüsse');
  });
  it('mit Distanz: Streuung als Winkel, Visier-Kachel nur bei Langwaffe und ab 3 Treffern', () => {
    const pistol = describeShotPlotImage({ ...withPlots(), distance: '25m' });
    expect(pistol.kpis).toHaveLength(3);
    expect(pistol.kpis[1].value).toBe('72 mm · 2,88 mrad · 9,9 MOA');
    const rifle = describeShotPlotImage({ ...withPlots(), distance: '50m', weaponName: 'Ruger', weaponIcon: 'precision' });
    expect(rifle.kpis).toHaveLength(4);
    expect(rifle.kpis[3]).toEqual({ label: 'VISIER BEI 50 M (↑ 1,4 · → 0,7 MOA)', value: '↑ 0,40 · → 0,20 mrad' });
  });
  it('Dateiname', () => {
    expect(buildPlotFilename(withPlots())).toBe('2026-12-10_Trefferbild_CZ-Shadow-2.png');
  });
});

describe('Scheibe zum Zeichnen (PNG und Bildschirm)', () => {
  const face = { top: 10, rTop: 25, step: 25, rX: 12.5, blackFrom: 7 };
  const draw = (over = {}, R = 260) => describeTargetFace({ ...face, ...over }, { R, numberSize: 10 });

  it('Spiegel, Ringe außen nach innen und Innenzehner', () => {
    const d = draw();
    expect(d.black).toBe(100); // 7er
    expect(d.rings).toHaveLength(11);
    expect(d.rings[0]).toEqual({ r: 250, color: TARGET_COLORS.dark });
    // Linie des 7ers trennt Papier und Spiegel: noch dunkel, ab dem 8er hell
    expect(d.rings[6]).toEqual({ r: 100, color: TARGET_COLORS.dark });
    expect(d.rings[7]).toEqual({ r: 75, color: TARGET_COLORS.light });
    expect(d.rings[10]).toEqual({ r: 12.5, color: TARGET_COLORS.light, inner: true });
  });

  it('Ringzahlen 1 bis 9, im Spiegel hell, außerhalb des Ausschnitts keine', () => {
    expect(draw().numbers.map(n => n.text)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    expect(draw().numbers.find(n => n.text === '6').color).toBe(TARGET_COLORS.dark);
    expect(draw().numbers.find(n => n.text === '7')).toEqual({ text: '7', r: 87.5, color: TARGET_COLORS.light });
    expect(draw({}, 110).numbers.map(n => n.text)).toEqual(['7', '8', '9']);
    expect(draw({}, 110).rings[0].r).toBe(150);
  });

  it('Scheibe ohne Spiegel bzw. ohne Innenzehner', () => {
    const plain = draw({ blackFrom: 11, rX: 0 });
    expect(plain.black).toBe(null);
    expect(plain.rings).toHaveLength(10);
    expect(plain.rings.every(r => r.color === TARGET_COLORS.dark)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { createNewEditorState } from '../src/js/core/model.js';
import {
  addShot, changeRound, chooseToken, createPlotEdit, describePlotEdit, describeSelected, findShotAt, getEditShot, insertLinkShots,
  placeShot, plotEditResult, removeSelected, selectNextBorder, setCaliber, toggleSelected
} from '../src/js/core/plotEdit.js';
import { MAX_PLOT_MM } from '../src/js/core/shotPlot.js';
import { sanitizeTarget, TARGET_TEMPLATES } from '../src/js/core/targets.js';

const tpl = (id) => sanitizeTarget(TARGET_TEMPLATES.find(t => t.id === id));
const entry = (extra = {}) => createNewEditorState({
  scoringMode: 'rings', targetType: 'target', target: tpl('tg_precision'), withFormat: true, roundsCount: 3, shotsPerRound: 3, plotCaliberMm: 9, ...extra
});
// Präzision, 9 mm: 0 = X, 40 mm = 9, 60 mm = 8, 55 mm = Grenzfall 8/9
const edit = (extra, round) => createPlotEdit(entry(extra), round);
const at = (x, y = 0) => ({ x, y });

describe('Arbeitsstand anlegen', () => {
  it('Kopie des Eintrags, Runde in den Grenzen, ohne Scheibe mit Maßen null', () => {
    const state = entry();
    const work = createPlotEdit(state, 99);
    expect(work).toMatchObject({ round: 2, selected: null, caliber: 9, ringMax: 10, note: '' });
    expect(work.labels).toEqual(['Runde 01', 'Runde 02', 'Runde 03']);
    addShot(work, at(0));
    expect(state.rounds[2]).toEqual(['', '', '']); // Eintrag bleibt bis „Übernehmen“ unverändert
    expect(createPlotEdit(createNewEditorState({ scoringMode: 'ipsc' }))).toBeNull();
  });
  it('Wert, der nicht zur Lage passt, gilt als manuell gewählt', () => {
    const work = edit({ rounds: [['X', '7', ''], ['', '', ''], ['', '', '']], shotPlots: [{ r: 0, s: 0, x: 0, y: 0 }, { r: 0, s: 1, x: 60, y: 0 }] });
    expect(getEditShot(work, 0).manual).toBe(false);
    expect(getEditShot(work, 1).manual).toBe(true);
    setCaliber(work, 5.6);
    expect(work.rounds[0]).toEqual(['X', '7', '']);
  });
});

describe('Treffer setzen', () => {
  it('auf das erste freie Feld, gewertet und ausgewählt; volle Runde und zu weit daneben', () => {
    const work = edit();
    expect(addShot(work, at(0))).toBe('added');
    expect(addShot(work, at(MAX_PLOT_MM + 1))).toBe('outside');
    addShot(work, at(40));
    expect(addShot(work, at(60))).toBe('added');
    expect(work.rounds[0]).toEqual(['X', '9', '8']);
    expect(work.selected).toBe(2);
    expect(addShot(work, at(0))).toBe('full');
  });
  it('verschieben wertet neu, auch nach einem Wert von Hand', () => {
    const work = edit();
    addShot(work, at(55));
    chooseToken(work, '8');
    placeShot(work, 0, at(0));
    expect(work.rounds[0][0]).toBe('X');
    expect(getEditShot(work, 0).manual).toBe(false);
  });
  it('löschen leert Wert und Lage; ohne Auswahl passiert nichts', () => {
    const work = edit();
    addShot(work, at(0));
    removeSelected(work);
    expect(work.rounds[0]).toEqual(['', '', '']);
    expect(work.shots.size).toBe(0);
    expect(() => removeSelected(work)).not.toThrow();
  });
  it('auswählen und abwählen, nur Treffer mit Lage; Rundenwechsel hebt die Auswahl auf', () => {
    const work = edit();
    addShot(work, at(0));
    toggleSelected(work, 0);
    expect(work.selected).toBeNull();
    toggleSelected(work, 1);
    expect(work.selected).toBeNull();
    toggleSelected(work, 0);
    changeRound(work, -1); // schon die erste Runde
    expect(work).toMatchObject({ round: 0, selected: 0 });
    changeRound(work, 1);
    expect(work).toMatchObject({ round: 1, selected: null });
  });
  it('findShotAt: nächster Treffer der gewählten Runde in Reichweite', () => {
    const work = edit();
    addShot(work, at(0));
    addShot(work, at(10));
    expect(findShotAt(work, at(6), 100)).toBe(1);
    expect(findShotAt(work, at(30), 100)).toBeNull();
    changeRound(work, 1);
    expect(findShotAt(work, at(0), 100)).toBeNull();
  });
});

describe('Kaliber und Grenzfälle', () => {
  it('anderes Kaliber wertet neu, Werte von Hand bleiben', () => {
    const work = edit();
    addShot(work, at(53));
    addShot(work, at(53, 1));
    expect(work.rounds[0].slice(0, 2)).toEqual(['9', '9']);
    chooseToken(work, '9');
    setCaliber(work, 4.5);
    expect(work.rounds[0].slice(0, 2)).toEqual(['8', '9']);
  });
  it('Angaben zum gewählten Treffer mit Auswahl beim Grenzfall', () => {
    const work = edit();
    expect(describeSelected(work)).toBeNull();
    addShot(work, at(55));
    const sel = describeSelected(work);
    expect([...sel.options].sort()).toEqual(['8', '9']);
    expect(sel.text).toContain('Schuss 1: ');
    expect(sel.text).toContain('55 mm von der Mitte · 0,5 mm an der Linie');
    chooseToken(work, '9');
    expect(describeSelected(work)).toMatchObject({ token: '9' });
    expect(describeSelected(work).text).toMatch(/manuell gewählt$/);
  });
});

describe('Anzeige', () => {
  it('Ringe, Treffpunkt und Streuung ab zwei Treffern, andere Runden blass', () => {
    const work = edit();
    addShot(work, at(0));
    expect(describePlotEdit(work)).toMatchObject({ title: 'Runde 01 (1/3)', stats: 'Runde 01: 10 Ringe', mean: null });
    addShot(work, at(40));
    const view = describePlotEdit(work);
    expect(view.stats).toBe('Runde 01: 19 Ringe · Treffpunkt 20 mm rechts · Streuung 40 mm');
    expect(view.mean).toEqual({ x: 20, y: 0 });
    expect(view.shots[1]).toMatchObject({ kind: 'active', selected: true, label: '2', slot: 1 });
    changeRound(work, 1);
    expect(describePlotEdit(work).shots.map(s => s.kind)).toEqual(['other', 'other']);
    expect(describePlotEdit(work)).toMatchObject({ stats: 'Runde 02: 0 Ringe', group: null });
  });
  it('Grenzfälle in Ein- und Mehrzahl, von Hand entschiedene zählen nicht', () => {
    const work = edit();
    addShot(work, at(55));
    expect(describePlotEdit(work).stats).toContain('⚠ 1 Grenzfall offen (gelb)');
    addShot(work, at(-55));
    expect(describePlotEdit(work).stats).toContain('⚠ 2 Grenzfälle offen (gelb)');
    chooseToken(work, '9');
    expect(describePlotEdit(work).stats).toContain('⚠ 1 Grenzfall offen (gelb)');
  });
});

describe('Grenzfälle durchklicken und bestätigen', () => {
  // Runde 1: Grenzfall, X, Grenzfall · Runde 2: Grenzfall
  const work3 = () => {
    const work = edit();
    [at(55), at(0), at(-55)].forEach(p => addShot(work, p));
    changeRound(work, 1);
    addShot(work, at(0, 55));
    changeRound(work, -1);
    work.selected = null;
    return work;
  };
  it('Stand je Kachel und offene Grenzfälle aller Runden', () => {
    const work = work3();
    expect(describePlotEdit(work)).toMatchObject({ slots: ['open', null, 'open'], openTotal: 3 });
  });
  it('Wahl bestätigt und springt zum nächsten offenen, auch in die nächste Runde; am Ende bleibt die Auswahl', () => {
    const work = work3();
    expect(selectNextBorder(work)).toBe(true);
    expect([work.round, work.selected]).toEqual([0, 0]);
    expect(describeSelected(work).text).toContain('Grenzfall 1 von 3');
    const auto = work.rounds[0][0];
    expect(chooseToken(work, auto)).toBe('next');
    expect(getEditShot(work, 0)).toMatchObject({ ok: true, manual: false });
    expect([work.round, work.selected]).toEqual([0, 2]);
    expect(describePlotEdit(work).slots).toEqual(['ok', null, 'open']);
    expect(chooseToken(work, '8')).toBe('next');
    expect([work.round, work.selected]).toEqual([1, 0]);
    expect(describeSelected(work).text).toContain('Grenzfall 3 von 3');
    expect(chooseToken(work, '9')).toBe('done');
    expect([work.round, work.selected]).toEqual([1, 0]);
    expect(describePlotEdit(work).openTotal).toBe(0);
    expect(selectNextBorder(work)).toBe(false);
    expect(chooseToken(work, '8')).toBe('stay'); // bereits bestätigt, nochmal geändert
  });
  it('bestätigter Wert bleibt beim Kaliber-Wechsel und nach dem Speichern bestätigt; Verschieben öffnet ihn wieder', () => {
    const work = edit();
    addShot(work, at(55));
    const auto = work.rounds[0][0];
    chooseToken(work, auto);
    expect(describeSelected(work).text).toMatch(/bestätigt$/);
    addShot(work, at(0));
    const { fields } = plotEditResult(work);
    expect(fields.shotPlots).toEqual([{ r: 0, s: 0, x: 55, y: 0, ok: true }, { r: 0, s: 1, x: 0, y: 0 }]);
    const again = createPlotEdit({ ...entry(), ...fields });
    expect(describePlotEdit(again)).toMatchObject({ openTotal: 0, slots: ['ok', null, null] });
    setCaliber(again, 4.5);
    expect(again.rounds[0][0]).toBe(auto);
    placeShot(again, 0, at(56));
    expect(getEditShot(again, 0).ok).toBe(false);
  });
  it('ok wird nur bei Grenzfällen gespeichert', () => {
    const work = edit();
    addShot(work, at(55));
    chooseToken(work, work.rounds[0][0]);
    getEditShot(work, 0).x = 0; // kein Grenzfall mehr
    expect(plotEditResult(work).fields.shotPlots).toEqual([{ r: 0, s: 0, x: 0, y: 0 }]);
  });
});

describe('Treffer aus dem Link', () => {
  const link = (extra = {}) => ({ shots: [at(0), at(40), at(60)], ringMax: null, caliberMm: null, series: null, dropped: 0, ...extra });
  const full = [['9', '9', '9'], ['', '', ''], ['', '', '']];

  it('ohne Serie in die erste leere Runde, mit Kaliber aus dem Link', () => {
    const work = edit({ rounds: full });
    insertLinkShots(work, link({ caliberMm: 5.6 }));
    expect(work).toMatchObject({ round: 1, selected: null, caliber: 5.6 });
    expect(work.rounds).toEqual([['9', '9', '9'], ['X', '9', '8'], ['', '', '']]);
    expect(work.note).toBe('Treffer für Runde 02 aus dem Link geladen. Bitte prüfe sie und tippe auf „Übernehmen“.');
  });
  it('Serie aus dem Link ersetzt vorhandene Treffer samt Lage', () => {
    const work = edit({ rounds: full, shotPlots: [{ r: 0, s: 2, x: 40, y: 0 }] });
    insertLinkShots(work, link({ series: 1, shots: [at(0)], dropped: 1 }));
    expect(work.rounds[0]).toEqual(['X', '', '']);
    expect(work.shots.size).toBe(1);
    expect(work.note).toContain('Runde 01 enthält bereits Treffer. Sie werden ersetzt. 1 von 3 Schuss erkannt. 1 ungültige Angabe(n)');
  });
  it('unbekannte Serie, zu viele Treffer, andere Wertung: Hinweise', () => {
    const work = edit();
    insertLinkShots(work, link({ series: 9, ringMax: 11, shots: [at(0), at(0), at(0), at(0)] }), { targetName: 'Präzision' });
    expect(work.round).toBe(0);
    expect(work.note).toContain('Wertung bis 11 aus dem Link nicht übernommen. Es gilt „Präzision“ (bis 10).');
    expect(work.note).toContain('Serie 9 gibt es im Ablauf nicht (3 Runden).');
    expect(work.rounds).toEqual([['X', 'X', 'X'], ['X', '', ''], ['', '', '']]);
    expect(work.note).toMatch(/^Treffer für Runde 01 bis Runde 02 \(2 Runden\) aus dem Link geladen/);
    expect(work.note).toContain('Die Aufteilung auf die Runden ist willkürlich');
  });
  it('mehr Treffer als eine Runde: folgende leere Runden, belegte bleiben, Rest im Hinweis', () => {
    const work = edit({ rounds: [['', '', ''], ['9', '', ''], ['', '', '']] });
    insertLinkShots(work, link({ shots: Array.from({ length: 8 }, () => at(0)), extra: 2 }));
    expect(work.rounds).toEqual([['X', 'X', 'X'], ['9', '', ''], ['X', 'X', 'X']]);
    expect(work.round).toBe(0);
    expect(work.shots.size).toBe(6);
    expect(work.note).toContain('Treffer für Runde 01 bis Runde 03 (2 Runden)');
    expect(work.note).toContain('10 Treffer erkannt, 6 übernommen. Für 4 ist im Ablauf (3 Runden × 3 Schuss) keine leere Runde mehr frei.');
    expect(plotEditResult(work).fields).not.toHaveProperty('roundsCount');
  });
  it('neuer Ablauf aus dem Link: erst im Ergebnis, letzte Runde unvollständig', () => {
    const work = edit();
    insertLinkShots(work, link({ shots: Array.from({ length: 7 }, () => at(40)) }), { format: { roundsCount: 2, shotsPerRound: 4 } });
    expect(work.rounds).toEqual([['9', '9', '9', '9'], ['9', '9', '9', '']]);
    expect(work.labels).toEqual(['Runde 01', 'Runde 02']);
    expect(plotEditResult(work).fields).toMatchObject({ roundsCount: 2, shotsPerRound: 4, rounds: work.rounds });
    expect(plotEditResult(work).fields.shotPlots).toHaveLength(7);
  });
  it('keine leere Runde: die aktive Runde', () => {
    const work = edit({ rounds: [['9', '', ''], ['9', '', ''], ['9', '', '']] });
    insertLinkShots(work, link(), { activeRound: 1 });
    expect(work.round).toBe(1);
  });
});

describe('Übernehmen', () => {
  it('Werte, Lagen und Kaliber; weiter beim nächsten freien Feld', () => {
    const work = edit();
    addShot(work, at(0));
    expect(plotEditResult(work)).toEqual({
      fields: { rounds: [['X', '', ''], ['', '', ''], ['', '', '']], shotPlots: [{ r: 0, s: 0, x: 0, y: 0 }], plotCaliberMm: 9 },
      next: { round: 0, shot: 1 }
    });
  });
  it('Runde voll: erste Runde mit Platz, sonst Anfang der Runde; ohne Lagen kein Kaliber', () => {
    const a = edit({ rounds: [['9', '9', '9'], ['9', '9', ''], ['9', '9', '9']] }, 2);
    expect(plotEditResult(a)).toMatchObject({ next: { round: 1, shot: 2 }, fields: { plotCaliberMm: '', shotPlots: [] } });
    const b = edit({ rounds: [['9', '9', '9'], ['9', '9', '9'], ['9', '9', '9']] }, 2);
    expect(plotEditResult(b).next).toEqual({ round: 2, shot: 0 });
  });
});

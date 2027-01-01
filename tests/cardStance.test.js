// Anschlag an der Scheibenkarte und im Termin (Zusätze /KH=…/AV=… hinter dem Schlüssel, core/keyExtras.js; Nutzer 2027-01-01)
import { describe, expect, it } from 'vitest';
import { describeAppointment, describePlannedEntry, createStateFromAppointment } from '../src/js/core/appointments.js';
import { createStateFromCard, describeCard, findCardByCode, matchesCardOn, parseCardLink, buildCardLink, sanitizeCard } from '../src/js/core/cards.js';
import { buildBackupObject } from '../src/js/core/backup.js';
import { planBackupRestore } from '../src/js/core/backupPlan.js';
import { DEFAULT_SCORING_PROFILES } from '../src/js/core/profiles.js';
import { buildCardKey, findSameCard, readCardKey, renameCards, resolveShortCodes, sanitizeShortCodes, withShortCode } from '../src/js/core/shortCodes.js';
import { buildPhotoInstructions, parseShotLink } from '../src/js/core/shotLink.js';
import { defaultTargets } from '../src/js/core/targets.js';

const refs = {
  weapons: [{ id: 'w1', name: 'Büchse', icon: 'precision', calibers: ['.308 Win'] }, { id: 'w2', name: 'Pistole', icon: 'pistol', calibers: ['9 mm'] }],
  ranges: [{ id: 'r1', name: 'Stand Nord', distances: ['100m', '25m'] }], ammo: [], profiles: DEFAULT_SCORING_PROFILES, targets: defaultTargets()
};
const codes = sanitizeShortCodes({ weapon: { w1: 'BU', w2: 'PI' }, caliber: { 308: '308', '9x19': '9' }, range: { r1: 'SN' }, profile: { sp_rings: 'P10', sp_ipsc: 'IPMI' } });
const day = '2027-01-02';
const makeCard = (over = {}) => sanitizeCard({ id: 'k1', name: 'X', weaponId: 'w1', caliber: '.308 Win', rangeId: 'r1', distance: '100', profileId: 'sp_rings', ...over });
const prone = makeCard({ position: 'prone', supportFront: 'bipod', supportRear: 'bag' });

describe('Karte mit Anschlag', () => {
  it('speichert nur gültige Angaben; ohne Anschlag fehlen die Felder', () => {
    expect(prone).toMatchObject({ position: 'prone', supportFront: 'bipod', supportRear: 'bag' });
    expect(Object.keys(makeCard())).not.toContain('position');
    expect(makeCard({ position: 'x', supportFront: 'free', supportRear: 'bag', movingTarget: 1 })).not.toHaveProperty('supportRear');
  });

  it('Schlüssel: Zusätze hinter dem Schlüssel, in fester Reihenfolge; Beschreibung mit Kurzform', () => {
    const resolved = resolveShortCodes(codes, refs);
    expect(buildCardKey(prone, resolved, refs.profiles).key).toBe('BU-308-SN-100-P10/KH=LI/AV=BP/AH=RB');
    expect(buildCardKey(makeCard(), resolved, refs.profiles).key).toBe('BU-308-SN-100-P10');
    expect(describeCard(prone, refs)).toBe('Büchse · .308 Win · 100m · Liegend · Zweibein · Rear Bag / Squeeze Bag · Ringwertung · Stand Nord');
  });

  it('umbenennen behält die Zusätze; gleiche Kombination mit anderem Anschlag ist eine andere Karte', () => {
    const named = { ...prone, name: 'BU-308-SN-100-P10/KH=LI/AV=BP/AH=RB' };
    expect(renameCards([named], withShortCode(codes, 'weapon', 'w1', 'B2'), refs).cards[0].name).toBe('B2-308-SN-100-P10/KH=LI/AV=BP/AH=RB');
    expect(findSameCard([named], { ...named, id: 'k2' }).id).toBe('k1');
    expect(findSameCard([named], makeCard({ id: 'k2', position: 'sitting' }))).toBeNull();
    expect(findSameCard([named], makeCard({ id: 'k2' }))).toBeNull();
  });

  it('finden: Reihenfolge der Zusätze und O/0, I/1 egal; Karte ohne Zusatz nur ohne Zusatz', () => {
    const cards = [{ name: 'BU-308-SN-100-P10/KH=LI/AV=BP' }, { name: 'BU-308-SN-100-P10' }];
    expect(findCardByCode(cards, 'bu-3O8-sn-100-p10/av=bp/kh=l1').name).toBe('BU-308-SN-100-P10/KH=LI/AV=BP');
    expect(findCardByCode(cards, 'BU-308-SN-100-P10').name).toBe('BU-308-SN-100-P10');
  });

  it('passt nur zu Einträgen mit demselben Anschlag (F2 A); neuer Eintrag übernimmt ihn', () => {
    const state = createStateFromCard(prone, refs, { day });
    expect(state).toMatchObject({ position: 'prone', supportFront: 'bipod', supportRear: 'bag' });
    expect(matchesCardOn(state, prone, refs, day)).toBe(true);
    expect(matchesCardOn({ ...state, position: 'sitting' }, prone, refs, day)).toBe(false);
    expect(matchesCardOn({ ...state, position: '', supportFront: '', supportRear: '' }, prone, refs, day)).toBe(false);
    expect(matchesCardOn(state, makeCard(), refs, day)).toBe(true); // Karte ohne Anschlag passt zu jedem
  });

  it('Links: QR-Code und KI-Link tragen das Kürzel samt Zusätzen', () => {
    const name = 'BU-308-SN-100-P10/KH=LI/AV=BP';
    const link = buildCardLink('https://example.org/app.html', name);
    expect(parseCardLink(link.slice(link.indexOf('#')))).toMatchObject({ ok: true, code: name });
    expect(parseShotLink(`#treffer?v=1&t=1,2&karte=${name}`).card).toBe(name);
    const text = buildPhotoInstructions('https://example.org/app.html', refs.targets, [{ ...prone, name }], refs.profiles);
    expect(text).toContain('zweite, kleinere Zeile stehen, die mit / beginnt');
    expect(buildPhotoInstructions('https://example.org/app.html', refs.targets, [makeCard({ name: 'BU-308-SN-100-P10' })], refs.profiles)).not.toContain('zweite, kleinere Zeile');
  });
});

describe('Backup', () => {
  it('Karte mit Anschlag: Export und Einlesen behalten Kürzel und Anschlag', () => {
    const named = { ...prone, name: 'BU-308-SN-100-P10/KH=LI/AV=BP/AH=RB' };
    const backup = JSON.parse(JSON.stringify(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [], targetCards: [named] })));
    expect(backup.targetCards).toEqual([named]);
    const res = planBackupRestore({ sessions: [], settings: {} }, backup, { nowIso: '2027-01-02T10:00:00.000Z' });
    expect(JSON.stringify(res)).toContain('"name":"BU-308-SN-100-P10/KH=LI/AV=BP/AH=RB"');
    expect(JSON.stringify(res)).toContain('"supportRear":"bag"');
  });
});

describe('Schlüssel mit Zusätzen lesen', () => {
  const read = (text) => readCardKey(text, codes, refs);
  it('Ablauf als Zusatz oder wie bisher dahinter; Anschlag geprüft', () => {
    expect(read('BU-308-SN-100-P10/AB=3x10/KH=LI')).toMatchObject({ key: 'BU-308-SN-100-P10', format: '3x10', problems: [], card: { name: 'BU-308-SN-100-P10/KH=LI', position: 'prone' } });
    expect(read('BU-308-SN-100-P10-3x10')).toMatchObject({ format: '3x10', card: { name: 'BU-308-SN-100-P10' } });
    expect(read('BU-308-SN-100-P10-2x5/KH=SI')).toMatchObject({ format: '2x5', card: { position: 'sitting' } });
  });
  it('unzulässiger Zusatz: Hinweis, der Rest gilt (F5 A)', () => {
    expect(read('PI-9-SN-25-P10/KH=LI')).toMatchObject({ card: { name: 'PI-9-SN-25-P10' }, problems: ['Anschlag (KH) nur bei Langwaffen'] });
    expect(read('BU-308-SN-IPMI/KH=LI')).toMatchObject({ card: { name: 'BU-308-SN-IPMI' }, problems: ['Anschlag (KH) nur bei Langwaffen, nicht bei IPSC'] });
    expect(read('BU-308-SN-100-P10/KH=QQ/AV=BP').problems).toEqual(['Körperhaltung „QQ“ unbekannt (KH=LI, SI, KN, HO, ST, RL)']);
    expect(read('XX-308-SN-100-P10/KH=LI').card).toBeNull();
  });
});

describe('Termin mit Anschlag', () => {
  const describe_ = (title, note = '') => describeAppointment({ id: 'e1', date: day, time: '', title, note, location: '' }, codes, refs);
  const stances = (a) => a.entries.map(e => [e.card && e.card.name, e.stance]);

  it('im Titel: Schlüssel mit Ablauf und Anschlag', () => {
    const a = describe_('Training - BU-308-SN-100-P10/AB=3x10/KH=LI/AV=BP');
    expect(a).toMatchObject({ problem: '', card: { name: 'BU-308-SN-100-P10/KH=LI/AV=BP', position: 'prone' }, format: { roundsCount: 3, shotsPerRound: 10 } });
    expect(describe_('Training - PI-9-SN-25-P10/KH=LI').problem).toBe('Anschlag (KH) nur bei Langwaffen');
  });

  it('in der Notiz: am Schlüssel geht vor, allein gilt für alle ohne eigenen (F3 A)', () => {
    const a = describe_('Bewerb - SN - Cup', 'Bewerb 1: BU-308-SN-100-P10/KH=ST\nBewerb 2: BU-308-SN-100-P10\nKH=LI AV = BP\nAB=2x5');
    expect(a.noteProblems).toEqual([]);
    expect(stances(a)).toEqual([
      ['BU-308-SN-100-P10/KH=ST', { position: 'standing' }],
      ['BU-308-SN-100-P10/KH=LI/AV=BP', { position: 'prone', supportFront: 'bipod' }]
    ]);
    expect(a.entries.map(e => e.format && e.format.roundsCount)).toEqual([2, 2]);
    const state = createStateFromAppointment(a, refs, { entry: a.entries[1] });
    expect(state).toMatchObject({ position: 'prone', supportFront: 'bipod' });
    expect(describePlannedEntry(a, a.entries[1]).find(f => f.label === 'Anschlag').value).toBe('Liegend · Zweibein');
  });

  it('Zusatz allein bei einer Pistole: Hinweis, nicht übernommen', () => {
    const a = describe_('Training - SN', 'PI-9-SN-25-P10\nKH=LI');
    expect(a.noteProblems).toEqual(['Anschlag (KH) nur bei Langwaffen']);
    expect(stances(a)).toEqual([['PI-9-SN-25-P10', {}]]);
  });

  it('ohne Schlüssel: Waffe und Anschlag als einzelne Angaben', () => {
    const a = describe_('Training - SN', 'Waffe: BU\nKH=SI');
    expect(a.entries[0].stance).toEqual({ position: 'sitting' });
    expect(createStateFromAppointment(a, refs, { entry: a.entries[0] }).position).toBe('sitting');
  });
});

import { describe, expect, it } from 'vitest';
import { buildCardLink, findCardByCode, parseCardLink, sanitizeCard, sanitizeCardList } from '../src/js/core/cards.js';
import { planBackupRestore } from '../src/js/core/backupPlan.js';
import {
  adoptSuggestions, buildCardKey, cardCodeIds, cardFromKey, findByShortCode, findCodeConflict, findSameCard, listCodeItems,
  normalizeShortCode, renameCards, resolveShortCodes, sanitizeShortCodes, withShortCode
} from '../src/js/core/shortCodes.js';
import { sanitizeScoringProfileList } from '../src/js/core/profiles.js';
import { buildPhotoInstructions } from '../src/js/core/shotLink.js';
import { defaultTargets } from '../src/js/core/targets.js';

const refs = {
  weapons: [{ id: 'w1', name: 'CZ Shadow 2', calibers: ['9 mm'] }, { id: 'w2', name: 'Glock 17', calibers: ['9mm', '.22 lr'] }, { id: 'w3', name: 'Glock 17', calibers: [] }],
  ranges: [{ id: 'r1', name: 'FSV Musterstadt' }, { id: 'r2', name: 'Stand Süd' }, { id: 'r3', name: 'Halle' }],
  targets: defaultTargets(),
  profiles: sanitizeScoringProfileList([
    ['p10', 'A Präzision', 'tg_precision', 'x'], ['p11', 'B Präzision', 'tg_precision', 'plus'], ['s10', 'C Schnell', 'tg_duel', 'x'], ['s11', 'D Schnell', 'tg_duel', 'plus'],
    ['lp10', 'E LP', 'tg_lp10', 'x'], ['lp11', 'F LP', 'tg_lp', 'x'], ['lp12', 'G LP', 'tg_lp', 'plus'], ['zp', 'Z Präzision mit anderem Icon', 'tg_precision', 'x'], ['ohne', 'Ohne Scheibe', '', 'x']
  ].map(([id, name, targetId, innerScoring]) => ({ id, name, targetId, innerScoring }))),
  ammo: [{ id: 'a1', name: 'Test 124gr', manufacturer: 'Test', product: 'FMJ', bulletWeight: '124' }]
};
const codes = sanitizeShortCodes({ weapon: { w1: 'CS2' }, caliber: { '9x19': 'K' }, range: { r1: 'FSV' }, profile: { p10: 'P10' } });
const makeCard = (over = {}) => sanitizeCard({ id: 'k1', name: 'ALT', weaponId: 'w1', caliber: '9 mm', rangeId: 'r1', distance: '25', profileId: 'p10', ammoId: '', ...over });
const suggested = (own = {}, cards = []) => Object.fromEntries(Object.entries(resolveShortCodes(own, refs, cards))
  .map(([kind, map]) => [kind, Object.fromEntries(Object.entries(map).map(([id, c]) => [id, c.code]))]));

describe('Kürzel der Stammdaten', () => {
  it('Schreibweise: Großbuchstaben und Ziffern, ohne Bindestrich, höchstens 6', () => {
    expect(['cs-2', ' Fürst ', 'Groß', 'ABCDEFGH', '–', null].map(normalizeShortCode)).toEqual(['CS2', 'FURST', 'GROSS', 'ABCDEF', '', '']);
  });
  it('prüfen: unbekannte Arten und leere Kürzel entfallen', () => {
    const empty = { weapon: {}, caliber: {}, range: {}, profile: {}, ammo: {} };
    [null, 'x', [], { weapon: ['A'] }, { weapon: { w1: 5, w2: '-' }, extra: { a: 'B' } }].forEach(raw => expect(sanitizeShortCodes(raw)).toEqual(empty));
    expect(sanitizeShortCodes({ range: { r1: 'fsv' } }).range).toEqual({ r1: 'FSV' });
  });
  it('Liste: Kaliber je einmal über alle Waffen, Wertungsmodi mit ihrer Scheibe (null = ohne)', () => {
    const items = listCodeItems(refs);
    expect(items.caliber.map(c => c.id).sort()).toEqual(['22lr', '9x19']);
    expect(items.profile[0].target.id).toBe('tg_precision');
    expect(items.profile.find(p => p.id === 'ohne').target).toBeNull();
  });
  it('Vorschläge aus Namen und Maßen, Belegtes mit Nummer', () => {
    const s = suggested();
    expect(s.weapon).toEqual({ w1: 'CS2', w2: 'G17', w3: 'G172' });
    expect(s.caliber).toEqual({ '9x19': '9', '22lr': '22' });
    expect(s.range).toEqual({ r1: 'FSV', r2: 'SS', r3: 'HAL' });
    expect(Object.values(s.profile).sort()).toEqual(['LP10', 'LP11', 'LP12', 'P10', 'P10B', 'P11', 'R10', 'S10', 'S11']); // Nutzer 2026-12-25
    expect(s.ammo.a1).toBe('TF124');
  });
  it('IPSC (ohne Distanz) und Fallscheiben gehen auf eine Karte, Ringe ohne Scheibe nicht (Nutzer 2026-12-26)', () => {
    const other = { ...refs, profiles: [...refs.profiles, ...sanitizeScoringProfileList([
      { id: 'mi', name: 'IPSC Minor', mode: 'ipsc' }, { id: 'ma', name: 'IPSC Major', mode: 'ipsc', ipscFactor: 'major' }, { id: 'fs', name: 'Fallscheiben', mode: 'plates' }
    ])] };
    const next = adoptSuggestions(codes, resolveShortCodes(codes, other));
    expect(next.profile).toMatchObject({ mi: 'IPMI', ma: 'IPMA', fs: 'FS', ohne: 'R10' });
    expect(findByShortCode(next, 'profile', 'ipmi', other)).toBe('mi');
    expect(cardFromKey('CS2-K-FSV-25-R10', next, other)).toBeNull();
    expect(renameCards([makeCard({ profileId: 'ohne' })], next, other).renamed).toEqual([]); // Scheibe nachträglich entfernt: Karte behält ihren Namen

    const key = (over) => buildCardKey(makeCard(over), resolveShortCodes(next, other), other.profiles).key;
    expect(key({ distance: '', profileId: 'mi' })).toBe('CS2-K-FSV-IPMI');
    expect(key({ distance: '25', profileId: 'mi' })).toBe('CS2-K-FSV-IPMI'); // Modus nachträglich auf IPSC gestellt
    expect(key({ distance: '10', profileId: 'fs' })).toBe('CS2-K-FSV-10-FS');
    expect([key({ distance: '', profileId: 'fs' }), key({ distance: '' })]).toEqual(['', '']);
    expect(cardFromKey('cs2-k-fsv-ipmi', next, other)).toMatchObject({ name: 'CS2-K-FSV-IPMI', profileId: 'mi', distance: '' });
    expect(cardFromKey('CS2-K-FSV-25-IPMI', next, other)).toMatchObject({ name: 'CS2-K-FSV-IPMI', distance: '' }); // Distanz zählt nicht
    expect(cardFromKey('CS2-K-FSV-10-FS', next, other)).toMatchObject({ profileId: 'fs', distance: '10m' });
    ['CS2-K-FSV-FS', 'CS2-K-FSV-P10', 'CS2-K-IPMI'].forEach(text => expect(cardFromKey(text, next, other)).toBeNull());
    expect(renameCards([makeCard({ distance: '', profileId: 'mi' })], next, other).cards[0].name).toBe('CS2-K-FSV-IPMI');

    const cards = [makeCard({ name: 'CS2-K-FSV-25-P10' }), makeCard({ id: 'k2', name: 'CS2-K-FSV-IPMI', distance: '', profileId: 'mi' }), makeCard({ id: 'k3', name: 'CS2-K-FSV-10-FS', distance: '10', profileId: 'fs' })];
    const text = (list) => buildPhotoInstructions('https://a.b/S.html', other.targets, list, other.profiles);
    expect(text(cards)).toContain('Meine Karten: CS2-K-FSV-25-P10 (scheibe=praezision).');
    expect(text(cards.slice(1))).toBe(text([])); // nur Ringscheiben lassen sich am Foto auswerten
  });
  it('Vorschläge aus bisherigen Karten-Kürzeln (Waffe-Kaliber-Stand-Distanz)', () => {
    const s = suggested({}, [makeCard({ name: 'CS2-K-VER-25' }), makeCard({ id: 'k2', name: 'X-Y-Z-99' })]);
    expect(suggested({}, [makeCard({ name: 'CS2-K-VER-IPMI', distance: '' })]).range.r1).toBe('VER');
    expect([s.weapon.w1, s.caliber['9x19'], s.range.r1]).toEqual(['CS2', 'K', 'VER']);
  });
  it('gleich oder verwechselbar (O/0, I/1) ist gesperrt, je Art getrennt', () => {
    const own = withShortCode(codes, 'range', 'r2', 'SO1');
    expect(findCodeConflict(own, 'range', 'r1', 's0i', refs).id).toBe('r2');
    expect(findCodeConflict(own, 'range', 'r2', 'SO1', refs)).toBeNull();
    expect(findCodeConflict(own, 'weapon', 'w2', 'SO1', refs)).toBeNull();
    expect(findCodeConflict(own, 'range', 'r1', '', refs)).toBeNull();
    expect(withShortCode(own, 'range', 'r2', '').range).toEqual({ r1: 'FSV' });
  });
});

describe('Schlüssel der Scheibenkarte', () => {
  const key = (over) => buildCardKey(makeCard(over), resolveShortCodes(codes, refs)).key;
  it('fünf Teile; 100 m und 1000 m werden nicht abgeschnitten', () => {
    expect(key()).toBe('CS2-K-FSV-25-P10');
    expect(key({ distance: '100' })).toBe('CS2-K-FSV-100-P10');
    expect(key({ distance: '1000 m' })).toBe('CS2-K-FSV-1000-P10');
    expect(key({ distance: '12,5' })).toBe('CS2-K-FSV-12M5-P10');
    expect(key({ caliber: '' })).toBe('');
  });
  it('auch der längste Schlüssel bleibt ganz: Karte, Link und KI-Auftrag', () => {
    const long = 'ABCDEF-GHJKLM-NPQRST-1000-UVWXYZ';
    const card = makeCard({ name: long });
    expect(card.name).toBe(long);
    const link = buildCardLink('https://a.b/S.html', long);
    expect(parseCardLink(link.slice(link.indexOf('#')))).toEqual({ ok: true, code: long });
    expect(buildPhotoInstructions('https://a.b/S.html', refs.targets, [card], refs.profiles)).toContain(long);
    const cards = sanitizeCardList(['100', '1000', '10'].map((d, i) => makeCard({ id: `k${i}`, distance: d, name: key({ distance: d }) })));
    expect(cards).toHaveLength(3);
    expect(findCardByCode(cards, 'cs2 k fsv 1000 p10').distance).toBe('1000m');
  });
  it('fehlende Kürzel: Vorschlag wird genannt und nur für diese Teile übernommen', () => {
    const card = makeCard({ weaponId: 'w2', rangeId: 'r2' });
    const resolved = resolveShortCodes(codes, refs);
    expect(buildCardKey(card, resolved)).toEqual({ key: 'G17-K-SS-25-P10', added: [{ kind: 'weapon', code: 'G17' }, { kind: 'range', code: 'SS' }] });
    const next = adoptSuggestions(codes, resolved, cardCodeIds(card));
    expect(next).toMatchObject({ weapon: { w1: 'CS2', w2: 'G17' }, range: { r1: 'FSV', r2: 'SS' }, ammo: {} });
    expect(next.weapon).not.toHaveProperty('w3');
    expect(adoptSuggestions(codes, resolved).weapon).toHaveProperty('w3');
  });
  it('Karten umbenennen: erst wenn alle Teile vergeben sind; Tausch zweier Kürzel geht', () => {
    const cards = [makeCard({ name: 'CS2-K-FSV-25' }), makeCard({ id: 'k2', name: 'SÜD', rangeId: 'r2' })];
    const one = renameCards(cards, codes, refs);
    expect(one.renamed).toEqual([{ from: 'CS2-K-FSV-25', to: 'CS2-K-FSV-25-P10' }]);
    const both = renameCards(one.cards, withShortCode(codes, 'range', 'r2', 'SS'), refs);
    expect(both.cards.map(c => c.name)).toEqual(['CS2-K-FSV-25-P10', 'CS2-K-SS-25-P10']);
    const swapped = renameCards(both.cards, { ...codes, range: { r1: 'SS', r2: 'FSV' } }, refs);
    expect(swapped.cards.map(c => c.name)).toEqual(['CS2-K-SS-25-P10', 'CS2-K-FSV-25-P10']);
    expect(renameCards(swapped.cards, { ...codes, range: { r1: 'SS', r2: 'FSV' } }, refs).renamed).toEqual([]);
  });
  it('zwei Karten, die sich nur in der Munition unterscheiden: die zweite behält ihr Kürzel', () => {
    const cards = [makeCard(), makeCard({ id: 'k2', name: 'ALT2', ammoId: 'a1' })];
    expect(renameCards(cards, codes, refs).cards.map(c => c.name)).toEqual(['CS2-K-FSV-25-P10', 'ALT2']);
    expect(findSameCard([cards[0]], cards[1]).id).toBe('k1');
    expect(findSameCard([cards[0]], cards[0])).toBeNull();
    expect(findSameCard([cards[0]], makeCard({ id: 'k3', distance: '50' }))).toBeNull();
  });
});

describe('Schlüssel ohne angelegte Karte', () => {
  it('aus den fünf Teilen, auch mit O/0 und I/1 verwechselt', () => {
    expect(cardFromKey('cs2-k-fsv-1000-p1o', codes, refs)).toMatchObject({ weaponId: 'w1', caliber: '9 mm', rangeId: 'r1', distance: '1000m', profileId: 'p10' });
    expect(cardFromKey('CS2-K-FSV-12M5-P10', codes, refs).distance).toBe('12.5m');
  });
  it('unbekannter Teil, falsche Anzahl oder Kaliber, das die Waffe nicht hat: keine Karte', () => {
    const own = withShortCode(codes, 'caliber', '22lr', '22');
    ['CS2-K-FSV-25', 'XX-K-FSV-25-P10', 'CS2-22-FSV-25-P10', 'CS2-K-FSV-0-P10', 'CS2-K-FSV-25-S10', ''].forEach(text => expect(cardFromKey(text, own, refs)).toBeNull());
  });
  it('doppelte Kürzel (importiert) werden nicht geraten', () => {
    const own = { ...codes, range: { r1: 'S0', r2: 'SO' } };
    expect(findByShortCode(own, 'range', 'SO', refs)).toBe('r2'); // genau gleich geht vor
    expect(findByShortCode({ ...codes, range: { r1: 'SO', r2: 'SO' } }, 'range', 'SO', refs)).toBe('');
  });
});

it('Backup mit Kürzeln und langer Karte: Karte bleibt vollständig', () => {
  const card = makeCard({ name: 'CS2-K-FSV-1000-P10', distance: '1000' });
  const res = planBackupRestore({ sessions: [], settings: {} }, { sessions: [], targetCards: [card], settings: { shortCodes: codes } }, { nowIso: '2026-12-25T10:00:00.000Z' });
  expect(JSON.stringify(res)).toContain('CS2-K-FSV-1000-P10');
});

it('Backup mit IPSC-Karte: ohne Distanz bleibt sie erhalten', () => {
  const card = makeCard({ name: 'CS2-K-FSV-IPMI', distance: '', profileId: 'sp_ipsc' });
  const res = planBackupRestore({ sessions: [], settings: {} }, { sessions: [], targetCards: [card] }, { nowIso: '2026-12-26T10:00:00.000Z' });
  expect(JSON.stringify(res)).toContain('CS2-K-FSV-IPMI');
});

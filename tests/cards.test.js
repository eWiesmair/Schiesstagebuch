import { describe, expect, it } from 'vitest';
import {
  buildCardLink, createStateFromCard, describeCard, findCardByCode, findSessionForCard, isCardLink, isCardUnprinted, linkForCard, markCardsPrinted, matchesCardOn,
  normalizeCardCode, normalizeCardDistance, parseCardLink, resolveCard, sanitizeCard, sanitizeCardList
} from '../src/js/core/cards.js';
import { describeChanges } from '../src/js/core/importPlan.js';
import { createPlotEdit, insertLinkShots, plotEditResult } from '../src/js/core/plotEdit.js';
import { sanitizeScoringProfileList } from '../src/js/core/profiles.js';
import { defaultTargets } from '../src/js/core/targets.js';

const targets = defaultTargets();
const profiles = sanitizeScoringProfileList([{ id: 'p1', name: 'Präzision', targetId: 'tg_precision', sortRoundHitsDesc: false }, { id: 'p11', name: 'Bis 11', targetId: 'tg_precision', innerScoring: 'plus' }, { id: 'p0', name: 'Ohne Scheibe' },
  { id: 'mi', name: 'IPSC Minor', mode: 'ipsc' }, { id: 'ma', name: 'IPSC Major', mode: 'ipsc', ipscFactor: 'major' }, { id: 'fs', name: 'Fallscheiben', mode: 'plates' }]);
const day = '2026-12-23';
const card = sanitizeCard({ id: 'k1', name: 'G17-25', rangeId: 'r1', weaponId: 'w1', caliber: '9 mm', distance: '25', profileId: 'p1', ammoId: 'a1' });
const refs = {
  ranges: [{ id: 'r1', name: 'Stand Nord', distances: ['25m'] }],
  weapons: [{ id: 'w1', name: 'Glock 17', icon: 'pistol', calibers: ['9 mm', '.22 lr'] }, { id: 'w2', name: 'Ohne Kaliber', icon: 'pistol', calibers: [] }],
  profiles, targets, ammo: [{ id: 'a1', name: 'Test 124gr', caliber: '9 mm' }]
};
const create = (extra = {}) => createStateFromCard(card, refs, { day, ...extra });

describe('Kürzel der Scheibenkarte', () => {
  it('in Druckform bringen', () => {
    expect(normalizeCardCode(' g17 – 25 ')).toBe('G17-25');
    expect(normalizeCardCode('k_1!')).toBe('K-1');
    expect(normalizeCardCode('--')).toBe('');
    expect(normalizeCardCode('cs2-k-fsv-1000-lp10')).toBe('CS2-K-FSV-1000-LP10'); // früher auf 12 Zeichen gekürzt
  });
  it('finden: genau gleich, sonst die einzige ähnliche (O/0, I/1, Bindestrich)', () => {
    const cards = [{ name: 'G17-25' }, { name: 'K1' }, { name: 'KI' }, { name: 'LP10' }];
    expect(findCardByCode(cards, 'g17 25').name).toBe('G17-25');
    expect(findCardByCode(cards, 'LP1O').name).toBe('LP10');
    expect(findCardByCode(cards, 'KI').name).toBe('KI');
    expect(findCardByCode(cards, 'K-1')).toBeNull(); // passt auf K1 und KI
    expect(findCardByCode(cards, 'X9')).toBeNull();
    expect(findCardByCode(cards, '')).toBeNull();
  });
});

describe('Scheibenkarte prüfen und auflösen', () => {
  it('Distanz einheitlich, Pflichtangaben, gleiches Kürzel nur einmal', () => {
    expect(['25', '25 m', '25 Meter', '12,5m', '0', 'Halle'].map(normalizeCardDistance)).toEqual(['25m', '25m', '25m', '12.5m', '', '']);
    expect(card).toMatchObject({ name: 'G17-25', distance: '25m', ammoId: 'a1' });
    ['name', 'rangeId', 'weaponId', 'profileId'].forEach(field => expect(sanitizeCard({ ...card, [field]: '' })).toBeNull());
    expect(sanitizeCard({ ...card, distance: 'Halle' })).toBeNull();
    expect(sanitizeCard({ ...card, distance: '' }).distance).toBe(''); // IPSC; bei anderen Wertungen meldet resolveCard sie als fehlend
    expect(sanitizeCard({ ...card, id: '', ammoId: undefined })).toMatchObject({ id: expect.stringMatching(/^crd_/), ammoId: '' });
    expect(sanitizeCardList([card, { ...card, id: 'k2', name: 'g17-25' }, null])).toEqual([card]);
  });
  it('gedruckte Karten merken: neu, bis sie mit dem heutigen Kürzel gedruckt sind; alte Datensätze bleiben unverändert', () => {
    expect(card).not.toHaveProperty('printedAs');
    expect(isCardUnprinted(card)).toBe(true);
    const list = [card, { ...card, id: 'k2', name: 'G17-50' }];
    const [first, second] = sanitizeCardList(markCardsPrinted(list, [{ id: 'k1', code: 'G17-25' }]));
    expect(first).toEqual({ ...card, printedAs: 'G17-25' });
    expect([first, second].map(isCardUnprinted)).toEqual([false, true]);
    expect(isCardUnprinted({ ...first, name: 'G17-K-25' })).toBe(true); // Kürzel geändert: neu drucken
  });
  it('Unterschiede im Abgleich-Dialog mit Namen statt IDs', () => {
    const other = { ...card, rangeId: 'r2', distance: '50m' };
    const ranges = [...refs.ranges, { id: 'r2', name: 'Stand Süd' }];
    const text = JSON.stringify(describeChanges(card, other, { refs: { ...refs, ranges } }));
    ['Schießstand', 'Stand Nord', 'Stand Süd', 'Distanz', '50m'].forEach(part => expect(text).toContain(part));
    expect(text).not.toContain('r2');
  });
  it('fehlende Datensätze nennen', () => {
    expect(resolveCard(card, refs).missing).toEqual([]);
    expect(resolveCard(card, {}).missing).toEqual(['Schießstand', 'Waffe', 'Wertungsmodus']);
    expect(resolveCard({ ...card, profileId: 'p0' }, refs).missing).toEqual(['Scheibe im Wertungsmodus']);
    expect(describeCard(card, refs)).toBe('Glock 17 · 9 mm · 25m · Präzision · Stand Nord');
    expect(describeCard(card, {})).toContain('Waffe fehlt');
    expect(resolveCard({ ...card, distance: '' }, refs).missing).toEqual(['Distanz']);
  });
});

describe('Passender Eintrag zur Karte', () => {
  const matches = (extra) => matchesCardOn({ ...create(), ...extra }, card, refs, day);
  it('gleicher Tag, Stand, Waffe, Kaliber, Distanz, Scheibe und Punkte', () => {
    expect(matches({})).toBe(true);
    expect(matches({ distance: '25 m', weaponCaliber: '9mm' })).toBe(true); // andere Schreibweise
    expect(matches({ sessionType: 'competition' })).toBe(true);
    expect(matches({ date: '2026-12-22' })).toBe(false);
    expect(matches({ rangeId: 'r2' })).toBe(false);
    expect(matches({ weaponId: 'w2' })).toBe(false);
    expect(matches({ distance: '50m' })).toBe(false);
    expect(matches({ target: targets.find(t => t.id === 'tg_duel') })).toBe(false);
    expect(matches({ innerScoring: 'plus', ringMax: 11 })).toBe(false); // andere Punkte = andere Disziplin
    expect(matches({ scoringProfileId: 'geloescht' })).toBe(true); // die ID des Modus zählt nicht
    expect(matches({ sessionType: 'dryfire' })).toBe(false);
    expect(matches({ withFormat: false })).toBe(false);
  });
  it('andere Munition zählt nicht, anderes Kaliber derselben Waffe schon', () => {
    expect(matches({ ammoId: 'a9', ammo: 'Andere' })).toBe(true);
    expect(matches({ weaponCaliber: '.22 lr' })).toBe(false);
  });
  it('im Tagebuch: bei mehreren der zuletzt angelegte', () => {
    const at = (id, time, extra = {}) => ({ ...create(), id, createdAt: `${day}T${time}:00.000Z`, ...extra });
    const list = [at('alt', '09:00'), at('neu', '15:00'), at('anderes', '16:00', { weaponCaliber: '.22 lr' })];
    expect(findSessionForCard(list, card, refs, day).id).toBe('neu');
    expect(findSessionForCard(list, card, refs, '2026-12-24')).toBeNull();
  });
});

describe('Neuer Eintrag aus der Karte', () => {
  it('übernimmt alle Angaben der Karte', () => {
    expect(create()).toMatchObject({
      id: null, date: day, sessionType: 'training', rangeId: 'r1', location: 'Stand Nord', weaponId: 'w1', weaponName: 'Glock 17',
      weaponCaliber: '9 mm', ammoId: 'a1', ammo: 'Test 124gr', distance: '25m', target: { id: 'tg_precision' }, scoringProfileId: 'p1', innerScoring: 'x', sortRoundHitsDesc: false
    });
  });
  it('Ablauf vom letzten passenden Eintrag, sonst Schüsse aus dem Link', () => {
    const last = { ...create(), date: '2026-12-01', roundsCount: 6, shotsPerRound: 10 };
    expect(create({ sessions: [last], shots: 5 })).toMatchObject({ roundsCount: 6, shotsPerRound: 10 });
    expect(create({ shots: 8 }).shotsPerRound).toBe(8);
    expect(create({ shots: 8 }).rounds[0]).toHaveLength(8);
  });
  it('Punkte aus dem Wertungsmodus', () => {
    const plus = sanitizeCard({ ...card, profileId: 'p11' });
    expect(createStateFromCard(plus, refs, { day })).toMatchObject({ scoringProfileId: 'p11', innerScoring: 'plus', ringMax: 11 });
  });
  it('passt danach selbst zur Karte – auch ohne Kaliber und wenn die Waffe später eines bekommt', () => {
    const plain = sanitizeCard({ ...card, weaponId: 'w2', caliber: '', ammoId: '' });
    [[], ['9 mm'], ['9 mm', '.22 lr']].forEach(calibers => {
      const own = { ...refs, weapons: [{ ...refs.weapons[1], calibers }] };
      expect(matchesCardOn(createStateFromCard(plain, own, { day }), plain, own, day)).toBe(true);
    });
  });
});

describe('Karten für IPSC und Fallscheiben (Nutzer 2026-12-26)', () => {
  const ipsc = sanitizeCard({ ...card, id: 'k3', name: 'G17-9-SN-IPMI', distance: '', profileId: 'mi' });
  const plates = sanitizeCard({ ...card, id: 'k4', name: 'G17-9-SN-10-FS', distance: '10', profileId: 'fs' });
  const entry = (c, extra) => createStateFromCard(c, refs, { day, ...extra });
  it('vollständig ohne Scheibe, IPSC ohne Distanz – auch wenn der Modus erst später auf IPSC gestellt wurde', () => {
    [ipsc, plates].forEach(c => expect(resolveCard(c, refs)).toMatchObject({ missing: [], target: null }));
    expect(describeCard(ipsc, refs)).toBe('Glock 17 · 9 mm · IPSC Minor · Stand Nord');
    const switched = { ...ipsc, distance: '25m' };
    expect(describeCard(switched, refs)).not.toContain('25m');
    expect(matchesCardOn(entry(switched), switched, refs, day)).toBe(true);
  });
  it('neuer Eintrag mit Wertung, Icon und bei Fallscheiben Distanz; Ablauf vom letzten passenden Eintrag', () => {
    expect(entry(ipsc)).toMatchObject({ scoringMode: 'ipsc', ipscFactor: 'minor', targetType: 'ipsc', scoringProfileId: 'mi', target: null, distance: '', weaponId: 'w1', rangeId: 'r1', ammoId: 'a1' });
    expect(entry(sanitizeCard({ ...ipsc, profileId: 'ma' })).ipscFactor).toBe('major');
    expect(entry(plates)).toMatchObject({ scoringMode: 'plates', targetType: 'plate', scoringProfileId: 'fs', distance: '10m' });
    const stage = { name: 'Bahn', paperTargets: 8, hitsPerPaper: 1, steelTargets: 4, shots: 14, time: 20 };
    const after = (...stages) => entry(ipsc, { sessions: [{ ...entry(ipsc), stages }] }).stages;
    expect(after(stage)).toMatchObject([{ name: '', paperTargets: 8, hitsPerPaper: 1, steelTargets: 4, shots: '', time: '' }]);
    expect(after(stage, stage)).toMatchObject([{ paperTargets: 0, steelTargets: 0 }]); // nach einem Match mit mehreren Stages: leer
    expect(entry(plates, { sessions: [{ ...entry(plates), roundsCount: 4, shotsPerRound: 6 }] })).toMatchObject({ roundsCount: 4, shotsPerRound: 6 });
  });
  it('passender Eintrag: gleiche Wertung, Faktor und bei Fallscheiben Distanz', () => {
    const matches = (c, state) => matchesCardOn(state, c, refs, day);
    expect(matches(ipsc, entry(ipsc))).toBe(true);
    expect(matches(ipsc, { ...entry(ipsc), ipscFactor: 'major' })).toBe(false);
    expect(matches(ipsc, entry(plates))).toBe(false);
    expect(matches(card, entry(ipsc))).toBe(false);
    expect(matches(plates, entry(plates))).toBe(true);
    expect(matches(plates, { ...entry(plates), distance: '15m' })).toBe(false);
    expect(matches(plates, create({}))).toBe(false);
  });
});

describe('Treffer mit Karte einsetzen', () => {
  const link = { shots: [{ x: 0, y: 0 }], ringMax: null, caliberMm: null, series: null, dropped: 0 };
  const full = (count = 1) => ({ ...create({ shots: 1 }), roundsCount: count, shotsPerRound: 1, rounds: Array.from({ length: count }, () => ['9']) });

  it('alle Runden belegt: neue Runde erst im Ergebnis des Dialogs', () => {
    const state = full(2);
    const edit = createPlotEdit(state);
    insertLinkShots(edit, link, { addRound: true, intro: 'Karte G17-25.' });
    expect(edit.note).toMatch(/^Karte G17-25\. Treffer für Runde 03/);
    expect(state.rounds).toHaveLength(2);
    expect(plotEditResult(edit).fields).toMatchObject({ roundsCount: 3, rounds: [['9'], ['9'], ['X']] });
  });
  it('ohne Karte, bei freier Runde und bei 20 Runden bleibt der Ablauf', () => {
    const plain = createPlotEdit(full(2));
    insertLinkShots(plain, link);
    expect(plotEditResult(plain).fields).not.toHaveProperty('roundsCount');
    const max = createPlotEdit(full(20));
    insertLinkShots(max, link, { addRound: true });
    expect(plotEditResult(max).fields.rounds).toHaveLength(20);
  });
  it('Serie 3 von 2 vollen Runden wird die neue Runde, ohne Hinweis', () => {
    const edit = createPlotEdit(full(2));
    insertLinkShots(edit, { ...link, series: 3 }, { addRound: true });
    expect(edit.note).not.toContain('gibt es im Ablauf nicht');
  });
  it('Kaliber der Karte gilt vor dem aus dem Link', () => {
    expect(linkForCard({ caliberMm: 5.6 }, card).caliberMm).toBeNull();
    expect(linkForCard({ caliberMm: 5.6 }, { caliber: '' }).caliberMm).toBe(5.6);
  });
});

describe('Link im QR-Code', () => {
  it('bauen und lesen', () => {
    const url = buildCardLink('https://a.b/S.html', 'G17-25');
    expect(url).toBe('https://a.b/S.html#start?karte=G17-25');
    const hash = url.slice(url.indexOf('#'));
    expect(isCardLink(hash)).toBe(true);
    expect(parseCardLink(hash)).toEqual({ ok: true, code: 'G17-25' });
    expect(isCardLink('#treffer?t=0,0')).toBe(false);
    expect(parseCardLink('#start?karte=').ok).toBe(false);
    expect(parseCardLink('#start?v=9&karte=K1').error).toMatch(/neueren App-Version/);
    expect(parseCardLink('#home').ok).toBe(false);
  });
});

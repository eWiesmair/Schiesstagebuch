import { describe, expect, it } from 'vitest';
import { createStateFromAppointment, describeAppointment } from '../src/js/core/appointments.js';
import { describeCardOption, nameCardOption, planCardEntry } from '../src/js/core/cardEntry.js';
import { createStateFromCard } from '../src/js/core/cards.js';
import { DEFAULT_SCORING_PROFILES, sanitizeScoringProfileList } from '../src/js/core/profiles.js';
import { cardFromKey, sanitizeShortCodes } from '../src/js/core/shortCodes.js';
import { defaultTargets } from '../src/js/core/targets.js';

const day = '2027-01-16';
const refs = {
  weapons: [{ id: 'w1', name: 'CZ Shadow 2', icon: 'pistol', calibers: ['9 mm'] }], ammo: [], targets: defaultTargets(),
  profiles: sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES), ranges: [{ id: 'r1', name: 'FSV Musterstadt', distances: ['25m'] }]
};
const codes = sanitizeShortCodes({ weapon: { w1: 'CS2' }, caliber: { '9x19': 'K' }, range: { r1: 'FSV' }, profile: { sp_rings: 'P10', sp_ipsc: 'IPMI' } });
const K25 = 'CS2-K-FSV-25-P10';
const K50 = 'CS2-K-FSV-50-P10';
const card = (key) => cardFromKey(key, codes, refs);
const appointment = (title, note = '', over = {}) => describeAppointment({ id: title, date: day, time: '09:00', title, location: '', note, ...over }, codes, refs);
const plan = (key, { state = null, sessions = [], appointments = [], on = day } = {}) => planCardEntry({ state, sessions, card: card(key), refs, day: on, appointments });
const fromAppointment = (a, i = 0, over = {}) => ({ ...createStateFromAppointment(a, refs, { entry: a.entries[i] }), ...over });
const fromCard = (key, over = {}) => ({ ...createStateFromCard(card(key), refs, { day }), ...over });
const saved = (state, id, time = '10:00') => ({ ...state, id, createdAt: `${day}T${time}:00.000Z` });
// Die ersten n Runden belegt
const shoot = (state, n) => ({ ...state, rounds: state.rounds.map((row, i) => (i < n ? row.map(() => '9') : row)) });
const kinds = ({ options }) => options.map(o => o.kind);

describe('Karte ohne passenden Termin: wie bisher', () => {
  it('offener Eintrag, sonst der zuletzt angelegte im Tagebuch, sonst neu', () => {
    const old = saved(fromCard(K25), 's1', '09:00');
    const last = saved(fromCard(K25), 's2', '11:00');
    expect(plan(K25)).toEqual({ choice: null, options: [] });
    expect(plan(K25, { sessions: [old, last] }).choice).toMatchObject({ kind: 'session', session: { id: 's2' } });
    const full = shoot(fromCard(K25), 20);
    expect(plan(K25, { sessions: [old, last], state: full })).toMatchObject({ choice: { kind: 'open' }, options: [{}] }); // auch voll, ohne Frage
  });
  it('Termin von einem anderen Tag, mit anderem Schlüssel, ohne Schlüssel oder ohne Schießen zählt nicht', () => {
    const appointments = [
      appointment('Bewerb - FSV - Cup', K25, { date: '2027-01-17' }), appointment('Bewerb - FSV - Cup', K50), appointment('Bewerb - FSV - Cup'),
      appointment(`Weiterbildung - ${K25} - Kurs`), appointment(`Veranstaltung - FSV - Fest`, K25)
    ];
    expect(plan(K25, { appointments })).toEqual({ choice: null, options: [] });
  });
});

describe('Karte mit Termin des Tages', () => {
  it('nicht begonnen: der Eintrag startet vom Termin, mit Art, Name und Ablauf', () => {
    const a = appointment('Bewerb - FSV - Cup', `Bewerb 1: ${K25}-3x5\nBewerb 2: ${K50}-4x5`);
    const { choice, options } = plan(K50, { appointments: [a], sessions: [saved(fromAppointment(a, 0), 's1')], state: fromAppointment(a, 0) });
    expect(options).toHaveLength(1);
    expect(choice).toMatchObject({ kind: 'appointment', session: null });
    expect(nameCardOption(choice)).toBe('Cup - Bewerb 2');
    expect(createStateFromAppointment(choice.a, refs, { entry: choice.entry, shots: 9 })).toMatchObject({
      sessionType: 'competition', competitionName: 'Cup - Bewerb 2', distance: '50m', roundsCount: 4, shotsPerRound: 5
    });
  });
  it('Schlüssel im Titel; ohne Ablauf gelten die Schüsse aus dem Link', () => {
    const { choice } = plan(K25, { appointments: [appointment(`Training - ${K25}`)] });
    expect(createStateFromAppointment(choice.a, refs, { entry: choice.entry, shots: 8 })).toMatchObject({ sessionType: 'training', shotsPerRound: 8 });
    expect(nameCardOption(choice)).toBe('Training, 09:00');
  });
  it('schon erfasst: der Eintrag geht weiter, auch wenn er voll ist', () => {
    const a = appointment('Bewerb - FSV - Cup', `${K25}-3x5`);
    const done = saved(shoot(fromAppointment(a), 3), 's1');
    expect(plan(K25, { appointments: [a], sessions: [done] })).toMatchObject({ choice: { kind: 'session', session: { id: 's1' } }, options: [{}] });
    expect(plan(K25, { appointments: [a], sessions: [done], state: done })).toMatchObject({ choice: { kind: 'open' }, options: [{}] });
  });
  it('unter seinem Namen, aber mit anderen Angaben erfasst: kein zweiter Eintrag vom Termin', () => {
    const a = appointment('Bewerb - FSV - Cup', `Bewerb 1: ${K25}\nBewerb 2: ${K50}`);
    expect(plan(K25, { appointments: [a], sessions: [saved(fromAppointment(a, 0, { distance: '10m' }), 's1')] })).toEqual({ choice: null, options: [] });
  });
  it('ein anderer Eintrag am selben Stand deckt den Termin nicht ab', () => {
    const a = appointment('Training - FSV', K25);
    expect(kinds(plan(K25, { appointments: [a], sessions: [saved(fromCard(K50), 's1')] }))).toEqual(['appointment']);
    expect(plan(K25, { appointments: [a], sessions: [saved(fromCard(K50), 's1'), saved(fromCard(K25), 's2')] })).toMatchObject({ choice: { session: { id: 's2' } }, options: [{}] });
  });
  it('Foto von früher: der Termin dieses Tages', () => {
    const a = appointment('Bewerb - FSV - Cup', K25, { date: '2027-01-15' });
    expect(plan(K25, { appointments: [a], on: '2027-01-15' }).choice.kind).toBe('appointment');
  });
});

describe('Mehrere Einträge passen', () => {
  const twins = appointment('Bewerb - FSV - Cup', `Bewerb 1: ${K25}-3x5\nBewerb 2: ${K25}-4x5`);
  it('Schlüssel zweimal am Termin: fragen; der offene geht weiter, bis seine Runden voll sind', () => {
    const none = plan(K25, { appointments: [twins] });
    expect(none.choice).toBeNull();
    expect(kinds(none)).toEqual(['appointment', 'appointment']);
    // Offener, noch nicht gespeicherter Eintrag zu Bewerb 2
    const second = fromAppointment(twins, 1);
    const going = plan(K25, { appointments: [twins], state: shoot(second, 3) });
    expect(going.choice.kind).toBe('open');
    expect(kinds(going)).toEqual(['appointment', 'open']);
    expect(plan(K25, { appointments: [twins], state: shoot(second, 4) }).choice).toBeNull();
  });
  it('im Tagebuch statt im Editor: fragen', () => {
    const first = saved(shoot(fromAppointment(twins, 0), 2), 's1');
    const { choice, options } = plan(K25, { appointments: [twins], sessions: [first], state: fromCard(K50) });
    expect(choice).toBeNull();
    expect(options.map(describeCardOption)).toEqual([
      { title: 'Cup - Bewerb 1', subtitle: '3 Runden × 5 Schuss · 2 von 3 Runden belegt', action: 'Fortsetzen' },
      { title: 'Cup - Bewerb 2', subtitle: '4 Runden × 5 Schuss · noch nicht begonnen', action: 'Starten' }
    ]);
  });
  it('gespeicherter Eintrag im Editor geändert: der Stand des Editors zählt, er kommt nur einmal vor', () => {
    const first = saved(fromAppointment(twins, 0), 's1');
    const { choice, options } = plan(K25, { appointments: [twins], sessions: [first], state: shoot(first, 3) });
    expect(choice).toBeNull();
    expect(options.map(o => [o.kind, describeCardOption(o).subtitle.includes('3 von 3')])).toEqual([['open', true], ['appointment', false]]);
  });
  it('ohne Bezeichnung zählt die Nummer am Termin', () => {
    const a = appointment('Training - FSV', `${K25}-3x5 ${K25}-3x5`);
    expect(plan(K25, { appointments: [a] }).options.map(nameCardOption)).toEqual(['Training, 09:00 - Eintrag 1', 'Training, 09:00 - Eintrag 2']);
  });
  it('Training und Bewerb mit demselben Schlüssel am selben Tag', () => {
    const cup = appointment('Bewerb - FSV - Cup', K25);
    const training = saved(fromCard(K25), 's1');
    const { choice, options } = plan(K25, { appointments: [cup], sessions: [training] });
    expect(choice).toBeNull();
    expect(options.map(describeCardOption)).toMatchObject([{ title: 'Cup', action: 'Starten' }, { title: 'Training', action: 'Fortsetzen' }]);
    expect(describeCardOption(options[1]).subtitle).toContain('ohne Termin');
  });
  it('zwei Termine mit demselben Schlüssel: ein Eintrag deckt nur einen ab', () => {
    const list = [appointment('Training - FSV', K25), appointment('Training - FSV ', K25, { time: '18:00' })];
    expect(kinds(plan(K25, { appointments: list, sessions: [saved(fromCard(K25), 's1')] }))).toEqual(['session', 'appointment']);
  });
  it('feste Verknüpfung (#313): der Eintrag bleibt bei seinem Schlüssel und seinem Termin', () => {
    const same = appointment('Training - FSV', `${K25}-3x5 ${K25}-3x5`);
    const second = saved(fromAppointment(same, 1), 's2'); // der zweite, ohne Bezeichnung
    expect(kinds(plan(K25, { appointments: [same], sessions: [second] }))).toEqual(['appointment', 'session']);
    // Vom Termin gestartet, danach ausgebessert: kein zweiter Eintrag vom Termin
    const one = appointment('Training - FSV', K25);
    expect(plan(K25, { appointments: [one], sessions: [saved(fromAppointment(one, 0, { distance: '10m' }), 's1')] })).toEqual({ choice: null, options: [] });
    // Mit einem verschobenen Termin verknüpft: deckt diesen nicht ab, steht aber zur Wahl
    const moved = { ...saved(fromAppointment(one), 's1'), appointment: { id: 'verschoben', key: '', index: 0 } };
    const { options } = planCardEntry({ state: null, sessions: [moved], card: card(K25), refs, day, appointments: [one], otherIds: [one.id, 'verschoben'] });
    expect(options.map(o => o.kind)).toEqual(['appointment', 'session']);
  });
  it('IPSC ohne Trefferbild: der offene Eintrag geht immer weiter', () => {
    const key = 'CS2-K-FSV-IPMI';
    const a = appointment('Bewerb - FSV - Match', `A: ${key}-8+4\nB: ${key}-6+2`);
    expect(plan(key, { appointments: [a], state: fromAppointment(a, 0) }).choice.kind).toBe('open');
    expect(describeCardOption(plan(key, { appointments: [a] }).options[1])).toMatchObject({ title: 'Match - B', action: 'Starten' });
  });
});

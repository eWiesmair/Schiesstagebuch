import { describe, expect, it } from 'vitest';
import {
  buildCalendarInstructions, createStateFromAppointment, describeAppointment, describeDaysUntil, findSessionForAppointment, homeAppointments,
  normalizeCalendarUrl, sanitizeAppointments, sanitizeCalendarSource, upcomingAppointments
} from '../src/js/core/appointments.js';
import { sanitizeShortCodes } from '../src/js/core/shortCodes.js';
import { defaultTargets } from '../src/js/core/targets.js';
import { DEFAULT_SCORING_PROFILES } from '../src/js/core/profiles.js';

const refs = {
  weapons: [{ id: 'w1', name: 'CZ Shadow 2', icon: 'pistol', calibers: ['9 mm'] }], ammo: [], targets: defaultTargets(),
  ranges: [{ id: 'r1', name: 'FSV Musterstadt', distances: ['25m'] }, { id: 'r2', name: 'Schießkeller', distances: [] }]
};
const codes = sanitizeShortCodes({ weapon: { w1: 'CS2' }, caliber: { '9x19': 'K' }, range: { r1: 'FSV' }, target: { tg_precision_x: 'P10' } });
const event = (title, over = {}) => ({ id: 'e1', date: '2027-01-16', time: '09:00', title, location: '', ...over });
const read = (title) => describeAppointment(event(title), codes, refs);

describe('Titel des Termins', () => {
  it('Typ - Schießstand - Name; weitere „ - “ gehören zum Namen', () => {
    expect(read('Bewerb - FSV - IPSC Wintercup - Tag 2')).toMatchObject({ type: 'competition', typeLabel: 'Bewerb', name: 'IPSC Wintercup - Tag 2', range: { id: 'r1' }, card: null, problem: '' });
    expect(read('weiterbildung – fsv – Kampfrichterkurs')).toMatchObject({ type: 'course', range: { id: 'r1' }, problem: '' });
    expect(read('Siegerehrung - Schießkeller - Cup')).toMatchObject({ type: 'ceremony', range: { id: 'r2' }, problem: '' }); // ganzer Name
    expect(read('Dry Fire - FSV').type).toBe('dryfire');
    expect(read('Training - FSV')).toMatchObject({ type: 'training', name: '', problem: '' });
  });
  it('Schlüssel statt Stand füllt alles; mit unbekanntem Teil gilt der Stand trotzdem', () => {
    expect(read('Training - CS2-K-FSV-25-P10')).toMatchObject({ type: 'training', range: { id: 'r1' }, card: { weaponId: 'w1', distance: '25m', targetId: 'tg_precision_x' }, problem: '' });
    const half = read('Training - XX-K-FSV-25-P10');
    expect(half).toMatchObject({ range: { id: 'r1' }, card: null });
    expect(half.problem).toContain('nicht ganz bekannt');
  });
  it('Veranstaltung: nur ansehen, Ort als Kürzel oder frei; gleiche Schreibweise, keine Sonderlösung', () => {
    expect(read('Veranstaltung - FSV - Weihnachtsfeier')).toMatchObject({ type: 'event', typeLabel: 'Veranstaltung', name: 'Weihnachtsfeier', place: 'FSV Musterstadt', range: { id: 'r1' }, problem: '' });
    expect(read('veranstaltung - Gasthaus Huber - Reinigungstag')).toMatchObject({ type: 'event', name: 'Reinigungstag', place: 'Gasthaus Huber', range: null, problem: '' });
    expect(read('Veranstaltung').problem).toBe('Ort fehlt');
    expect(read('Reinigungstag')).toMatchObject({ type: '', problem: 'Typ „Reinigungstag“ unbekannt' });
  });
  it('Unbekanntes bleibt sichtbar und wird benannt', () => {
    expect(read('Bewerb - XYZ - Landescup')).toMatchObject({ type: 'competition', name: 'Landescup', range: null, problem: 'Schießstand „XYZ“ unbekannt' });
    expect(read('Vereinssitzung')).toMatchObject({ type: '', typeLabel: 'Termin', name: 'Vereinssitzung', problem: 'Typ „Vereinssitzung“ unbekannt' });
    expect(read('Bewerb').problem).toBe('Schießstand fehlt');
    expect(read('').name).toBe('Ohne Titel');
  });
});

describe('Auswahl und Anzeige', () => {
  const list = [event('Training - FSV', { id: 'a', date: '2026-12-24' }), event('Training - FSV', { id: 'b', date: '2026-12-25' }), event('Bewerb - FSV - X', { id: 'c' }), event('Bewerb - FSV - Y', { id: 'd' })];
  const next = (from) => homeAppointments(upcomingAppointments(list, from).map(e => describeAppointment(e, codes, refs))).map(e => e.id);
  it('Startseite: nächster Termin und nächster Bewerb, falls ein anderer', () => {
    expect(next('2026-12-25')).toEqual(['b', 'c']);
    expect(next('2026-12-26')).toEqual(['c']);
    expect(next('2028-01-01')).toEqual([]);
  });
  it('Tage bis zum Termin', () => {
    expect(['2026-12-25', '2026-12-26', '2026-12-29', '2027-03-30'].map(d => describeDaysUntil(d, '2026-12-25'))).toEqual(['Heute', 'Morgen', 'in 4 Tagen', 'in 95 Tagen']);
  });
  it('Zwischenspeicher wird geprüft', () => {
    expect(sanitizeAppointments([event('X'), { id: 'y', date: 'morgen' }, null, { ...event('Z'), time: '9' }]).map(e => e.time)).toEqual(['09:00', '']);
    expect(sanitizeAppointments('x')).toEqual([]);
    expect(sanitizeAppointments([event('X', { note: ' Beginn 13:00  / NS\u00a015:00 \n\n Buffet ' }), event('Y')]).map(e => e.note)).toEqual(['Beginn 13:00 / NS 15:00\nBuffet', '']);
  });
});

describe('Eintrag aus dem Termin', () => {
  it('Bewerb: Tag, Art, Stand und Name; erster Wertungsmodus', () => {
    expect(createStateFromAppointment(read('Bewerb - FSV - Wintercup'), refs, { profiles: DEFAULT_SCORING_PROFILES })).toMatchObject({
      id: null, date: '2027-01-16', sessionType: 'competition', competitionName: 'Wintercup', rangeId: 'r1', location: 'FSV Musterstadt', weaponId: '',
      scoringProfileId: DEFAULT_SCORING_PROFILES[0].id
    });
  });
  it('mit Schlüssel auch Waffe, Kaliber, Distanz und Scheibe – beim Bewerb bleibt die Art', () => {
    const full = { rangeId: 'r1', weaponId: 'w1', weaponCaliber: '9 mm', distance: '25m', target: { id: 'tg_precision_x' } };
    expect(createStateFromAppointment(read('Training - CS2-K-FSV-25-P10'), refs)).toMatchObject({ ...full, sessionType: 'training', competitionName: '' });
    expect(createStateFromAppointment(read('Bewerb - CS2-K-FSV-25-P10 - Cup'), refs)).toMatchObject({ ...full, sessionType: 'competition', competitionName: 'Cup' });
  });
  it('unbekannter Typ und Stand: Training ohne Stand', () => {
    expect(createStateFromAppointment(read('Irgendwas'), refs)).toMatchObject({ sessionType: 'training', rangeId: '', date: '2027-01-16' });
  });
  it('schon erfasst: gleicher Tag und Art, dazu Stand oder Name', () => {
    const a = read('Bewerb - FSV - Wintercup');
    const s = { id: 's', date: '2027-01-16', sessionType: 'competition', rangeId: 'r1', competitionName: '' };
    expect(findSessionForAppointment([s], a)).toBe(s);
    expect(findSessionForAppointment([{ ...s, rangeId: '', competitionName: 'wintercup' }], a)).toBeTruthy();
    [{ rangeId: 'r2' }, { sessionType: 'training' }, { date: '2027-01-15' }].forEach(over => expect(findSessionForAppointment([{ ...s, ...over }], a)).toBeNull());
  });
});

describe('Kalender-Link und Auftrag', () => {
  it('nur https; webcal und die HTML-Ansicht werden zur Kalenderdatei', () => {
    const ics = 'https://outlook.live.com/owa/calendar/a/b/cid-1/calendar.ics';
    [ics, ` ${ics} `, ics.replace('https', 'webcal'), ics.replace('.ics', '.html')].forEach(raw => expect(normalizeCalendarUrl(raw)).toBe(ics));
    ['', 'http://a.b/c.ics', 'javascript:alert(1)', 'https://u:p@a.b/c.ics', 'kein Link'].forEach(raw => expect(normalizeCalendarUrl(raw)).toBe(''));
    expect(sanitizeCalendarSource({ url: 5, x: 1 })).toEqual({ url: '' });
    expect(sanitizeCalendarSource(null)).toEqual({ url: '' });
  });
  it('Auftrag nennt Schreibweise, alle Typen und nur Stände mit Kürzel', () => {
    const text = buildCalendarInstructions(codes, refs.ranges);
    ['Typ - Schießstand - Name', 'Training, DryFire, Bewerb, Siegerehrung, Weiterbildung, Veranstaltung', '- FSV = FSV Musterstadt', 'Bewerb - FSV - Wintercup'].forEach(t => expect(text).toContain(t));
    expect(text).not.toContain('Schießkeller');
    expect(text).not.toContain('Shadow'); // Waffen stehen nicht im Auftrag
    expect(buildCalendarInstructions(sanitizeShortCodes({}), refs.ranges)).toContain('ich nenne es dir');
  });
});

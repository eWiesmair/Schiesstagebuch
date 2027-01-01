import { describe, expect, it } from 'vitest';
import {
  buildCalendarInstructions, createStateFromAppointment, describeAppointment, describeDaysUntil, describePlannedEntry, entryName, findSessionForAppointment,
  normalizeCalendarUrl, sanitizeAppointments, sanitizeCalendarSource, upcomingAppointments
} from '../src/js/core/appointments.js';
import { sanitizeShortCodes } from '../src/js/core/shortCodes.js';
import { defaultTargets } from '../src/js/core/targets.js';
import { DEFAULT_SCORING_PROFILES, sanitizeScoringProfileList } from '../src/js/core/profiles.js';

const refs = {
  weapons: [{ id: 'w1', name: 'CZ Shadow 2', icon: 'pistol', calibers: ['9 mm'] }], ammo: [], profiles: DEFAULT_SCORING_PROFILES, targets: defaultTargets(),
  ranges: [{ id: 'r1', name: 'FSV Musterstadt', distances: ['25m'] }, { id: 'r2', name: 'Schießkeller', distances: [] }]
};
const codes = sanitizeShortCodes({ weapon: { w1: 'CS2' }, caliber: { '9x19': 'K' }, range: { r1: 'FSV' }, profile: { sp_rings: 'P10' } });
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
    expect(read('Training - CS2-K-FSV-25-P10')).toMatchObject({ type: 'training', range: { id: 'r1' }, card: { weaponId: 'w1', distance: '25m', profileId: 'sp_rings' }, problem: '' });
    const half = read('Training - XX-K-FSV-25-P10');
    expect(half).toMatchObject({ range: { id: 'r1' }, card: null });
    expect(half.problem).toContain('nicht vollständig bekannt');
  });
  it('Veranstaltung: nur ansehen, Ort als Kürzel oder frei; gleiche Schreibweise, keine Sonderlösung', () => {
    expect(read('Veranstaltung - FSV - Weihnachtsfeier')).toMatchObject({ type: 'event', typeLabel: 'Veranstaltung', name: 'Weihnachtsfeier', place: 'FSV Musterstadt', range: { id: 'r1' }, problem: '' });
    expect(read('veranstaltung - Gasthaus Huber - Reinigungstag')).toMatchObject({ type: 'event', name: 'Reinigungstag', place: 'Gasthaus Huber', range: null, problem: '' });
    expect(read('Veranstaltung').problem).toBe('Ort fehlt');
    expect(read('Reinigungstag')).toMatchObject({ type: '', problem: 'Typ „Reinigungstag“ unbekannt' });
  });
  it('ohne scharfen Schuss darf der Stand fehlen; ein unbekannter Ort vor dem Namen wird weiter genannt', () => {
    expect(read('Weiterbildung - Jagdkurs')).toMatchObject({ type: 'course', name: 'Jagdkurs', place: '', range: null, card: null, problem: '' });
    expect(read('DryFire - Ziehen')).toMatchObject({ type: 'dryfire', name: 'Ziehen', problem: '' });
    expect(read('Siegerehrung - Landescup')).toMatchObject({ type: 'ceremony', name: 'Landescup', problem: '' });
    expect(read('Weiterbildung')).toMatchObject({ type: 'course', name: '', problem: '' });
    expect(read('Weiterbildung - FSV')).toMatchObject({ name: '', range: { id: 'r1' }, problem: '' });
    expect(read('Weiterbildung - Gasthaus Huber - Jagdkurs')).toMatchObject({ name: 'Jagdkurs', range: null, problem: 'Schießstand „Gasthaus Huber“ unbekannt' });
    expect(read('Training - Jagdkurs').problem).toBe('Schießstand „Jagdkurs“ unbekannt');
    expect(read('Bewerb - Landescup').problem).toBe('Schießstand „Landescup“ unbekannt');
    expect(createStateFromAppointment(read('Weiterbildung - Jagdkurs'), refs)).toMatchObject({ sessionType: 'course', competitionName: 'Jagdkurs', rangeId: '' });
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
  const next = (from) => upcomingAppointments(list, from).map(e => e.id);
  it('kommende Termine: ab dem Tag selbst, der Reihe nach, jede Art', () => {
    expect(next('2026-12-25')).toEqual(['b', 'c', 'd']);
    expect(next('2026-12-26')).toEqual(['c', 'd']);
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
    expect(createStateFromAppointment(read('Bewerb - FSV - Wintercup'), refs)).toMatchObject({
      id: null, date: '2027-01-16', sessionType: 'competition', competitionName: 'Wintercup', rangeId: 'r1', location: 'FSV Musterstadt', weaponId: '',
      scoringProfileId: DEFAULT_SCORING_PROFILES[0].id
    });
  });
  it('mit Schlüssel auch Waffe, Kaliber, Distanz und Wertung – beim Bewerb bleibt die Art', () => {
    const full = { scoringProfileId: 'sp_rings', rangeId: 'r1', weaponId: 'w1', weaponCaliber: '9 mm', distance: '25m', target: { id: 'tg_precision' } };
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

// Notiz mit Kürzeln (core/appointmentNote.js)
describe('Angaben aus der Notiz', () => {
  const noteRefs = {
    ...refs,
    profiles: sanitizeScoringProfileList([...DEFAULT_SCORING_PROFILES, { id: 'sp_11', name: 'Vereinsmeisterschaft', targetId: 'tg_precision', innerScoring: 'plus' }]),
    weapons: [...refs.weapons, { id: 'w2', name: 'Ruger Precision', icon: 'precision', calibers: ['.22 lr'] }, { id: 'w3', name: 'Wechsler', icon: 'pistol', calibers: ['9 mm', '.22 lr'] }],
    ammo: [{ id: 'a1', name: 'Geco 124', caliber: '9 mm' }, { id: 'a2', name: 'CCI', caliber: '.22 lr' }]
  };
  const noteCodes = sanitizeShortCodes({ ...codes, weapon: { w1: 'CS2', w2: 'RPR', w3: 'WS' }, caliber: { '9x19': 'K', '22lr': '22' }, profile: { sp_rings: 'P10', sp_11: 'P11', sp_ipsc: 'IPMI', sp_plates: 'FS' }, ammo: { a1: 'G124' } });
  const readNote = (note, title = 'Bewerb - FSV - Cup') => describeAppointment(event(title, { note }), noteCodes, noteRefs);
  const make = (a, entry) => createStateFromAppointment(a, noteRefs, { entry });
  const facts = (a, i = 0) => describePlannedEntry(a, a.entries[i]).map(f => `${f.label}: ${f.value}`);

  it('ohne Angaben: ein Eintrag, die Notiz bleibt', () => {
    const a = readNote('Nennschluss: 01.12.\nTel. 0664-12-34-56-78');
    expect(a).toMatchObject({ noteText: 'Nennschluss: 01.12.\nTel. 0664-12-34-56-78', noteProblems: [], entries: [{ card: null, weapon: null }] });
    expect(facts(a)).toEqual([]);
  });
  it('mehrere Schlüssel: je einer ein Eintrag mit eigenem Namen, übriger Text bleibt Notiz', () => {
    const a = readNote('Bewerb 2: CS2-K-FSV-12M5-P10\n- Bewerb 5, 10:30: rpr – 22 – fsv – 25 – p10\nNennschluss 1. Dezember\nMunition: G124\nAblauf: 3 x 10');
    expect(a.noteText).toBe('Nennschluss 1. Dezember');
    expect(a.noteProblems).toEqual([]);
    expect(a.entries.map(e => entryName(a, e))).toEqual(['Cup - Bewerb 2', 'Cup - Bewerb 5, 10:30']);
    expect(make(a, a.entries[0])).toMatchObject({
      sessionType: 'competition', competitionName: 'Cup - Bewerb 2', rangeId: 'r1', weaponId: 'w1', weaponCaliber: '9 mm', distance: '12.5m',
      target: { id: 'tg_precision' }, ammoId: 'a1', roundsCount: 3, shotsPerRound: 10
    });
    expect(make(a, a.entries[1])).toMatchObject({ weaponId: 'w2', weaponCaliber: '.22 lr', distance: '25m', ammoId: '', roundsCount: 3 }); // Munition nur zum passenden Kaliber
  });
  it('eigener Ablauf hinter dem Schlüssel, sonst gilt die Zeile „Ablauf:“ (Nutzer 2026-12-26)', () => {
    const rounds = (a) => a.entries.map(e => e.format && [e.format.roundsCount, e.format.shotsPerRound]);
    const a = readNote('Bewerb 2: CS2-K-FSV-25-P10 3x10\nBewerb 4: CS2 – K – FSV – 50 – P10, 6 x 5\n10:30: CS2-K-FSV-25-P11 (2x10)\nBewerb 5: RPR-22-FSV-25-P10 Ablauf: 1×20\nBewerb 6: RPR-22-FSV-50-P10\nAblauf: 4x5\nNennschluss 1.12.');
    expect(a).toMatchObject({ noteText: 'Nennschluss 1.12.', noteProblems: [] });
    expect(a.entries.map(e => e.label)).toEqual(['Bewerb 2', 'Bewerb 4', '10:30', 'Bewerb 5', 'Bewerb 6']);
    expect(rounds(a)).toEqual([[3, 10], [6, 5], [2, 10], [1, 20], [4, 5]]);
    expect(make(a, a.entries[1])).toMatchObject({ distance: '50m', roundsCount: 6, shotsPerRound: 5 });
    expect(facts(a, 1)).toContain('Ablauf: 6 Runden × 5 Schuss');
    expect(rounds(readNote('CS2-K-FSV-25-P10 3x10'))).toEqual([[3, 10]]);
    expect(rounds(readNote('CS2-K-FSV-25-P10 3x10', 'Bewerb - CS2-K-FSV-25-P10 - Cup'))).toEqual([[3, 10]]); // im Titel und in der Notiz: ein Eintrag
  });
  it('Ablauf hinter dem Schlüssel unlesbar oder unpassend: Eintrag bleibt, Hinweis; anderer Text dahinter bleibt Notiz', () => {
    const a = readNote('Bewerb 2: CS2-K-FSV-25-P10 3x100');
    expect(a.entries.map(e => [e.label, e.format])).toEqual([['Bewerb 2', null]]);
    expect(a.noteProblems).toEqual(['Ablauf „3x100“: max. 30 Schuss je Runde']);
    expect(readNote('CS2-K-FSV-25-P10 8+4').noteProblems).toEqual(['Ablauf mit „+“ (Papier + Stahl) gilt nur bei IPSC']);
    expect(readNote('Neuer Ablauf: 3 Runden').noteText).toBe('Neuer Ablauf: 3 Runden');
    expect(readNote('CS2-K-FSV-25-P10 ohne Nennung')).toMatchObject({ noteText: 'ohne Nennung', noteProblems: [], entries: [{ card: { profileId: 'sp_rings' } }] });
  });
  it('Ablauf über der Grenze nennt sie, sonst „nicht lesbar“; 30 Schuss je Runde gehen (Nutzer 2026-12-26)', () => {
    const problems = (format, key = 'CS2-K-FSV-25-P10') => readNote(`${key}-${format}`).noteProblems;
    expect(make(readNote('CS2-K-FSV-25-P10-2x30'))).toMatchObject({ roundsCount: 2, shotsPerRound: 30 });
    expect(problems('2x31')).toEqual(['Ablauf „2x31“: max. 30 Schuss je Runde']);
    expect(problems('21x5')).toEqual(['Ablauf „21x5“: max. 20 Runden']);
    expect(problems('31+4', 'CS2-K-FSV-IPMI')).toEqual(['Ablauf „31+4“: max. 30 Papierziele']);
    expect(problems('8+21', 'CS2-K-FSV-IPMI')).toEqual(['Ablauf „8+21“: max. 20 Stahlziele']);
    expect(['0x5', '3xabc'].flatMap(f => problems(f))).toEqual(['Ablauf „0x5“ nicht lesbar', 'Ablauf „3xabc“ nicht lesbar']);
    expect(readNote('Ablauf: 3 Runden x 40 Schuss').noteProblems).toEqual(['Ablauf „3 Runden x 40 Schuss“: max. 30 Schuss je Runde']);
  });
  it('gleiche Kombination mit verschiedenem Ablauf: zwei Einträge, erfasst wird nur der passende erkannt', () => {
    const a = readNote('CS2-K-FSV-25-P10 3x10\nCS2-K-FSV-25-P10 6x5');
    expect(a.entries).toHaveLength(2);
    const done = { ...make(a, a.entries[1]), id: 's1' };
    expect(a.entries.map(e => findSessionForAppointment([done], a, e, noteRefs))).toEqual([null, done]);
  });
  it('Schlüssel im Titel zählt mit; steht er auch in der Notiz, ist es ein Eintrag', () => {
    const a = readNote('CS2-K-FSV-25-P10\nBewerb 2: RPR-22-FSV-25-P10', 'Bewerb - CS2-K-FSV-25-P10 - Cup');
    expect(a.entries.map(e => [e.label, e.weapon.id])).toEqual([['', 'w1'], ['Bewerb 2', 'w2']]);
  });
  // Durchgängiger Schlüssel je Eintrag, Text als Kommentar (Nutzer 2026-12-26: Zeilenumbrüche kommen aus dem Kalender nicht an)
  const K = 'CS2-K-FSV-25-P10';
  const plan = (note, title) => readNote(note, title).entries.map(e => [e.label, e.card && e.card.name, e.format && (e.format.ipsc ? `${e.format.paperTargets}+${e.format.steelTargets}` : `${e.format.roundsCount}x${e.format.shotsPerRound}`)]);
  it('durchgängiger Schlüssel mit Ablauf: was dazwischen steht, ist egal; zwei gleiche sind zwei Einträge', () => {
    [' ', '\n', '  \n ', ' - ', '\n- ', '; ', ', ', '\u000b', '\u2028', '\u0085'].forEach(gap => {
      const a = readNote(`${K}-2x5${gap}${K}-2x5${gap}RPR-22-FSV-50-P10`);
      expect(a, JSON.stringify(gap)).toMatchObject({ noteText: '', noteProblems: [], noteHint: '' });
      expect(a.entries.map(e => [e.weapon.id, e.distance, e.format && e.format.shotsPerRound]), JSON.stringify(gap)).toEqual([['w1', '25m', 5], ['w1', '25m', 5], ['w2', '50m', null]]);
    });
    expect(plan('cs2-k-fsv-ipmi-8+4 CS2–K–FSV–10–FS–2×6')).toEqual([['', 'CS2-K-FSV-IPMI', '8+4'], ['', 'CS2-K-FSV-10-FS', '2x6']]);
    expect(plan(`${K} ${K}`)).toHaveLength(2);
  });
  it('durchgängiger Schlüssel im Titel, auch mit Ablauf', () => {
    expect(readNote('', `Training - ${K}-3x10`)).toMatchObject({ problem: '', range: { id: 'r1' }, entries: [{ format: { roundsCount: 3, shotsPerRound: 10 } }] });
    expect(readNote('', `Training - ${K}-3x100`).problem).toBe('Ablauf „3x100“: max. 30 Schuss je Runde');
    expect(plan(`${K}-3x10`, `Bewerb - ${K} - Cup`)).toEqual([['', K, '3x10']]);
    expect(plan(`${K} ${K}`, `Bewerb - ${K}-3x10 - Cup`)).toEqual([['', K, '3x10'], ['', K, null]]);
  });
  it('unlesbarer Ablauf und unbekannter Schlüssel werden genannt, die übrigen zählen', () => {
    const a = readNote(`${K}-3x100 ${K}-abc XX-K-FSV-25-P10-2x5 ${K}-2x5`);
    expect(a.noteProblems).toEqual(['Ablauf „3x100“: max. 30 Schuss je Runde', 'Ablauf „abc“ nicht lesbar', 'Schlüssel „XX-K-FSV-25-P10“ nicht vollständig bekannt']);
    expect(a.entries.map(e => e.format && e.format.roundsCount)).toEqual([null, null, 2]);
  });
  it('bisherige Schreibweise ohne Zeilenumbruch: Bezeichnung, Ablauf und Angaben gehören zum richtigen Schlüssel', () => {
    expect(plan(`Bewerb 2: ${K} 2x5 Bewerb 4: ${K} 6 x 5`)).toEqual([['Bewerb 2', K, '2x5'], ['Bewerb 4', K, '6x5']]);
    expect(plan(`${K} ${K}-6x5 Ablauf: 3x10`)).toEqual([['', K, '3x10'], ['', K, '6x5']]);
    const a = readNote(`Munition: G124 Bewerb 2: ${K} Ablauf: 3x10`);
    expect(a).toMatchObject({ noteText: '', noteProblems: [], entries: [{ label: 'Bewerb 2', ammo: { id: 'a1' }, format: { roundsCount: 3 } }] });
    expect(facts(readNote('Waffe: CS2 Kaliber: K Munition: Geco 124 Wertung: IPSC Minor Ablauf: 8+4'))).toHaveLength(4);
  });
  it('Kommentar /* */: bleibt als Notiz, Kürzel darin zählen nicht; Text ohne Zeichen bleibt mit Hinweis', () => {
    const a = readNote(`${K}-2x5 /* Nennschluss 1.12.\nWaffe: XX, ${K} */ ${K}-2x5/* Buffet */`);
    expect(a).toMatchObject({ noteText: `Nennschluss 1.12.\nWaffe: XX, ${K}\nBuffet`, noteProblems: [], noteHint: '' });
    expect(a.entries).toHaveLength(2);
    expect(readNote(`${K} Nennschluss 1.12.`)).toMatchObject({ noteText: 'Nennschluss 1.12.', noteProblems: [], entries: [{ card: { name: K } }] });
    expect(readNote(`${K} Nennschluss 1.12.`).noteHint).toBe('Text ohne Kommentarzeichen. In der Notiz so schreiben: /* Nennschluss 1.12. */');
    expect(readNote('// Text').noteText).toBe('// Text'); // kein Kommentarzeichen: Ohne Zeilenumbruch wäre das Ende unklar
    expect(readNote(`${K} /* offen ${K}`)).toMatchObject({ noteText: `offen ${K}`, noteProblems: ['Kommentar „/*“ endet nicht mit „*/“'], entries: [{ card: { name: K } }] });
    expect(readNote('Beginn 18:00', 'Veranstaltung - FSV - Fest').noteHint).toBe('');
    expect(readNote('/**/ /* */')).toMatchObject({ noteText: '', noteHint: '' });
  });
  it('zwei gleiche Schlüssel: jeder erfasste Eintrag zählt einmal, der ältere zum ersten', () => {
    const a = readNote(`${K}-2x5 ${K}-2x5`);
    const s = (id, createdAt, over = {}) => ({ ...make(a, a.entries[0]), id, createdAt, ...over });
    const [first, second] = [s('s1', '2027-01-16T09:00'), s('s2', '2027-01-16T10:00', { roundsCount: 3 })];
    const found = (sessions) => a.entries.map(e => findSessionForAppointment(sessions, a, e, noteRefs)?.id || null);
    expect(found([])).toEqual([null, null]);
    expect(found([first])).toEqual(['s1', null]);
    expect(found([second, first])).toEqual(['s1', 's2']); // Tagebuch: neueste zuerst; anderer Ablauf geschossen als geplant
  });
  it('einzelne Angaben (IPSC): Kürzel oder Name', () => {
    const a = readNote('Waffe: CS2\nKaliber: K\nMunition: Geco 124\nWertung: ipsc minor\nAblauf: 8+4\nTreffpunkt: 13:30');
    expect(a).toMatchObject({ noteText: 'Treffpunkt: 13:30', noteProblems: [] });
    expect(facts(a)).toEqual(['Waffe: CZ Shadow 2 · 9 mm', 'Munition: Geco 124', 'Wertung: IPSC Minor', 'Ablauf: 8 Papierziele à 2 Treffer + 4 Stahlziele']);
    expect(make(a)).toMatchObject({ weaponId: 'w1', weaponCaliber: '9 mm', ammoId: 'a1', scoringMode: 'ipsc', stages: [{ paperTargets: 8, hitsPerPaper: 2, steelTargets: 4 }] });
  });
  it('Kaliber wählt bei einer Waffe mit mehreren; Distanz und Scheibe ohne Schlüssel', () => {
    const a = readNote('Waffe: Wechsler\nKaliber: 22\nDistanz: 25 m\nScheibe: P10', 'Training - FSV');
    expect(make(a)).toMatchObject({ sessionType: 'training', weaponId: 'w3', weaponCaliber: '.22 lr', distance: '25m', target: { id: 'tg_precision' }, competitionName: '' });
  });
  it('Wertung mit Scheibe: Kürzel oder Name; „Scheibe:“ versteht dasselbe und den Namen der Scheibe', () => {
    const scored = (line) => make(readNote(`Waffe: CS2\n${line}`));
    ['Wertung: P11', 'Scheibe: p11', 'Wertung: Vereinsmeisterschaft', 'Scheibe: Präzision 1-11'].forEach(line => {
      expect(readNote(line).noteProblems, line).toEqual([]);
      expect(scored(line), line).toMatchObject({ scoringProfileId: 'sp_11', target: { id: 'tg_precision' }, innerScoring: 'plus', ringMax: 11 });
    });
    expect(scored('Scheibe: Präzision')).toMatchObject({ scoringProfileId: 'sp_rings', ringMax: 10 });
    expect(scored('Scheibe: Schnellfeuer')).toMatchObject({ scoringProfileId: '', target: { id: 'tg_duel' }, ringMax: 10 }); // ohne eigenen Modus
    expect(scored('Wertung: IPMI')).toMatchObject({ scoringProfileId: 'sp_ipsc', scoringMode: 'ipsc' }); // ohne Scheibe: nur „Wertung:“
    expect(scored('Wertung: fs')).toMatchObject({ scoringProfileId: 'sp_plates', scoringMode: 'plates' });
    expect(readNote('Scheibe: IPMI').noteProblems).toEqual(['Scheibe „IPMI“ unbekannt']);
    expect(readNote('Wertung: XY').noteProblems).toEqual(['Wertung „XY“ unbekannt']);
  });
  it('Schlüssel für IPSC (ohne Distanz) und Fallscheiben, auch im Titel und mit Ablauf (Nutzer 2026-12-26)', () => {
    const a = readNote('Bewerb 1: CS2-K-FSV-IPMI 8+4\nBewerb 2: CS2 – K – FSV – 10 – FS 2x6\nBewerb 3: CS2-K-FSV-25-IPMI');
    expect(a).toMatchObject({ noteText: '', noteProblems: [] });
    expect(make(a, a.entries[0])).toMatchObject({ scoringMode: 'ipsc', scoringProfileId: 'sp_ipsc', weaponId: 'w1', weaponCaliber: '9 mm', rangeId: 'r1', distance: '', stages: [{ paperTargets: 8, steelTargets: 4 }] });
    expect(make(a, a.entries[1])).toMatchObject({ scoringMode: 'plates', scoringProfileId: 'sp_plates', distance: '10m', roundsCount: 2, shotsPerRound: 6 });
    expect(a.entries[2].card.name).toBe('CS2-K-FSV-IPMI'); // Distanz zählt bei IPSC nicht
    expect(readNote('', 'Bewerb - CS2-K-FSV-IPMI - Cup')).toMatchObject({ problem: '', name: 'Cup', range: { id: 'r1' }, entries: [{ card: { profileId: 'sp_ipsc' } }] });
    expect(readNote('', 'Bewerb - CS2-K-FSV-ZZ - Cup')).toMatchObject({ problem: 'Schlüssel „CS2-K-FSV-ZZ“ nicht vollständig bekannt', range: { id: 'r1' } });
    expect(readNote('CS2-K-FSV-ZZ').noteProblems).toEqual(['Schlüssel „CS2-K-FSV-ZZ“ nicht vollständig bekannt']);
    expect(readNote('Tee-und-Brot-dabei\n0664-12-34-56')).toMatchObject({ noteText: 'Tee-und-Brot-dabei\n0664-12-34-56', noteProblems: [] }); // kein Schlüssel
    expect(readNote('CS2-K-FSV-IPMI\nWertung: P10').noteProblems).toEqual(['Wertung „Ringwertung“ passt nicht zum Schlüssel']);
  });
  it('IPSC zweimal mit verschiedenem Ablauf: erfasst wird nur der passende erkannt', () => {
    const a = readNote('CS2-K-FSV-IPMI 8+4\nCS2-K-FSV-IPMI 6+2');
    const done = { ...make(a, a.entries[1]), id: 's1' };
    expect(a.entries.map(e => findSessionForAppointment([done], a, e, noteRefs))).toEqual([null, done]);
  });
  it('Unbekanntes und Unpassendes wird genannt und bleibt in der Notiz', () => {
    const problems = (note, title) => readNote(note, title).noteProblems;
    const a = readNote('Waffe: XX\nCS2-K-FSV-25-ZZ');
    expect(a.noteProblems).toEqual(['Waffe „XX“ unbekannt', 'Schlüssel „CS2-K-FSV-25-ZZ“ nicht vollständig bekannt']);
    expect(a.noteText).toBe('Waffe: XX\nCS2-K-FSV-25-ZZ');
    expect(a.entries).toHaveLength(1);
    expect(problems('Kaliber: K')).toEqual(['Kaliber ohne Waffe']);
    expect(problems('Waffe: CS2\nKaliber: 22')).toEqual(['Kaliber „22“ passt nicht zur Waffe']);
    expect(problems('Waffe: RPR\nMunition: G124')).toEqual(['Munition „Geco 124“ passt nicht zum Kaliber']);
    expect(problems('CS2-K-FSV-25-P10\nWertung: IPSC Minor')).toEqual(['Wertung „IPSC Minor“ passt nicht zum Schlüssel']);
    expect(problems('Ablauf: 3x99')).toEqual(['Ablauf „3x99“: max. 30 Schuss je Runde']);
    expect(problems('Wertung: IPSC Minor\nAblauf: 3x10')[0]).toContain('Papier + Stahl');
    expect(problems('Ablauf: 8+4')[0]).toContain('nur bei IPSC');
    expect(problems('CS2-K-FSV-25-P10', 'Bewerb - Schießkeller - Cup')[0]).toContain('anders als im Titel');
  });
  it('Veranstaltung: Notiz bleibt, wie sie ist', () => {
    expect(readNote('Waffe: XX', 'Veranstaltung - FSV - Fest')).toMatchObject({ noteText: 'Waffe: XX', noteProblems: [], entries: [] });
  });
  it('schon erfasst: je Schlüssel über den Namen oder die Kombination', () => {
    const a = readNote('Bewerb 2: CS2-K-FSV-25-P10\nBewerb 4: CS2-K-FSV-25-P10');
    const s = { ...make(a, a.entries[0]), id: 's', appointment: undefined }; // ohne Verknüpfung (früher oder anders angelegt)
    const find = (session, i) => findSessionForAppointment([session], a, a.entries[i], noteRefs);
    expect([find(s, 0), find(s, 1)]).toEqual([s, null]); // gleiche Kombination, der Name entscheidet
    expect(find({ ...s, competitionName: 'umbenannt' }, 0)).toBeTruthy();
    expect(find({ ...s, weaponId: 'w2', competitionName: 'umbenannt' }, 0)).toBeNull();
  });
  // Feste Verknüpfung (Nutzer 2026-12-30): Ein Termin öffnet immer seinen Eintrag
  const ids = (sessions, a, options) => a.entries.map(e => findSessionForAppointment(sessions, a, e, noteRefs, options)?.id || null);
  it('verknüpft: gefunden, egal was am Eintrag geändert wurde', () => {
    const one = readNote('', 'Training - FSV');
    const s = { ...make(one), id: 's' };
    expect(s.appointment).toEqual({ id: 'e1', key: '||', index: 0 });
    expect(ids([{ ...s, date: '2027-01-15', sessionType: 'competition', rangeId: 'r2' }], one)).toEqual(['s']);
    const two = readNote(`${K}-3x10 ${K}-2x5`);
    const second = { ...make(two, two.entries[1]), id: 's' };
    expect(ids([{ ...second, weaponId: 'w2', distance: '50m', roundsCount: 4 }], two)).toEqual([null, 's']);
    expect(ids([{ ...make(two, two.entries[0]), id: null }], two)).toEqual([null, null]); // Entwurf: Datensatz ohne ID …
    const draft = make(two, two.entries[0]);
    expect(findSessionForAppointment([draft, second], two, two.entries[0], noteRefs)).toBe(draft); // … wird trotzdem gefunden
  });
  it('verknüpft: im Kalender ausgebesserte Schlüssel behalten ihren Eintrag', () => {
    const before = readNote(`${K}-3x10 ${K}-2x5`);
    const [x, y] = before.entries.map((e, i) => ({ ...make(before, e), id: `s${i}` }));
    expect(ids([y, x], readNote(`${K}-3x10 CS2-K-FSV-25-P11-4x5`))).toEqual(['s0', 's1']);
    expect(ids([y], readNote(`${K}-3x10 CS2-K-FSV-25-P11-4x5`))).toEqual([null, 's1']); // gleiche Stelle
    expect(ids([y], readNote(`${K}-2x5 RPR-22-FSV-50-P10`))).toEqual(['s1', null]); // Schlüssel an anderer Stelle
    expect(ids([y], readNote(''))).toEqual(['s1']);
  });
  it('zwei Termine am selben Tag und Stand: jeder findet nur seinen Eintrag', () => {
    const cup = (id, name) => describeAppointment(event(`Bewerb - FSV - ${name}`, { id }), noteCodes, noteRefs);
    const [a, b] = [cup('a', 'Cup A'), cup('b', 'Cup B')];
    const s = { ...make(a), id: 's' };
    expect([ids([s], a, { otherIds: ['a', 'b'] }), ids([s], b, { otherIds: ['a', 'b'] })]).toEqual([['s'], [null]]);
    expect(ids([s], b, { otherIds: ['b'] })).toEqual(['s']); // Termin a gibt es nicht mehr (neue Kennung): wie ohne Verknüpfung
  });
  it('ohne Verknüpfung: Scheibe und Ablauf ausgebessert – gleiche Waffe am selben Stand genügt, sonst nicht', () => {
    const a = readNote(`${K}-3x10 RPR-22-FSV-50-P10-2x5`, 'Training - FSV');
    const old = (i, over) => ({ ...make(a, a.entries[i]), id: `s${i}`, appointment: undefined, ...over });
    const fixed = { target: { ...make(a).target, id: 'tg_other' }, roundsCount: 4 };
    expect(ids([old(0, fixed)], a)).toEqual(['s0', null]);
    expect(ids([old(1, fixed), old(0, fixed)], a)).toEqual(['s0', 's1']);
    expect(ids([old(0, { weaponId: 'w3' })], a)).toEqual([null, null]);
    expect(ids([old(0, { ...fixed, rangeId: 'r2' })], a)).toEqual([null, null]);
    const twins = readNote(`${K}-3x10 ${K}-2x5`, 'Training - FSV'); // passender Ablauf zuerst
    expect(ids([{ ...make(twins, twins.entries[1]), id: 's', appointment: undefined, distance: '50m' }], twins)).toEqual([null, 's']);
  });
  it('Kalender ohne feste Kennung: keine Verknüpfung', () => {
    expect(make({ ...readNote(''), id: 'ohne-uid-0' })).not.toHaveProperty('appointment');
  });
  it('Farbe der Art und abweichender Ort', () => {
    expect(['Bewerb', 'Siegerehrung', 'Training', 'Veranstaltung'].map(t => read(`${t} - FSV - X`).highlight)).toEqual([true, true, false, false]);
    const place = (location) => describeAppointment(event('Bewerb - FSV - X', { location }), codes, refs).otherLocation;
    expect(['', 'FSV-Musterstadt ', 'fsv', 'Teststraße 1'].map(place)).toEqual(['', '', '', 'Teststraße 1']);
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
    ['Typ - Schießstand - Name', 'Training, DryFire, Bewerb, Siegerehrung, Weiterbildung, Veranstaltung', '- FSV = FSV Musterstadt', 'Bewerb - FSV - Wintercup', 'nur bei DryFire, Siegerehrung, Weiterbildung', 'Weiterbildung - Jagdkurs'].forEach(t => expect(text).toContain(t));
    ['DP-9-DS-25-P10/AB=3x10', 'DP-9-DS-IPMI/AB=8+4', 'Bewerb 2: DP-9-DS-25-P10/AB=3x10', '/* Nennschluss 1.12. */', 'in meinen Kalender ein'].forEach(t => expect(text).toContain(t));
    ['KH Körperhaltung: LI Liegend, SI Sitzend', 'AV Auflage vorne: FR Frei', 'AH Auflage hinten: FR Keine', 'BZ Bewegtes Ziel: J Ja', 'DB-308-DS-100-P10/AB=3x10/KH=LI/AV=BP'].forEach(t => expect(text).toContain(t));
    expect(text).not.toContain('Schießkeller');
    expect(text).not.toContain('Shadow'); // Waffen stehen nicht im Auftrag
    expect(buildCalendarInstructions(sanitizeShortCodes({}), refs.ranges)).toContain('ich nenne es dir');
  });
});

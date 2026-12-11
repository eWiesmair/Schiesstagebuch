import { describe, expect, it } from 'vitest';
import { compareEntriesByDate, describeEntryDetails, getScoringLabel, summarizeEntry } from '../src/js/core/entry.js';
import { DEFAULT_SCORING_PROFILES, sanitizeScoringProfileList } from '../src/js/core/masterdata.js';
import { cloneSessionToEditor, createNewEditorState } from '../src/js/core/model.js';

const profiles = sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES);

function ringEntry(overrides = {}) {
  const st = createNewEditorState({ date: '2026-12-07', weaponName: 'Glock 17', distance: '25m', location: 'SV Nord', ...overrides });
  st.rounds[0] = ['X', '10', '9', '8', '7'];
  return st;
}

describe('Tagebuch-Karte', () => {
  it('fasst einen Ring-Eintrag in drei Zeilen zusammen: Training mit Disziplin als Titel, Waffe darunter', () => {
    expect(summarizeEntry(ringEntry(), profiles)).toEqual({
      date: '07.12.2026', type: 'Training', competition: false, highlight: false,
      primary: '44 / 500', secondary: 'Ø 8,8',
      title: 'Ringwertung · 25m', subtitle: 'Glock 17 · SV Nord'
    });
  });

  it('zeigt bei Bewerben Name als Titel, Platz als Hauptwert und Ergebnis als Zweitwert', () => {
    const s = summarizeEntry(ringEntry({ sessionType: 'competition', competitionName: 'LM', placement: 3, participants: 24 }), profiles);
    expect(s).toMatchObject({
      type: 'Bewerb', competition: true, highlight: true,
      primary: '3 / 24', secondary: '44 / 500', title: 'LM', subtitle: 'Glock 17 · 25m · SV Nord'
    });
    // ohne Platz: Ergebnis und Ø wie im Training
    expect(summarizeEntry(ringEntry({ sessionType: 'competition', competitionName: 'LM' }), profiles))
      .toMatchObject({ primary: '44 / 500', secondary: 'Ø 8,8', title: 'LM' });
    // ohne Name: Disziplin als Titel wie im Training
    expect(summarizeEntry(ringEntry({ sessionType: 'competition' }), profiles))
      .toMatchObject({ title: 'Ringwertung · 25m', subtitle: 'Glock 17 · SV Nord' });
  });

  it('baut Bewerb und Siegerehrung gleich auf', () => {
    const common = { scoringMode: 'ipsc', weaponName: 'CZ', location: 'FSV', placement: 7, participants: 9 };
    const bewerb = cloneSessionToEditor({ ...common, sessionType: 'competition', competitionName: 'Cup', manualHitFactor: '42,09' });
    const ceremony = cloneSessionToEditor({ ...common, sessionType: 'ceremony', competitionName: 'Cup', awardResult: '42,9' });
    const pick = (s) => { const { primary, title, subtitle } = summarizeEntry(s, profiles); return { primary, title, subtitle }; };
    expect(pick(bewerb)).toEqual(pick(ceremony));
    expect(summarizeEntry(bewerb, profiles)).toMatchObject({ primary: '7 / 9', secondary: 'HF 42,0900', title: 'Cup', subtitle: 'CZ · FSV' });
    expect(summarizeEntry(ceremony, profiles).secondary).toBe('HF 42,9000');
  });

  it('zeigt bei IPSC Hit Factor und Punkte, ohne Distanz', () => {
    const st = cloneSessionToEditor({ scoringMode: 'ipsc', weaponName: 'CZ', ipscTime: 10, paperTargets: 1, hitsPerPaper: 2, steelTargets: 0 });
    st.rounds[0] = ['A', 'A'];
    const s = summarizeEntry(st, profiles);
    expect(s).toMatchObject({ primary: 'HF 1,0000', secondary: '10 Pkt.', title: 'IPSC Minor', subtitle: 'CZ' });
  });

  it('nennt ohne passenden Wertungsmodus die Wertung selbst', () => {
    expect(getScoringLabel(ringEntry({ targetType: 'wild' }), profiles)).toBe('Ringe 0–10');
    expect(summarizeEntry(createNewEditorState())).toMatchObject({ title: 'Ringe 0–10', subtitle: 'Ohne Waffe' });
  });
});

describe('Arten ohne Schussdaten', () => {
  it('Siegerehrung: Platz und Gesamtergebnis statt Treffern, Cup als Titel, Distanz wie beim Bewerb', () => {
    const st = ringEntry({ sessionType: 'ceremony', competitionName: 'Landescup', placement: 2, participants: 31, awardResult: '1124' });
    expect(summarizeEntry(st, profiles)).toMatchObject({
      type: 'Siegerehrung', highlight: true, competition: false,
      primary: '2 / 31', secondary: '1124 Ringe', title: 'Landescup', subtitle: 'Glock 17 · 25m · SV Nord'
    });
    const map = Object.fromEntries(describeEntryDetails(st, profiles).map(r => [r.label, r.value]));
    expect(map).toEqual({
      Datum: '07.12.2026', Art: 'Siegerehrung – Landescup', Platzierung: 'Platz 2 von 31', Ergebnis: '1124 Ringe',
      Wertung: 'Ringwertung', Waffe: 'Glock 17', Distanz: '25m', Schießstand: 'SV Nord'
    });
    expect(Object.keys(map)).toEqual(['Datum', 'Art', 'Platzierung', 'Waffe', 'Distanz', 'Wertung', 'Schießstand', 'Ergebnis']);
  });

  it('Siegerehrung ohne Distanz: keine Zeile „Distanz“; IPSC ohne Distanz', () => {
    const none = ringEntry({ sessionType: 'ceremony', competitionName: 'Landescup', distance: '' });
    expect(summarizeEntry(none, profiles).subtitle).toBe('Glock 17 · SV Nord');
    expect(describeEntryDetails(none, profiles).map(r => r.label)).not.toContain('Distanz');
    const ipsc = cloneSessionToEditor({ sessionType: 'ceremony', scoringMode: 'ipsc', distance: '25m', awardResult: '5,1' });
    expect(describeEntryDetails(ipsc, profiles).map(r => r.label)).not.toContain('Distanz');
  });

  it('Siegerehrung IPSC: Hit Factor', () => {
    const st = cloneSessionToEditor({ sessionType: 'ceremony', scoringMode: 'ipsc', awardResult: '5,12345' });
    expect(summarizeEntry(st, profiles).primary).toBe('HF 5,1235');
  });

  it('Siegerehrung mit Schusszahl: Zeile „Schuss“', () => {
    const st = ringEntry({ sessionType: 'ceremony', placement: 3, awardResult: '869', awardMax: '1200', shotCount: '30' });
    const map = Object.fromEntries(describeEntryDetails(st, profiles).map(r => [r.label, r.value]));
    expect(map).toMatchObject({ Ergebnis: '869 / 1200 Ringe', Schuss: '30 Schuss' });
  });

  it('DryFire und Weiterbildung mit Waffe; Weiterbildung mit Schusszahl', () => {
    expect(summarizeEntry(ringEntry({ sessionType: 'dryfire' }), profiles)).toMatchObject({
      type: 'DryFire', primary: '', secondary: '', title: 'Glock 17', subtitle: 'SV Nord'
    });
    const course = cloneSessionToEditor({ sessionType: 'course', date: '2026-12-07', competitionName: 'Kampfrichterkurs', weaponName: 'Glock 17', location: 'LSV', shotCount: 120 });
    expect(summarizeEntry(course, profiles)).toMatchObject({
      type: 'Weiterbildung', primary: '120 Schuss', title: 'Kampfrichterkurs', subtitle: 'Glock 17 · LSV'
    });
    expect(describeEntryDetails(course, profiles).map(r => [r.label, r.value])).toEqual([
      ['Datum', '07.12.2026'],
      ['Art', 'Weiterbildung – Kampfrichterkurs'], ['Waffe', 'Glock 17'], ['Schießstand', 'LSV'], ['Schuss', '120 Schuss']
    ]);
    expect(summarizeEntry(cloneSessionToEditor({ sessionType: 'course' }), profiles).primary).toBe('');
  });
});

describe('ohne Ablauf', () => {
  it('Karte und Ansicht: Distanz, Munition und Wertung, kein Ablauf, Schusszahl von Hand', () => {
    const st = cloneSessionToEditor({
      date: '2026-12-07', weaponName: 'Glock 17', distance: '25m', ammo: 'S&B', location: 'SV Nord', withFormat: false, shotCount: 50
    });
    expect(summarizeEntry(st, profiles)).toMatchObject({
      type: 'Training', primary: '50 Schuss', secondary: '', title: 'Ringwertung · 25m', subtitle: 'Glock 17 · SV Nord'
    });
    expect(describeEntryDetails(st, profiles).map(r => [r.label, r.value])).toEqual([
      ['Datum', '07.12.2026'], ['Art', 'Training'], ['Waffe', 'Glock 17'], ['Munition', 'S&B'], ['Distanz', '25m'],
      ['Wertung', 'Ringwertung'], ['Schießstand', 'SV Nord'], ['Schuss', '50 Schuss']
    ]);
  });

  it('Bewerb ohne Ablauf: Gesamtergebnis von Hand wie bei der Siegerehrung', () => {
    const base = { date: '2026-12-07', sessionType: 'competition', competitionName: 'Pokal', withFormat: false, shotCount: 60 };
    const st = cloneSessionToEditor({ ...base, awardResult: '548', awardMax: '600' });
    expect(summarizeEntry(st, profiles)).toMatchObject({ primary: '548 / 600 Ringe', secondary: '60 Schuss' });
    expect(describeEntryDetails(st, profiles).map(r => [r.label, r.value])).toContainEqual(['Ergebnis', '548 / 600 Ringe']);
    // mit Platz: Platz vorn, Ergebnis daneben
    expect(summarizeEntry({ ...st, placement: 2, participants: 9 }, profiles)).toMatchObject({ primary: '2 / 9', secondary: '548 / 600 Ringe' });
    // ohne Ergebnis wie bisher die Schusszahl
    expect(summarizeEntry(cloneSessionToEditor(base), profiles)).toMatchObject({ primary: '60 Schuss', secondary: '' });
    // Training ohne Ablauf und Bewerb mit Ablauf: kein Gesamtergebnis
    expect(cloneSessionToEditor({ ...base, sessionType: 'training', awardResult: 548 }).awardResult).toBe('');
    expect(cloneSessionToEditor({ ...base, withFormat: true, awardResult: 548, awardMax: 600 })).toMatchObject({ awardResult: '', awardMax: '' });
  });
});

describe('Ansicht eines Eintrags', () => {
  it('listet die Eckdaten ohne leere Werte', () => {
    const rows = describeEntryDetails(ringEntry({ ammo: 'S&B 9×19' }), profiles);
    expect(rows).toEqual([
      { label: 'Datum', value: '07.12.2026' },
      { label: 'Art', value: 'Training' },
      { label: 'Waffe', value: 'Glock 17' },
      { label: 'Munition', value: 'S&B 9×19' },
      { label: 'Distanz', value: '25m' },
      { label: 'Wertung', value: 'Ringwertung' },
      { label: 'Ablauf', value: '10 Runden × 5 Schuss' },
      { label: 'Schießstand', value: 'SV Nord' },
      { label: 'Ergebnis', value: '44 / 500' },
      { label: 'Ø je Serie', value: '44,0' },
      { label: 'Ø je Schuss', value: '8,8' },
      { label: 'Innenzehner', value: '1× X' }
    ]);
  });

  it('zeigt bei IPSC Punkte, Strafen, Zeit und Hit Factor', () => {
    const st = cloneSessionToEditor({ scoringMode: 'ipsc', ipscTime: 12.5, ipscNoShoots: 1, paperTargets: 2, hitsPerPaper: 2, steelTargets: 0 });
    st.rounds = [['A', 'A'], ['C', 'M']];
    const map = Object.fromEntries(describeEntryDetails(st, profiles).map(r => [r.label, r.value]));
    expect(map).toMatchObject({
      Punkte: '0 (Treffer 13 − Strafen 20)', Strafen: '1 M • 1 NS • 0 VF', Zeit: '12,50 s', 'Hit Factor': '0,0000'
    });
    expect(map.Distanz).toBeUndefined();
  });
});

describe('Tagebuch-Sortierung nach Datum', () => {
  const e = (date, title, updatedAt = '') => ({ date, title, updatedAt });
  const titles = (list, asc) => [...list].sort((a, b) => compareEntriesByDate(a, b, asc)).map(x => `${x.date} ${x.title}`);
  const list = [
    e('2026-12-05', 'extraBewerb - Runde 3', '2026-12-06T10:00'),
    e('2026-12-05', 'extraBewerb - Runde 10', '2026-12-05T09:00'),
    e('2026-12-03', 'Ringwertung · 25m'),
    e('2026-12-05', 'ExtraBewerb - Runde 4', '2026-12-05T08:00')
  ];

  it('neu → alt: am selben Tag Titel absteigend, natürlich sortiert (Runde 10 über 4 über 3)', () => {
    expect(titles(list, false)).toEqual([
      '2026-12-05 extraBewerb - Runde 10', '2026-12-05 ExtraBewerb - Runde 4', '2026-12-05 extraBewerb - Runde 3',
      '2026-12-03 Ringwertung · 25m'
    ]);
  });

  it('alt → neu: am selben Tag Titel aufsteigend', () => {
    expect(titles(list, true)).toEqual([
      '2026-12-03 Ringwertung · 25m',
      '2026-12-05 extraBewerb - Runde 3', '2026-12-05 ExtraBewerb - Runde 4', '2026-12-05 extraBewerb - Runde 10'
    ]);
  });

  it('Siegerehrung am selben Tag nach den Bewerben (neu → alt oben, alt → neu unten)', () => {
    const day = [
      { date: '2026-12-05', title: 'ExtraBewerb 2026 - Runde 4' },
      { date: '2026-12-05', title: 'ExtraBewerb 2026', ceremony: true },
      { date: '2026-12-05', title: 'ExtraBewerb 2026 - Runde 3' }
    ];
    expect(titles(day, false)).toEqual(['2026-12-05 ExtraBewerb 2026', '2026-12-05 ExtraBewerb 2026 - Runde 4', '2026-12-05 ExtraBewerb 2026 - Runde 3']);
    expect(titles(day, true)).toEqual(['2026-12-05 ExtraBewerb 2026 - Runde 3', '2026-12-05 ExtraBewerb 2026 - Runde 4', '2026-12-05 ExtraBewerb 2026']);
  });

  it('gleicher Tag und Titel: zuletzt bearbeitet zuerst (neu → alt)', () => {
    const same = [e('2026-12-05', 'Glock', '2026-12-05T08:00'), e('2026-12-05', 'Glock', '2026-12-05T09:00')];
    expect([...same].sort((a, b) => compareEntriesByDate(a, b)).map(x => x.updatedAt)).toEqual(['2026-12-05T09:00', '2026-12-05T08:00']);
  });
});

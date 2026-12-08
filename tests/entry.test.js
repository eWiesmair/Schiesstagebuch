import { describe, expect, it } from 'vitest';
import { describeEntryDetails, getScoringLabel, summarizeEntry } from '../src/js/core/entry.js';
import { DEFAULT_SCORING_PROFILES, sanitizeScoringProfileList } from '../src/js/core/masterdata.js';
import { cloneSessionToEditor, createNewEditorState } from '../src/js/core/model.js';

const profiles = sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES);

function ringEntry(overrides = {}) {
  const st = createNewEditorState({ date: '2026-12-07', weaponName: 'Glock 17', distance: '25m', location: 'SV Nord', ...overrides });
  st.rounds[0] = ['X', '10', '9', '8', '7'];
  return st;
}

describe('Tagebuch-Karte', () => {
  it('fasst einen Ring-Eintrag in drei Zeilen zusammen', () => {
    expect(summarizeEntry(ringEntry(), profiles)).toEqual({
      date: '07.12.2026', type: 'Training', competition: false, highlight: false,
      primary: '44 / 500', secondary: 'Ø 8,8',
      title: 'Glock 17 · 25m · Ringwertung', subtitle: 'SV Nord'
    });
  });

  it('zeigt bei Bewerben Name und Platz', () => {
    const s = summarizeEntry(ringEntry({ sessionType: 'competition', competitionName: 'LM', placement: 3, participants: 24 }), profiles);
    expect(s).toMatchObject({ type: 'Bewerb', competition: true, subtitle: 'SV Nord · LM · Platz 3 von 24' });
  });

  it('zeigt bei IPSC Hit Factor und Punkte, ohne Distanz', () => {
    const st = cloneSessionToEditor({ scoringMode: 'ipsc', weaponName: 'CZ', ipscTime: 10, paperTargets: 1, hitsPerPaper: 2, steelTargets: 0 });
    st.rounds[0] = ['A', 'A'];
    const s = summarizeEntry(st, profiles);
    expect(s).toMatchObject({ primary: 'HF 1,0000', secondary: '10 Pkt.', title: 'CZ · IPSC Minor', subtitle: '' });
  });

  it('nennt ohne passenden Wertungsmodus die Wertung selbst', () => {
    expect(getScoringLabel(ringEntry({ targetType: 'wild' }), profiles)).toBe('Ringe 0–10');
    expect(summarizeEntry(createNewEditorState()).title).toBe('Ohne Waffe · Ringe 0–10');
  });
});

describe('Arten ohne Schussdaten', () => {
  it('Siegerehrung: Platz und Gesamtergebnis statt Treffern, Cup als Titel', () => {
    const st = ringEntry({ sessionType: 'ceremony', competitionName: 'Landescup', placement: 2, participants: 31, awardResult: '1124' });
    expect(summarizeEntry(st, profiles)).toMatchObject({
      type: 'Siegerehrung', highlight: true, competition: false,
      primary: '2. / 31', secondary: '1124 Ringe', title: 'Landescup', subtitle: 'Glock 17 · Ringwertung · SV Nord'
    });
    const map = Object.fromEntries(describeEntryDetails(st, profiles).map(r => [r.label, r.value]));
    expect(map).toEqual({
      Datum: '07.12.2026', Art: 'Siegerehrung – Landescup', Platzierung: 'Platz 2 von 31', Ergebnis: '1124 Ringe',
      Wertung: 'Ringwertung', Waffe: 'Glock 17', Schießstand: 'SV Nord'
    });
  });

  it('Siegerehrung IPSC: Hit Factor', () => {
    const st = cloneSessionToEditor({ sessionType: 'ceremony', scoringMode: 'ipsc', awardResult: '5,12345' });
    expect(summarizeEntry(st, profiles).primary).toBe('HF 5,1235');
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
      ['Art', 'Weiterbildung – Kampfrichterkurs'], ['Waffe', 'Glock 17'], ['Schuss', '120 Schuss'], ['Schießstand', 'LSV']
    ]);
    expect(summarizeEntry(cloneSessionToEditor({ sessionType: 'course' }), profiles).primary).toBe('');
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
      { label: 'Schießstand', value: 'SV Nord' },
      { label: 'Wertung', value: 'Ringwertung' },
      { label: 'Distanz', value: '25m' },
      { label: 'Ablauf', value: '10 Runden × 5 Schuss' },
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

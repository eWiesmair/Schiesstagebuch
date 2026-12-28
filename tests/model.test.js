import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUNDS_COUNT, DEFAULT_SHOTS_PER_ROUND } from '../src/js/core/constants.js';
import {
  clearRows, cloneSessionToEditor, countHitsOutside, createEmptyRounds, createNewEditorState, getShotsFired, getSlotColumns, pickTemplateFields, getTargetPlan, normalizeRounds,
  normalizeShotCount, reshapeIpscRows, resolveFormat
} from '../src/js/core/model.js';
import { computeStatistics } from '../src/js/core/stats.js';

describe('Treffer-Raster', () => {
  it('legt standardmäßig 10 × 5 leere Schüsse an', () => {
    const r = createEmptyRounds();
    expect(r).toHaveLength(DEFAULT_ROUNDS_COUNT);
    r.forEach(row => expect(row).toEqual(Array(DEFAULT_SHOTS_PER_ROUND).fill('')));
  });

  it('normalisiert Werte zu Strings und füllt kurze Zeilen auf', () => {
    const input = createEmptyRounds();
    input[0] = [10, null, undefined, 'X', '9'];
    input[1] = ['1', '2'];
    input[2] = 'kaputt';
    const out = normalizeRounds(input);
    expect(out[0]).toEqual(['10', '', '', 'X', '9']);
    expect(out[1]).toEqual(['1', '2', '', '', '']);
    expect(out[2]).toEqual(['', '', '', '', '']);
  });

  it('behält Treffer beim Vergrößern und schneidet beim Verkleinern ab', () => {
    const r = [['10', '9', '8'], ['7', '6', '5']];
    expect(normalizeRounds(r, 3, 4)).toEqual([['10', '9', '8', ''], ['7', '6', '5', ''], ['', '', '', '']]);
    expect(normalizeRounds(r, 1, 2)).toEqual([['10', '9']]);
  });

  it('zählt Treffer, die beim Verkleinern wegfallen', () => {
    const r = [['10', '', '8'], ['7', '', ''], ['X', '', '']];
    expect(countHitsOutside(r, 3, 3)).toBe(0);
    expect(countHitsOutside(r, 2, 2)).toBe(2);
  });
});

describe('Ablauf je Wertung', () => {
  it('Ringe: Runden (1–20) × Schuss (1–30), Standard 10 × 5', () => {
    expect(resolveFormat({ scoringMode: 'rings' })).toMatchObject({ roundsCount: 10, shotsPerRound: 5, steelTargets: 0 });
    expect(resolveFormat({ scoringMode: 'rings', roundsCount: 4, shotsPerRound: 3 })).toMatchObject({ roundsCount: 4, shotsPerRound: 3 });
    expect(resolveFormat({ scoringMode: 'rings', roundsCount: 99, shotsPerRound: 0 })).toMatchObject({ roundsCount: 20, shotsPerRound: 1 });
    expect(resolveFormat({ scoringMode: 'rings', roundsCount: 2, shotsPerRound: 30 })).toMatchObject({ roundsCount: 2, shotsPerRound: 30 });
    expect(resolveFormat({ scoringMode: 'rings', roundsCount: 2, shotsPerRound: 31 })).toMatchObject({ shotsPerRound: 30 });
  });

  it('IPSC: Papierziele à 2 Treffer und Stahlziele, ohne Angabe keine (Ziele sind freiwillig)', () => {
    expect(resolveFormat({ scoringMode: 'ipsc' })).toMatchObject({ paperTargets: 0, hitsPerPaper: 2, steelTargets: 0, roundsCount: 0 });
    expect(resolveFormat({ scoringMode: 'ipsc', paperTargets: 99, hitsPerPaper: 9, steelTargets: 99 }))
      .toMatchObject({ paperTargets: 30, hitsPerPaper: 3, steelTargets: 20, roundsCount: 50 });
  });

  it('plant Papier- vor Stahlzielen mit eigener Trefferzahl', () => {
    const plan = getTargetPlan({ scoringMode: 'ipsc', paperTargets: 2, hitsPerPaper: 3, steelTargets: 2 });
    expect(plan).toEqual([
      { kind: 'paper', slots: 3, index: 1 }, { kind: 'paper', slots: 3, index: 2 },
      { kind: 'steel', slots: 1, index: 1 }, { kind: 'steel', slots: 1, index: 2 }
    ]);
    expect(getTargetPlan({ scoringMode: 'rings', roundsCount: 2, shotsPerRound: 4 }).map(r => r.slots)).toEqual([4, 4]);
  });

  it('hält Stahl-Treffer an ihrem Platz, wenn sich die Papierziele ändern', () => {
    const old = { paperTargets: 2, hitsPerPaper: 2, steelTargets: 2 };
    const rows = [['A', 'C'], ['A', 'A'], ['S'], ['M']];
    const more = reshapeIpscRows(rows, old, { paperTargets: 3, hitsPerPaper: 2, steelTargets: 2 });
    expect(more.rows).toEqual([['A', 'C'], ['A', 'A'], ['', ''], ['S'], ['M']]);
    expect(more.lost).toBe(0);
    const fewer = reshapeIpscRows(rows, old, { paperTargets: 1, hitsPerPaper: 1, steelTargets: 1 });
    expect(fewer.rows).toEqual([['A'], ['S']]);
    expect(fewer.lost).toBe(4);
  });
});

describe('Eintrag', () => {
  it('startet leer mit sinnvollen Standardwerten', () => {
    const s = createNewEditorState();
    expect(s).toMatchObject({
      id: null, sessionType: 'training', scoringMode: 'rings', ipscFactor: 'minor', targetType: 'target',
      roundsCount: 10, shotsPerRound: 5, ringMax: 10, weaponName: '', ammo: '', distance: '', location: ''
    });
    expect(s.rounds).toEqual(createEmptyRounds());
    expect(s.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('übernimmt Anschlag und Notizen alter Einträge nicht mehr', () => {
    const s = cloneSessionToEditor({ location: 'SV Nord', position: 'liegend', notes: 'Wind' });
    expect(s.location).toBe('SV Nord');
    expect(s).not.toHaveProperty('position');
    expect(s).not.toHaveProperty('notes');
  });

  it('hat bei IPSC keine Distanz und das IPSC-Ziel als Standard-Icon', () => {
    const s = cloneSessionToEditor({ scoringMode: 'ipsc', distance: '25m' });
    expect(s).toMatchObject({ distance: '', targetType: 'ipsc', showXCount: false });
  });

  it('übernimmt gespeicherte Werte unverändert', () => {
    const src = createNewEditorState({ sessionType: 'competition', roundsCount: 4, shotsPerRound: 3, ringMax: 11, distance: '50m', ammo: 'GGG' });
    src.rounds[0] = ['11', '10', 'X'];
    const ed = cloneSessionToEditor(JSON.parse(JSON.stringify(src)));
    expect(ed).toEqual(src);
  });

  it('normalisiert IPSC-Zeit und Strafen (nur bei IPSC)', () => {
    const s = cloneSessionToEditor({ scoringMode: 'ipsc', ipscTime: '18,537', ipscNoShoots: '2', ipscProcedurals: 300 });
    expect(s.stages).toMatchObject([{ time: 18.54, noShoots: 2, procedurals: 99 }]); // Format bis 13: eine Stage
    expect(s).toMatchObject({ ipscTime: '', ipscNoShoots: 0, ipscProcedurals: 0, rounds: [] });
    const time = (value) => cloneSessionToEditor({ scoringMode: 'ipsc', stages: [{ time: value }] }).stages[0].time;
    expect(['18,537', 'abc', '0'].map(time)).toEqual([18.54, '', '']);
    expect(cloneSessionToEditor({ ipscTime: '12', ipscNoShoots: 3 })).toMatchObject({ ipscTime: '', ipscNoShoots: 0 });
  });

  it('erzwingt gültige Werte', () => {
    const ed = cloneSessionToEditor({ scoringMode: 'quatsch', ipscFactor: 'quatsch', sessionType: 'quatsch', ringMax: 'x', weaponIcon: 'evil', date: 'gestern' });
    expect(ed).toMatchObject({ scoringMode: 'rings', ipscFactor: 'minor', sessionType: 'training', ringMax: 10, weaponIcon: 'pistol' });
    expect(ed.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('Arten ohne Schussdaten', () => {
  const base = {
    weaponId: 'w1', weaponName: 'Glock 17', weaponCaliber: '9×19', ammoId: 'a1', ammo: 'S&B', distance: '25m',
    roundsCount: 2, shotsPerRound: 2, rounds: [['10', '9'], ['8', '']], awardResult: '512', placement: 3
  };

  it('unbekannte Art wird Training, bekannte bleiben erhalten', () => {
    expect(cloneSessionToEditor({ sessionType: 'xyz' }).sessionType).toBe('training');
    ['competition', 'dryfire', 'course', 'ceremony'].forEach(t => expect(cloneSessionToEditor({ sessionType: t }).sessionType).toBe(t));
  });

  it('Training behält Treffer und Munition, aber kein Gesamtergebnis', () => {
    const st = cloneSessionToEditor({ ...base, sessionType: 'training' });
    expect(st.rounds).toEqual([['10', '9'], ['8', '']]);
    expect(st).toMatchObject({ ammo: 'S&B', distance: '25m', awardResult: '' });
  });

  it('DryFire: Waffe ja, Treffer, Munition und Distanz nein', () => {
    const st = cloneSessionToEditor({ ...base, sessionType: 'dryfire' });
    expect(st.rounds).toEqual([['', ''], ['', '']]);
    expect(st).toMatchObject({ weaponName: 'Glock 17', ammoId: '', ammo: '', distance: '', awardResult: '' });
  });

  it('Weiterbildung: Waffe und Schusszahl von Hand, keine Treffer/Munition', () => {
    const st = cloneSessionToEditor({ ...base, sessionType: 'course', shotCount: '120' });
    expect(st).toMatchObject({ weaponName: 'Glock 17', weaponCaliber: '9×19', shotCount: 120, ammo: '', distance: '' });
    expect(st.rounds.flat().every(t => t === '')).toBe(true);
    expect(getShotsFired(st, 0)).toBe(120);
    expect(cloneSessionToEditor({ ...base, sessionType: 'course', shotCount: 'viele' }).shotCount).toBe('');
  });

  it('Schusszahl nur bei Weiterbildung und Siegerehrung', () => {
    ['training', 'dryfire'].forEach(t => expect(cloneSessionToEditor({ ...base, sessionType: t, shotCount: 50 }).shotCount).toBe(''));
    expect(getShotsFired({ sessionType: 'training' }, 7)).toBe(7);
    expect(getShotsFired({ sessionType: 'dryfire', shotCount: 50 }, 0)).toBe(0);
    expect(normalizeShotCount('-1')).toBe('');
    expect(normalizeShotCount('1,5')).toBe('');
    expect(normalizeShotCount(0)).toBe(0);
  });

  it('Training/Bewerb ohne Ablauf: keine Treffer, Schusszahl von Hand, Munition und Distanz bleiben', () => {
    const st = cloneSessionToEditor({ ...base, sessionType: 'training', withFormat: false, shotCount: '50' });
    expect(st).toMatchObject({ withFormat: false, shotCount: 50, ammo: 'S&B', distance: '25m', weaponName: 'Glock 17' });
    expect(st.rounds.flat().every(t => t === '')).toBe(true);
    expect(getShotsFired(st, 0)).toBe(50);
    // IPSC: kein Häkchen mehr – ohne Ablauf wird zur Zeile „Gesamt“ mit der Schusszahl
    const ipsc = cloneSessionToEditor({
      sessionType: 'competition', scoringMode: 'ipsc', withFormat: false, ipscTime: '12', ipscNoShoots: 2, shotCount: 60, placement: 3
    });
    expect(ipsc).toMatchObject({ withFormat: true, shotCount: '', placement: 3, stages: [{ name: 'Gesamt', shots: 60, time: '', noShoots: 0, paperTargets: 0 }] });
    expect(getShotsFired(ipsc, computeStatistics(ipsc).totalShots)).toBe(60);
    // fehlende Angabe (ältere Einträge) = mit Ablauf; Arten ohne Schussdaten haben kein Häkchen
    expect(cloneSessionToEditor({ ...base }).withFormat).toBe(true);
    expect(cloneSessionToEditor({ ...base, withFormat: true, shotCount: 50 }).shotCount).toBe('');
    expect(cloneSessionToEditor({ sessionType: 'course', withFormat: false }).withFormat).toBe(true);
  });

  it('Siegerehrung: Platz und Gesamtergebnis, keine Treffer; Distanz bleibt (wie beim Bewerb), Munition nicht', () => {
    const st = cloneSessionToEditor({ ...base, sessionType: 'ceremony' });
    expect(st).toMatchObject({ awardResult: 512, placement: 3, weaponName: 'Glock 17', ammo: '', distance: '25m' });
    // DryFire, Weiterbildung: keine Distanz; IPSC: keine Distanz
    expect(cloneSessionToEditor({ ...base, sessionType: 'dryfire' }).distance).toBe('');
    expect(cloneSessionToEditor({ ...base, sessionType: 'course' }).distance).toBe('');
    expect(cloneSessionToEditor({ ...base, sessionType: 'ceremony', scoringMode: 'ipsc' }).distance).toBe('');
    expect(st.rounds.flat().every(t => t === '')).toBe(true);
    expect(st.shotCount).toBe('');
    const shots = cloneSessionToEditor({ ...base, sessionType: 'ceremony', shotCount: '30' });
    expect(shots.shotCount).toBe(30);
    expect(getShotsFired(shots, 0)).toBe(30);
  });
});

describe('clearRows', () => {
  it('leert jede Zelle und behält die Form', () => {
    expect(clearRows([['10', 'X'], ['9', '', 'N/A']])).toEqual([['', ''], ['', '', '']]);
    expect(clearRows(null)).toEqual([]);
  });
});

describe('getSlotColumns', () => {
  it('zeigt höchstens 10 Schuss je Zeile, darüber auf zwei oder drei Zeilen verteilt', () => {
    expect(getSlotColumns([['', ''], ['', '', '', '', '']])).toBe(5);
    expect(getSlotColumns([new Array(10).fill('')])).toBe(10);
    expect(getSlotColumns([new Array(11).fill('')])).toBe(6);
    expect(getSlotColumns([new Array(20).fill('')])).toBe(10);
    expect(getSlotColumns([new Array(21).fill('')])).toBe(7);
    expect(getSlotColumns([new Array(30).fill('')])).toBe(10);
    expect(getSlotColumns([])).toBe(1);
    expect(getSlotColumns(null)).toBe(1);
  });
});

describe('pickTemplateFields', () => {
  const src = createNewEditorState({ weaponName: 'CZ', distance: '25m', roundsCount: 3, shotsPerRound: 4, sensor: 'mantisx', competitionName: 'LM' });
  src.rounds[0][0] = '10';
  src.date = '2026-01-01';
  src.competitionReport = 'Bericht';

  it('übernimmt Einstellungen, aber keine Treffer, kein Datum und kein Ergebnis', () => {
    const picked = pickTemplateFields(src);
    expect(picked).toMatchObject({ weaponName: 'CZ', distance: '25m', roundsCount: 3, shotsPerRound: 4, sensor: 'mantisx', competitionName: 'LM' });
    expect(picked).not.toHaveProperty('rounds');
    expect(picked).not.toHaveProperty('date');
    expect(picked).not.toHaveProperty('competitionReport');
    expect(picked).not.toHaveProperty('id');
    const next = createNewEditorState(picked);
    expect(next.rounds.flat().every(v => v === '')).toBe(true);
    expect(next.roundsCount).toBe(3);
  });

  it('lässt MantisX weg, wenn es in den Einstellungen aus ist', () => {
    expect(pickTemplateFields(src, { sensor: false }).sensor).toBe('');
    // Laser Academy: Häkchen nicht übernehmen, MantisX-Eintrag schon
    const withRun = (mantisId) => ({ ...src, sensor: 'mantisx', sensorRuns: [{ drill: 'x', mantisId }] });
    expect(pickTemplateFields(withRun('la:1')).sensor).toBe('');
    expect(pickTemplateFields(withRun('5')).sensor).toBe('mantisx');
  });
});

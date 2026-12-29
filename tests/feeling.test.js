import { describe, expect, it } from 'vitest';
import { buildBackupObject, extractBackupSessions, normalizeImportedSession } from '../src/js/core/backup.js';
import { describeSessionChanges } from '../src/js/core/backupPlan.js';
import { SESSION_SCHEMA_VERSION } from '../src/js/core/constants.js';
import { compareFeelings, describeDiscipline, disciplineTrend, groupByDiscipline } from '../src/js/core/disciplines.js';
import { describeEntryDetails } from '../src/js/core/entry.js';
import { feelingLabel, FEELINGS, getFeeling, normalizeFeeling } from '../src/js/core/feeling.js';
import { collectSyncRecords, hashRecord } from '../src/js/core/journal.js';
import { cloneSessionToEditor, createNewEditorState, pickTemplateFields } from '../src/js/core/model.js';
import { toStoredSession } from '../src/js/core/session.js';

const AT = '2026-12-26T10:00:00.000Z';
const stored = (over = {}) => toStoredSession(createNewEditorState({ date: '2026-12-26', ...over }), { id: 's1', createdAt: AT, updatedAt: AT });

describe('Gefühl am Eintrag', () => {
  it('nimmt nur 1 bis 5 an', () => {
    expect(FEELINGS.map(f => f.label)).toEqual(['Sehr schwach', 'Schwach', 'Normal', 'Stark', 'Sehr stark']);
    expect([1, 5, '4', 0, 6, 2.5, '', ' ', null, undefined, 'x', true].map(normalizeFeeling)).toEqual([1, 5, 4, ...Array(9).fill(null)]);
    expect([feelingLabel(4), feelingLabel(null), feelingLabel(9)]).toEqual(['Stark', '', '']);
  });

  it('gibt es bei Training, Bewerb (auch ohne Ablauf) und DryFire, nicht bei Weiterbildung und Siegerehrung', () => {
    const kept = (over) => cloneSessionToEditor({ ...over, feeling: 4 }).feeling;
    expect(['training', 'competition', 'dryfire', 'course', 'ceremony'].map(sessionType => kept({ sessionType }))).toEqual([4, 4, 4, undefined, undefined]);
    expect(kept({ sessionType: 'training', withFormat: false })).toBe(4);
    expect(getFeeling({ sessionType: 'course', feeling: 4 })).toBeNull();
  });

  it('ohne Angabe fehlt das Feld (Prüfsumme älterer Einträge bleibt gleich); eine Vorlage übernimmt es nicht', () => {
    expect(createNewEditorState()).not.toHaveProperty('feeling');
    expect(cloneSessionToEditor({ feeling: 9 })).not.toHaveProperty('feeling');
    expect(pickTemplateFields(cloneSessionToEditor({ feeling: 4 }))).not.toHaveProperty('feeling');
  });

  it('steht in den Eckdaten nach dem Schießstand, nur mit Angabe', () => {
    const rows = describeEntryDetails(cloneSessionToEditor({ feeling: 2, location: 'SV Nord' }));
    const at = rows.findIndex(r => r.label === 'Gefühl');
    expect(rows[at]).toEqual({ label: 'Gefühl', value: 'Schwach', feeling: 2 });
    expect(rows[at - 1].label).toBe('Schießstand');
    expect(describeEntryDetails(cloneSessionToEditor({})).map(r => r.label)).not.toContain('Gefühl');
  });

  it('übersteht Backup und Cloud-Abgleich und steht im Abgleich-Dialog', () => {
    const s = stored({ feeling: 4 });
    expect(s).toMatchObject({ feeling: 4, schemaVersion: SESSION_SCHEMA_VERSION });
    const file = JSON.parse(JSON.stringify(buildBackupObject({ sessions: [s], meta: {} })));
    expect(normalizeImportedSession(extractBackupSessions(file)[0])).toMatchObject({ id: 's1', feeling: 4 });
    const { record } = collectSyncRecords({ sessions: [s], meta: {} }).find(r => r.kind === 'session');
    expect(record.feeling).toBe(4);
    expect(hashRecord(record)).not.toBe(hashRecord({ ...record, feeling: 3 }));
    expect(describeSessionChanges(stored(), s)).toEqual([{ field: 'feeling', label: 'Gefühl', from: '—', to: 'Stark' }]);
  });
});

describe('Gefühl in der Analyse', () => {
  let nr = 0;
  // Eintrag mit 2 Schuss zu je „value“ Ringen
  const entry = (value, feeling, over = {}) => {
    nr += 1;
    const date = new Date(Date.UTC(2026, 0, nr)).toISOString().slice(0, 10);
    return { ...createNewEditorState({ roundsCount: 1, shotsPerRound: 2, distance: '25m', weaponId: 'w1', feeling, ...over }), id: `f${nr}`, date, rounds: [[value, value]], ...over };
  };
  const discipline = (list) => groupByDiscipline(list)[0];
  const lines = (list) => { const d = discipline(list); return describeDiscipline(d, disciplineTrend(d)).lines; };

  it('Ø je Gefühl, stark zuerst; ohne Angabe oder ohne Treffer zählt nicht', () => {
    const { rows, text } = compareFeelings(discipline([entry('9', 4), entry('10', 4), entry('7', 2), entry('6'), entry('', 5)]));
    expect(rows).toEqual([{ feeling: 4, label: 'Stark', count: 2, value: 9.5 }, { feeling: 2, label: 'Schwach', count: 1, value: 7 }]);
    expect(text).toBe('Vergleich in Worten ab 3 starken und 3 schwachen Einträgen.');
    expect(compareFeelings(discipline([entry('9')])).rows).toEqual([]);
  });

  it('vergleicht starke und schwache Tage ab je 3 Einträgen; kleine Unterschiede gelten als gleich', () => {
    const text = (strong, weak, over) => compareFeelings(discipline([
      ...[4, 5, 4].map(f => entry(strong, f, over)), ...[2, 1, 2].map(f => entry(weak, f, over)), entry(weak, 3, over)
    ])).text;
    expect(text('9', '8')).toBe('An starken Tagen schießt du 1,0 Ringe je Schuss mehr als an schwachen.');
    expect(text('7', '9')).toBe('An starken Tagen schießt du 2,0 Ringe je Schuss weniger als an schwachen.');
    expect(text('9', '9')).toBe('An starken und schwachen Tagen schießt du etwa gleich gut.');
    expect(text('S', 'M', { scoringMode: 'plates' })).toBe('An starken Tagen ist deine Trefferquote 100,0 Prozentpunkte höher als an schwachen.');
    const ipsc = (value) => (f) => entry('', f, { scoringMode: 'ipsc', stages: [{ paperTargets: 1, time: 10, rounds: [[value, value]] }] });
    expect(compareFeelings(discipline([...[4, 5, 4].map(ipsc('A')), ...[2, 1, 2].map(ipsc('C'))])).text).toBe('An starken Tagen ist dein Hit Factor um 0,40 höher als an schwachen.');
  });

  it('sagt, ob du dich zuletzt besser oder schlechter gefühlt hast als davor – nur mit genug Angaben', () => {
    const six = (feelings) => lines(feelings.map(f => entry('9', f))).at(-1);
    expect(six([2, 3, 2, 4, 4, 3])).toBe('Du hast dich zuletzt besser gefühlt als davor.');
    expect(six([4, 4, 4, 2, 2, 3])).toBe('Du hast dich zuletzt schlechter gefühlt als davor.');
    expect(six([3, 4, 3, 3, 4, 4])).toBe('Du hast dich zuletzt etwa gleich gefühlt wie davor.');
    expect(lines([2, 2, undefined, 4, 4, 4].map(f => entry('9', f))).join()).not.toContain('gefühlt');
    expect(lines([2, 4].map(f => entry('9', f))).join()).not.toContain('gefühlt');
  });
});

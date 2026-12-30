import { describe, expect, it } from 'vitest';
import { buildBackupObject, extractBackupSessions, normalizeImportedSession } from '../src/js/core/backup.js';
import { describeSessionChanges } from '../src/js/core/backupPlan.js';
import { SESSION_SCHEMA_VERSION } from '../src/js/core/constants.js';
import { groupByDiscipline } from '../src/js/core/disciplines.js';
import { describeEntryDetails } from '../src/js/core/entry.js';
import { collectSyncRecords, hashRecord } from '../src/js/core/journal.js';
import { cloneSessionToEditor, createNewEditorState, pickTemplateFields } from '../src/js/core/model.js';
import { getPosition, offersPosition, positionLabel, POSITIONS } from '../src/js/core/position.js';
import { countTermine } from '../src/js/core/record.js';
import { toStoredSession } from '../src/js/core/session.js';
import { addToTrash, restoreTrashedSession } from '../src/js/core/trash.js';

const AT = '2026-12-30T10:00:00.000Z';
const RIFLE = { weaponId: 'w1', weaponName: 'Büchse', weaponIcon: 'precision', distance: '100m' };
const state = (over = {}) => createNewEditorState({ date: '2026-12-30', ...RIFLE, ...over });
const stored = (over = {}, id = 's1') => toStoredSession(state(over), { id, createdAt: AT, updatedAt: AT });

describe('Anschlag am Eintrag', () => {
  it('kennt vier Anschläge, alles andere ist keine Angabe', () => {
    expect(POSITIONS.map(p => p.label)).toEqual(['Liegend', 'Sitzend', 'Kniend', 'Stehend']);
    expect(['standing', '', 'x', null, undefined].map(positionLabel)).toEqual(['Stehend', '', '', '', '']);
    expect(state({ position: 'kneeling' }).position).toBe('kneeling');
    expect(state({ position: 'x' })).not.toHaveProperty('position');
  });

  it('gibt es nur mit gewählter Langwaffe', () => {
    const kept = (over) => state({ position: 'prone', ...over }).position;
    expect(['ar', 'precision', 'pistol'].map(weaponIcon => kept({ weaponIcon }))).toEqual(['prone', 'prone', undefined]);
    expect(kept({ weaponId: '', weaponName: '' })).toBeUndefined();
  });

  it('gibt es bei Training, Bewerb (auch ohne Ablauf) und DryFire, nicht bei Weiterbildung, Siegerehrung und IPSC', () => {
    const offers = (over) => offersPosition(state(over));
    expect(['training', 'competition', 'dryfire', 'course', 'ceremony'].map(sessionType => offers({ sessionType }))).toEqual([true, true, true, false, false]);
    expect(offers({ withFormat: false })).toBe(true);
    expect(offers({ scoringMode: 'plates' })).toBe(true);
    expect(offers({ scoringMode: 'ipsc' })).toBe(false);
    expect(offers({ scoringMode: 'ipsc', sessionType: 'dryfire' })).toBe(true); // Wertungsmodus dort nur gemerkt
    expect(getPosition({ ...RIFLE, sessionType: 'course', position: 'prone' })).toBe('');
  });

  it('ohne Angabe fehlt das Feld (Prüfsumme älterer Einträge bleibt gleich); eine Vorlage übernimmt den Anschlag', () => {
    expect(state()).not.toHaveProperty('position');
    expect(pickTemplateFields(state())).not.toHaveProperty('position');
    expect(createNewEditorState(pickTemplateFields(state({ position: 'standing' }))).position).toBe('standing');
  });

  it('steht in den Eckdaten nach der Distanz, nur mit Angabe', () => {
    const rows = describeEntryDetails(state({ position: 'sitting' }));
    const at = rows.findIndex(r => r.label === 'Anschlag');
    expect(rows[at].value).toBe('Sitzend');
    expect(rows[at - 1].label).toBe('Distanz');
    expect(describeEntryDetails(state()).map(r => r.label)).not.toContain('Anschlag');
  });

  it('übersteht Backup, Papierkorb und Cloud-Abgleich und steht im Abgleich-Dialog', () => {
    const s = stored({ position: 'prone' });
    expect(s).toMatchObject({ position: 'prone', schemaVersion: SESSION_SCHEMA_VERSION });
    const file = JSON.parse(JSON.stringify(buildBackupObject({ sessions: [s], meta: {} })));
    expect(normalizeImportedSession(extractBackupSessions(file)[0])).toMatchObject({ id: 's1', position: 'prone' });
    expect(restoreTrashedSession(addToTrash([], [s])[0])).toMatchObject({ position: 'prone' });
    const { record } = collectSyncRecords({ sessions: [s], meta: {} }).find(r => r.kind === 'session');
    expect(record.position).toBe('prone');
    expect(hashRecord(record)).not.toBe(hashRecord({ ...record, position: 'standing' }));
    expect(describeSessionChanges(stored(), s)).toEqual([{ field: 'position', label: 'Anschlag', from: '—', to: 'Liegend' }]);
  });

  it('zwei Trainings mit derselben Waffe am selben Tag bleiben ein Termin', () => {
    expect(countTermine([stored({ position: 'prone' }), stored({ position: 'standing' }, 's2')])).toBe(1);
  });
});

describe('Anschlag in der Analyse', () => {
  const entry = (id, over) => ({ ...cloneSessionToEditor({ ...RIFLE, id, date: `2026-12-0${id}`, roundsCount: 1, shotsPerRound: 1, rounds: [['9']], ...over }) });

  it('trennt die Disziplinen je Anschlag; ohne Angabe bleibt der bisherige Schlüssel', () => {
    const list = groupByDiscipline([entry(1, {}), entry(2, { position: 'prone' }), entry(3, { position: 'prone' }), entry(4, { position: 'standing' })]);
    expect(list.map(d => [d.title, d.items.length])).toEqual([['100 m · Stehend', 1], ['100 m · Liegend', 2], ['100 m', 1]]);
    expect(list[1].key).toBe(`${list[2].key}|prone`);
  });

  it('gilt auch für Fallscheiben, nicht für Kurzwaffen', () => {
    const title = (over) => groupByDiscipline([entry(1, { position: 'prone', ...over })])[0].title;
    expect(title({ scoringMode: 'plates', rounds: [['S']] })).toBe('100 m · Liegend');
    expect(title({ weaponIcon: 'pistol' })).toBe('100 m');
  });
});

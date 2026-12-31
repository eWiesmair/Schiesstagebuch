import { describe, expect, it } from 'vitest';
import { buildBackupObject, extractBackupSessions, normalizeImportedSession } from '../src/js/core/backup.js';
import { describeSessionChanges } from '../src/js/core/backupPlan.js';
import { SESSION_SCHEMA_VERSION } from '../src/js/core/constants.js';
import { compareRearSupport, groupByDiscipline } from '../src/js/core/disciplines.js';
import { describeEntryDetails, summarizeEntry } from '../src/js/core/entry.js';
import { collectSyncRecords, hashRecord } from '../src/js/core/journal.js';
import { cloneSessionToEditor, createNewEditorState, pickTemplateFields } from '../src/js/core/model.js';
import {
  describeStance, FRONT_SUPPORT_GROUPS, frontSupportLabel, getStance, offersPosition, offersRearSupport, positionLabel, POSITIONS, REAR_SUPPORTS
} from '../src/js/core/position.js';
import { countTermine } from '../src/js/core/record.js';
import { toStoredSession } from '../src/js/core/session.js';
import { addToTrash, restoreTrashedSession } from '../src/js/core/trash.js';

const AT = '2026-12-30T10:00:00.000Z';
const RIFLE = { weaponId: 'w1', weaponName: 'Büchse', weaponIcon: 'precision', distance: '100m' };
const FULL = { position: 'prone', supportFront: 'tripodBag', supportRear: 'bag', movingTarget: true };
const state = (over = {}) => createNewEditorState({ date: '2026-12-30', ...RIFLE, ...over });
const stored = (over = {}, id = 's1') => toStoredSession(state(over), { id, createdAt: AT, updatedAt: AT });

describe('Anschlag am Eintrag', () => {
  it('kennt sechs Körperhaltungen, alles andere ist keine Angabe', () => {
    expect(POSITIONS.map(p => p.label)).toEqual(['Liegend', 'Sitzend', 'Kniend', 'Hockend', 'Stehend', 'Rückenlage']);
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
    expect(getStance({ ...RIFLE, sessionType: 'course', position: 'prone', movingTarget: true })).toEqual({});
  });

  it('ohne Angabe fehlt das Feld (Prüfsumme älterer Einträge bleibt gleich); eine Vorlage übernimmt den Anschlag', () => {
    expect(state()).not.toHaveProperty('position');
    expect(pickTemplateFields(state())).not.toHaveProperty('position');
    expect(createNewEditorState(pickTemplateFields(state({ position: 'standing' }))).position).toBe('standing');
  });

  it('Auflage: IDs eindeutig, hinten nur mit Auflage vorne, bewegtes Ziel nur als true', () => {
    const front = FRONT_SUPPORT_GROUPS.flatMap(g => g.items);
    expect([front.length, REAR_SUPPORTS.length]).toEqual([14, 5]);
    [front, REAR_SUPPORTS, POSITIONS].forEach(list => expect(new Set(list.map(x => x.id)).size).toBe(list.length));
    const rear = (supportFront) => state({ supportFront, supportRear: 'bag' }).supportRear;
    expect(['bipod', 'stick3', 'free', 'sling', 'x', undefined].map(rear)).toEqual(['bag', 'bag', undefined, undefined, undefined, undefined]);
    expect(offersRearSupport(state({ supportFront: 'rested' }))).toBe(true);
    expect([true, false, 'ja', undefined].map(movingTarget => state({ movingTarget }).movingTarget)).toEqual([true, undefined, undefined, undefined]);
    expect(getStance(state({ ...FULL, weaponIcon: 'pistol' }))).toEqual({});
  });

  it('Kurzform aus Körperhaltung und Auflage vorne, in der Tagebuch-Liste als eigene Zeile', () => {
    expect(describeStance(state(FULL))).toBe('Liegend · Stativ + Sack');
    expect(describeStance(state({ supportFront: 'free' }))).toBe('Frei');
    expect(frontSupportLabel('bipod')).toBe('Zweibein (Bipod)');
    expect(summarizeEntry(state(FULL)).stance).toBe('Liegend · Stativ + Sack');
    expect(summarizeEntry(state()).stance).toBe('');
  });

  it('Vorlage übernimmt alle Angaben', () => {
    expect(createNewEditorState(pickTemplateFields(state(FULL)))).toMatchObject(FULL);
  });

  it('steht in den Eckdaten nach der Distanz, nur mit Angabe', () => {
    const rows = describeEntryDetails(state(FULL));
    const at = rows.findIndex(r => r.label === 'Distanz');
    expect(rows.slice(at + 1, at + 5).map(r => [r.label, r.value])).toEqual([
      ['Körperhaltung', 'Liegend'], ['Auflage vorne', 'Dreibein / Stativ (Sackauflage)'], ['Auflage hinten', 'Rear Bag / Squeeze Bag'], ['Ziel', 'Bewegt']
    ]);
    const labels = describeEntryDetails(state()).map(r => r.label);
    ['Körperhaltung', 'Auflage vorne', 'Auflage hinten', 'Ziel'].forEach(l => expect(labels).not.toContain(l));
  });

  it('übersteht Backup, Papierkorb und Cloud-Abgleich und steht im Abgleich-Dialog', () => {
    const s = stored(FULL);
    expect(s).toMatchObject({ ...FULL, schemaVersion: SESSION_SCHEMA_VERSION });
    const file = JSON.parse(JSON.stringify(buildBackupObject({ sessions: [s], meta: {} })));
    expect(normalizeImportedSession(extractBackupSessions(file)[0])).toMatchObject({ id: 's1', ...FULL });
    expect(restoreTrashedSession(addToTrash([], [s])[0])).toMatchObject(FULL);
    const { record } = collectSyncRecords({ sessions: [s], meta: {} }).find(r => r.kind === 'session');
    expect(record).toMatchObject(FULL);
    expect(hashRecord(record)).not.toBe(hashRecord({ ...record, supportRear: 'none' }));
    expect(describeSessionChanges(stored(), s).map(c => [c.label, c.from, c.to])).toEqual([
      ['Körperhaltung', '—', 'Liegend'], ['Auflage vorne', '—', 'Dreibein / Stativ (Sackauflage)'],
      ['Auflage hinten', '—', 'Rear Bag / Squeeze Bag'], ['Bewegtes Ziel', 'nein', 'ja']
    ]);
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

  it('Auflage vorne und bewegtes Ziel trennen, Auflage hinten steht im Vergleich', () => {
    const bipod = { position: 'prone', supportFront: 'bipod' };
    const list = groupByDiscipline([
      entry(1, { ...bipod, supportRear: 'bag' }), entry(2, { ...bipod, supportRear: 'none', rounds: [['7']] }), entry(3, bipod),
      entry(4, { ...bipod, movingTarget: true }), entry(5, { position: 'prone', supportFront: 'free' }), entry(6, { movingTarget: true })
    ]);
    expect(list.map(d => [d.title, d.items.length])).toEqual([
      ['100 m · bewegt', 1], ['100 m · Liegend · Frei', 1], ['100 m · Liegend · Zweibein · bewegt', 1], ['100 m · Liegend · Zweibein', 3]
    ]);
    const rows = compareRearSupport(list[3]);
    expect(Object.fromEntries(rows.map(r => [r.name, r.value]))).toEqual({ 'Rear Bag / Squeeze Bag': 9, 'Keine (frei in Schulter)': 7, 'ohne Angabe': 9 });
    expect(compareRearSupport(list[0])).toHaveLength(1);
  });
});

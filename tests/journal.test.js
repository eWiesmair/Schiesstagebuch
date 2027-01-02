import { describe, expect, it } from 'vitest';
import {
  applyRemoteEntry, changedJournalRows, collectSyncRecords, createJournal, journalFromRows, journalHead, hashRecord, hasShooterData, keepLocalEntries, listChangesSince, listPendingChanges, markSynced,
  mergeMantisDeletedIds, metaKeyKind, metaKeyScope, reconcileJournal, sanitizeJournal, sanitizeSettingValue, stableStringify,
  SYNC_META_KEYS
} from '../src/js/core/journal.js';

const T0 = '2026-12-01T10:00:00.000Z';
const T1 = '2026-12-02T10:00:00.000Z';
const T2 = '2026-12-03T10:00:00.000Z';

const session = (id, updatedAt, extra = {}) => ({ id, updatedAt, createdAt: updatedAt, date: '2026-12-01', ...extra });

describe('stableStringify / hashRecord', () => {
  it('ignoriert die Reihenfolge der Schlüssel', () => {
    expect(stableStringify({ b: 1, a: [1, { d: 2, c: 3 }] })).toBe(stableStringify({ a: [1, { c: 3, d: 2 }], b: 1 }));
    expect(hashRecord({ a: 1, b: 'x' })).toBe(hashRecord({ b: 'x', a: 1 }));
  });

  it('erkennt geänderte Inhalte', () => {
    expect(hashRecord({ a: 1 })).not.toBe(hashRecord({ a: 2 }));
    expect(hashRecord({ a: 'Glock 17' })).not.toBe(hashRecord({ a: 'Glock 19' }));
  });
});

describe('collectSyncRecords', () => {
  it('sammelt Einträge, Stammdaten-Listen und den Schützen', () => {
    const records = collectSyncRecords({
      sessions: [session('s1', T0)],
      meta: {
        customWeapons: [{ id: 'w1', name: 'Glock' }],
        customAmmo: [{ id: 'a1', name: 'S&B' }],
        customRanges: [],
        scoringProfiles: [{ id: 'sp_rings', name: 'Ringe' }],
        clubs: [{ id: 'c1', name: 'Verein' }],
        authorityLog: [{ id: 'x1', updatedAt: T1 }],
        shooterProfile: { name: 'Max', country: 'Österreich' }
      }
    });
    expect(records.map(r => `${r.kind}:${r.id}`)).toEqual([
      'session:s1', 'weapon:w1', 'ammo:a1', 'profile:sp_rings', 'club:c1', 'authority:x1', 'shooter:me'
    ]);
    expect(records.find(r => r.kind === 'session').updatedAt).toBe(T0);
    expect(records.find(r => r.kind === 'authority').updatedAt).toBe(T1);
    expect(records.find(r => r.kind === 'weapon').updatedAt).toBe('');
  });

  it('Streuung: geänderte Lage eines Treffers ist eine Änderung (die Felder bleiben „T“)', () => {
    const at = (x) => collectSyncRecords({
      sessions: [{ ...session('g1', T0), scoringMode: 'group', rounds: [['T', 'T']], shotPlots: [{ r: 0, s: 0, x: 0, y: 0 }, { r: 0, s: 1, x, y: 0 }] }], meta: {}
    })[0];
    expect(hashRecord(at(12).record)).toBe(hashRecord(at(12).record));
    expect(hashRecord(at(12).record)).not.toBe(hashRecord(at(13).record));
  });

  it('leerer Schütze (nur Land vorbelegt) zählt nicht', () => {
    expect(hasShooterData({ name: '', country: 'Österreich' })).toBe(false);
    expect(hasShooterData({ name: '', permitNo: '123', country: 'Österreich' })).toBe(true);
    expect(hasShooterData(null)).toBe(false);
    expect(collectSyncRecords({ meta: { shooterProfile: { name: '', country: 'Österreich' } } })).toEqual([]);
  });

  it('kennt die Meta-Schlüssel der synchronisierten Daten', () => {
    expect(SYNC_META_KEYS).toEqual(['customWeapons', 'customAmmo', 'customOptics', 'customReticles', 'customCombos', 'customRanges', 'scoringProfiles', 'targets', 'targetCards', 'clubs', 'authorityLog', 'shooterProfile',
      'mantisDeletedIds', 'mantisEnabled', 'laserEnabled', 'ballisticsEnabled', 'appointmentsEnabled', 'calendarSource', 'recordOptions', 'homeOptions', 'analysisOptions', 'shortCodes']);
    expect(SYNC_META_KEYS.map(metaKeyKind)).toEqual(['weapon', 'ammo', 'optic', 'reticle', 'combo', 'range', 'profile', 'target', 'card', 'club', 'authority', 'shooter', 'mantis',
      'setting', 'setting', 'setting', 'setting', 'setting', 'setting', 'setting', 'setting', 'setting']);
    // Gerätebezogenes bleibt lokal
    ['autoSync', 'cloudSync', 'cloudConfig', 'lastBackupAt'].forEach(key => expect(SYNC_META_KEYS).not.toContain(key));
  });

  it('Journal-Ausschnitt: Einstellungen je Schlüssel, Listen je Art', () => {
    expect(metaKeyScope('mantisEnabled')).toEqual({ key: 'setting:mantisEnabled' });
    expect(metaKeyScope('customWeapons')).toEqual({ kind: 'weapon' });
    expect(metaKeyScope('lastBackupAt')).toBeNull();
  });

  it('Einstellungen: je Einstellung ein Datensatz setting:<Schlüssel> (nur gültige Werte)', () => {
    // afterSaveOffer: entfernte Einstellung – wird nicht mehr abgeglichen
    const records = collectSyncRecords({ meta: { mantisEnabled: true, afterSaveOffer: false, recordOptions: { period: 'year' } } });
    expect(records).toEqual([
      { kind: 'setting', id: 'mantisEnabled', updatedAt: '', record: { value: true } },
      { kind: 'setting', id: 'recordOptions', updatedAt: '', record: { value: { period: 'year' } } }
    ]);
    expect(collectSyncRecords({ meta: { homeOptions: { appointments: 1, entries: 5, trends: 0 } } })).toEqual([
      { kind: 'setting', id: 'homeOptions', updatedAt: '', record: { value: { appointments: 1, entries: 5, trends: 0 } } }
    ]);
    expect(collectSyncRecords({ meta: { mantisEnabled: 'ja', afterSaveOffer: null, recordOptions: [] } })).toEqual([]);
    expect(sanitizeSettingValue('mantisEnabled', false)).toBe(false);
    expect(sanitizeSettingValue('unbekannt', true)).toBeUndefined();
  });

  it('MantisX-IDs gelöschter Einträge: ein Datensatz mantis:deleted (nur wenn nicht leer)', () => {
    const records = collectSyncRecords({ meta: { mantisDeletedIds: ['10000500', '10000200', 'x', '10000200'] } });
    expect(records).toEqual([{ kind: 'mantis', id: 'deleted', updatedAt: '', record: { ids: ['10000200', '10000500'] } }]);
    expect(collectSyncRecords({ meta: { mantisDeletedIds: [] } })).toEqual([]);
    expect(collectSyncRecords({ meta: { mantisDeletedIds: null } })).toEqual([]);
  });
});

describe('mergeMantisDeletedIds', () => {
  it('vereinigt, bereinigt und sortiert numerisch (gleiches Ergebnis auf allen Geräten)', () => {
    expect(mergeMantisDeletedIds(['9', '100', 'abc', '', null], [100, '010', '9'])).toEqual(['9', '10', '100']);
    expect(mergeMantisDeletedIds(['2', '1'], ['3'])).toEqual(mergeMantisDeletedIds(['3'], ['1', '2']));
    expect(mergeMantisDeletedIds(undefined, 'x')).toEqual([]);
  });

  it('behält höchstens 5000 IDs (die neuesten = größten)', () => {
    const many = Array.from({ length: 5003 }, (_, i) => String(i + 1));
    const merged = mergeMantisDeletedIds(many);
    expect(merged).toHaveLength(5000);
    expect(merged[0]).toBe('4');
    expect(merged[4999]).toBe('5003');
  });
});

describe('reconcileJournal', () => {
  const rec = (kind, id, record, updatedAt = '') => ({ kind, id, updatedAt, record });

  it('erster Abgleich: alle Datensätze neu, Einträge mit eigener Bearbeitungszeit', () => {
    const { journal, changed } = reconcileJournal(createJournal('dev1'), [
      rec('session', 's1', session('s1', T0), T0),
      rec('weapon', 'w1', { id: 'w1', name: 'Glock' })
    ], T1);
    expect(changed).toBe(2);
    expect(journal.deviceId).toBe('dev1');
    expect(journal.seq).toBe(2);
    expect(journal.entries['session:s1']).toMatchObject({ u: T0, r: 1 });
    expect(journal.entries['weapon:w1']).toMatchObject({ u: T1, r: 2 });
  });

  it('unveränderte Datensätze lassen das Journal unverändert', () => {
    const records = [rec('weapon', 'w1', { id: 'w1', name: 'Glock' })];
    const first = reconcileJournal(createJournal('dev1'), records, T0).journal;
    const second = reconcileJournal(first, records, T1);
    expect(second.changed).toBe(0);
    expect(second.journal).toEqual(first);
  });

  it('geänderte Stammdaten bekommen „jetzt“ und eine neue Änderungsnummer', () => {
    const first = reconcileJournal(createJournal('dev1'), [rec('weapon', 'w1', { id: 'w1', name: 'Glock' })], T0).journal;
    const { journal, changed } = reconcileJournal(first, [rec('weapon', 'w1', { id: 'w1', name: 'Glock 17' })], T1);
    expect(changed).toBe(1);
    expect(journal.entries['weapon:w1']).toMatchObject({ u: T1, r: 2 });
  });

  it('bearbeiteter Eintrag übernimmt seine neue Bearbeitungszeit', () => {
    const first = reconcileJournal(createJournal('dev1'), [rec('session', 's1', session('s1', T0), T0)], T0).journal;
    const { journal } = reconcileJournal(first, [rec('session', 's1', session('s1', T1, { note: 'neu' }), T1)], T2);
    expect(journal.entries['session:s1']).toMatchObject({ u: T1, r: 2 });
  });

  it('Inhalt geändert ohne neue Bearbeitungszeit (z. B. Umbenennung nachgeführt) → „jetzt“', () => {
    const first = reconcileJournal(createJournal('dev1'), [rec('session', 's1', session('s1', T0), T0)], T0).journal;
    const { journal } = reconcileJournal(first, [rec('session', 's1', session('s1', T0, { weaponName: 'Neu' }), T0)], T2);
    expect(journal.entries['session:s1']).toMatchObject({ u: T2, r: 2 });
  });

  it('Bearbeitungszeit in der Zukunft wird nicht übernommen', () => {
    const future = '2030-01-01T00:00:00.000Z';
    const { journal } = reconcileJournal(createJournal('dev1'), [rec('session', 's1', session('s1', future), future)], T1);
    expect(journal.entries['session:s1'].u).toBe(T1);
  });

  it('gelöschte Datensätze werden zu Grabsteinen (einmalig)', () => {
    const first = reconcileJournal(createJournal('dev1'), [
      rec('session', 's1', session('s1', T0), T0), rec('weapon', 'w1', { id: 'w1', name: 'Glock' })
    ], T0).journal;
    const { journal, changed } = reconcileJournal(first, [rec('weapon', 'w1', { id: 'w1', name: 'Glock' })], T1);
    expect(changed).toBe(1);
    expect(journal.entries['session:s1']).toEqual({ u: T1, h: '', r: 3, d: T1 });
    const again = reconcileJournal(journal, [rec('weapon', 'w1', { id: 'w1', name: 'Glock' })], T2);
    expect(again.changed).toBe(0);
  });

  it('wieder aufgetauchter Datensatz (Wiederherstellen/Import) gilt als neuer als die Löschung', () => {
    const first = reconcileJournal(createJournal('dev1'), [rec('session', 's1', session('s1', T0), T0)], T0).journal;
    const deleted = reconcileJournal(first, [], T1).journal;
    // Import eines älteren Stands: Bearbeitungszeit T0 liegt vor der Löschung → „jetzt“
    const reimported = reconcileJournal(deleted, [rec('session', 's1', session('s1', T0), T0)], T2).journal;
    expect(reimported.entries['session:s1']).toMatchObject({ u: T2, r: 3 });
    expect(reimported.entries['session:s1'].d).toBeUndefined();
  });

  it('verändert das übergebene Journal nicht', () => {
    const base = createJournal('dev1');
    reconcileJournal(base, [rec('weapon', 'w1', { id: 'w1', name: 'Glock' })], T0);
    expect(base).toEqual(createJournal('dev1'));
  });
  describe('mit Ausschnitt (scope)', () => {
    const all = () => [
      rec('session', 's1', session('s1', T0), T0),
      rec('session', 's2', session('s2', T0), T0),
      rec('weapon', 'w1', { id: 'w1', name: 'Glock' }),
      rec('ammo', 'a1', { id: 'a1', name: 'S&B' })
    ];
    const full = () => reconcileJournal(createJournal('dev1'), all(), T0).journal;

    it('Eintrag gespeichert: nur dieser wird abgeglichen, andere bleiben ohne Grabstein', () => {
      const { journal, changed } = reconcileJournal(full(),
        [rec('session', 's1', session('s1', T1, { note: 'neu' }), T1)], T2, { keys: ['session:s1'] });
      expect(changed).toBe(1);
      expect(journal.entries['session:s1']).toMatchObject({ u: T1, r: 5 });
      expect(journal.entries['session:s2'].d).toBeUndefined();
      expect(journal.entries['weapon:w1'].d).toBeUndefined();
    });

    it('Eintrag im Ausschnitt fehlt → Grabstein nur für ihn', () => {
      const { journal, changed } = reconcileJournal(full(), [], T1, { keys: ['session:s2'] });
      expect(changed).toBe(1);
      expect(journal.entries['session:s2']).toEqual({ u: T1, h: '', r: 5, d: T1 });
      expect(journal.entries['session:s1'].d).toBeUndefined();
    });

    it('Stammdaten-Art: fehlende Datensätze dieser Art werden Grabsteine, andere Arten nicht', () => {
      const { journal, changed } = reconcileJournal(full(), [], T1, { kinds: ['weapon'] });
      expect(changed).toBe(1);
      expect(journal.entries['weapon:w1'].d).toBe(T1);
      expect(journal.entries['ammo:a1'].d).toBeUndefined();
      expect(journal.entries['session:s1'].d).toBeUndefined();
    });

    it('Datensätze außerhalb des Ausschnitts werden ignoriert', () => {
      const { changed } = reconcileJournal(full(), [rec('ammo', 'a1', { id: 'a1', name: 'Geco' })], T1, { kinds: ['weapon'] });
      expect(changed).toBe(1); // nur der Grabstein für w1, a1 bleibt unverändert
    });

    it('Ausschnitt ergibt dasselbe wie der volle Abgleich', () => {
      const changedS1 = rec('session', 's1', session('s1', T1, { note: 'x' }), T1);
      const scoped = reconcileJournal(full(), [changedS1], T2, { keys: ['session:s1', 'session:s9'] }).journal;
      const records = all().map(r => (r.id === 's1' ? changedS1 : r));
      const complete = reconcileJournal(full(), records, T2).journal;
      expect(scoped).toEqual(complete);
    });
  });
});

describe('sanitizeJournal / listChangesSince', () => {
  it('verwirft Unbrauchbares und behält die Geräte-ID', () => {
    expect(sanitizeJournal(null, 'devX')).toEqual(createJournal('devX'));
    expect(sanitizeJournal({ version: 99, deviceId: 'dev1' })).toEqual(createJournal('dev1'));
    const j = sanitizeJournal({
      version: 1, deviceId: 'dev1', seq: 1,
      entries: { 'session:s1': { u: T0, h: 'abc', r: 5 }, 'kaputt': { u: T0, r: 1 }, 'weapon:w1': { u: 'x', r: 2 } }
    });
    expect(Object.keys(j.entries)).toEqual(['session:s1']);
    expect(j.seq).toBe(5);
  });

  it('listet Änderungen nach einer Änderungsnummer in Reihenfolge', () => {
    let j = reconcileJournal(createJournal('dev1'), [
      { kind: 'session', id: 's1', updatedAt: T0, record: { id: 's1' } },
      { kind: 'weapon', id: 'w:1', updatedAt: '', record: { id: 'w:1' } }
    ], T0).journal;
    j = reconcileJournal(j, [{ kind: 'weapon', id: 'w:1', updatedAt: '', record: { id: 'w:1' } }], T1).journal;
    expect(listChangesSince(j, 0)).toEqual([
      { kind: 'weapon', id: 'w:1', updatedAt: T0, deletedAt: null, rev: 2 },
      { kind: 'session', id: 's1', updatedAt: T1, deletedAt: T1, rev: 3 }
    ]);
    expect(listChangesSince(j, 2)).toHaveLength(1);
  });
});

describe('Abgleich-Status (Cloud)', () => {
  const rec = (kind, id, record, updatedAt = '') => ({ kind, id, updatedAt, record });
  const base = () => reconcileJournal(createJournal('dev1'), [
    rec('session', 's1', { id: 's1', v: 1 }, T0),
    rec('weapon', 'w1', { id: 'w1', name: 'Glock' })
  ], T0).journal;

  it('neue und geänderte Datensätze sind ausstehend, abgeglichene nicht', () => {
    let j = base();
    expect(listPendingChanges(j).map(c => `${c.kind}:${c.id}`)).toEqual(['session:s1', 'weapon:w1']);
    j = markSynced(j, listPendingChanges(j));
    expect(listPendingChanges(j)).toEqual([]);
    // Änderung nach dem Abgleich → wieder ausstehend
    j = reconcileJournal(j, [rec('session', 's1', { id: 's1', v: 2 }, T1), rec('weapon', 'w1', { id: 'w1', name: 'Glock' })], T1).journal;
    expect(listPendingChanges(j)).toEqual([{ kind: 'session', id: 's1', updatedAt: T1, deletedAt: null, rev: 3 }]);
    // Löschung ist ebenfalls ausstehend
    j = markSynced(j, listPendingChanges(j));
    j = reconcileJournal(j, [rec('session', 's1', { id: 's1', v: 2 }, T1)], T2).journal;
    expect(listPendingChanges(j)).toEqual([{ kind: 'weapon', id: 'w1', updatedAt: T2, deletedAt: T2, rev: 4 }]);
  });

  it('nach dem Abgleich geändert oder gelöscht: zuletzt abgeglichene Nummer bleibt erhalten', () => {
    let j = markSynced(base(), listPendingChanges(base()));
    j = reconcileJournal(j, [rec('session', 's1', { id: 's1', v: 2 }, T1)], T2).journal;
    expect(j.entries['session:s1']).toMatchObject({ r: 3, y: 1 });
    expect(j.entries['weapon:w1']).toMatchObject({ r: 4, y: 2, d: T2 });
    // nie abgeglichen und gelöscht: ohne y
    j = reconcileJournal(j, [rec('session', 's1', { id: 's1', v: 2 }, T1), rec('ammo', 'a1', { id: 'a1' })], T2).journal;
    j = reconcileJournal(j, [rec('session', 's1', { id: 's1', v: 2 }, T1)], T2).journal;
    expect(j.entries['ammo:a1'].y).toBeUndefined();
  });

  it('während des Hochladens erneut geändert → bleibt ausstehend', () => {
    let j = base();
    const uploading = listPendingChanges(j);
    j = reconcileJournal(j, [rec('session', 's1', { id: 's1', v: 9 }, T1), rec('weapon', 'w1', { id: 'w1', name: 'Glock' })], T1).journal;
    j = markSynced(j, uploading);
    expect(listPendingChanges(j).map(c => c.id)).toEqual(['s1']);
  });

  it('aus der Cloud eingespielte Stände gelten als abgeglichen und erzeugen kein Echo', () => {
    let j = markSynced(base(), listPendingChanges(base()));
    const remote = { id: 'w2', name: 'CZ Shadow 2' };
    j = applyRemoteEntry(j, { kind: 'weapon', id: 'w2', updatedAt: T1, record: remote });
    expect(j.entries['weapon:w2']).toMatchObject({ u: T1, y: j.entries['weapon:w2'].r });
    expect(listPendingChanges(j)).toEqual([]);
    // anschließender Abgleich mit dem gespeicherten Bestand: nichts ändert sich
    const again = reconcileJournal(j, [
      rec('session', 's1', { id: 's1', v: 1 }, T0), rec('weapon', 'w1', { id: 'w1', name: 'Glock' }), rec('weapon', 'w2', remote)
    ], T2);
    expect(again.changed).toBe(0);
    // Löschung aus der Cloud
    j = applyRemoteEntry(again.journal, { kind: 'session', id: 's1', updatedAt: T2, deletedAt: T2 });
    expect(j.entries['session:s1']).toMatchObject({ d: T2, h: '' });
    expect(listPendingChanges(j)).toEqual([]);
    // unbrauchbare Angaben ändern nichts
    expect(applyRemoteEntry(j, { kind: 'weapon', id: 'w9', updatedAt: 'nie' })).toEqual(j);
  });

  it('Abgleich-Status übersteht Speichern und Laden', () => {
    const j = markSynced(base(), listPendingChanges(base()));
    expect(sanitizeJournal(JSON.parse(JSON.stringify(j)))).toEqual(j);
    const broken = sanitizeJournal({ ...j, entries: { 'weapon:w1': { u: T0, h: 'x', r: 2, y: 5 } } });
    expect(broken.entries['weapon:w1'].y).toBeUndefined();
  });
});

describe('Basis c: Cloud-Stand beim letzten Abgleich', () => {
  const rec = (kind, id, record, updatedAt = '') => ({ kind, id, updatedAt, record });
  const base = () => reconcileJournal(createJournal('dev1'), [
    rec('session', 's1', { id: 's1', v: 1 }, T0),
    rec('weapon', 'w1', { id: 'w1', name: 'Glock' })
  ], T0).journal;
  const CLOUD = '2026-12-02T12:00:00.000Z';

  it('markSynced setzt c auf die Zeit in der Cloud (Standard: eigene Änderungszeit)', () => {
    let j = base();
    j = markSynced(j, [{ kind: 'session', id: 's1', rev: 1, cloudAt: CLOUD }, { kind: 'weapon', id: 'w1', rev: 2 }]);
    expect(j.entries['session:s1']).toMatchObject({ y: 1, c: CLOUD });
    expect(j.entries['weapon:w1']).toMatchObject({ y: 2, c: T0 });
  });

  it('während des Hochladens erneut geändert: bleibt ausstehend, die Basis rückt trotzdem nach', () => {
    let j = base();
    j = reconcileJournal(j, [rec('session', 's1', { id: 's1', v: 9 }, T1), rec('weapon', 'w1', { id: 'w1', name: 'Glock' })], T1).journal;
    j = markSynced(j, [{ kind: 'session', id: 's1', rev: 1, cloudAt: CLOUD }]);
    expect(j.entries['session:s1'].y).toBeUndefined();
    expect(j.entries['session:s1'].c).toBe(CLOUD);
    expect(listPendingChanges(j).map(c => c.id).sort()).toEqual(['s1', 'w1']);
    // ohne cloudAt und mit anderer Nummer: nichts
    const same = markSynced(j, [{ kind: 'weapon', id: 'w1', rev: 99 }]);
    expect(same.entries['weapon:w1']).toEqual(j.entries['weapon:w1']);
  });

  it('aus der Cloud eingespielt: c = Cloud-Zeit', () => {
    const j = applyRemoteEntry(base(), { kind: 'weapon', id: 'w2', updatedAt: T1, record: { id: 'w2' } });
    expect(j.entries['weapon:w2']).toMatchObject({ u: T1, c: T1 });
    const del = applyRemoteEntry(j, { kind: 'weapon', id: 'w2', updatedAt: T2, deletedAt: T2 });
    expect(del.entries['weapon:w2']).toMatchObject({ d: T2, c: T2 });
  });

  it('ältere Journale ohne c: abgeglichen (y = r) → c = u; ausstehend → ohne c; Unbrauchbares verworfen', () => {
    const j = sanitizeJournal({ ...createJournal('dev1'), seq: 3, entries: {
      'weapon:w1': { u: T0, h: 'x', r: 2, y: 2 },
      'weapon:w2': { u: T1, h: 'y', r: 3, y: 1 },
      'weapon:w3': { u: T1, h: 'z', r: 1, y: 1, c: 'nie' }
    } });
    expect(j.entries['weapon:w1'].c).toBe(T0);
    expect(j.entries['weapon:w2'].c).toBeUndefined();
    expect(j.entries['weapon:w3'].c).toBe(T1);
    expect(sanitizeJournal(JSON.parse(JSON.stringify(j)))).toEqual(j);
  });

  it('c-Änderung wird als geänderte Zeile gespeichert', () => {
    const before = markSynced(base(), listPendingChanges(base()));
    const after = markSynced(before, [{ kind: 'weapon', id: 'w1', rev: 2, cloudAt: CLOUD }]);
    expect(changedJournalRows(before, after).map(r => r.k)).toEqual(['weapon:w1']);
  });
});

describe('keepLocalEntries („Stand dieses Geräts gilt“)', () => {
  const rec = (kind, id, record, updatedAt = '') => ({ kind, id, updatedAt, record });
  const synced = () => {
    const j = reconcileJournal(createJournal('dev1'), [rec('session', 's1', { id: 's1', v: 1 }, T0), rec('weapon', 'w1', { id: 'w1' })], T0).journal;
    return markSynced(j, listPendingChanges(j));
  };

  it('macht den Eintrag wieder ausstehend – Zeit nach dem Cloud-Stand, Basis = gesehener Cloud-Stand', () => {
    const { journal, kept } = keepLocalEntries(synced(), [{ kind: 'session', id: 's1', expectRev: 1, cloudAt: T1 }], T2);
    expect(kept).toBe(1);
    expect(journal.entries['session:s1']).toMatchObject({ u: T2, r: 3, y: 1, c: T1 });
    expect(journal.seq).toBe(3);
    expect(listPendingChanges(journal).map(c => c.id)).toEqual(['s1']);
  });

  it('Cloud-Zeit liegt in der Zukunft (andere Uhr): 1 ms danach', () => {
    const { journal } = keepLocalEntries(synced(), [{ kind: 'weapon', id: 'w1', expectRev: 2, cloudAt: T2 }], T1);
    expect(journal.entries['weapon:w1'].u).toBe('2026-12-03T10:00:00.001Z');
  });

  it('Grabstein bleibt Grabstein (Löschung wird erneut hochgeladen)', () => {
    let j = reconcileJournal(synced(), [rec('session', 's1', { id: 's1', v: 1 }, T0)], T1).journal; // w1 gelöscht
    const rev = j.entries['weapon:w1'].r;
    j = keepLocalEntries(j, [{ kind: 'weapon', id: 'w1', expectRev: rev, cloudAt: T1 }], T2).journal;
    expect(j.entries['weapon:w1']).toMatchObject({ u: T2, d: T2, h: '', c: T1 });
  });

  it('inzwischen geändert (r ≠ expectRev), unbekannt oder ohne Cloud-Zeit: nichts', () => {
    const j = synced();
    const res = keepLocalEntries(j, [
      { kind: 'session', id: 's1', expectRev: 7, cloudAt: T1 },
      { kind: 'session', id: 'fehlt', expectRev: 0, cloudAt: T1 },
      { kind: 'weapon', id: 'w1', expectRev: 2, cloudAt: '' }
    ], T2);
    expect(res.kept).toBe(0);
    expect(res.journal).toEqual(j);
  });
});

describe('Speicherform: Kopf + Zeilen', () => {
  const journal = () => reconcileJournal(createJournal('dev1'), [
    { kind: 'session', id: 's1', updatedAt: T0, record: session('s1', T0) },
    { kind: 'weapon', id: 'w1', updatedAt: '', record: { id: 'w1', name: 'Glock' } }
  ], T1).journal;

  it('Zeilen und Kopf ergeben wieder dasselbe Journal', () => {
    const j = journal();
    const rows = changedJournalRows(null, j);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveProperty('k');
    expect(journalFromRows(journalHead(j), rows)).toEqual(j);
  });

  it('ohne Kopf gibt es kein Journal', () => {
    expect(journalFromRows(null, [])).toBeNull();
  });

  it('nur geänderte Zeilen werden geschrieben', () => {
    const before = journal();
    expect(changedJournalRows(before, before)).toEqual([]);
    const after = markSynced(before, [{ kind: 'weapon', id: 'w1', rev: 2 }]);
    expect(changedJournalRows(before, after)).toEqual([{ k: 'weapon:w1', ...after.entries['weapon:w1'] }]);
  });
});

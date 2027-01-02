import { describe, expect, it } from 'vitest';
import {
  AUTO_SYNC_RESUME_MS, buildLocalRecordIndex, CLOUD_FULL_READ_MS, CLOUD_OPEN_MAX, CLOUD_READ_OVERLAP_MS, compareSyncState,
  decideAutoSync,
  countSkipped, describeSyncBadge, describeSyncPlan, describeSyncResult, isAccountSwitch, nextReadCursor, planCloudRead,
  planPendingUpload, planRemoteApply, sanitizeRemoteRecord, summarizeLocalJournal, SYNC_SCHEMA_VERSION, waitingKeys, withUploaded
} from '../src/js/core/cloudSync.js';
import { collectSyncRecords, createJournal, hashRecord, listPendingChanges, markSynced, reconcileJournal } from '../src/js/core/journal.js';
import { sanitizeReticleList } from '../src/js/core/ownReticles.js';

const T0 = '2026-12-01T10:00:00.000Z';
const T1 = '2026-12-02T10:00:00.000Z';
const T2 = '2026-12-03T10:00:00.000Z';
const NOW = '2026-12-09T10:00:00.000Z';

const journal = (entries, seq = 20) => ({ ...createJournal('dev1'), seq, entries });
const remote = (kind, id, updatedAt, over = {}) => ({ kind, id, updatedAt, deletedAt: null, schemaVersion: SYNC_SCHEMA_VERSION, enc: 'x', ...over });

describe('sanitizeRemoteRecord', () => {
  it('übernimmt gültige Dokumente, verwirft kaputte', () => {
    expect(sanitizeRemoteRecord(remote('session', 's1', T0))).toMatchObject({ kind: 'session', id: 's1', updatedAt: T0, deletedAt: null });
    expect(sanitizeRemoteRecord({ kind: 'session', id: '', updatedAt: T0 })).toBeNull();
    expect(sanitizeRemoteRecord({ kind: 'Session!', id: 'x', updatedAt: T0 })).toBeNull();
    expect(sanitizeRemoteRecord({ kind: 'session', id: 'x', updatedAt: 'gestern' })).toBeNull();
    expect(sanitizeRemoteRecord(null)).toBeNull();
  });
});

describe('compareSyncState', () => {
  it('nur lokal → hochladen; nur in der Cloud → herunterladen; gleich → nichts', () => {
    const j = journal({
      'session:a': { u: T0, h: 'h', r: 1 },
      'session:b': { u: T1, h: 'h', r: 2, y: 2 },
      'weapon:w1': { u: T0, h: 'h', r: 3 }
    });
    const cmp = compareSyncState(j, [remote('session', 'b', T1), remote('session', 'c', T2), remote('weapon', 'w1', T0)]);
    expect(cmp.upload.map(u => u.id)).toEqual(['a']);
    expect(cmp.download.map(d => d.id)).toEqual(['c']);
    expect(cmp.markOnly).toEqual([{ kind: 'weapon', id: 'w1', rev: 3, cloudAt: T0 }]); // gleicher Stand, aber noch nicht markiert
    expect(cmp.byKind.session).toEqual({ local: 2, cloud: 2, same: 1, upload: 1, download: 1, wait: 0 });
    expect(cmp.totals).toEqual({ local: 3, cloud: 3, same: 2, upload: 1, download: 1, wait: 0 });
    expect(cmp.upload[0].base).toBeNull(); // nie in der Cloud: darf dort nicht stehen
    expect(cmp.download[0].expectRev).toBe(0);
    expect(describeSyncPlan(cmp)).toBe('1 hochladen · 1 herunterladen');
  });

  it('nur eine Seite geändert → eindeutig; beide geändert oder in der Cloud gelöscht → wartet (Nutzer 1A)', () => {
    const j = journal({
      'session:a': { u: T2, h: 'h', r: 5, y: 1, c: T0 },     // hier geändert, Cloud unverändert (Basis T0)
      'session:b': { u: T0, h: 'h', r: 2, y: 2 },            // nur Cloud geändert (Basis = u)
      'session:c': { u: T2, h: '', r: 6, d: T2, y: 3, c: T0 }, // hier gelöscht, Cloud unverändert
      'session:d': { u: T0, h: 'h', r: 4, y: 4 },            // in der Cloud gelöscht
      'session:e': { u: T2, h: 'h', r: 7, y: 1, c: T0 },     // beide geändert
      'session:f': { u: T2, h: '', r: 8, d: T2, y: 1, c: T0 }, // hier gelöscht, Cloud geändert
      'session:g': { u: T1, h: 'h', r: 9 }                   // hier nie abgeglichen, Cloud hat ihn (z. B. aus demselben Backup)
    });
    const cmp = compareSyncState(j, [
      remote('session', 'a', T0), remote('session', 'b', T1), remote('session', 'c', T0),
      remote('session', 'd', T1, { deletedAt: T1, enc: '' }), remote('session', 'e', T1), remote('session', 'f', T1),
      remote('session', 'g', T0)
    ]);
    expect(cmp.upload.map(u => [u.id, u.deletedAt, u.base])).toEqual([['a', null, T0], ['c', T2, T0]]);
    expect(cmp.download.map(d => [d.id, d.expectRev])).toEqual([['b', 2]]);
    expect(cmp.cloudDeleted.map(d => d.id)).toEqual(['d']);
    expect(cmp.conflicts.map(d => [d.id, d.local.rev, d.local.d])).toEqual([['e', 7, null], ['f', 8, T2], ['g', 9, null]]);
    expect(cmp.totals.wait).toBe(4);
    expect(waitingKeys(cmp)).toEqual(['session:e', 'session:f', 'session:g', 'session:d']);
    expect(describeSyncPlan(cmp)).toBe('2 hochladen · 1 herunterladen · 4 zu entscheiden');
  });

  it('älteres Journal ohne Basis: ausstehend und Cloud neuer → wartet, hier neuer → hochladen ohne Prüfung', () => {
    const j = journal({
      'session:a': { u: T1, h: 'h', r: 5, y: 1 },
      'session:b': { u: T2, h: 'h', r: 6, y: 2 }
    });
    const cmp = compareSyncState(j, [remote('session', 'a', T2), remote('session', 'b', T1)]);
    expect(cmp.conflicts.map(d => d.id)).toEqual(['a']);
    expect(cmp.upload).toEqual([{ kind: 'session', id: 'b', updatedAt: T2, deletedAt: null, rev: 6, base: undefined }]);
  });

  it('MantisX-Löschliste: beide geändert → herunterladen (wird vereinigt, 6A)', () => {
    const j = journal({ 'mantis:deleted': { u: T2, h: 'h', r: 5, y: 1, c: T0 } });
    const cmp = compareSyncState(j, [remote('mantis', 'deleted', T1)]);
    expect(cmp.download.map(d => [d.id, d.expectRev])).toEqual([['deleted', 5]]);
    expect(cmp.conflicts).toEqual([]);
  });

  it('nur Änderungen gelesen: wartende Datensätze werden nicht hochgeladen', () => {
    const j = journal({
      'session:e': { u: T2, h: 'h', r: 7, y: 1, c: T0 },
      'session:a': { u: T2, h: 'h', r: 8, y: 1, c: T0 }
    });
    const cmp = compareSyncState(j, [], { partial: true, waiting: ['session:e'] });
    expect(cmp.upload.map(u => u.id)).toEqual(['a']);
  });

  it('nie abgeglichene lokale Löschung: nichts hochladen, nur markieren; beidseitig gelöscht: nichts', () => {
    const j = journal({
      'session:x': { u: T1, h: '', r: 5, d: T1 },
      'session:y': { u: T2, h: '', r: 6, d: T2, y: 4 }
    });
    const cmp = compareSyncState(j, [remote('session', 'y', T1, { deletedAt: T1, enc: '' })]);
    expect(cmp.upload).toEqual([]);
    expect(cmp.download).toEqual([]);
    expect(cmp.markOnly.map(m => m.id)).toEqual(['x', 'y']);
    expect(cmp.totals.local).toBe(0);
  });

  it('Cloud-Stände einer neueren App-Version werden weder übernommen noch überschrieben', () => {
    const j = journal({ 'session:a': { u: T2, h: 'h', r: 1 } });
    const cmp = compareSyncState(j, [
      remote('session', 'a', T1, { schemaVersion: SYNC_SCHEMA_VERSION + 1 }),
      remote('session', 'b', T1, { schemaVersion: SYNC_SCHEMA_VERSION + 1 })
    ]);
    expect(cmp.upload).toEqual([]);
    expect(cmp.download).toEqual([]);
    expect(cmp.newerApp).toBe(2);
  });
});

describe('planRemoteApply', () => {
  const baseState = () => ({
    sessions: [{ id: 's1', updatedAt: T0, date: '2026-12-01' }],
    meta: {
      customWeapons: [{ id: 'w1', name: 'Glock 17' }],
      customAmmo: [], customRanges: [], scoringProfiles: [], clubs: [], authorityLog: [],
      shooterProfile: null
    },
    journal: journal({
      'session:s1': { u: T0, h: 'h', r: 1, y: 1 },
      'weapon:w1': { u: T0, h: 'h', r: 2, y: 2 }
    }, 2),
    trash: []
  });

  it('spielt neue und neuere Stände ein und trägt sie als abgeglichen ins Journal', () => {
    const s2 = { id: 's2', updatedAt: T1, date: '2026-12-02' };
    const w1 = { id: 'w1', name: 'Glock 17 Gen5' };
    const plan = planRemoteApply(baseState(), [
      { kind: 'session', id: 's2', updatedAt: T1, deletedAt: null, record: s2 },
      { kind: 'weapon', id: 'w1', updatedAt: T1, deletedAt: null, record: w1 },
      { kind: 'shooter', id: 'me', updatedAt: T1, deletedAt: null, record: { name: 'Max' } }
    ], NOW);
    expect(plan.applied).toBe(3);
    expect(plan.sessionPuts).toEqual([s2]);
    expect(plan.meta.customWeapons).toEqual([w1]);
    expect(plan.meta.shooterProfile).toEqual({ name: 'Max' });
    expect(plan.journal.entries['session:s2']).toMatchObject({ u: T1, h: hashRecord(s2) });
    expect(plan.journal.entries['session:s2'].y).toBe(plan.journal.entries['session:s2'].r);
    expect(plan.journal.entries['weapon:w1'].h).toBe(hashRecord(w1));
  });

  it('expectRev (Abgleich-Dialog): nur einspielen, wenn der Datensatz seit dem Dialog unverändert ist', () => {
    const w1 = { id: 'w1', name: 'Glock 17 Gen5' };
    const older = '2026-11-01T10:00:00.000Z';
    // Cloud-Stand älter als der lokale, aber im Dialog angehakt → wird eingespielt
    const ok = planRemoteApply(baseState(), [{ kind: 'weapon', id: 'w1', updatedAt: older, deletedAt: null, record: w1, expectRev: 2 }], NOW);
    expect(ok.applied).toBe(1);
    expect(ok.meta.customWeapons).toEqual([w1]);
    // inzwischen erneut geändert (r ≠ expectRev) → bleibt
    const stale = planRemoteApply(baseState(), [{ kind: 'weapon', id: 'w1', updatedAt: T2, deletedAt: null, record: w1, expectRev: 1 }], NOW);
    expect(stale.applied).toBe(0);
    expect(stale.meta.customWeapons).toBeUndefined(); // meta enthält nur Geändertes
    // neu (expectRev 0): nur, wenn es den Datensatz hier weiterhin nicht gibt
    const s2 = { id: 's2', updatedAt: T1, date: '2026-12-02' };
    expect(planRemoteApply(baseState(), [{ kind: 'session', id: 's2', updatedAt: T1, deletedAt: null, record: s2, expectRev: 0 }], NOW).applied).toBe(1);
    expect(planRemoteApply(baseState(), [{ kind: 'session', id: 's1', updatedAt: T2, deletedAt: null, record: s2, expectRev: 0 }], NOW).applied).toBe(0);
  });

  it('Ballistik: Optik und Laufdaten/Ballistik-Angaben kommen vollständig an (Art optic, Meta customOptics)', () => {
    const optic = { id: 'opt_1', name: 'Testoptik 4-16x44', focalPlane: 'sfp', calibrationMag: 12, unit: 'mrad', clickValue: 0.1, zeroStop: true, travelAboveZero: 8 };
    const w1 = { id: 'w1', name: 'Testbüchse', calibers: ['.22 lr'], barrels: [{ caliber: '.22 lr', lengthMm: 500, twistIn: 16, twistDir: 'right' }] };
    const plan = planRemoteApply(baseState(), [
      { kind: 'optic', id: 'opt_1', updatedAt: T1, deletedAt: null, record: optic },
      { kind: 'weapon', id: 'w1', updatedAt: T1, deletedAt: null, record: w1 },
      { kind: 'setting', id: 'ballisticsEnabled', updatedAt: T1, deletedAt: null, record: { value: true } }
    ], NOW);
    expect(plan.skipped).toEqual([]);
    expect(plan.meta.customOptics).toEqual([optic]);
    expect(plan.meta.customWeapons).toEqual([w1]);
    expect(plan.meta.ballisticsEnabled).toBe(true);
    expect(plan.journal.entries['optic:opt_1'].h).toBe(hashRecord(optic));
  });

  it('Ballistik: eigenes Absehen kommt samt Bausteinen an (Art reticle, Meta customReticles)', () => {
    const [reticle] = sanitizeReticleList([{ id: 'ret_1', name: 'Muster MR-2', unit: 'mrad', step: 1, down: 10, drops: [{ label: '4', value: 1.6 }], windRows: [{ drop: 2, dots: [1, 2] }], verified: true }]);
    const plan = planRemoteApply(baseState(), [{ kind: 'reticle', id: 'ret_1', updatedAt: T1, deletedAt: null, record: reticle }], NOW);
    expect(plan.skipped).toEqual([]);
    expect(plan.meta.customReticles).toEqual([reticle]);
    expect(plan.journal.entries['reticle:ret_1'].h).toBe(hashRecord(reticle));
  });

  it('Wartung der Waffe kommt vollständig an (Art weapon)', () => {
    const w1 = {
      id: 'w1', name: 'Testpistole', icon: 'pistol', calibers: ['9×19', '.22 lr'],
      maintenance: [{ id: 'm1', date: '2026-11-05', type: 'cleaning', caliber: '9×19', note: '' }, { id: 'm2', date: '2026-09-02', type: 'part', caliber: '', note: 'Schlagfeder' }],
      shotsBefore: [{ caliber: '9×19', shots: 1200 }], cleanAfterShots: 500, cleanAfterMonths: 6
    };
    const plan = planRemoteApply(baseState(), [{ kind: 'weapon', id: 'w1', updatedAt: T1, deletedAt: null, record: w1 }], NOW);
    expect(plan.meta.customWeapons).toEqual([w1]);
    expect(plan.journal.entries['weapon:w1'].h).toBe(hashRecord(w1));
  });

  it('Ballistik: Kombination kommt vollständig an (Art combo, Meta customCombos)', () => {
    const combo = {
      id: 'cmb_1', name: '', weaponId: 'w1', caliber: '.22 lr', opticId: 'opt_1', ammoId: 'ammo_1', sightHeightMm: 55,
      zeroDistanceM: 50, zeroTempC: null, zeroPressureHpa: null, measuredV0: 320, remark: '',
      // Phase 3: Messpunkte und Abgleich reisen mit der Kombination
      dope: [{ id: 'dp_1', date: '2026-05-01', distanceM: 150, upMrad: 5.6, clicks: 56, offsetCm: null, tempC: 6, pressureHpa: 968, humidity: null, lookAngleDeg: 0, use: true, sessionId: '' }],
      truing: { kind: 'v0', v0: 311.2, bcFactor: null, at: '2026-05-01', points: 1, prev: null },
      // Schema 21: auf GEE eingeschossen, Einschieß-Entfernung
      zeroGee: true, geeCheckM: 50
    };
    const plan = planRemoteApply(baseState(), [{ kind: 'combo', id: 'cmb_1', updatedAt: T1, deletedAt: null, record: combo }], NOW);
    expect(plan.skipped).toEqual([]);
    expect(plan.meta.customCombos).toEqual([combo]);
    expect(plan.journal.entries['combo:cmb_1'].h).toBe(hashRecord(combo));
  });

  it('Streuung: Eintrag und Wertungsmodus (Format 24) kommen vollständig an, ältere App-Versionen übernehmen sie nicht', () => {
    const entry = {
      id: 's9', updatedAt: T1, date: '2026-12-02', scoringMode: 'group', target: { kind: 'grid', id: 'tg_mrad_grid', name: 'Raster' },
      rounds: [['T', 'T', '0']], shotPlots: [{ r: 0, s: 0, x: 0, y: 0 }, { r: 0, s: 1, x: 12, y: 0 }]
    };
    const profile = { id: 'sp_group', name: 'Streuung', mode: 'group', targetId: 'tg_mrad_grid' };
    const plan = planRemoteApply(baseState(), [
      { kind: 'session', id: 's9', updatedAt: T1, deletedAt: null, record: entry },
      { kind: 'profile', id: 'sp_group', updatedAt: T1, deletedAt: null, record: profile }
    ], NOW);
    expect(plan.applied).toBe(2);
    expect(plan.sessionPuts).toEqual([entry]);
    expect(plan.meta.scoringProfiles).toEqual([profile]);
    expect(SYNC_SCHEMA_VERSION).toBeGreaterThanOrEqual(24); // Version 23 kennt die Wertungsart nicht
  });

  it('eingespielte Stände gelten danach nicht als lokale Änderung (kein Zurückschicken)', () => {
    const state = baseState();
    const s2 = { id: 's2', updatedAt: T1, date: '2026-12-02' };
    // Ausgangs-Journal passend zum Bestand aufbauen, dann Plan anwenden und erneut abgleichen
    const sessions = [...state.sessions, s2];
    const records = collectSyncRecords({ sessions, meta: state.meta });
    const before = reconcileJournal(createJournal('dev1'), collectSyncRecords(state), T0).journal;
    const applied = planRemoteApply({ ...state, journal: before }, [{ kind: 'session', id: 's2', updatedAt: T1, deletedAt: null, record: s2 }], NOW).journal;
    expect(reconcileJournal(applied, records, NOW).changed).toBe(0);
  });

  it('ältere oder gleich alte Cloud-Stände werden übersprungen', () => {
    const plan = planRemoteApply(baseState(), [
      { kind: 'weapon', id: 'w1', updatedAt: T0, deletedAt: null, record: { id: 'w1', name: 'Alt' } }
    ], NOW);
    expect(plan.applied).toBe(0);
    expect(plan.meta).toEqual({});
  });

  it('gelöschter Eintrag kommt in den Papierkorb, gelöschte Stammdaten werden entfernt', () => {
    const plan = planRemoteApply(baseState(), [
      { kind: 'session', id: 's1', updatedAt: T1, deletedAt: T1, record: null },
      { kind: 'weapon', id: 'w1', updatedAt: T1, deletedAt: T1, record: null }
    ], NOW);
    expect(plan.sessionDeletes).toEqual(['s1']);
    expect(plan.trashed).toBe(1);
    expect(plan.trash).toEqual([expect.objectContaining({ id: 's1', deletedAt: NOW })]);
    expect(plan.meta.customWeapons).toEqual([]);
    expect(plan.journal.entries['session:s1']).toMatchObject({ d: T1 });
    expect(plan.journal.entries['weapon:w1']).toMatchObject({ d: T1 });
  });

  it('Löschung eines hier unbekannten Datensatzes: nur im Journal vermerkt', () => {
    const plan = planRemoteApply(baseState(), [{ kind: 'session', id: 'zz', updatedAt: T1, deletedAt: T1, record: null }], NOW);
    expect(plan.sessionDeletes).toEqual([]);
    expect(plan.trash).toBeNull();
    expect(plan.journal.entries['session:zz']).toMatchObject({ d: T1 });
  });

  it('Stammdaten mit gleichem Namen, aber anderer ID werden nicht übernommen', () => {
    const plan = planRemoteApply(baseState(), [
      { kind: 'weapon', id: 'w2', updatedAt: T1, deletedAt: null, record: { id: 'w2', name: ' glock  17 ' } },
      { kind: 'unbekannt', id: 'u1', updatedAt: T1, deletedAt: null, record: { id: 'u1' } }
    ], NOW);
    expect(plan.applied).toBe(0);
    expect(plan.skipped).toEqual([{ kind: 'weapon', id: 'w2', reason: 'name' }, { kind: 'unbekannt', id: 'u1', reason: 'kind' }]);
    expect(plan.journal.entries['weapon:w2']).toBeUndefined();
  });

  describe('MantisX-Löschliste (mantis:deleted)', () => {
    const withMantis = (ids) => {
      const state = baseState();
      state.meta.mantisDeletedIds = ids;
      // Journal passend zum Bestand, alles schon abgeglichen
      const built = reconcileJournal(createJournal('dev1'), collectSyncRecords(state), T0).journal;
      state.journal = markSynced(built, listPendingChanges(built).map(({ kind, id, rev }) => ({ kind, id, rev })));
      return state;
    };
    const item = (ids, updatedAt = T1, deletedAt = null) => ({ kind: 'mantis', id: 'deleted', updatedAt, deletedAt, record: deletedAt ? null : { ids } });

    it('neues Gerät ohne eigene Liste übernimmt den Cloud-Stand (keine eigene Änderung)', () => {
      const state = withMantis(null);
      const plan = planRemoteApply(state, [item(['10000500', '10000200'])], NOW);
      expect(plan.applied).toBe(1);
      expect(plan.localChanges).toBe(0);
      expect(plan.meta.mantisDeletedIds).toEqual(['10000200', '10000500']);
      const entry = plan.journal.entries['mantis:deleted'];
      expect(entry).toMatchObject({ u: T1 });
      expect(entry.y).toBe(entry.r);
      const records = collectSyncRecords({ sessions: state.sessions, meta: { ...state.meta, ...plan.meta } });
      expect(reconcileJournal(plan.journal, records, NOW).changed).toBe(0);
    });

    it('vereinigt mit der eigenen Liste statt zu ersetzen; Mehr als in der Cloud → ausstehend (hochladen)', () => {
      const state = withMantis(['111']);
      const plan = planRemoteApply(state, [item(['222'])], NOW);
      expect(plan.meta.mantisDeletedIds).toEqual(['111', '222']);
      expect(plan.localChanges).toBe(1);
      const entry = plan.journal.entries['mantis:deleted'];
      expect(entry.u).toBe(NOW);
      expect(entry.y).not.toBe(entry.r);
      expect(planPendingUpload(plan.journal).upload).toEqual([expect.objectContaining({ kind: 'mantis', id: 'deleted', updatedAt: NOW })]);
      // Journal passt zum gespeicherten Stand: kein weiterer Änderungsvermerk
      const records = collectSyncRecords({ sessions: state.sessions, meta: { ...state.meta, ...plan.meta } });
      expect(reconcileJournal(plan.journal, records, NOW).changed).toBe(0);
    });

    it('Cloud-Stand enthält die eigene Liste schon: übernehmen, nichts hochzuladen', () => {
      const plan = planRemoteApply(withMantis(['111']), [item(['111', '222'])], NOW);
      expect(plan.meta.mantisDeletedIds).toEqual(['111', '222']);
      expect(plan.localChanges).toBe(0);
      expect(planPendingUpload(plan.journal).upload).toEqual([]);
    });

    it('Cloud-Stand aus der Zukunft: eigene Änderung danach datiert (Regeln verlangen neueren Stand)', () => {
      const future = '2026-12-09T10:03:00.000Z';
      const plan = planRemoteApply(withMantis(['111']), [item(['222'], future)], NOW);
      expect(plan.journal.entries['mantis:deleted'].u).toBe('2026-12-09T10:03:00.001Z');
    });

    it('Löschung in der Cloud entfernt die eigene Liste nicht (wird wieder hochgeladen)', () => {
      const plan = planRemoteApply(withMantis(['111']), [item(null, T1, T1)], NOW);
      expect(plan.meta.mantisDeletedIds).toEqual(['111']);
      expect(plan.localChanges).toBe(1);
      expect(plan.journal.entries['mantis:deleted'].d).toBeUndefined();
    });
  });

  describe('Einstellungen (setting:<Schlüssel>)', () => {
    const withSettings = (meta) => {
      const state = baseState();
      Object.assign(state.meta, meta);
      const built = reconcileJournal(createJournal('dev1'), collectSyncRecords(state), T0).journal;
      state.journal = markSynced(built, listPendingChanges(built).map(({ kind, id, rev }) => ({ kind, id, rev })));
      return state;
    };
    const item = (id, value, updatedAt = T1, deletedAt = null) => ({ kind: 'setting', id, updatedAt, deletedAt, record: deletedAt ? null : { value } });

    it('neuerer Cloud-Stand gewinnt (MantisX auf anderem Gerät eingeschaltet)', () => {
      const state = withSettings({ mantisEnabled: false });
      const plan = planRemoteApply(state, [item('mantisEnabled', true)], NOW);
      expect(plan.applied).toBe(1);
      expect(plan.meta).toEqual({ mantisEnabled: true });
      const entry = plan.journal.entries['setting:mantisEnabled'];
      expect(entry).toMatchObject({ u: T1 });
      expect(entry.y).toBe(entry.r);
      const records = collectSyncRecords({ sessions: state.sessions, meta: { ...state.meta, ...plan.meta } });
      expect(reconcileJournal(plan.journal, records, NOW).changed).toBe(0);
    });

    it('Kürzel (shortCodes) kommen vollständig an, fünfteilige Karte ungekürzt, mit gedruckt-Vermerk', () => {
      const codes = { weapon: { w1: 'CS2' }, caliber: { '9x19': 'K' }, range: { r1: 'FSV' }, profile: { sp_rings: 'P10' }, ammo: {} };
      const card = { id: 'k1', name: 'CS2-K-FSV-1000-P10', rangeId: 'r1', weaponId: 'w1', caliber: '9 mm', distance: '1000m', profileId: 'sp_rings', ammoId: '', printedAs: 'CS2-K-FSV-1000-P10' };
      const ipsc = { ...card, id: 'k2', name: 'CS2-K-FSV-IPMI', distance: '', profileId: 'sp_ipsc' }; // IPSC ohne Distanz
      // Anschlag an der Karte, Zusätze im Kürzel (core/keyExtras.js)
      const rifle = { ...card, id: 'k3', name: 'CS2-K-FSV-1000-P10/KH=LI/AV=BP/AH=RB/BZ=J', position: 'prone', supportFront: 'bipod', supportRear: 'bag', movingTarget: true, printedAs: '' };
      const plan = planRemoteApply(withSettings({}), [
        item('shortCodes', codes), ...[card, ipsc, rifle].map(record => ({ kind: 'card', id: record.id, updatedAt: T1, deletedAt: null, record }))
      ], NOW);
      expect(plan.skipped).toEqual([]);
      expect(plan.meta).toEqual({ shortCodes: codes, targetCards: [card, ipsc, rifle] });
    });

    it('ältere Cloud-Stände ändern die Einstellung nicht', () => {
      const plan = planRemoteApply(withSettings({ mantisEnabled: true }), [item('mantisEnabled', false, T0)], NOW);
      expect(plan.applied).toBe(0);
      expect(plan.meta).toEqual({});
    });

    it('Löschung setzt auf den Standard zurück; unbekannte Einstellungen und ungültige Werte werden übersprungen', () => {
      const plan = planRemoteApply(withSettings({ mantisEnabled: true }), [
        item('mantisEnabled', null, T1, T1),
        item('autoSync', false),
        item('mantisEnabled', 'nein', T2)
      ], NOW);
      expect(plan.meta).toEqual({ mantisEnabled: null });
      expect(plan.journal.entries['setting:mantisEnabled']).toMatchObject({ d: T1 });
      expect(plan.skipped).toEqual([{ kind: 'setting', id: 'autoSync', reason: 'kind' }, { kind: 'setting', id: 'mantisEnabled', reason: 'kind' }]);
    });

    it('entfernte Einstellung (afterSaveOffer von älterer App): still übergangen, nur im Journal vermerkt', () => {
      const state = withSettings({ mantisEnabled: true });
      const plan = planRemoteApply(state, [item('afterSaveOffer', false)], NOW);
      expect(plan.applied).toBe(0);
      expect(plan.meta).toEqual({});
      expect(plan.skipped).toEqual([]);
      const entry = plan.journal.entries['setting:afterSaveOffer'];
      expect(entry).toMatchObject({ u: T1 });
      expect(entry.y).toBe(entry.r);
      // der Abgleich mit dem Bestand löscht den Eintrag nicht (sonst würde eine Löschung hochgeladen)
      expect(reconcileJournal(plan.journal, collectSyncRecords(state), NOW).changed).toBe(0);
      // „Cloud-Stand prüfen“: kein Unterschied
      const cmp = compareSyncState(plan.journal, [remote('setting', 'afterSaveOffer', T1)]);
      expect(cmp.byKind.setting.cloud).toBe(1);
      expect(cmp.upload.filter(r => r.id === 'afterSaveOffer')).toEqual([]);
      expect(cmp.download.filter(r => r.id === 'afterSaveOffer')).toEqual([]);
    });
  });
});

describe('Hilfen', () => {
  it('buildLocalRecordIndex findet Datensätze per kind:id', () => {
    const index = buildLocalRecordIndex({ sessions: [{ id: 's1' }], meta: { customWeapons: [{ id: 'w1', name: 'G' }] } });
    expect(index.get('session:s1')).toEqual({ id: 's1' });
    expect(index.get('weapon:w1')).toEqual({ id: 'w1', name: 'G' });
    expect(index.get('weapon:x')).toBeUndefined();
  });

  it('summarizeLocalJournal zählt Datensätze und ausstehende Änderungen', () => {
    expect(summarizeLocalJournal(journal({
      'session:a': { u: T0, h: 'h', r: 1 },
      'session:b': { u: T0, h: 'h', r: 2, y: 2 },
      'session:c': { u: T0, h: '', r: 3, d: T0 },       // nie abgeglichen und gelöscht: zählt nicht
      'session:d': { u: T1, h: '', r: 5, d: T1, y: 4 }  // nach dem Abgleich gelöscht: ausstehend
    }))).toEqual({ records: 2, pending: 2 });
  });

  it('describeSyncResult', () => {
    expect(describeSyncResult({})).toBe('Alles aktuell');
    expect(describeSyncResult({ uploaded: 2, downloaded: 1, trashed: 1 })).toBe('2 hochgeladen · 1 heruntergeladen · 1 in den Papierkorb');
    expect(describeSyncResult({ failed: 1 })).toBe('1 fehlgeschlagen, bitte erneut abgleichen');
    expect(describeSyncResult({ tooLarge: 1 })).toContain('1 Datensatz ist zu groß für die Cloud (nur auf diesem Gerät gespeichert');
    expect(describeSyncResult({ uploaded: 1, tooLarge: 2 })).toContain('2 Datensätze sind zu groß');
    expect(describeSyncResult({ tooLarge: 1 })).not.toContain('fehlgeschlagen');
    expect(describeSyncResult({ skippedName: 1 })).toBe('1 nicht übernommen (Name bereits vergeben, bitte einen Datensatz umbenennen)');
    expect(describeSyncResult({ skippedKind: 2 })).toBe('2 nicht übernommen (in dieser App-Version unbekannt, bitte aktualisiere die App)');
    expect(describeSyncResult({ downloaded: 1, waiting: 2 })).toBe('1 heruntergeladen · 2 Datensätze warten auf deine Entscheidung („Jetzt abgleichen“)');
    expect(describeSyncResult({ waiting: 1 })).toBe('1 Datensatz wartet auf deine Entscheidung („Jetzt abgleichen“)');
    expect(describeSyncResult({ uploaded: 1, conflicted: 1 })).toBe('1 hochgeladen · 1 inzwischen in der Cloud geändert, Übertragung beim nächsten Abgleich');
    expect(describeSyncResult({ downloaded: 1, skippedName: 1, skippedKind: 1 }))
      .toBe('1 heruntergeladen · 1 nicht übernommen (Name bereits vergeben, bitte einen Datensatz umbenennen) · 1 nicht übernommen (in dieser App-Version unbekannt, bitte aktualisiere die App)');
  });

  it('countSkipped: nicht übernommene Stände je Grund', () => {
    expect(countSkipped(undefined)).toEqual({ name: 0, kind: 0 });
    expect(countSkipped([{ reason: 'name' }, { reason: 'kind' }, { reason: 'kind' }])).toEqual({ name: 1, kind: 2 });
  });

  it('planRemoteApply → Hinweis: unbekannte Datenart und Einstellung nennen „App aktualisieren“, nicht „umbenennen“', () => {
    const state = { sessions: [], meta: { customWeapons: [{ id: 'w1', name: 'CZ' }] }, journal: undefined, trash: [] };
    const plan = planRemoteApply(state, [
      { kind: 'zukunft', id: 'x', updatedAt: T1, record: { a: 1 } },
      { kind: 'setting', id: 'neueEinstellung', updatedAt: T1, record: { value: true } },
      { kind: 'weapon', id: 'w2', updatedAt: T1, record: { id: 'w2', name: 'cz' } }
    ], T2);
    const counts = countSkipped(plan.skipped);
    expect(counts).toEqual({ name: 1, kind: 2 });
    const text = describeSyncResult({ skippedName: counts.name, skippedKind: counts.kind });
    expect(text).toContain('1 nicht übernommen (Name bereits vergeben');
    expect(text).toContain('2 nicht übernommen (in dieser App-Version unbekannt');
  });
});

describe('automatischer Abgleich', () => {
  it('planPendingUpload: ausstehende Änderungen hochladen, nie abgeglichene Löschungen nur markieren', () => {
    const plan = planPendingUpload(journal({
      'session:b': { u: T1, h: 'h', r: 4 },               // geändert
      'session:a': { u: T0, h: 'h', r: 2, y: 2 },         // abgeglichen
      'session:c': { u: T0, h: '', r: 3, d: T0 },         // nie abgeglichen und gelöscht
      'weapon:w': { u: T2, h: '', r: 1, d: T2, y: 1 },    // nach dem Abgleich gelöscht (r = y: bereits hochgeladen)
      'ammo:m': { u: T2, h: '', r: 5, d: T2, y: 1 }       // nach dem Abgleich gelöscht
    }));
    expect(plan.upload).toEqual([
      { kind: 'session', id: 'b', updatedAt: T1, deletedAt: null, rev: 4, base: null },
      { kind: 'ammo', id: 'm', updatedAt: T2, deletedAt: T2, rev: 5, base: undefined }
    ]);
    expect(plan.markOnly).toEqual([{ kind: 'session', id: 'c', rev: 3 }]);
    expect(planPendingUpload(journal({ 'session:b': { u: T1, h: 'h', r: 4, y: 1, c: T0 } }), ['session:b']).upload).toEqual([]);
    expect(planPendingUpload(null)).toEqual({ upload: [], markOnly: [] });
  });

  it('isAccountSwitch: letzter Abgleich mit anderem Konto oder Projekt → Wechsel; noch nie abgeglichen → kein Wechsel', () => {
    const last = { projectId: 'p1', uid: 'u1', at: T1 };
    expect(isAccountSwitch(last, { projectId: 'p1', uid: 'u1' })).toBe(false);
    expect(isAccountSwitch(last, { projectId: 'p1', uid: 'u2' })).toBe(true);
    expect(isAccountSwitch(last, { projectId: 'p2', uid: 'u1' })).toBe(true);
    expect(isAccountSwitch(null, { projectId: 'p1', uid: 'u1' })).toBe(false);
    expect(isAccountSwitch({ projectId: 'p1' }, { projectId: 'p1', uid: 'u1' })).toBe(false);
    expect(isAccountSwitch(last, { projectId: 'p1', uid: '' })).toBe(false);
  });

  it('decideAutoSync: aus, nicht eingerichtet oder offline → nichts', () => {
    const base = { reason: 'start', enabled: true, ready: true, online: true, synced: true };
    expect(decideAutoSync(base)).toBe('full');
    expect(decideAutoSync({ ...base, enabled: false })).toBeNull();
    expect(decideAutoSync({ ...base, ready: false })).toBeNull();
    expect(decideAutoSync({ ...base, online: false })).toBeNull();
    expect(decideAutoSync({ ...base, reason: 'online' })).toBe('full');
    expect(decideAutoSync({ ...base, reason: 'setup', synced: false })).toBe('full');
  });

  it('decideAutoSync: nach dem Speichern nur hochladen, erst nach dem ersten Abgleich', () => {
    const base = { reason: 'change', enabled: true, ready: true, online: true };
    expect(decideAutoSync({ ...base, synced: true })).toBe('push');
    expect(decideAutoSync({ ...base, synced: false })).toBeNull();
  });

  it('decideAutoSync: wieder sichtbar → höchstens alle 2 Minuten', () => {
    const base = { reason: 'visible', enabled: true, ready: true, online: true, synced: true, now: 1_000_000_000 };
    expect(decideAutoSync({ ...base, lastAttemptAt: base.now - 60_000 })).toBeNull();
    expect(decideAutoSync({ ...base, lastAttemptAt: base.now - AUTO_SYNC_RESUME_MS })).toBe('full');
  });

  it('decideAutoSync: wieder online kurz nach dem letzten Abgleich → später nachholen', () => {
    const base = { reason: 'online', enabled: true, ready: true, online: true, synced: true, now: 1_000_000_000 };
    expect(decideAutoSync({ ...base, lastAttemptAt: base.now - 60_000 })).toBe('later');
    expect(decideAutoSync({ ...base, lastAttemptAt: base.now - AUTO_SYNC_RESUME_MS })).toBe('full');
    expect(decideAutoSync({ ...base, lastAttemptAt: 0 })).toBe('full');
  });
});

describe('Lesezeiger (nur Änderungen lesen)', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.parse(NOW);

  const MIN = 60 * 1000;
  const iso = (ms) => new Date(ms).toISOString();
  const doc = (id, serverTime) => ({ kind: 'session', id, serverTime });
  const settled = { cursor: T2, fullAt: iso(now - DAY), checkFrom: '', checkDue: '', open: [] };
  const many = Array.from({ length: CLOUD_OPEN_MAX + 1 }, (_, i) => `session:${i}`);

  it('planCloudRead: alles lesen bei manuell, erstem Abgleich, fehlendem Zeiger oder altem Komplett-Abgleich', () => {
    expect(planCloudRead(settled, { now })).toEqual({ since: T2, keys: [], check: false });
    expect(planCloudRead(settled, { now, full: true }).since).toBe('');
    expect(planCloudRead(null, { now })).toEqual({ since: '', keys: [], check: false });
    expect(planCloudRead({ ...settled, cursor: '' }, { now }).since).toBe('');
    expect(planCloudRead({ ...settled, fullAt: '' }, { now }).since).toBe('');
    expect(planCloudRead({ ...settled, fullAt: iso(now - CLOUD_FULL_READ_MS) }, { now }).since).toBe('');
  });

  it('planCloudRead: Kontrolle erst, wenn sie fällig ist; Lesezeiger älterer App-Versionen und verstellte Uhr sofort', () => {
    const from = iso(Date.parse(T2) - CLOUD_READ_OVERLAP_MS);
    const pending = { ...settled, checkFrom: from };
    expect(planCloudRead({ ...pending, checkDue: iso(now + MIN) }, { now })).toEqual({ since: T2, keys: [], check: false });
    expect(planCloudRead({ ...pending, checkDue: iso(now) }, { now })).toEqual({ since: from, keys: [], check: true });
    expect(planCloudRead({ ...pending, checkDue: iso(now + DAY) }, { now })).toMatchObject({ since: from, check: true });
    expect(planCloudRead({ cursor: T2, fullAt: settled.fullAt }, { now })).toEqual({ since: from, keys: [], check: true });
  });

  it('planCloudRead: nicht Übernommenes einzeln lesen; zu viele → alles, höchstens 1× am Tag', () => {
    expect(planCloudRead({ ...settled, open: ['session:a'] }, { now, keys: ['session:b', 'session:a'] }))
      .toEqual({ since: T2, keys: ['session:b', 'session:a'], check: false });
    expect(planCloudRead({ ...settled, open: many }, { now }).since).toBe('');
    expect(planCloudRead({ ...settled, open: many, fullAt: iso(now - MIN) }, { now })).toEqual({ since: T2, keys: [], check: false });
    expect(planCloudRead(settled, { now, keys: many }).since).toBe('');
  });

  it('nextReadCursor: späteste serverTime; Neues löst eine Kontrolle aus, sie endet erst nach dem Kontroll-Lesen', () => {
    const list = [doc('a', T1), doc('b', T2), doc('c', '')];
    const from = iso(Date.parse(T2) - CLOUD_READ_OVERLAP_MS);
    const first = nextReadCursor(null, { remoteList: list, at: NOW });
    expect(first).toEqual({ cursor: T2, fullAt: NOW, checkFrom: from, checkDue: iso(now + CLOUD_READ_OVERLAP_MS), open: [] });
    const changes = { since: T2, keys: [], check: false };
    expect(nextReadCursor(first, { remoteList: [], read: changes, at: iso(now + MIN) })).toEqual(first);
    const check = { since: from, keys: [], check: true };
    expect(nextReadCursor(first, { remoteList: list, read: check, at: iso(now + DAY) })).toEqual({ ...first, checkFrom: '', checkDue: '' });
    // Neues vor der Kontrolle: Sie beginnt weiter an der früheren Stelle, wird aber später fällig
    const later = iso(Date.parse(T2) + 60 * MIN);
    expect(nextReadCursor(first, { remoteList: [doc('d', later)], read: changes, at: iso(now + MIN) }))
      .toMatchObject({ cursor: later, checkFrom: from, checkDue: iso(now + MIN + CLOUD_READ_OVERLAP_MS) });
    expect(nextReadCursor(null, { remoteList: [], at: NOW })).toEqual({ cursor: '', fullAt: NOW, checkFrom: '', checkDue: '', open: [] });
  });

  it('nextReadCursor: nicht Übernommenes bleibt vorgemerkt, der Lesezeiger bleibt gültig', () => {
    const read = { since: T2, keys: ['session:a', 'session:weg'], check: false };
    const previous = { ...settled, open: ['session:a', 'session:weg'] };
    expect(nextReadCursor(previous, { remoteList: [doc('a', T1)], read, unresolved: ['session:a'], at: NOW }))
      .toMatchObject({ cursor: T2, open: ['session:a'] });
    expect(nextReadCursor(previous, { remoteList: [doc('a', T1)], read, at: NOW }).open).toEqual([]);
    // zu viele, um sie einzeln zu lesen: bleiben vorgemerkt, bis wieder alles gelesen wird
    const lots = { ...settled, open: many };
    expect(nextReadCursor(lots, { remoteList: [], read: { ...read, keys: [] }, at: NOW }).open).toEqual(many);
    expect(nextReadCursor(lots, { remoteList: [], at: NOW }).open).toEqual([]);
  });

  // Zählt die gelesenen Dokumente vieler automatischer Abgleiche (auch Neuladen der App) nach einem großen Hochladen
  function simulate({ docs, syncs, gap, visibleAt = () => 0 }) {
    let last = { ...settled, cursor: iso(now - DAY) };
    let reads = 0;
    const seen = new Set();
    for (let k = 1; k <= syncs; k++) {
      const at = now + k * gap;
      const read = planCloudRead(last, { now: at });
      const list = docs.filter(d => visibleAt(d) <= at && d.serverTime > read.since);
      reads += list.length || 1;
      list.forEach(d => seen.add(d.id));
      last = nextReadCursor(last, { remoteList: list, read, at: iso(at) });
    }
    return { reads, seen };
  }

  it('500 Datensätze auf einmal: höchstens zweimal gelesen statt bei jedem Abgleich', () => {
    const docs = Array.from({ length: 500 }, (_, i) => doc(String(i), iso(now + i * 100)));
    [MIN, 3 * MIN, 30 * MIN].forEach(gap => {
      const { reads, seen } = simulate({ docs, syncs: 40, gap });
      expect(seen.size).toBe(500);
      expect(reads).toBeLessThanOrEqual(1000 + 40);
    });
  });

  it('verspätet sichtbarer Schreibvorgang: die Kontrolle holt ihn', () => {
    const docs = [doc('spaet', iso(now + 1000)), doc('b', iso(now + 2000)), doc('c', iso(now + 5 * MIN))];
    const { seen } = simulate({ docs, syncs: 10, gap: 3 * MIN, visibleAt: d => (d.id === 'spaet' ? now + 8 * MIN : Date.parse(d.serverTime)) });
    expect([...seen].sort()).toEqual(['b', 'c', 'spaet']);
  });

  it('describeSyncResult: noch offene Datensätze sind nicht „Alles aktuell“', () => {
    expect(describeSyncResult({ open: 25 })).toBe('25 Datensätze noch nicht übernommen, bitte erneut abgleichen');
  });

  it('withUploaded: Vergleich nach dem Hochladen ohne erneutes Lesen', () => {
    const j = journal({
      'session:a': { u: T1, h: 'h', r: 2, y: 2, c: T1 },
      'session:b': { u: T1, h: 'h', r: 3, y: 3, c: T1 },
      'session:c': { u: T1, h: '', d: T1, r: 4, y: 4, c: T1 }
    });
    const read = [remote('session', 'a', T0), remote('session', 'c', T0)];
    const after = withUploaded(read, [{ kind: 'session', id: 'a', updatedAt: T1 }, { kind: 'session', id: 'b', updatedAt: T1 },
      { kind: 'session', id: 'c', updatedAt: T1, deletedAt: T1 }]);
    const cmp = compareSyncState(j, after);
    expect(after).toHaveLength(3);
    expect(cmp.totals).toMatchObject({ local: 2, cloud: 2, same: 3, upload: 0, download: 0, wait: 0 });
  });

  it('compareSyncState partial: nur Geänderte und Ausstehende; fehlend heißt nicht „nicht in der Cloud“', () => {
    const j = journal({
      'session:a': { u: T0, h: 'h', r: 1, y: 1 },          // abgeglichen, nicht in der Liste → unberührt
      'session:b': { u: T2, h: 'h', r: 2, y: 1 },          // hier geändert, nicht in der Liste → hochladen
      'session:c': { u: T2, h: '', r: 3, d: T2, y: 1 },    // nach dem Abgleich gelöscht → Löschung hochladen
      'session:d': { u: T2, h: '', r: 4, d: T2 },          // nie abgeglichen und gelöscht → nur markieren
      'session:e': { u: T0, h: 'h', r: 5, y: 5 },          // in der Cloud geändert → herunterladen
      'session:f': { u: T1, h: 'h', r: 6, y: 6 }           // eigener Stand (Überlappung) → gleich
    });
    const list = [remote('session', 'e', T1), remote('session', 'f', T1), remote('session', 'g', T1)];
    const cmp = compareSyncState(j, list, { partial: true });
    expect(cmp.partial).toBe(true);
    expect(cmp.upload.map(u => [u.id, u.deletedAt])).toEqual([['b', null], ['c', T2]]);
    expect(cmp.download.map(d => d.id)).toEqual(['e', 'g']);
    expect(cmp.markOnly.map(m => m.id)).toEqual(['d']);
    expect(cmp.byKind.session).toMatchObject({ same: 1, upload: 2, download: 2 });
    // Voller Vergleich: abgeglichener, aber fehlender Datensatz würde hochgeladen
    expect(compareSyncState(j, list).upload.map(u => u.id)).toContain('a');
  });
});

describe('Status-Symbol im App-Kopf (describeSyncBadge)', () => {
  const ready = { configured: true, step: 'ready', lastSynced: true };

  it('nichts anzeigen: Cloud nicht eingerichtet oder nur als lokale Datei', () => {
    expect(describeSyncBadge({})).toBeNull();
    expect(describeSyncBadge({ configured: false, step: 'ready' })).toBeNull();
    expect(describeSyncBadge({ configured: true, step: 'unavailable' })).toBeNull();
  });

  it('Einrichtung nicht abgeschlossen (anmelden, Regeln, Passwort) → rot', () => {
    for (const step of ['login', 'rules', 'create', 'unlock', 'config']) {
      expect(describeSyncBadge({ configured: true, step })).toMatchObject({ state: 'attention' });
    }
  });

  it('synchron → grün; nie abgeglichen → gelb', () => {
    expect(describeSyncBadge(ready)).toMatchObject({ state: 'ok' });
    expect(describeSyncBadge({ ...ready, lastSynced: false })).toMatchObject({ state: 'pending' });
  });

  it('ausstehende Änderungen → gelb, Titel mit Einzahl/Mehrzahl', () => {
    expect(describeSyncBadge({ ...ready, pending: 3 })).toEqual({ state: 'pending', label: '3 Änderungen ausstehend' });
    expect(describeSyncBadge({ ...ready, pending: 1 }).label).toBe('1 Änderung ausstehend');
  });

  it('läuft gerade → gelb, pulsiert (vor allem anderen im eingerichteten Zustand)', () => {
    expect(describeSyncBadge({ ...ready, busy: true, pending: 2, online: false })).toMatchObject({ state: 'busy' });
  });

  it('Datensätze warten auf eine Entscheidung → rot (vor ausstehenden Änderungen und Hinweisen, nach offline)', () => {
    expect(describeSyncBadge({ ...ready, waiting: 2, pending: 1, resultTone: 'warn' }))
      .toEqual({ state: 'attention', label: '2 Datensätze warten auf deine Entscheidung' });
    expect(describeSyncBadge({ ...ready, waiting: 1 }).label).toBe('1 Datensatz wartet auf deine Entscheidung');
    expect(describeSyncBadge({ ...ready, waiting: 1, online: false })).toMatchObject({ state: 'offline' });
  });

  it('offline → grau (kein Fehler), mit Zahl der ausstehenden Änderungen', () => {
    expect(describeSyncBadge({ ...ready, online: false })).toMatchObject({ state: 'offline' });
    expect(describeSyncBadge({ ...ready, online: false, pending: 2 }).label).toContain('2 Änderungen ausstehend');
  });

  it('Fehler: nicht erreichbar → grau, sonst rot; Hinweis (z. B. zu groß, App veraltet) → rot', () => {
    expect(describeSyncBadge({ ...ready, resultTone: 'error', unreachable: true })).toMatchObject({ state: 'offline' });
    expect(describeSyncBadge({ ...ready, resultTone: 'error' })).toMatchObject({ state: 'attention' });
    expect(describeSyncBadge({ ...ready, resultTone: 'warn', pending: 1 })).toMatchObject({ state: 'attention' });
    expect(describeSyncBadge({ ...ready, resultTone: 'ok' })).toMatchObject({ state: 'ok' });
  });
});

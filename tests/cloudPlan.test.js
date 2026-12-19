import { describe, expect, it } from 'vitest';
import { describeCloudCounts, planCloudDialog, resolveCloudSelection, settleEqualConflicts } from '../src/js/core/cloudPlan.js';
import { createJournal, hashRecord } from '../src/js/core/journal.js';

const T0 = '2026-12-01T10:00:00.000Z';
const T1 = '2026-12-02T10:00:00.000Z';
const T2 = '2026-12-03T10:00:00.000Z';
const keyFn = (cat, index) => `${cat}:${index}`;

const s1 = { id: 's1', updatedAt: T0, createdAt: T0, date: '2026-12-01', discipline: 'KK 50 m', series: [] };
const w1 = { id: 'w1', name: 'Glock 17' };
const state = () => ({
  sessions: [s1],
  meta: { customWeapons: [w1, { id: 'w2', name: 'CZ 75' }], customAmmo: [], customOptics: [], targets: [], customRanges: [], scoringProfiles: [], clubs: [], authorityLog: [] },
  journal: {
    ...createJournal('dev1'), seq: 5, entries: {
      'session:s1': { u: T0, h: hashRecord(s1), r: 1, y: 1, c: T0 },
      'weapon:w1': { u: T1, h: hashRecord(w1), r: 4, y: 2, c: T0 },
      'weapon:w2': { u: T0, h: 'x', r: 3, y: 3, c: T0 }
    }
  },
  trash: []
});
const remote = (kind, id, updatedAt, over = {}) => ({ kind, id, updatedAt, deletedAt: null, ...over });

describe('settleEqualConflicts', () => {
  it('beide geändert, aber gleicher Inhalt → nur als abgeglichen merken (mit Cloud-Zeit)', () => {
    const conflicts = [
      { ...remote('weapon', 'w1', T2), local: { rev: 4, u: T1, h: hashRecord(w1) } },
      { ...remote('weapon', 'w2', T2), local: { rev: 3, u: T0, h: 'x' } },
      { ...remote('weapon', 'w3', T2, { deletedAt: T2 }), local: { rev: 5, u: T0, h: '' } }
    ];
    const records = new Map([['weapon:w1', { ...w1 }], ['weapon:w2', { id: 'w2', name: 'CZ Shadow' }]]);
    const res = settleEqualConflicts(conflicts, records);
    expect(res.markOnly).toEqual([{ kind: 'weapon', id: 'w1', rev: 4, cloudAt: T2 }]);
    expect(res.conflicts.map(c => c.id)).toEqual(['w2', 'w3']);
  });
});

describe('planCloudDialog', () => {
  const s2 = { id: 's2', updatedAt: T1, createdAt: T1, date: '2026-12-02', discipline: 'LG 10 m', series: [] };
  const cmp = () => ({
    download: [
      { ...remote('session', 's2', T1), expectRev: 0 },
      { ...remote('weapon', 'w2', T2), expectRev: 3 },
      { ...remote('weapon', 'wx', T2, { deletedAt: T2 }), expectRev: 0 }
    ],
    cloudDeleted: [{ ...remote('session', 's1', T2, { deletedAt: T2 }), local: { rev: 1, u: T0, d: '', h: hashRecord(s1) } }],
    conflicts: [{ ...remote('weapon', 'w1', T2), local: { rev: 4, u: T1, d: '', h: hashRecord(w1) } }],
    upload: [{ kind: 'weapon', id: 'w9', updatedAt: T1, deletedAt: null, rev: 5 }]
  });
  const records = () => new Map([
    ['session:s2', s2],
    ['weapon:w2', { id: 'w2', name: 'CZ Shadow 2' }],
    ['weapon:w1', { id: 'w1', name: 'Glock 17 Gen5' }]
  ]);

  it('Reiter je Datensatz-Art, Hochladen als Info; Grabstein unbekannter Datensätze still', () => {
    const res = planCloudDialog(cmp(), records(), state());
    expect(res.plan.map(p => p.id)).toEqual(['session', 'weapon', 'upload']);
    expect(res.silent.map(r => r.id)).toEqual(['wx']);
    expect(res.uploads).toBe(1);
    expect(res.plan[2].items[0]).toMatchObject({ status: 'info', statusLabel: 'Wird hochgeladen' });
  });

  it('Status, Vorauswahl und Reihenfolge (Cloud neuer, beide geändert, gelöscht, neu)', () => {
    const [sessions, weapons] = planCloudDialog(cmp(), records(), state()).plan;
    expect(weapons.items.map(it => [it.index, it.statusLabel, Boolean(it.preselect)])).toEqual([
      ['weapon:w2', 'Cloud neuer', true],
      ['weapon:w1', 'Beide geändert · Cloud neuer', true]
    ]);
    expect(weapons.items[0].changes).toEqual([expect.objectContaining({ label: 'Name', from: 'CZ 75', to: 'CZ Shadow 2' })]);
    expect(sessions.items.map(it => [it.index, it.statusLabel, Boolean(it.preselect)])).toEqual([
      ['session:s1', 'In der Cloud gelöscht', false],
      ['session:s2', 'Neu', false]
    ]);
    expect(sessions.items[0]).toMatchObject({ tone: 'deleted', choice: true });
    expect(sessions.items[1]).toMatchObject({ status: 'merge' });
    expect(sessions.items[1].choice).toBeUndefined();
  });

  it('Gerät neuer → nicht vorausgewählt; hier gelöscht · Cloud geändert', () => {
    const c = { ...cmp(), conflicts: [
      { ...remote('weapon', 'w1', T0), local: { rev: 4, u: T1, d: '', h: 'y' } },
      { ...remote('weapon', 'w2', T2), local: { rev: 3, u: T1, d: T1, h: '' } }
    ] };
    const weapons = planCloudDialog(c, records(), state()).plan.find(p => p.id === 'weapon');
    const byId = Object.fromEntries(weapons.items.map(it => [it.index, it]));
    expect(byId['weapon:w1']).toMatchObject({ statusLabel: 'Beide geändert · Gerät neuer', tone: 'device', preselect: false });
    expect(byId['weapon:w2']).toMatchObject({ statusLabel: 'Hier gelöscht · Cloud geändert', tone: 'both', preselect: true });
  });

  it('gleicher Name, andere ID → nicht wählbar', () => {
    const c = { download: [{ ...remote('weapon', 'w5', T1), expectRev: 0 }], cloudDeleted: [], conflicts: [], upload: [] };
    const weapons = planCloudDialog(c, new Map([['weapon:w5', { id: 'w5', name: 'Glock 17' }]]), state()).plan[0];
    expect(weapons.items[0]).toMatchObject({ status: 'conflict', statusLabel: 'Name vergeben' });
    expect(weapons.items[0].remote).toBeUndefined();
  });

  it('Zählzeile', () => {
    const res = planCloudDialog(cmp(), records(), state());
    expect(describeCloudCounts(res.plan)).toBe('1 neu · 1 Cloud neuer · 1 beide geändert · 1 in der Cloud gelöscht · 1 wird hochgeladen');
    expect(describeCloudCounts([])).toBe('');
  });
});

describe('resolveCloudSelection', () => {
  it('Häkchen → einspielen; ohne Häkchen → Stand dieses Geräts gilt; Neues und Stilles immer', () => {
    const res = planCloudDialog({
      download: [{ ...remote('session', 's2', T1), expectRev: 0 }, { ...remote('weapon', 'w2', T2), expectRev: 3 }, { ...remote('weapon', 'wx', T2, { deletedAt: T2 }), expectRev: 0 }],
      cloudDeleted: [{ ...remote('session', 's1', T2, { deletedAt: T2 }), local: { rev: 1, u: T0, d: '', h: 'h' } }],
      conflicts: [], upload: []
    }, new Map([['session:s2', { id: 's2', date: '2026-12-02' }], ['weapon:w2', { id: 'w2', name: 'CZ Shadow 2' }]]), state());
    // Standard-Auswahl: „Cloud neuer“ angehakt, Löschung nicht
    const selection = new Set(['weapon:weapon:w2']);
    const { apply, keep } = resolveCloudSelection(res, selection, keyFn);
    expect(apply.map(r => `${r.kind}:${r.id}`).sort()).toEqual(['session:s2', 'weapon:w2', 'weapon:wx']);
    expect(apply.find(r => r.id === 'w2')).toMatchObject({ expectRev: 3, record: { name: 'CZ Shadow 2' } });
    expect(keep).toEqual([{ kind: 'session', id: 's1', expectRev: 1, cloudAt: T2 }]);
    // alles abgewählt, Löschung angehakt
    const other = resolveCloudSelection(res, new Set(['session:session:s1']), keyFn);
    expect(other.apply.map(r => r.id).sort()).toEqual(['s1', 's2', 'wx']);
    expect(other.keep).toEqual([{ kind: 'weapon', id: 'w2', expectRev: 3, cloudAt: T2 }]);
  });
});

import { describe, expect, it } from 'vitest';
import { sanitizeAmmoList } from '../src/js/core/ammo.js';
import { backupChangedAt, buildBackupObject } from '../src/js/core/backup.js';
import {
  applyRestoreSelection, backupTimes, journalTimes, planBackupRestore, restoreModes
} from '../src/js/core/backupPlan.js';
import { describePlanCounts } from '../src/js/core/importPlan.js';
import { sanitizeComboList } from '../src/js/core/combos.js';
import { sanitizeWeaponList } from '../src/js/core/weapons.js';
import { cloneSessionToEditor, createNewEditorState } from '../src/js/core/model.js';
import { sanitizeOpticList } from '../src/js/core/optics.js';
import { sanitizeReticleList } from '../src/js/core/ownReticles.js';
import { sanitizeRangeList } from '../src/js/core/ranges.js';
import { toStoredSession } from '../src/js/core/session.js';
import { defaultShareSelection, isSelectableShareItem, shareItemKey } from '../src/js/core/share.js';

const NOW = '2026-12-19T12:00:00.000Z';

function stored(id, updatedAt, overrides = {}) {
  const st = createNewEditorState({ date: '2026-11-02', weaponName: 'Testpistole', ...overrides });
  return toStoredSession(st, { id, createdAt: '2026-11-01T00:00:00.000Z', updatedAt });
}

const empty = (extra = {}) => ({
  sessions: [], customWeapons: [], customAmmo: [], customOptics: [], customReticles: [], customCombos: [], customRanges: [], clubs: [],
  authorityLog: [], targets: [], scoringProfiles: [], shooter: null, settings: {}, mantisDeletedIds: [], ...extra
});
const backup = (data) => JSON.parse(JSON.stringify(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [], ...data })));
const cat = (res, id) => res.plan.find(p => p.id === id);
const item = (res, id, name) => cat(res, id).items.find(it => it.name.includes(name));
const selectAll = (res) => new Set(res.plan.flatMap(p => p.items.filter(isSelectableShareItem).map(it => shareItemKey(p.id, it.index))));
const apply = (current, parsed, res, selection) => applyRestoreSelection(current, parsed, res.plan, selection, shareItemKey);
const restore = (current, parsed, opts) => {
  const res = planBackupRestore(current, parsed, { nowIso: NOW, ...opts });
  return apply(current, parsed, res, selectAll(res));
};

describe('Backup wiederherstellen: Einträge', () => {
  const local = [
    stored('a', '2026-11-01T00:00:00.000Z'), stored('b', '2026-11-05T00:00:00.000Z', { location: 'lokal' }),
    stored('c', '2026-11-05T00:00:00.000Z'), stored('e', '2026-11-05T00:00:00.000Z')
  ];
  const file = backup({ sessions: [
    stored('a', '2026-11-03T00:00:00.000Z', { location: 'neuer' }), // Backup neuer → angehakt
    stored('b', '2026-11-01T00:00:00.000Z', { location: 'älter' }), // Gerät neuer → nicht angehakt
    stored('c', '2026-11-05T00:00:00.000Z'),                     // gleich
    stored('d', '2026-11-06T00:00:00.000Z'),                     // neu
    'kaputt', null
  ] });
  const current = empty({ sessions: local });
  const res = planBackupRestore(current, file, { nowIso: NOW });

  it('zeigt neu, Backup neuer, Gerät neuer, gleich und „nur hier“; nichts wird still entschieden', () => {
    const s = cat(res, 'sessions').items;
    const byId = (status, label) => s.filter(it => it.status === status && (!label || it.statusLabel === label)).length;
    expect([byId('new'), byId('changed', 'Backup neuer'), byId('changed', 'Gerät neuer'), byId('same'), byId('onlyLocal')]).toEqual([1, 1, 1, 1, 1]);
    expect(res.invalid).toBe(2);
    const sel = defaultShareSelection(res.plan);
    const result = apply(current, file, res, sel);
    expect(result.sessions.map(x => x.id).sort()).toEqual(['a', 'd']);
    expect(result.sessions.find(x => x.id === 'a').location).toBe('neuer');
    expect([result.added, result.updated]).toEqual([1, 1]);
  });

  it('Gerät neuer: nur mit Häkchen wird der ältere Backup-Stand übernommen', () => {
    const older = item(res, 'sessions', 'Testpistole');
    expect(older).toBeTruthy();
    const b = cat(res, 'sessions').items.find(it => it.statusLabel === 'Gerät neuer');
    expect(b.preselect).toBe(false);
    expect(b.sub).toBe('geändert 01.11.2026 (Backup) · 05.11.2026 (Gerät)');
    expect(b.changes).toEqual([{ field: 'location', label: 'Schießstand', from: 'lokal', to: 'älter' }]);
    const result = apply(current, file, res, new Set([shareItemKey('sessions', b.index)]));
    expect(result.sessions.map(x => [x.id, x.location])).toEqual([['b', 'älter']]);
  });

  it('nimmt bei doppelten Einträgen in der Datei den neuesten Stand', () => {
    const dup = backup({ sessions: [stored('x', '2026-11-02T00:00:00.000Z', { location: 'neu' }), stored('x', '2026-11-01T00:00:00.000Z', { location: 'alt' })] });
    const out = restore(empty(), dup);
    expect(out.sessions.map(x => x.location)).toEqual(['neu']);
  });

  it('bereinigt manipulierte Felder', () => {
    const out = restore(empty(), { sessions: [{
      id: 'x"><img src=x onerror=alert(1)>', weaponName: 42, date: '<script>', weaponIcon: 'evil', targetType: '?',
      location: { a: 1 }, updatedAt: 'kein Datum'
    }] });
    const s = out.sessions[0];
    expect(typeof s.weaponName).toBe('string');
    expect(s.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(s.weaponIcon).toBe('pistol');
    expect(s.targetType).toBe('target');
    expect(typeof s.location).toBe('string');
    expect(s.updatedAt).toBe(NOW);
    expect(cloneSessionToEditor(s).id).toBe(s.id);
  });

  it('reines Array (sehr alte Backups) wird gelesen', () => {
    expect(restore(empty(), [stored('z', '2026-11-01T00:00:00.000Z')]).sessions.map(s => s.id)).toEqual(['z']);
  });
});

describe('Backup wiederherstellen: „Fehlendes ergänzen“ oder „Vollständig zurücksetzen“', () => {
  const older = '2026-11-01T00:00:00.000Z';
  const later = '2026-11-05T00:00:00.000Z';
  const current = empty({
    sessions: [stored('a', later, { location: 'heute' }), stored('später', later)],
    customWeapons: sanitizeWeaponList([{ id: 'w1', name: 'Heute', caliber: '.22 lr' }])
  });
  const file = backup({
    sessions: [stored('a', older, { location: 'damals' }), stored('fehlt', older)],
    customWeapons: sanitizeWeaponList([{ id: 'w1', name: 'Damals', caliber: '.22 lr' }])
  });
  const res = planBackupRestore(current, file, { nowIso: NOW });
  const run = (mode) => apply(current, file, res, defaultShareSelection(res.plan, { all: Boolean(mode.all) }));

  it('ergänzen lässt Geändertes, „zurücksetzen“ stellt den Stand des Backups her; später Angelegtes bleibt, nichts wird gelöscht', () => {
    const [add, all] = restoreModes(res.plan);
    expect([add.label, all.label]).toEqual(['Fehlendes ergänzen', 'Vollständig zurücksetzen']);
    const added = run(add);
    expect(added.sessions.map(s => s.id)).toEqual(['fehlt']);
    expect(added.meta).toEqual({});
    const restored = run(all);
    expect(restored.sessions.map(s => [s.id, s.location]).sort()).toEqual([['a', 'damals'], ['fehlt', '']]);
    expect(restored.meta.customWeapons.map(w => w.name)).toEqual(['Damals']);
    expect(cat(res, 'sessions').items.find(it => it.status === 'onlyLocal')).toBeTruthy(); // „später“: nur angezeigt
  });

  it('Hinweis auf alle Geräte nur mit Cloud; ohne Unterschied zwischen beiden keine Auswahl', () => {
    expect(restoreModes(res.plan)[1].text).not.toContain('allen Geräten');
    expect(restoreModes(res.plan, { cloud: true })[1].text).toContain('auf allen Geräten');
    expect(restoreModes(planBackupRestore(empty(), file, { nowIso: NOW }).plan)).toEqual([]);
  });
});

describe('Backup wiederherstellen: Stammdaten', () => {
  const weapons = sanitizeWeaponList([{ id: 'w1', name: 'Glock 17', calibers: ['9×19'] }, { id: 'w2', name: 'Tikka T3x', calibers: ['.308'] }]);

  it('Backup neuer / Gerät neuer aus changedAt (Backup) und Journal (Gerät); ohne Zeiten „Unterschied“', () => {
    const file = backup({
      customWeapons: [{ id: 'w1', name: 'Glock 17 Gen5', calibers: ['9×19'] }, { id: 'w2', name: 'Tikka T3x CTR', calibers: ['.308'] }],
      changedAt: { 'weapon:w1': '2026-12-10T00:00:00.000Z', 'weapon:w2': '2026-12-01T00:00:00.000Z' }
    });
    const localTimes = { 'weapon:w1': '2026-12-01T00:00:00.000Z', 'weapon:w2': '2026-12-05T00:00:00.000Z' };
    const res = planBackupRestore(empty({ customWeapons: weapons }), file, { localTimes, nowIso: NOW });
    expect(item(res, 'customWeapons', 'Gen5')).toBeUndefined(); // vorhandene unter dem Namen dieses Geräts
    const [w1, w2] = ['Glock 17', 'Tikka'].map(n => item(res, 'customWeapons', n));
    expect([w1.statusLabel, w1.preselect, w2.statusLabel, w2.preselect]).toEqual(['Backup neuer', true, 'Gerät neuer', false]);
    expect(w1.changes).toEqual([{ field: 'name', label: 'Name', from: 'Glock 17', to: 'Glock 17 Gen5' }]);
    expect(w1.sub).toBe('geändert 10.12.2026 (Backup) · 01.12.2026 (Gerät)');
    const out = apply(empty({ customWeapons: weapons }), file, res, defaultShareSelection(res.plan));
    expect(out.meta.customWeapons.map(w => w.name).sort()).toEqual(['Glock 17 Gen5', 'Tikka T3x']);
    // älteres Backup ohne changedAt: nichts vorausgewählt
    const old = { ...file, changedAt: undefined };
    const res2 = planBackupRestore(empty({ customWeapons: weapons }), old, { localTimes, nowIso: NOW });
    expect(cat(res2, 'customWeapons').items.map(it => [it.statusLabel, it.preselect])).toEqual([['Unterschied', false], ['Unterschied', false]]);
    expect(defaultShareSelection(res2.plan).size).toBe(0);
  });

  it('gleicher Name mit anderer ID: „Name vergeben“, nicht wählbar; nur hier: bleibt', () => {
    const ranges = sanitizeRangeList([{ id: 'r1', name: 'SSV Nord', city: 'Linz' }, { id: 'r2', name: 'Nur hier' }]);
    const file = backup({ customRanges: [{ id: 'r7', name: 'SSV NORD' }, { id: 'r8', name: 'Neu' }] });
    const res = planBackupRestore(empty({ customRanges: ranges }), file, { nowIso: NOW });
    expect(cat(res, 'customRanges').items.map(it => [it.name, it.status])).toEqual([
      ['Neu', 'new'], ['SSV NORD', 'conflict'], ['Nur hier', 'onlyLocal'], ['SSV Nord', 'onlyLocal']
    ]);
    const out = apply(empty({ customRanges: ranges }), file, res, selectAll(res));
    expect(out.meta.customRanges.map(r => r.name)).toEqual(['Neu', 'Nur hier', 'SSV Nord']);
  });

  it('nicht angehakt: Liste bleibt, nichts wird gespeichert', () => {
    const file = backup({ customWeapons: [{ id: 'w3', name: 'CZ Shadow 2' }] });
    const res = planBackupRestore(empty({ customWeapons: weapons }), file, { nowIso: NOW });
    expect(apply(empty({ customWeapons: weapons }), file, res, new Set()).meta).toEqual({});
  });

  it('Ballistik: Optiken, Laufdaten, Ballistik-Angaben und Kombinationen überstehen Export und Einspielen', () => {
    const customOptics = sanitizeOpticList([{ name: 'Testoptik 4-16x44', focalPlane: 'sfp', calibrationMag: 12, clickValue: 0.1, reticleId: 'vpa2', zeroStop: true, travelAboveZero: 8 }]);
    const customWeapons = sanitizeWeaponList([{ name: 'Testbüchse', icon: 'precision', calibers: ['.22 lr'], barrels: [{ caliber: '.22 lr', lengthMm: 500, twistIn: 16 }] }]);
    const customAmmo = sanitizeAmmoList([{ manufacturer: 'Testmarke', caliber: '.22 lr', ballistics: { dragModel: 'g1', bc: 0.12, tempCoef: 0.8, geeM: 70 } }]);
    // GEE (Schema 21): Häkchen und Einschieß-Entfernung an der Kombination, GEE laut Hersteller an der Munition
    const customCombos = sanitizeComboList([{ id: 'cmb_1', weaponId: customWeapons[0].id, caliber: '.22 lr', opticId: customOptics[0].id, ammoId: customAmmo[0].id, sightHeightMm: 55, zeroDistanceM: 69, measuredV0: 320, name: 'Test-KK', zeroGee: true, geeCheckM: 50 }]);
    expect(customCombos[0]).toMatchObject({ zeroGee: true, geeCheckM: 50 });
    expect(customAmmo[0].ballistics.geeM).toBe(70);
    const file = backup({ customWeapons, customAmmo, customOptics, customCombos, ballisticsEnabled: true });
    const out = restore(empty(), file);
    expect(out.meta).toEqual({ customWeapons, customAmmo, customOptics, customCombos });
    expect(out.settings).toEqual({ ballisticsEnabled: true });
    // Backup einer älteren App-Version: ohne Feld customOptics/customCombos → Listen bleiben unverändert
    const old = backup({ customWeapons: [{ name: 'Alt', calibers: ['9x19'] }] });
    delete old.customOptics;
    delete old.customCombos;
    const oldPlan = planBackupRestore(empty({ customOptics }), old, { nowIso: NOW });
    expect(cat(oldPlan, 'customOptics')).toBeUndefined();
    expect(restore(empty({ customOptics }), old).meta.customOptics).toBeUndefined();
  });

  it('Eigenes Absehen übersteht Export und Einspielen; der Dialog nennt Unterschiede lesbar; ältere Backups ohne Feld', () => {
    const reticle = { id: 'ret_1', name: 'Muster MR-2', unit: 'mrad', step: 1, down: 10, windRows: [{ drop: 2, dots: [1, 2] }] };
    const customReticles = sanitizeReticleList([reticle]);
    const customOptics = sanitizeOpticList([{ id: 'opt_1', name: 'Testoptik', reticleId: 'ret_1', reticleName: 'Muster MR-2' }]);
    const file = backup({ customReticles, customOptics });
    expect(restore(empty(), file).meta).toEqual({ customReticles, customOptics });
    const mine = { customReticles: sanitizeReticleList([{ ...reticle, down: 8, windRows: [] }]), customOptics: sanitizeOpticList([{ id: 'opt_1', name: 'Testoptik', reticleId: 'vpa2' }]) };
    const plan = planBackupRestore(empty(mine), file, { nowIso: NOW });
    const changes = (key) => cat(plan, key).items[0].changes.map(({ label, from, to }) => [label, from, to]);
    expect(changes('customReticles')).toEqual([['Höhe: unten bis', '8', '10'], ['Windpunkte', '—', '2: 1–2']]);
    expect(changes('customOptics')).toEqual([['Absehen', 'VPA-2 MIL (Vector Optics)', 'Muster MR-2']]);
    const old = backup({});
    delete old.customReticles;
    expect(cat(planBackupRestore(empty({ customReticles }), old, { nowIso: NOW }), 'customReticles')).toBeUndefined();
  });

  it('Wartung der Waffe übersteht Export und Einspielen; der Abgleich-Dialog nennt den Unterschied', () => {
    const mine = {
      id: 'w1', name: 'Testpistole', icon: 'pistol', calibers: ['9×19', '.22 lr'],
      maintenance: [{ id: 'm1', date: '2026-11-05', type: 'cleaning', caliber: '9×19', note: '' }, { id: 'm2', date: '2026-09-02', type: 'part', caliber: '', note: 'Schlagfeder' }],
      shotsBefore: [{ caliber: '9×19', shots: 1200 }], cleanAfterShots: 500, cleanAfterMonths: 6
    };
    const file = backup({ customWeapons: [mine] });
    expect(restore(empty(), file).meta.customWeapons).toEqual([mine]);
    const local = { id: 'w1', name: 'Testpistole', icon: 'pistol', calibers: ['9×19', '.22 lr'] };
    const res = planBackupRestore(empty({ customWeapons: [local] }), file, { nowIso: NOW });
    expect(cat(res, 'customWeapons').items[0].changes.map(c => [c.label, c.from, c.to])).toEqual([
      ['Wartung', '—', '2 Wartungen, zuletzt 05.11.2026'], ['Schuss vor der App', '—', '9×19: 1.200'],
      ['Reinigung nach (Schuss)', '—', '500'], ['Reinigung nach (Monaten)', '—', '6']
    ]);
    // Backup einer älteren App-Version ohne Wartung, nicht angehakt: die Wartung auf dem Gerät bleibt
    const old = planBackupRestore(empty({ customWeapons: [mine] }), backup({ customWeapons: [local] }), { nowIso: NOW });
    expect(cat(old, 'customWeapons').items[0].preselect).toBe(false);
    expect(apply(empty({ customWeapons: [mine] }), backup({ customWeapons: [local] }), old, defaultShareSelection(old.plan)).meta).toEqual({});
  });

  it('Behördenkontakte: neuer/älter nach eigenem updatedAt', () => {
    const entry = (o) => ({ authority: 'BH Linz', date: '2026-05-01', type: 'check', ...o });
    const local = [entry({ id: 'a', subject: 'alt', updatedAt: '2026-01-01T00:00:00Z' }), entry({ id: 'b', subject: 'lokal', updatedAt: '2026-05-01T00:00:00Z' })];
    const file = backup({ authorityLog: [
      entry({ id: 'a', subject: 'neu', updatedAt: '2026-02-01T00:00:00Z' }), entry({ id: 'b', subject: 'älter', updatedAt: '2026-04-01T00:00:00Z' }),
      entry({ id: 'c', date: '2026-11-11', updatedAt: '2026-11-11T00:00:00Z' })
    ] });
    const res = planBackupRestore(empty({ authorityLog: local }), file, { nowIso: NOW });
    const status = Object.fromEntries(cat(res, 'authorityLog').items.map(it => [it.incoming.id, [it.status, it.statusLabel || '', it.preselect]]));
    expect(status).toEqual({ c: ['new', '', undefined], a: ['changed', 'Backup neuer', true], b: ['changed', 'Gerät neuer', false] });
    const out = apply(empty({ authorityLog: local }), file, res, defaultShareSelection(res.plan));
    expect(Object.fromEntries(out.meta.authorityLog.map(e => [e.id, e.subject]))).toEqual({ a: 'neu', b: 'lokal', c: '' });
  });
});

describe('Backup wiederherstellen: Kombinationen (Messpunkte und Abgleich)', () => {
  const point = (id, use = true) => ({ id, date: '2026-12-02', distanceM: 100, upMrad: 2.5, use });
  const base = { id: 'cmb_1', weaponId: 'w_1', caliber: '.22 lr', opticId: 'opt_1', ammoId: 'ammo_1', zeroDistanceM: 50 };
  const local = sanitizeComboList([{ ...base, name: 'Lokal', dope: [point('dp_1'), point('dp_2')], truing: { kind: 'v0', v0: 312.4, at: '2026-12-02', points: 2 } }]);
  const file = backup({
    customCombos: [{ ...base, dope: [point('dp_1'), point('dp_2', false), point('dp_3')],
      truing: { kind: 'v0', v0: 309.8, at: '2026-12-16', points: 2, prev: { kind: 'v0', v0: 312.4, at: '2026-12-02', points: 2 } } }],
    changedAt: { 'combo:cmb_1': '2026-12-16T10:00:00.000Z' }
  });
  const localTimes = { 'combo:cmb_1': '2026-12-02T10:00:00.000Z' };
  const res = planBackupRestore(empty({ customCombos: local }), file, { localTimes, nowIso: NOW });
  const combo = cat(res, 'customCombos').items[0];

  it('zeigt Abgleich, Häkchen und neue Messpunkte als Unterschied', () => {
    expect(combo).toMatchObject({ status: 'changed', statusLabel: 'Backup neuer', preselect: true });
    expect(combo.changes.map(c => c.label)).toEqual(['Name', 'Abgleich', 'Im Abgleich verwendet']);
    expect(combo.changes[1]).toMatchObject({ from: 'V0 312,4 m/s (02.12.2026)', to: 'V0 309,8 m/s (16.12.2026)' });
    expect(combo.changes[2]).toMatchObject({ from: '2 von 2', to: '1 von 2' });
    expect(combo.note).toBe('1 neuer Messpunkt wird immer ergänzt.');
    // zählt als Ergänzung: „Nur Ergänzungen übernehmen“ bleibt ohne Häkchen möglich
    expect(combo.adds).toBe(1);
    expect(res).toMatchObject({ choices: 1, merges: 1 });
  });

  it('nicht angehakt: Name, Abgleich und Häkchen bleiben, der neue Messpunkt kommt trotzdem dazu (E2)', () => {
    const keep = apply(empty({ customCombos: local }), file, res, new Set()).meta.customCombos[0];
    expect(keep.name).toBe('Lokal');
    expect(keep.truing.v0).toBe(312.4);
    expect(keep.dope.map(p => [p.id, p.use])).toEqual([['dp_1', true], ['dp_2', true], ['dp_3', true]]);
  });

  it('angehakt: Stand des Backups samt Abgleich („vorher“) und Häkchen, alle Messpunkte bleiben', () => {
    const take = apply(empty({ customCombos: local }), file, res, defaultShareSelection(res.plan)).meta.customCombos[0];
    expect(take.name).toBe('');
    expect(take.truing).toMatchObject({ v0: 309.8, at: '2026-12-16', prev: { v0: 312.4 } });
    expect(take.dope.map(p => [p.id, p.use])).toEqual([['dp_1', true], ['dp_2', false], ['dp_3', true]]);
  });

  it('Messpunkte und Abgleich (samt „vorher“) überstehen Export und Einspielen in ein leeres Gerät', () => {
    const out = restore(empty(), file).meta.customCombos;
    expect(out).toEqual(sanitizeComboList(file.customCombos));
    expect(out[0].dope).toHaveLength(3);
    expect(out[0].truing.prev).toMatchObject({ kind: 'v0', v0: 312.4 });
    // ältere Backups: Kombination ohne Messpunkte
    expect(sanitizeComboList([{ id: 'cmb_x', weaponId: 'w', opticId: 'o', ammoId: 'a' }])[0]).toMatchObject({ dope: [], truing: null });
  });

  it('nur neue Messpunkte: „Ergänzt“ (nicht wählbar), wird immer übernommen', () => {
    const fileOnlyDope = backup({ customCombos: [{ ...local[0], dope: [...local[0].dope, point('dp_4')] }] });
    const r = planBackupRestore(empty({ customCombos: local }), fileOnlyDope, { nowIso: NOW });
    expect(cat(r, 'customCombos').items[0]).toMatchObject({ status: 'merge', note: '1 neuer Messpunkt wird immer ergänzt.' });
    expect(r).toMatchObject({ choices: 0, merges: 1 });
    expect(apply(empty({ customCombos: local }), fileOnlyDope, r, new Set()).meta.customCombos[0].dope).toHaveLength(3);
  });
});

describe('Backup wiederherstellen: Schützendaten, Einstellungen, MantisX', () => {
  it('Schützendaten: neu, wenn hier leer; sonst Unterschied (ohne Zeiten nicht angehakt)', () => {
    const file = backup({ shooter: { name: 'Max Muster', city: 'Wels' } });
    const fresh = planBackupRestore(empty(), file, { nowIso: NOW });
    expect(cat(fresh, 'shooter').items[0]).toMatchObject({ status: 'new' });
    expect(apply(empty(), file, fresh, defaultShareSelection(fresh.plan)).shooter).toMatchObject({ name: 'Max Muster', city: 'Wels' });
    const res = planBackupRestore(empty({ shooter: { name: 'Max Muster', city: 'Linz' } }), file, { nowIso: NOW });
    const it2 = cat(res, 'shooter').items[0];
    expect(it2).toMatchObject({ status: 'changed', statusLabel: 'Unterschied', preselect: false });
    expect(it2.changes).toEqual([{ field: 'city', label: 'Ort', from: 'Linz', to: 'Wels' }]);
  });

  it('Einstellungen: hier nicht gesetzt → neu (außer Standard); gesetzt und anders → Zeitvergleich', () => {
    const file = backup({ mantisEnabled: true, ballisticsEnabled: false, recordOptions: { period: 'year' }, afterSaveOffer: false });
    const res = planBackupRestore(empty({ settings: { mantisEnabled: null, ballisticsEnabled: null, recordOptions: { period: '12m' } } }), file, {
      localTimes: { 'setting:recordOptions': '2026-12-18T00:00:00.000Z' }, nowIso: NOW
    });
    // ballisticsEnabled false = Standard → nichts; afterSaveOffer (entfernt) wird übergangen
    expect(cat(res, 'settings').items.map(it => [it.name, it.status, it.statusLabel || ''])).toEqual([
      ['MantisX', 'new', ''], ['Optionen des Trainingsnachweises', 'changed', 'Unterschied']
    ]);
    expect(cat(res, 'settings').items[1].changes).toContainEqual({ field: 'period', label: 'Zeitraum', from: '12m', to: 'year' });
    expect(apply(empty(), file, res, defaultShareSelection(res.plan)).settings).toEqual({ mantisEnabled: true });
    // hier schon gesetzt (auch auf den Standard) und gleich: nur „gleich“
    const same = planBackupRestore(empty({ settings: { mantisEnabled: true } }), backup({ mantisEnabled: true }), { nowIso: NOW });
    expect(cat(same, 'settings').items[0].status).toBe('same');
    // ältere Backups ohne Einstellungen
    expect(cat(planBackupRestore(empty(), { sessions: [] }, { nowIso: NOW }), 'settings')).toBeUndefined();
  });

  it('Startseite (homeOptions): Änderungen je Block, Übernahme; fehlt in älteren Backups', () => {
    const file = backup({ homeOptions: { appointments: 1, entries: 5, trends: 0 } });
    const fresh = planBackupRestore(empty({ settings: { homeOptions: null } }), file, { nowIso: NOW });
    expect(cat(fresh, 'settings').items[0]).toMatchObject({ name: 'Startseite', status: 'new', changes: [
      { field: 'appointments', label: 'Termine', from: 'nicht gesetzt', to: '1' },
      { field: 'entries', label: 'Tagebuch', from: 'nicht gesetzt', to: '5' }, { field: 'trends', label: 'Analyse', from: 'nicht gesetzt', to: 'aus' }
    ] });
    expect(apply(empty(), file, fresh, defaultShareSelection(fresh.plan)).settings).toEqual({ homeOptions: { appointments: 1, entries: 5, trends: 0 } });
    const res = planBackupRestore(empty({ settings: { homeOptions: { appointments: 1, entries: 5, trends: 3 } } }), file, { nowIso: NOW });
    expect(cat(res, 'settings').items[0].changes).toEqual([{ field: 'trends', label: 'Analyse', from: '3', to: 'aus' }]);
    // vor #297 gespeichert (ohne Termine): gleich, wenn sonst nichts abweicht – in beide Richtungen
    const older = { entries: 5, trends: 0 };
    const newer = { appointments: 3, ...older };
    [[older, newer], [newer, older], [older, older]].forEach(([mine, theirs]) => expect(
      cat(planBackupRestore(empty({ settings: { homeOptions: mine } }), backup({ homeOptions: theirs }), { nowIso: NOW }), 'settings').items[0].status).toBe('same'));
    // Standardwerte: nichts zu übernehmen
    expect(cat(planBackupRestore(empty({ settings: { homeOptions: null } }), backup({ homeOptions: { entries: 3, trends: 3 } }), { nowIso: NOW }), 'settings')).toBeUndefined();
  });

  it('Analyse (analysisOptions): Wertung der Innenzone als Text, Übernahme; Standard: nichts zu übernehmen', () => {
    const file = backup({ analysisOptions: { innerZone: 'plus' } });
    const fresh = planBackupRestore(empty({ settings: { analysisOptions: null } }), file, { nowIso: NOW });
    expect(cat(fresh, 'settings').items[0]).toMatchObject({ name: 'Analyse', status: 'new', changes: [
      { field: 'innerZone', label: 'Wertung der Innenzone', from: 'nicht gesetzt', to: 'Alles gemeinsam, Innenzone als eigene Zahl' }
    ] });
    expect(apply(empty(), file, fresh, defaultShareSelection(fresh.plan)).settings).toEqual({ analysisOptions: { innerZone: 'plus' } });
    const res = planBackupRestore(empty({ settings: { analysisOptions: { innerZone: 'x' } } }), file, { nowIso: NOW });
    expect(cat(res, 'settings').items[0].changes).toEqual([
      { field: 'innerZone', label: 'Wertung der Innenzone', from: 'Alles gemeinsam, Innenzone als X', to: 'Alles gemeinsam, Innenzone als eigene Zahl' }
    ]);
    expect(cat(planBackupRestore(empty({ settings: { analysisOptions: null } }), backup({ analysisOptions: { innerZone: 'plot' } }), { nowIso: NOW }), 'settings')).toBeUndefined();
  });

  it('Kürzel (shortCodes): Änderungen je Art, Übernahme als Ganzes', () => {
    const codes = (weapon, range = {}) => ({ weapon, caliber: {}, range, profile: {}, ammo: {} });
    const file = backup({ shortCodes: codes({ w1: 'CS2', w2: 'G17' }, { r1: 'FSV' }) });
    const current = empty({ settings: { shortCodes: codes({ w1: 'CS2' }, { r1: 'FSV' }) } });
    const res = planBackupRestore(current, file, { nowIso: NOW });
    expect(cat(res, 'settings').items[0]).toMatchObject({ name: 'Kürzel', changes: [{ field: 'weapon', label: 'Kürzel Waffen', from: 'CS2', to: 'CS2, G17' }] });
    const fresh = planBackupRestore(empty({ settings: { shortCodes: null } }), file, { nowIso: NOW });
    expect(apply(empty(), file, fresh, defaultShareSelection(fresh.plan)).settings.shortCodes.weapon).toEqual({ w1: 'CS2', w2: 'G17' });
  });

  it('MantisX-Löschliste: Info-Zeile, wird immer vereinigt (nichts geht verloren)', () => {
    const file = backup({ mantisDeletedIds: ['200', '300', 'x'] });
    const current = empty({ mantisDeletedIds: ['100', '300'] });
    const res = planBackupRestore(current, file, { nowIso: NOW });
    expect(cat(res, 'info').items[0]).toMatchObject({ status: 'merge', sub: '+1 ID' });
    expect(res).toMatchObject({ choices: 0, merges: 1, mantisAdded: 1 });
    expect(apply(current, file, res, new Set()).mantisDeletedIds).toEqual(['100', '200', '300']);
    expect(apply(current, backup({ mantisDeletedIds: ['100'] }), planBackupRestore(current, backup({ mantisDeletedIds: ['100'] })), new Set()).mantisDeletedIds).toBeUndefined();
  });

  it('Kurzfassung über alle Bereiche', () => {
    const file = backup({ sessions: [stored('a', '2026-11-01T00:00:00.000Z')], customWeapons: [{ id: 'w9', name: 'Neu' }] });
    const res = planBackupRestore(empty({ sessions: [stored('b', '2026-11-01T00:00:00.000Z')] }), file, { nowIso: NOW });
    expect(describePlanCounts(res.plan)).toBe('2 neu · 1 nur auf diesem Gerät');
    expect(describePlanCounts([])).toBe('');
  });
});

describe('Änderungszeiten (Backup-Format 2)', () => {
  const journal = { entries: {
    'weapon:w1': { u: '2026-12-01T00:00:00.000Z', h: 'x', r: 1 },
    'setting:mantisEnabled': { u: '2026-12-02T00:00:00.000Z', h: 'x', r: 2 },
    'shooter:me': { u: '2026-12-03T00:00:00.000Z', h: 'x', r: 3 },
    'session:s1': { u: '2026-12-04T00:00:00.000Z', h: 'x', r: 4 },
    'authority:a1': { u: '2026-12-04T00:00:00.000Z', h: 'x', r: 5 },
    'mantis:deleted': { u: '2026-12-04T00:00:00.000Z', h: 'x', r: 6 },
    'ammo:gone': { u: '2026-12-05T00:00:00.000Z', h: '', r: 7, d: '2026-12-05T00:00:00.000Z' }
  } };

  it('backupChangedAt: nur Arten ohne eigene Zeit, ohne Grabsteine', () => {
    expect(backupChangedAt(journal)).toEqual({
      'setting:mantisEnabled': '2026-12-02T00:00:00.000Z', 'shooter:me': '2026-12-03T00:00:00.000Z', 'weapon:w1': '2026-12-01T00:00:00.000Z'
    });
    expect(backupChangedAt(null)).toEqual({});
    expect(backup({ changedAt: backupChangedAt(journal) }).changedAt['weapon:w1']).toBe('2026-12-01T00:00:00.000Z');
  });

  it('journalTimes / backupTimes: nur gültige Zeiten', () => {
    expect(journalTimes(journal)['ammo:gone']).toBeUndefined();
    expect(journalTimes(journal)['session:s1']).toBe('2026-12-04T00:00:00.000Z');
    expect(backupTimes({ changedAt: { 'weapon:w1': '2026-12-01T00:00:00.000Z', 'kaputt': 'x', 'ammo:a': 'kein Datum' } })).toEqual({ 'weapon:w1': '2026-12-01T00:00:00.000Z' });
    expect(backupTimes({})).toEqual({});
  });
});

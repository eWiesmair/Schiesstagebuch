import { describe, expect, it } from 'vitest';
import { sanitizeRangeList } from '../src/js/core/ranges.js';
import { sanitizeClubList } from '../src/js/core/people.js';
import {
  buildShareObject, CLUB_PRIVATE_FIELDS, describeSharedImport, hasSharedChanges, isShareFile, mergeSharedList, planSharedImport
} from '../src/js/core/share.js';

const data = {
  customRanges: [{ id: 'r1', name: 'Stand Nord', city: 'Linz', distances: ['25m'] }],
  customAmmo: [{ id: 'a1', manufacturer: 'S&B', caliber: '9×19', bulletWeight: '124', bulletType: 'FMJ' }],
  scoringProfiles: [{ id: 'sp_rings', name: 'Ringwertung', mode: 'rings' }],
  clubs: [{ id: 'c1', name: 'SV Linz', memberNo: '0815', memberSince: '2019', licenseNo: 'L-1', city: 'Linz' }],
  customWeapons: [{ id: 'w1', name: 'Glock 17' }],
  shooter: { name: 'Max Muster' },
  authorityLog: [{ id: 'x' }],
  sessions: [{ id: 's1' }]
};

describe('Stammdaten-Datei erstellen', () => {
  it('enthält nur die gewählten Kategorien, keine Trainings oder persönlichen Daten', () => {
    const obj = buildShareObject(data, ['ranges', 'ammo'], { version: '1.2' }, new Date('2026-12-08T10:00:00Z'));
    expect(obj).toMatchObject({ app: 'SchiessTagebuch', kind: 'stammdaten', appVersion: '1.2', exportedAt: '2026-12-08T10:00:00.000Z' });
    expect(obj.customRanges.map(r => r.name)).toEqual(['Stand Nord']);
    expect(obj.customAmmo.map(a => a.name)).toEqual(['S&B 9×19 124gr FMJ']);
    ['scoringProfiles', 'clubs', 'customWeapons', 'shooterProfile', 'authorityLog', 'sessions'].forEach(k => expect(obj).not.toHaveProperty(k));
    expect(isShareFile(obj)).toBe(true);
  });

  it('entfernt Mitglieds- und Lizenznummer der Vereine', () => {
    const [club] = buildShareObject(data, ['clubs']).clubs;
    CLUB_PRIVATE_FIELDS.forEach(f => expect(club[f]).toBe(''));
    expect(club.city).toBe('Linz');
  });

  it('erkennt vollständige Backups nicht als Stammdaten-Datei', () => {
    expect(isShareFile({ kind: 'stammdaten', sessions: [] })).toBe(false);
    expect(isShareFile({ sessions: [] })).toBe(false);
    expect(isShareFile([])).toBe(false);
    expect(isShareFile(null)).toBe(false);
  });
});

describe('Geteilte Stammdaten zusammenführen', () => {
  const local = sanitizeRangeList([
    { id: 'r1', name: 'Stand Nord', city: 'Linz' },
    { id: 'r_own', name: 'Stand Süd', city: 'Graz' },
    { id: 'r_other', name: 'Mein Keller' }
  ]);

  it('ergänzt neue, aktualisiert vorhandene (ID oder Name) und behält die eigene ID', () => {
    const res = mergeSharedList(local, [
      { id: 'r1', name: 'Stand Nord (neu)', city: 'Linz' }, // gleiche ID, umbenannt
      { id: 'r_maint', name: 'stand süd', city: 'Graz', phone: '123' }, // gleicher Name, andere ID
      { id: 'r_new', name: 'Stand West' }
    ], sanitizeRangeList);
    expect(res).toMatchObject({ added: 1, updated: 2, unchanged: 0, conflicts: 0 });
    const byId = Object.fromEntries(res.list.map(r => [r.id, r]));
    expect(byId.r1.name).toBe('Stand Nord (neu)');
    expect(byId.r_own).toMatchObject({ name: 'stand süd', phone: '123' });
    expect(byId.r_new.name).toBe('Stand West');
    expect(byId.r_other.name).toBe('Mein Keller'); // nicht in der Datei: bleibt
    expect(res.list).toHaveLength(4);
  });

  it('zählt gleiche Stände als unverändert', () => {
    const res = mergeSharedList(local, [{ id: 'r1', name: 'Stand Nord', city: 'Linz' }], sanitizeRangeList);
    expect(res).toMatchObject({ added: 0, updated: 0, unchanged: 1 });
  });

  it('überspringt eine Umbenennung auf einen schon vergebenen Namen', () => {
    const res = mergeSharedList(local, [{ id: 'r1', name: 'Mein Keller' }], sanitizeRangeList);
    expect(res).toMatchObject({ updated: 0, conflicts: 1 });
    expect(res.list.find(r => r.id === 'r1').name).toBe('Stand Nord');
  });

  it('behält eigene Mitglieds- und Lizenznummer beim Aktualisieren eines Vereins', () => {
    const clubs = sanitizeClubList([{ id: 'c_me', name: 'SV Linz', memberNo: '42', licenseNo: 'L-9', city: 'Linz' }]);
    const res = mergeSharedList(clubs, [{ id: 'c1', name: 'SV Linz', memberNo: '', licenseNo: '', city: 'Linz-Urfahr' }], sanitizeClubList, CLUB_PRIVATE_FIELDS);
    expect(res.updated).toBe(1);
    expect(res.list[0]).toMatchObject({ id: 'c_me', memberNo: '42', licenseNo: 'L-9', city: 'Linz-Urfahr' });
  });
});

describe('Import planen', () => {
  it('plant nur enthaltene Kategorien und beschreibt das Ergebnis', () => {
    const file = buildShareObject(data, ['ranges', 'ammo']);
    const plan = planSharedImport({ customRanges: [], customAmmo: data.customAmmo, clubs: [{ id: 'c', name: 'X' }] }, file);
    expect(plan.map(p => p.id)).toEqual(['ranges', 'ammo']);
    expect(hasSharedChanges(plan)).toBe(true);
    expect(describeSharedImport(plan)).toBe('Schießstände: 1 neu • Munition: 1 unverändert');
  });

  it('meldet keine Änderungen, wenn alles aktuell ist', () => {
    const file = buildShareObject(data, ['ranges']);
    const plan = planSharedImport({ customRanges: sanitizeRangeList(data.customRanges) }, file);
    expect(hasSharedChanges(plan)).toBe(false);
    expect(describeSharedImport([])).toBe('keine Stammdaten');
  });
});

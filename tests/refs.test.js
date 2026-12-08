import { describe, expect, it } from 'vitest';
import { findAmmoForState, sanitizeAmmoList } from '../src/js/core/ammo.js';
import { mergeMasterList, normalizeImportedSession } from '../src/js/core/backup.js';
import { applyWeaponToState, findWeaponForState, getActiveCaliber, sanitizeWeaponList } from '../src/js/core/masterdata.js';
import { cloneSessionToEditor } from '../src/js/core/model.js';
import { findRangeForState, sanitizeRangeList } from '../src/js/core/ranges.js';
import { countSessionsUsing, linkAllSessions, linkSessionRefs, resolveSessionRefs } from '../src/js/core/refs.js';

const weapons = sanitizeWeaponList([
  { id: 'w1', name: 'Glock 17', icon: 'pistol', calibers: ['9×19'] },
  { id: 'w2', name: 'Tikka T3x', icon: 'precision', calibers: ['.308'] }
]);
const ammo = sanitizeAmmoList([{ id: 'a1', manufacturer: 'S&B', caliber: '9×19', bulletWeight: '124', bulletType: 'FMJ' }]);
const ranges = sanitizeRangeList([{ id: 'r1', name: 'SSV Nord', city: 'Linz' }]);
const master = { weapons, ammo, ranges };

describe('Stammdaten-Zuordnung einer Aktivität', () => {
  it('findet Datensätze über die ID, auch wenn der Name abweicht', () => {
    const s = { weaponId: 'w2', weaponName: 'Glock 17', ammoId: 'a1', ammo: 'alt', rangeId: 'r1', location: 'alt' };
    expect(findWeaponForState(weapons, s).id).toBe('w2');
    expect(findAmmoForState(ammo, s).id).toBe('a1');
    expect(findRangeForState(ranges, s).id).toBe('r1');
  });

  it('fällt ohne (gültige) ID auf den Namen zurück', () => {
    const s = { weaponId: 'gelöscht', weaponName: 'glock 17', ammo: 'S&B 9×19 124gr FMJ', location: 'ssv nord' };
    expect(findWeaponForState(weapons, s).id).toBe('w1');
    expect(findAmmoForState(ammo, s).id).toBe('a1');
    expect(findRangeForState(ranges, s).id).toBe('r1');
    expect(findWeaponForState(weapons, { weaponName: 'Unbekannt' })).toBeNull();
  });

  it('Kaliber folgt der über die ID gefundenen Waffe', () => {
    expect(getActiveCaliber(weapons, { weaponId: 'w2', weaponName: 'Alter Name' })).toBe('.308');
  });

  it('applyWeaponToState setzt die ID mit', () => {
    const st = cloneSessionToEditor({});
    applyWeaponToState(st, weapons[0]);
    expect(st).toMatchObject({ weaponId: 'w1', weaponName: 'Glock 17' });
    applyWeaponToState(st, null);
    expect(st).toMatchObject({ weaponId: '', weaponName: '' });
  });
});

describe('Verknüpfen und Namen nachführen', () => {
  it('ergänzt bei älteren Einträgen die IDs anhand der Namen (Migration)', () => {
    const s = { weaponName: 'Glock 17', weaponIcon: 'pistol', ammo: 'S&B 9×19 124gr FMJ', location: 'SSV Nord' };
    expect(linkSessionRefs(s, master)).toBe(true);
    expect(s).toMatchObject({ weaponId: 'w1', ammoId: 'a1', rangeId: 'r1' });
    expect(linkSessionRefs(s, master)).toBe(false); // danach unverändert
  });

  it('übernimmt umbenannte Stammdaten (Name, Waffenart) in die Aktivität', () => {
    const s = { weaponId: 'w1', weaponName: 'Glock', weaponIcon: 'ar', ammoId: 'a1', ammo: 'S&B 9mm', rangeId: 'r1', location: 'Nord' };
    expect(resolveSessionRefs(s, master)).toEqual({
      weaponName: 'Glock 17', weaponIcon: 'pistol', ammo: 'S&B 9×19 124gr FMJ', location: 'SSV Nord'
    });
  });

  it('behält Angaben gelöschter Datensätze und leert IDs ohne Angabe', () => {
    const deleted = { weaponId: 'w9', weaponName: 'Verkauft', ammoId: 'a9', ammo: 'Alt', rangeId: 'r9', location: 'Geschlossen' };
    expect(resolveSessionRefs(deleted, master)).toEqual({});
    const empty = { weaponId: 'w9', weaponName: '', ammoId: 'a9', ammo: '', rangeId: 'r9', location: '' };
    expect(resolveSessionRefs(empty, master)).toEqual({ weaponId: '', ammoId: '', rangeId: '' });
  });

  it('liefert nur die geänderten Einträge und zählt die Verwendung', () => {
    const list = [
      { id: 's1', weaponId: 'w1', weaponName: 'Glock 17', weaponIcon: 'pistol' },
      { id: 's2', weaponId: 'w1', weaponName: 'Glock', weaponIcon: 'pistol' },
      { id: 's3', weaponName: 'Tikka T3x', weaponIcon: 'precision' }
    ];
    expect(linkAllSessions(list, master).map(s => s.id)).toEqual(['s2', 's3']);
    expect(countSessionsUsing(list, 'weaponId', 'w1')).toBe(2);
    expect(countSessionsUsing(list, 'weaponId', 'w2')).toBe(1);
    expect(countSessionsUsing(list, 'weaponId', '')).toBe(0);
  });

  it('gespeicherte und importierte Einträge behalten die IDs', () => {
    const s = normalizeImportedSession({ id: 'x', date: '2026-01-02', weaponId: 'w1', ammoId: 'a1', rangeId: 'r1' });
    expect(s).toMatchObject({ weaponId: 'w1', ammoId: 'a1', rangeId: 'r1' });
    expect(cloneSessionToEditor({})).toMatchObject({ weaponId: '', ammoId: '', rangeId: '' });
  });
});

describe('Stammdaten-Import', () => {
  it('gleiche ID: vorhandener Datensatz bleibt (auch nach Umbenennung), kein Duplikat', () => {
    const incoming = [{ id: 'w1', name: 'Glock (alt)', icon: 'pistol' }, { id: 'w3', name: 'CZ Shadow 2', icon: 'pistol' }];
    const merged = mergeMasterList(weapons, incoming, sanitizeWeaponList);
    expect(merged.map(w => `${w.id}:${w.name}`)).toEqual(['w3:CZ Shadow 2', 'w1:Glock 17', 'w2:Tikka T3x']);
  });

  it('gleicher Name mit anderer ID wird nicht doppelt angelegt', () => {
    const merged = mergeMasterList(ranges, [{ id: 'r7', name: 'SSV NORD' }, { name: 'Neu' }], sanitizeRangeList);
    expect(merged.map(r => r.name)).toEqual(['Neu', 'SSV Nord']);
    expect(mergeMasterList(ammo, [{ id: 'a1', manufacturer: 'Anders', caliber: '9×19' }], sanitizeAmmoList)).toHaveLength(1);
  });
});

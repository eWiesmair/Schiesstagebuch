import { describe, expect, it } from 'vitest';
import { applyWeaponToState, findWeaponByName, getActiveCaliber, getAmmoForWeapon, groupWeaponsByType, sanitizeCalibers, sanitizeWeapon, sanitizeWeaponList } from '../src/js/core/weapons.js';
import { sanitizeAmmoList, sortAmmo } from '../src/js/core/ammo.js';
import { cloneSessionToEditor, createNewEditorState, getWeaponLabel } from '../src/js/core/model.js';

describe('Waffen-Stammdaten', () => {
  it('ergänzt ID, Art und Kaliber und verwirft leere Namen', () => {
    const w = sanitizeWeapon({ name: '  Glock 17  ', icon: 'evil' });
    expect(w).toMatchObject({ name: 'Glock 17', icon: 'pistol', calibers: [] });
    expect(w.id).toMatch(/^w_/);
    expect(sanitizeWeapon({ name: ' ' })).toBeNull();
  });

  it('übernimmt alte Einträge ({ name, icon }) ohne Doppelte und sortiert', () => {
    const list = sanitizeWeaponList([{ name: 'Steyr RMS', icon: 'precision' }, { name: 'AR15', icon: 'ar' }, { name: 'ar15' }]);
    expect(list.map(w => w.name)).toEqual(['AR15', 'Steyr RMS']);
    expect(new Set(list.map(w => w.id)).size).toBe(2);
  });

  it('findet Waffe und Kaliber (gewählt, sonst einziges der Waffe, sonst aus dem Namen)', () => {
    const list = [
      sanitizeWeapon({ name: 'Ruger', caliber: '.22lr' }), sanitizeWeapon({ name: 'CZ Shadow 2', calibers: ['9×19', '.22lr'] })
    ];
    expect(findWeaponByName(list, 'ruger').name).toBe('Ruger');
    expect(getActiveCaliber(list, { weaponName: 'Ruger' })).toBe('.22lr');
    expect(getActiveCaliber(list, { weaponName: 'CZ Shadow 2' })).toBe('');
    expect(getActiveCaliber(list, { weaponName: 'CZ Shadow 2', weaponCaliber: '.22lr' })).toBe('.22lr');
    expect(getActiveCaliber(list, { weaponName: 'Alt - 9×19' })).toBe('9×19');
  });

  it('übernimmt das alte Einzelfeld und mehrere Kaliber ohne Doppelte', () => {
    expect(sanitizeWeapon({ name: 'Alt', caliber: '9×19' }).calibers).toEqual(['9×19']);
    expect(sanitizeCalibers(['9×19', ' 9mm ', '.22lr', '', '.22 LR'])).toEqual(['9×19', '.22lr']);
    expect(sanitizeCalibers(null)).toEqual([]);
  });

  it('setzt beim Waffenwechsel ein passendes Kaliber', () => {
    const cz = sanitizeWeapon({ name: 'CZ Shadow 2', calibers: ['9×19', '.22lr'] });
    const st = createNewEditorState();
    applyWeaponToState(st, cz);
    expect(st.weaponCaliber).toBe('9×19');
    st.weaponCaliber = '.22lr';
    applyWeaponToState(st, cz);
    expect(st.weaponCaliber).toBe('.22lr');
    applyWeaponToState(st, sanitizeWeapon({ name: 'Glock', caliber: '9mm' }));
    expect(st.weaponCaliber).toBe('9mm');
    applyWeaponToState(st, null);
    expect(st.weaponCaliber).toBe('');
  });

  it('zeigt die Waffe mit Kaliber an', () => {
    expect(getWeaponLabel({ weaponName: 'CZ Shadow 2', weaponCaliber: '.22lr' })).toBe('CZ Shadow 2 · .22lr');
    expect(getWeaponLabel({ weaponName: 'Glock' })).toBe('Glock');
    expect(getWeaponLabel({})).toBe('');
    expect(cloneSessionToEditor({ weaponCaliber: '9×19' }).weaponCaliber).toBe('9×19');
  });

  it('gruppiert Waffen nach Waffenart (Pistole, AR, Präzision)', () => {
    const list = sanitizeWeaponList([
      { name: 'Steyr RMS', icon: 'precision' }, { name: 'Glock 17', icon: 'pistol' },
      { name: 'AR15', icon: 'ar' }, { name: 'CZ Shadow 2', icon: 'pistol' }
    ]);
    const groups = groupWeaponsByType(list);
    expect(groups.map(g => g.label)).toEqual(['Pistole', 'AR-Gewehr', 'Präzisionsgewehr']);
    expect(groups[0].items.map(w => w.name)).toEqual(['CZ Shadow 2', 'Glock 17']);
    expect(groupWeaponsByType(sanitizeWeaponList([{ name: 'RMS', icon: 'precision' }])).map(g => g.type)).toEqual(['precision']);
    expect(groupWeaponsByType([])).toEqual([]);
  });

  it('bestimmt das Waffen-Icon des Eintrags', () => {
    const st = createNewEditorState();
    applyWeaponToState(st, sanitizeWeapon({ name: 'RMS', icon: 'precision' }));
    expect(st).toMatchObject({ weaponName: 'RMS', weaponIcon: 'precision' });
    applyWeaponToState(st, null);
    expect(st.weaponName).toBe('');
  });
});

describe('Munition zur Waffe', () => {
  const weapons = sanitizeWeaponList([
    { name: 'Glock 17', caliber: '9mm Luger' }, { name: 'Ruger', caliber: '.22 LR' }, { name: 'Unbekannt' }
  ]);
  const ammo = sanitizeAmmoList([
    { manufacturer: 'S&B', caliber: '9×19', bulletWeight: 124, bulletType: 'FMJ' },
    { manufacturer: 'Geco', caliber: '9x19', bulletWeight: 115 },
    { manufacturer: 'CCI', caliber: '.22lr', bulletType: 'SV' },
    { manufacturer: 'PPU', caliber: '.308 Win' }
  ]);

  it('zeigt nur Munition mit dem Kaliber der Waffe', () => {
    const r = getAmmoForWeapon(ammo, weapons, { weaponName: 'Glock 17' });
    expect(r).toMatchObject({ weaponCaliber: '9mm Luger', filtered: true });
    expect(r.list.map(a => a.manufacturer)).toEqual(['Geco', 'S&B']);
    expect(getAmmoForWeapon(ammo, weapons, { weaponName: 'Ruger' }).list.map(a => a.manufacturer)).toEqual(['CCI']);
  });

  it('filtert bei mehreren Kalibern nach dem gewählten', () => {
    const list = sanitizeWeaponList([{ name: 'CZ Shadow 2', calibers: ['9×19', '.22lr'] }]);
    expect(getAmmoForWeapon(ammo, list, { weaponName: 'CZ Shadow 2', weaponCaliber: '.22lr' }).list.map(a => a.manufacturer)).toEqual(['CCI']);
    expect(getAmmoForWeapon(ammo, list, { weaponName: 'CZ Shadow 2', weaponCaliber: '9×19' }).list).toHaveLength(2);
  });

  it('liefert eine leere Liste, wenn keine Munition passt', () => {
    const r = getAmmoForWeapon(ammo, weapons, { weaponName: 'Steyr - 6,5 Creedmoor' });
    expect(r).toMatchObject({ filtered: true, list: [] });
  });

  it('zeigt ohne Waffe oder ohne bekanntes Kaliber alle Munition', () => {
    expect(getAmmoForWeapon(ammo, weapons, { weaponName: '' })).toMatchObject({ filtered: false });
    expect(getAmmoForWeapon(ammo, weapons, { weaponName: '' }).list).toHaveLength(4);
    expect(getAmmoForWeapon(ammo, weapons, { weaponName: 'Unbekannt' }).list).toHaveLength(4);
  });
});

describe('Alphanumerische Sortierung', () => {
  it('Waffen innerhalb der Waffenart, Munition innerhalb des Kalibers', () => {
    const groups = groupWeaponsByType([
      { id: 'a', name: 'P10', icon: 'pistol' }, { id: 'b', name: 'p2', icon: 'pistol' }, { id: 'c', name: 'AR 15', icon: 'ar' }, { id: 'd', name: 'Glock 17', icon: 'pistol' }
    ]);
    expect(groups.map(g => g.items.map(w => w.name))).toEqual([['Glock 17', 'p2', 'P10'], ['AR 15']]);
    expect(sanitizeWeaponList([{ name: 'P10' }, { name: 'P9' }]).map(w => w.name)).toEqual(['P9', 'P10']);
    const ammo = sortAmmo([
      { name: 'Serie 10', caliber: '9×19' }, { name: 'serie 2', caliber: '9×19' }, { name: 'B', caliber: '.22lr' }, { name: 'A', caliber: '.22lr' }
    ]);
    expect(ammo.map(a => a.name)).toEqual(['A', 'B', 'serie 2', 'Serie 10']);
  });
});

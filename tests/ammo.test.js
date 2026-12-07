import { describe, expect, it } from 'vitest';
import {
  buildAmmoLabel, extractCaliberFromWeaponName, formatBulletWeight,
  normalizeBulletWeight, normalizeCaliber, sanitizeAmmoList, sanitizeAmmoRecord
} from '../src/js/core/ammo.js';

describe('normalizeCaliber', () => {
  it.each([
    ['9×19', '9x19'], ['9x19', '9x19'], ['9mm Luger', '9x19'], ['9 mm Para', '9x19'],
    ['.22lr', '22lr'], ['.22 LR', '22lr'], ['.22 l.f.B.', '22lr'],
    ['.223 Rem.', '223'], ['.308 Win', '308'], ['Kal. .45 ACP', '45acp'], ['', '']
  ])('%s -> %s', (input, expected) => {
    expect(normalizeCaliber(input)).toBe(expected);
  });

  it('hält 5,56×45 und .223 auseinander', () => {
    expect(normalizeCaliber('5,56×45')).not.toBe(normalizeCaliber('.223'));
  });
});

describe('extractCaliberFromWeaponName', () => {
  it.each([
    ['CZ SHADOW 2 - 9×19', '9×19'],
    ['Steyr Arms RMS - .308', '.308'],
    ['Walther Q5 9mm', '9mm'],
    ['Ruger 10/22 .22 lr', '.22 lr'],
    ['Glock 17', ''],
    ['', '']
  ])('%s -> %s', (name, expected) => {
    expect(extractCaliberFromWeaponName(name)).toBe(expected);
  });
});

describe('Geschossgewicht', () => {
  it('normalisiert gültige Angaben', () => {
    expect(normalizeBulletWeight('124gr')).toBe('124');
    expect(normalizeBulletWeight('147,5 grain')).toBe('147.5');
    expect(normalizeBulletWeight(40)).toBe('40');
    expect(normalizeBulletWeight('')).toBe('');
  });

  it('lehnt ungültige Angaben ab', () => {
    expect(normalizeBulletWeight('abc')).toBeNull();
    expect(normalizeBulletWeight('0')).toBeNull();
    expect(normalizeBulletWeight('5000')).toBeNull();
  });

  it('formatiert mit deutschem Komma', () => {
    expect(formatBulletWeight('147.5')).toBe('147,5gr');
    expect(formatBulletWeight('')).toBe('');
  });
});

describe('Munitions-Datensätze', () => {
  it('baut die Bezeichnung aus den Feldern', () => {
    expect(buildAmmoLabel({ manufacturer: 'S&B', caliber: '9×19', bulletWeight: '124', bulletType: 'FMJ' }))
      .toBe('S&B 9×19 124gr FMJ');
  });

  it('bereinigt Datensätze und verwirft leere', () => {
    const rec = sanitizeAmmoRecord({ id: 'a1', manufacturer: '  Geco  ', caliber: '9×19', bulletWeight: 'x' });
    expect(rec).toMatchObject({ id: 'a1', manufacturer: 'Geco', bulletWeight: '', name: 'Geco 9×19' });
    expect(sanitizeAmmoRecord({})).toBeNull();
    expect(sanitizeAmmoRecord(null)).toBeNull();
  });

  it('entfernt Duplikate nach Name und vergibt doppelte IDs neu', () => {
    const list = sanitizeAmmoList([
      { id: 'a', manufacturer: 'Geco', caliber: '9×19' },
      { id: 'b', manufacturer: 'geco', caliber: '9×19' },
      { id: 'a', manufacturer: 'S&B', caliber: '9×19' },
    ]);
    expect(list.map(r => r.name)).toEqual(['Geco 9×19', 'S&B 9×19']);
    expect(list[1].id).not.toBe('a');
    expect(sanitizeAmmoList('kein Array')).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  buildAmmoLabel, describeAmmoDetails, extractCaliberFromWeaponName, formatBulletWeight, formatBulletWeightGrams,
  formatVelocity, normalizeBulletWeight, normalizeCaliber, normalizePackSize, normalizeVelocity,
  normalizeVelocityClass, normalizeVelocityUnit, sanitizeAmmoList, sanitizeAmmoRecord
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

describe('Geschwindigkeit, Packung und weitere Angaben', () => {
  it.each([
    ['high', 'high'], ['HV', 'high'], ['High Velocity', 'high'], ['sv', 'standard'], ['Standard', 'standard'],
    ['Standard Velocity', 'standard'], ['Subsonic', 'subsonic'], ['sub', 'subsonic'], ['hyper', 'hyper'], ['', ''], ['egal', '']
  ])('Klasse %s -> %s', (input, expected) => {
    expect(normalizeVelocityClass(input)).toBe(expected);
  });

  it('normalisiert V0 samt Tausendertrennung und Einheit', () => {
    expect(normalizeVelocity('1240 fps')).toBe('1240');
    expect(normalizeVelocity('1,130')).toBe('1130');
    expect(normalizeVelocity('1.130 FPS')).toBe('1130');
    expect(normalizeVelocity('378,4 m/s')).toBe('378');
    expect(normalizeVelocity(2900)).toBe('2900');
    expect(normalizeVelocity('')).toBe('');
    expect(normalizeVelocity('schnell')).toBeNull();
    expect(normalizeVelocity('9000')).toBeNull();
    expect(normalizeVelocityUnit('', '378 m/s')).toBe('m/s');
    expect(normalizeVelocityUnit('m/s')).toBe('m/s');
    expect(normalizeVelocityUnit(undefined)).toBe('fps');
  });

  it('rechnet in m/s bzw. fps und Gramm um', () => {
    expect(formatVelocity('1240', 'fps')).toBe('1240 fps (378 m/s)');
    expect(formatVelocity('330', 'm/s')).toBe('330 m/s (1083 fps)');
    expect(formatVelocity('', 'fps')).toBe('');
    expect(formatBulletWeightGrams('40')).toBe('2,59 g');
    expect(formatBulletWeightGrams('124')).toBe('8,04 g');
    expect(formatBulletWeightGrams('')).toBe('');
  });

  it('prüft die Packungsgröße', () => {
    expect(normalizePackSize('50')).toBe('50');
    expect(normalizePackSize('500 Stk')).toBe('500');
    expect(normalizePackSize('')).toBe('');
    expect(normalizePackSize('0')).toBeNull();
    expect(normalizePackSize('5,5')).toBeNull();
  });

  it('nimmt Produktlinie, Klasse und Los in die Bezeichnung auf', () => {
    expect(buildAmmoLabel({ manufacturer: 'Federal', product: 'Champion', caliber: '.22 LR', bulletWeight: '40', bulletType: 'Solid', velocityClass: 'high' }))
      .toBe('Federal Champion .22 LR 40gr Solid HV');
    expect(buildAmmoLabel({ manufacturer: 'SK', product: 'Rifle Match', caliber: '.22 LR', velocityClass: 'standard', lotNo: '19260/23554' }))
      .toBe('SK Rifle Match .22 LR SV (Los 19260/23554)');
  });

  it('lässt das Klassen-Kürzel weg, wenn die Produktlinie es schon nennt', () => {
    expect(buildAmmoLabel({ manufacturer: 'SK', product: 'High Velocity Match', caliber: '.22 LR', velocityClass: 'high' }))
      .toBe('SK High Velocity Match .22 LR');
  });

  it('unterscheidet HV und SV derselben Produktlinie', () => {
    const list = sanitizeAmmoList([
      { manufacturer: 'Federal', product: 'Champion', caliber: '.22 LR', bulletWeight: 40, velocityClass: 'HV' },
      { manufacturer: 'Federal', product: 'Champion', caliber: '.22 LR', bulletWeight: 40, velocityClass: 'SV' }
    ]);
    expect(list).toHaveLength(2);
  });

  it('bereinigt alle Felder und ergänzt fehlende bei älteren Datensätzen', () => {
    expect(sanitizeAmmoRecord({ id: 'a1', manufacturer: 'S&B', caliber: '9×19', bulletWeight: '124', bulletType: 'FMJ' })).toEqual({
      id: 'a1', manufacturer: 'S&B', product: '', caliber: '9×19', bulletType: 'FMJ', bulletWeight: '124',
      velocityClass: '', velocity: '', velocityUnit: 'fps', articleNo: '', lotNo: '', packSize: '', remark: '',
      name: 'S&B 9×19 124gr FMJ'
    });
    const rec = sanitizeAmmoRecord({
      manufacturer: 'CCI', product: 'Mini Mag', caliber: '.22 LR', bulletWeight: '40 grain', bulletType: 'CPRN',
      velocityClass: 'High Velocity', velocity: '1235 fps', articleNo: ' 30 ', packSize: '100', velocityUnit: 'quatsch'
    });
    expect(rec).toMatchObject({ velocityClass: 'high', velocity: '1235', velocityUnit: 'fps', articleNo: '30', packSize: '100' });
    expect(sanitizeAmmoRecord({ manufacturer: 'X', caliber: '9×19', velocity: '330 m/s' })).toMatchObject({ velocity: '330', velocityUnit: 'm/s' });
  });

  it('beschreibt die Zusatzangaben', () => {
    const rec = sanitizeAmmoRecord({
      manufacturer: 'Federal', product: 'Champion', caliber: '.22 LR', bulletWeight: '40', bulletType: 'Solid',
      velocityClass: 'high', velocity: '1240', articleNo: '510', packSize: '50', remark: 'Training'
    });
    expect(describeAmmoDetails(rec)).toBe('40gr / 2,59 g · High Velocity (HV) · V0 1240 fps (378 m/s) · Art.-Nr. 510 · 50 Stk./Packung · Training');
    expect(describeAmmoDetails(null)).toBe('');
  });
});

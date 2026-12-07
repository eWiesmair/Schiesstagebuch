import { describe, expect, it } from 'vitest';
import { buildBackupObject } from '../src/js/core/backup.js';
import {
  applyProfileToState, applyWeaponToState, countHits, DEFAULT_SCORING_PROFILES, describeProfile,
  findProfileForState, findWeaponByName, getAmmoForWeapon, getWeaponCaliber, groupWeaponsByType,
  sanitizeScoringProfile, sanitizeScoringProfileList, sanitizeWeapon, sanitizeWeaponList
} from '../src/js/core/masterdata.js';
import { sanitizeAmmoList } from '../src/js/core/ammo.js';
import { cloneSessionToEditor, createNewEditorState } from '../src/js/core/model.js';

describe('Waffen-Stammdaten', () => {
  it('ergänzt ID, Art und Kaliber und verwirft leere Namen', () => {
    const w = sanitizeWeapon({ name: '  Glock 17  ', icon: 'evil' });
    expect(w).toMatchObject({ name: 'Glock 17', icon: 'pistol', caliber: '' });
    expect(w.id).toMatch(/^w_/);
    expect(sanitizeWeapon({ name: ' ' })).toBeNull();
  });

  it('übernimmt alte Einträge ({ name, icon }) ohne Doppelte und sortiert', () => {
    const list = sanitizeWeaponList([{ name: 'Steyr RMS', icon: 'precision' }, { name: 'AR15', icon: 'ar' }, { name: 'ar15' }]);
    expect(list.map(w => w.name)).toEqual(['AR15', 'Steyr RMS']);
    expect(new Set(list.map(w => w.id)).size).toBe(2);
  });

  it('findet Waffe und Kaliber (Stammdaten vor Name)', () => {
    const list = [sanitizeWeapon({ name: 'Ruger', caliber: '.22lr' }), sanitizeWeapon({ name: 'CZ Shadow - 9×19' })];
    expect(findWeaponByName(list, 'ruger').name).toBe('Ruger');
    expect(getWeaponCaliber(list, 'Ruger')).toBe('.22lr');
    expect(getWeaponCaliber(list, 'CZ Shadow - 9×19')).toBe('9×19');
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

  it('bestimmt das Waffen-Icon der Aktivität', () => {
    const st = createNewEditorState();
    applyWeaponToState(st, sanitizeWeapon({ name: 'RMS', icon: 'precision' }));
    expect(st).toMatchObject({ weaponName: 'RMS', weaponIcon: 'precision' });
    applyWeaponToState(st, null);
    expect(st.weaponName).toBe('');
  });
});

describe('Wertungsmodi', () => {
  it('normalisiert Modus, Faktor und Zielscheibe', () => {
    expect(sanitizeScoringProfile({ name: 'X', mode: 'ipsc' })).toMatchObject({ mode: 'ipsc', ipscFactor: 'minor', targetType: 'ipsc', showXCount: false });
    expect(sanitizeScoringProfile({ name: 'W', targetType: 'wild' })).toMatchObject({ mode: 'rings', targetType: 'wild', showXCount: true });
    expect(sanitizeScoringProfile({ name: '' })).toBeNull();
  });

  it('bestimmt Wertung, Zielscheiben-Icon und Darstellung der Aktivität', () => {
    const p = sanitizeScoringProfile({ name: 'IPSC Major', mode: 'ipsc', ipscFactor: 'major', targetType: 'ipsc', sortRoundHitsDesc: false });
    const st = applyProfileToState(createNewEditorState(), p);
    expect(st).toMatchObject({ scoringProfileId: p.id, scoringMode: 'ipsc', ipscFactor: 'major', targetType: 'ipsc', sortRoundHitsDesc: false });
  });

  it('findet den Modus über die ID, sonst über die Kombination', () => {
    const list = sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES);
    expect(findProfileForState(list, { scoringProfileId: 'sp_ipsc' }).name).toBe('IPSC Minor');
    expect(findProfileForState(list, { scoringMode: 'rings', targetType: 'target' }).id).toBe('sp_rings');
    expect(findProfileForState(list, { scoringMode: 'rings', targetType: 'wild' })).toBeNull();
  });

  it('setzt beim Wechsel Ringe -> IPSC Ablauf, Treffer und Distanz zurück', () => {
    const st = createNewEditorState({ distance: '25m', roundsCount: 4, shotsPerRound: 3 });
    st.rounds[0] = ['10', '9', '8'];
    applyProfileToState(st, sanitizeScoringProfile({ name: 'IPSC', mode: 'ipsc' }));
    expect(st).toMatchObject({ scoringMode: 'ipsc', distance: '', roundsCount: 10, shotsPerRound: 2 });
    expect(countHits(st.rounds)).toBe(0);
  });

  it('behält Treffer bei Wechsel innerhalb der Ringwertung', () => {
    const st = createNewEditorState({ distance: '50m' });
    st.rounds[0][0] = '10';
    applyProfileToState(st, sanitizeScoringProfile({ name: 'Wild', targetType: 'wild' }));
    expect(st).toMatchObject({ targetType: 'wild', distance: '50m' });
    expect(countHits(st.rounds)).toBe(1);
  });

  it('beschreibt Modi verständlich', () => {
    expect(describeProfile(DEFAULT_SCORING_PROFILES[0])).toBe('Ringe/Punkte • Zielscheibe');
    expect(describeProfile(DEFAULT_SCORING_PROFILES[1])).toBe('IPSC Minor • IPSC-Ziel');
  });

  it('wird mit der Aktivität gespeichert und ins Backup übernommen', () => {
    expect(cloneSessionToEditor({ scoringProfileId: 'sp_x' }).scoringProfileId).toBe('sp_x');
    const backup = buildBackupObject({ customWeapons: [], customAmmo: [], scoringProfiles: DEFAULT_SCORING_PROFILES, sessions: [] });
    expect(backup.scoringProfiles).toHaveLength(2);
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
    const r = getAmmoForWeapon(ammo, weapons, 'Glock 17');
    expect(r).toMatchObject({ weaponCaliber: '9mm Luger', filtered: true });
    expect(r.list.map(a => a.manufacturer)).toEqual(['Geco', 'S&B']);
    expect(getAmmoForWeapon(ammo, weapons, 'Ruger').list.map(a => a.manufacturer)).toEqual(['CCI']);
  });

  it('liefert eine leere Liste, wenn keine Munition passt', () => {
    const r = getAmmoForWeapon(ammo, weapons, 'Steyr - 6,5 Creedmoor');
    expect(r).toMatchObject({ filtered: true, list: [] });
  });

  it('zeigt ohne Waffe oder ohne bekanntes Kaliber alle Munition', () => {
    expect(getAmmoForWeapon(ammo, weapons, '')).toMatchObject({ filtered: false });
    expect(getAmmoForWeapon(ammo, weapons, '').list).toHaveLength(4);
    expect(getAmmoForWeapon(ammo, weapons, 'Unbekannt').list).toHaveLength(4);
  });
});

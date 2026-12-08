import { describe, expect, it } from 'vitest';
import { buildBackupObject } from '../src/js/core/backup.js';
import {
  applyProfileToState, applyWeaponToState, countHits, DEFAULT_SCORING_PROFILES, describeProfile,
  findProfileForState, findWeaponByName, getActiveCaliber, getAmmoForWeapon, groupWeaponsByType, ringMaxForProfile, sanitizeCalibers,
  sanitizeScoringProfile, sanitizeScoringProfileList, sanitizeWeapon, sanitizeWeaponList
} from '../src/js/core/masterdata.js';
import { sanitizeAmmoList } from '../src/js/core/ammo.js';
import { cloneSessionToEditor, createNewEditorState, getWeaponLabel } from '../src/js/core/model.js';
import { getXLabel } from '../src/js/core/scoring.js';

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
    expect(describeProfile(DEFAULT_SCORING_PROFILES[0])).toBe('Ringe/Punkte • Zielscheibe Präzision 26×26 (Spiegel 7–10, kleiner 10er)');
    expect(describeProfile(sanitizeScoringProfile({ name: 'LP', targetFace: 'lp' }))).toBe('Ringe/Punkte • Zielscheibe Luftpistole (Ringe bis 11 + Mitte)');
    expect(describeProfile(DEFAULT_SCORING_PROFILES[1])).toBe('IPSC Minor • IPSC-Ziel');
  });

  it('kennt drei Arten der Zielscheibe (alte Daten: Präzision, bei Wild/IPSC keine)', () => {
    expect(sanitizeScoringProfile({ name: 'A' }).targetFace).toBe('precision');
    expect(sanitizeScoringProfile({ name: 'A', targetFace: 'lp' }).targetFace).toBe('lp');
    expect(sanitizeScoringProfile({ name: 'A', targetFace: 'duel' }).targetFace).toBe('duel');
    expect(sanitizeScoringProfile({ name: 'A', targetFace: 'xyz' }).targetFace).toBe('precision');
    expect(sanitizeScoringProfile({ name: 'A', targetType: 'wild', targetFace: 'lp' }).targetFace).toBe('');
    expect(cloneSessionToEditor({}).targetFace).toBe('precision');
    expect(cloneSessionToEditor({ targetFace: 'lp' }).targetFace).toBe('lp');
    expect(cloneSessionToEditor({ scoringMode: 'ipsc', targetFace: 'lp' }).targetFace).toBe('');
  });

  it('unterscheidet Modi nach der Art der Zielscheibe', () => {
    const list = sanitizeScoringProfileList([
      { id: 'a', name: 'Präzision', targetFace: 'precision' },
      { id: 'b', name: 'LP', targetFace: 'lp' }
    ]);
    expect(findProfileForState(list, { scoringMode: 'rings', targetType: 'target', targetFace: 'lp' }).id).toBe('b');
    expect(findProfileForState(list, { scoringMode: 'rings', targetType: 'target' }).id).toBe('a');
  });

  it('übernimmt den Höchstwert der Zielscheibe nur bei einem Wechsel der Art', () => {
    const lp = sanitizeScoringProfile({ name: 'LP', targetFace: 'lp' });
    const precision = sanitizeScoringProfile({ name: 'Präzision', targetFace: 'precision' });
    const st = applyProfileToState(createNewEditorState(), lp);
    expect(st).toMatchObject({ targetFace: 'lp', ringMax: 11 });
    st.ringMax = 12; // von Hand geändert: bleibt beim erneuten Wählen
    applyProfileToState(st, lp);
    expect(st.ringMax).toBe(12);
    st.rounds[0] = ['X', '11', '12', '10', '9'];
    expect(ringMaxForProfile(st, precision)).toEqual({ ringMax: 10, lost: 2 });
    applyProfileToState(st, precision);
    expect(st).toMatchObject({ targetFace: 'precision', ringMax: 10 });
    expect(st.rounds[0]).toEqual(['X', '', '', '10', '9']);
    expect(ringMaxForProfile(st, sanitizeScoringProfile({ name: 'Wild', targetType: 'wild' }))).toEqual({ ringMax: 10, lost: 0 });
  });

  it('nennt X bei der Luftpistolenscheibe "Mitte"', () => {
    expect(getXLabel({ targetType: 'target', targetFace: 'lp' })).toEqual({ long: 'Mitte', short: 'Mitte' });
    expect(getXLabel({ targetType: 'target' })).toEqual({ long: 'Innenzehner', short: 'X' });
    expect(getXLabel({ targetType: 'wild' })).toEqual({ long: 'Innenzehner', short: 'X' });
  });

  it('wird mit der Aktivität gespeichert und ins Backup übernommen', () => {
    expect(cloneSessionToEditor({ scoringProfileId: 'sp_x' }).scoringProfileId).toBe('sp_x');
    const backup = buildBackupObject({ customWeapons: [], customAmmo: [], scoringProfiles: DEFAULT_SCORING_PROFILES, sessions: [] });
    expect(backup.scoringProfiles).toHaveLength(DEFAULT_SCORING_PROFILES.length);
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

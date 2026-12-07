import { describe, expect, it } from 'vitest';
import { buildBackupObject } from '../src/js/core/backup.js';
import {
  applyProfileToState, applyWeaponToState, countHits, DEFAULT_SCORING_PROFILES, describeProfile,
  findProfileForState, findWeaponByName, getWeaponCaliber, sanitizeScoringProfile, sanitizeScoringProfileList,
  sanitizeWeapon, sanitizeWeaponList
} from '../src/js/core/masterdata.js';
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

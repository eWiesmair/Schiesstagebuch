import { describe, expect, it } from 'vitest';
import { buildBackupObject } from '../src/js/core/backup.js';
import {
  applyProfileToState, applyWeaponToState, countHits, DEFAULT_SCORING_PROFILES, describeProfile, resolveStartupMasterData,
  findProfileForState, findWeaponByName, getActiveCaliber, getAmmoForWeapon, groupWeaponsByType, ringMaxForProfile, sanitizeCalibers, sortAmmo,
  sanitizeScoringProfile, sanitizeScoringProfileList, sanitizeWeapon, sanitizeWeaponList
} from '../src/js/core/masterdata.js';
import { sanitizeAmmoList } from '../src/js/core/ammo.js';
import { cloneSessionToEditor, createNewEditorState, getWeaponLabel } from '../src/js/core/model.js';
import { getXLabel } from '../src/js/core/scoring.js';
import { defaultTargets, sanitizeTarget, TARGET_TEMPLATES } from '../src/js/core/targets.js';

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
    expect(findProfileForState(list, { scoringMode: 'rings', targetType: 'target' }).id).toBe('sp_rings'); // alte Form: Präzision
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

  it('beschreibt Modi verständlich (mit Scheibe aus den Stammdaten)', () => {
    const targets = defaultTargets();
    expect(describeProfile(DEFAULT_SCORING_PROFILES[0], targets)).toBe('Ringe/Punkte • Zielscheibe • Präzision 1–10 + X');
    expect(describeProfile(DEFAULT_SCORING_PROFILES[0], [])).toBe('Ringe/Punkte • Zielscheibe • Scheibe fehlt');
    expect(describeProfile(sanitizeScoringProfile({ name: 'LP', targetId: 'tg_lp_12' }), targets)).toBe('Ringe/Punkte • Zielscheibe • Luftpistole 1–12');
    expect(describeProfile(DEFAULT_SCORING_PROFILES[1], targets)).toBe('IPSC Minor • IPSC-Ziel');
  });

  it('wählt eine Scheibe (alte Modi: Art der Zielscheibe → Vorlage, Wild → Ringe 0–10, IPSC ohne)', () => {
    expect(sanitizeScoringProfile({ name: 'A' }).targetId).toBe('tg_precision_x');
    expect(sanitizeScoringProfile({ name: 'A', targetFace: 'lp' }).targetId).toBe('tg_lp_mitte');
    expect(sanitizeScoringProfile({ name: 'A', targetFace: 'duel' }).targetId).toBe('tg_duel_x');
    expect(sanitizeScoringProfile({ name: 'A', targetFace: 'xyz' }).targetId).toBe('tg_rings_10');
    expect(sanitizeScoringProfile({ name: 'A', targetType: 'wild', targetFace: 'lp' }).targetId).toBe('tg_rings_10');
    expect(sanitizeScoringProfile({ name: 'A', targetId: 'tg_eigene' }).targetId).toBe('tg_eigene');
    expect(sanitizeScoringProfile({ name: 'A', mode: 'ipsc', targetId: 'tg_lp_12' }).targetId).toBe('');
    expect(sanitizeScoringProfile({ name: 'A' })).not.toHaveProperty('targetFace');
  });

  it('unterscheidet Modi nach der Scheibe', () => {
    const list = sanitizeScoringProfileList([
      { id: 'a', name: 'Präzision', targetId: 'tg_precision_x' },
      { id: 'b', name: 'LP', targetId: 'tg_lp_mitte' }
    ]);
    const lp = sanitizeTarget(TARGET_TEMPLATES.find(t => t.id === 'tg_lp_mitte'));
    expect(findProfileForState(list, { scoringMode: 'rings', targetType: 'target', target: lp }).id).toBe('b');
    expect(findProfileForState(list, cloneSessionToEditor({})).id).toBe('a');
  });

  it('übernimmt Scheibe und Höchstwert aus dem Wertungsmodus; höhere Treffer entfallen', () => {
    const targets = defaultTargets();
    const lp12 = sanitizeScoringProfile({ name: 'LP 12', targetId: 'tg_lp_12' });
    const precision = sanitizeScoringProfile({ name: 'Präzision', targetId: 'tg_precision_x' });
    const st = applyProfileToState(createNewEditorState(), lp12, targets);
    expect(st).toMatchObject({ targetFace: 'lp', ringMax: 12 });
    expect(st.target).toMatchObject({ id: 'tg_lp_12', ringMax: 12, innerLabel: 'Mitte' });
    st.rounds[0] = ['X', '11', '12', '10', '9'];
    expect(ringMaxForProfile(st, precision, targets)).toEqual({ ringMax: 10, lost: 2 });
    applyProfileToState(st, precision, targets);
    expect(st).toMatchObject({ targetFace: 'precision', ringMax: 10 });
    expect(st.target.id).toBe('tg_precision_x');
    expect(st.rounds[0]).toEqual(['X', '', '', '10', '9']);
    // Scheibe fehlt in den Stammdaten: bisherige bleibt
    applyProfileToState(st, sanitizeScoringProfile({ name: 'X', targetId: 'tg_weg' }), targets);
    expect(st.target.id).toBe('tg_precision_x');
    expect(ringMaxForProfile(st, sanitizeScoringProfile({ name: 'Wild', targetType: 'wild' }), targets)).toEqual({ ringMax: 10, lost: 0 });
  });

  it('leitet die Scheibe alter Aktivitäten aus Art und Höchstwert ab (Sonderwerte entfallen)', () => {
    expect(cloneSessionToEditor({}).target.id).toBe('tg_precision_x');
    expect(cloneSessionToEditor({ targetFace: 'lp' })).toMatchObject({ targetFace: 'lp', ringMax: 11 });
    expect(cloneSessionToEditor({ targetFace: 'lp', ringMax: 12 }).target.id).toBe('tg_lp_12');
    expect(cloneSessionToEditor({ targetFace: 'duel', ringMax: 11 }).target.id).toBe('tg_duel_11');
    const odd = cloneSessionToEditor({ targetFace: 'precision', ringMax: 15, roundsCount: 1, shotsPerRound: 3, rounds: [['15', '10', 'X']] });
    expect(odd).toMatchObject({ ringMax: 10, rounds: [['', '10', 'X']] });
    expect(cloneSessionToEditor({ targetType: 'wild', ringMax: 5 }).target).toMatchObject({ scaled: false, ringMax: 5, name: 'Ringe 0–5' });
    expect(cloneSessionToEditor({ scoringMode: 'ipsc', targetFace: 'lp' })).toMatchObject({ targetFace: '', target: null });
  });

  it('nennt X bei der Luftpistolenscheibe "Mitte"', () => {
    expect(getXLabel({ targetType: 'target', targetFace: 'lp' })).toEqual({ long: 'Mitte', short: 'Mitte' });
    expect(getXLabel(cloneSessionToEditor({ targetFace: 'lp' }))).toEqual({ long: 'Mitte', short: 'Mitte' });
    expect(getXLabel({ targetType: 'target' })).toEqual({ long: 'Innenzehner', short: 'X' });
    expect(getXLabel({ targetType: 'wild' })).toEqual({ long: 'Innenzehner', short: 'X' });
  });

  it('wird mit der Aktivität gespeichert und ins Backup übernommen', () => {
    expect(cloneSessionToEditor({ scoringProfileId: 'sp_x' }).scoringProfileId).toBe('sp_x');
    const backup = buildBackupObject({ customWeapons: [], customAmmo: [], scoringProfiles: DEFAULT_SCORING_PROFILES, sessions: [] });
    expect(backup.scoringProfiles).toHaveLength(DEFAULT_SCORING_PROFILES.length);
  });
});

describe('Wertungsmodi und Scheiben beim Start (resolveStartupMasterData)', () => {
  it('neue App: nichts anlegen, leere Listen merken', () => {
    expect(resolveStartupMasterData(null, null)).toEqual({ profiles: [], targets: [], persist: { scoringProfiles: [], targets: [] } });
  });

  it('gespeicherte Listen (auch leere) bleiben, nichts wird nachgelegt', () => {
    const profiles = sanitizeScoringProfileList([{ id: 'sp_x', name: 'Eigene', mode: 'plates' }]);
    const targets = defaultTargets().slice(0, 1);
    expect(resolveStartupMasterData(profiles, targets)).toEqual({ profiles, targets, persist: {} });
    expect(resolveStartupMasterData([], [])).toEqual({ profiles: [], targets: [], persist: {} });
  });

  it('ältere Datenbank mit Wertungsmodi, aber ohne Scheiben-Liste: eingebaute Scheiben wie bisher', () => {
    const profiles = sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES);
    const result = resolveStartupMasterData(profiles, null);
    expect(result.targets).toEqual(defaultTargets());
    expect(result.persist).toEqual({ targets: defaultTargets() });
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

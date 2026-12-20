import { describe, expect, it } from 'vitest';
import { buildBackupObject } from '../src/js/core/backup.js';
import { applyProfileToState, DEFAULT_SCORING_PROFILES, describeProfile, findProfileForState, resolveStartupMasterData, ringMaxForProfile, sanitizeScoringProfile, sanitizeScoringProfileList } from '../src/js/core/profiles.js';
import { cloneSessionToEditor, countHits, createNewEditorState } from '../src/js/core/model.js';
import { getXLabel } from '../src/js/core/scoring.js';
import { defaultTargets, sanitizeTarget, TARGET_TEMPLATES } from '../src/js/core/targets.js';

describe('Wertungsmodi', () => {
  it('normalisiert Modus, Faktor und Zielscheibe', () => {
    expect(sanitizeScoringProfile({ name: 'X', mode: 'ipsc' })).toMatchObject({ mode: 'ipsc', ipscFactor: 'minor', targetType: 'ipsc', showXCount: false });
    expect(sanitizeScoringProfile({ name: 'W', targetType: 'wild' })).toMatchObject({ mode: 'rings', targetType: 'wild', showXCount: true });
    expect(sanitizeScoringProfile({ name: '' })).toBeNull();
  });

  it('bestimmt Wertung, Zielscheiben-Icon und Darstellung des Eintrags', () => {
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

  it('leitet die Scheibe alter Einträge aus Art und Höchstwert ab (Sonderwerte entfallen)', () => {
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

  it('wird mit dem Eintrag gespeichert und ins Backup übernommen', () => {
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


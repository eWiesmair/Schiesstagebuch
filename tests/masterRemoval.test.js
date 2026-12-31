import { describe, expect, it } from 'vitest';
import { getScoringLabel } from '../src/js/core/entry.js';
import {
  describeRemovalBlock, describeRemovalQuestion, MASTER_REMOVAL_KINDS, planMasterRemoval, restoreRemoved
} from '../src/js/core/masterRemoval.js';
import { cloneSessionToEditor } from '../src/js/core/model.js';

const data = {
  sessions: [{ id: 's1', weaponId: 'w1', ammoId: 'a1', rangeId: 'r1', scoringProfileId: 'p1' }, { id: 's2', weaponId: 'w1' }],
  customWeapons: [{ id: 'w1', name: 'Testpistole', calibers: ['9mm'] }, { id: 'w2', name: 'Frei', calibers: [] }],
  customOptics: [{ id: 'o1', name: 'Testoptik' }],
  customAmmo: [{ id: 'a1', name: 'Testmunition' }],
  customCombos: [{ id: 'c1', name: '', weaponId: 'w1', opticId: 'o1', ammoId: 'a1' }, { id: 'c2', name: 'Zweite', weaponId: 'w1' }],
  scoringProfiles: [{ id: 'p1', name: 'LP', mode: 'rings', targetId: 't1' }, { id: 'p2', name: 'IPSC', mode: 'ipsc', targetId: 't2' }]
};

describe('Stammdaten löschen', () => {
  it('kennt alle Arten', () => {
    expect(MASTER_REMOVAL_KINDS).toEqual(['weapon', 'ammo', 'optic', 'reticle', 'range', 'profile', 'target', 'card', 'combo', 'club', 'authority']);
  });

  it('sperrt, wenn eine Kombination bzw. ein Ring-Wertungsmodus davon abhängt', () => {
    expect(planMasterRemoval('weapon', 'w1', data).blockers).toEqual([
      { label: 'Kombinationen', names: ['Testpistole · Testoptik · Testmunition', 'Zweite'] }
    ]);
    expect(planMasterRemoval('optic', 'o1', data).blockers).toEqual([{ label: 'Kombination', names: ['Testpistole · Testoptik · Testmunition'] }]);
    expect(planMasterRemoval('ammo', 'a1', data).blockers).toHaveLength(1);
    expect(planMasterRemoval('target', 't1', data).blockers).toEqual([{ label: 'Wertungsmodus', names: ['LP'] }]);
    // IPSC verwendet keine Scheibe
    expect(planMasterRemoval('target', 't2', data).blockers).toEqual([]);
  });

  it('sperrt Stand, Waffe und Wertungsmodus einer Scheibenkarte, nicht aber ihre Munition', () => {
    const cards = { targetCards: [{ id: 'k1', name: 'G17-25', rangeId: 'r1', weaponId: 'w2', profileId: 'p2', ammoId: 'a2' }] };
    const blockers = [{ label: 'Scheibenkarte', names: ['G17-25'] }];
    expect(planMasterRemoval('range', 'r1', cards).blockers).toEqual(blockers);
    expect(planMasterRemoval('weapon', 'w2', cards).blockers).toEqual(blockers);
    expect(planMasterRemoval('profile', 'p2', cards).blockers).toEqual(blockers);
    expect(planMasterRemoval('ammo', 'a2', cards).blockers).toEqual([]);
  });

  it('Absehen: sperrt nicht, die Rückfrage nennt die Optiken; nach dem Löschen bleibt dort der Name', () => {
    const own = { ...data, customReticles: [{ id: 'ret_1', name: 'MR-2', unit: 'mrad' }], customOptics: [
      { id: 'o1', name: 'Optik A', reticleId: 'ret_1', reticleName: 'MR-2', unit: 'mrad' }, { id: 'o2', name: 'Optik B', reticleId: 'ret_alt', reticleName: 'mr 2', unit: 'mrad' },
      { id: 'o3', name: 'Optik C', reticleId: 'vpa2' }
    ] };
    const plan = planMasterRemoval('reticle', 'ret_1', own);
    expect(plan).toEqual({ blockers: [], sessions: 0, uses: [{ label: 'Optiken', names: ['Optik A', 'Optik B'] }] });
    expect(describeRemovalQuestion('MR-2', plan)).toContain('Verwendet in Optiken „Optik A“, „Optik B“. Dort bleibt nur der Name stehen.');
    expect(planMasterRemoval('reticle', 'ret_2', own).uses).toEqual([]);
  });

  it('gespeicherte Einträge sperren nicht, werden aber gezählt', () => {
    expect(planMasterRemoval('weapon', 'w2', data)).toEqual({ blockers: [], sessions: 0 });
    expect(planMasterRemoval('range', 'r1', data)).toEqual({ blockers: [], sessions: 1 });
    expect(planMasterRemoval('profile', 'p1', data)).toEqual({ blockers: [], sessions: 1 });
    expect(planMasterRemoval('weapon', 'w1', data).sessions).toBe(2);
    expect(planMasterRemoval('club', 'x', data)).toEqual({ blockers: [], sessions: 0 });
    expect(planMasterRemoval('unbekannt', 'x', {})).toEqual({ blockers: [], sessions: 0 });
  });

  it('Wertungsmodus: zählt Einträge mit fehlender oder veralteter ID wie das Tagebuch', () => {
    const scoringProfiles = [
      { id: 'neu', name: 'Fallscheibe', mode: 'plates', ipscFactor: 'minor', targetType: 'plate' },
      { id: 'ringe', name: 'Präzision', mode: 'rings', targetType: 'target', targetId: 'tg_precision', innerScoring: 'x' }
    ];
    const plates = { sessionType: 'training', scoringMode: 'plates', targetType: 'plate' };
    const sessions = [
      { id: 's1', ...plates, scoringProfileId: 'neu' },
      { id: 's2', ...plates, scoringProfileId: 'geloescht' },
      { id: 's3', ...plates, scoringProfileId: '' },
      { id: 's4', scoringMode: 'plates' }, // alte Form ohne Art, Icon und ID
      { id: 's5', ...plates, scoringProfileId: 'ringe' }, // vorhandene ID geht vor
      { id: 's6', sessionType: 'training', scoringMode: 'rings', targetType: 'target' },
      { id: 's7', sessionType: 'dryfire' }, // zeigt keine Wertung
      null
    ];
    const count = (id) => planMasterRemoval('profile', id, { sessions, scoringProfiles }).sessions;
    expect(count('neu')).toBe(4);
    expect(count('ringe')).toBe(2);
    // Wie im Tagebuch: jeder Eintrag zählt bei dem Modus, dessen Name dort steht
    sessions.filter(s => s && s.sessionType !== 'dryfire').forEach(s => {
      const name = getScoringLabel(cloneSessionToEditor(s), scoringProfiles);
      const id = scoringProfiles.find(p => p.name === name).id;
      expect(planMasterRemoval('profile', id, { sessions: [s], scoringProfiles }).sessions).toBe(1);
    });
  });

  it('Texte: Sperre und Rückfrage', () => {
    expect(describeRemovalBlock('Testpistole', planMasterRemoval('weapon', 'w1', data)))
      .toBe('„Testpistole“ wird noch verwendet: Kombinationen „Testpistole · Testoptik · Testmunition“, „Zweite“ (bitte zuerst dort ändern oder löschen).');
    expect(describeRemovalQuestion('Stand', { blockers: [], sessions: 1 }))
      .toBe('„Stand“ löschen? In 1 Eintrag verwendet. Gespeicherte Einträge behalten ihre Angaben.');
    expect(describeRemovalQuestion('Verein', { blockers: [], sessions: 0 })).toBe('„Verein“ löschen?');
    expect(describeRemovalQuestion('K', { blockers: [], sessions: 3 }, 'Waffe bleibt.'))
      .toBe('„K“ löschen? In 3 Einträgen verwendet. Gespeicherte Einträge behalten ihre Angaben. Waffe bleibt.');
  });

  it('Wiederherstellen an der alten Stelle, ohne doppelte ID', () => {
    const a = { id: 'a' }, b = { id: 'b' }, c = { id: 'c' };
    expect(restoreRemoved([a, c], b, 1)).toEqual([a, b, c]);
    expect(restoreRemoved([a], c, 5)).toEqual([a, c]);
    expect(restoreRemoved([], a, 0)).toEqual([a]);
    expect(restoreRemoved([a, b], { id: 'b', name: 'neu' }, 0)).toEqual([a, b]);
    expect(restoreRemoved(null, a, 0)).toEqual([a]);
  });
});

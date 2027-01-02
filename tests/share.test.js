import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sanitizeRangeList } from '../src/js/core/ranges.js';
import { sanitizeClubList } from '../src/js/core/people.js';
import { GRID_TARGET_TEMPLATES, sanitizeTargetList, TARGET_TEMPLATES } from '../src/js/core/targets.js';
import { DEFAULT_SCORING_PROFILES, sanitizeScoringProfileList } from '../src/js/core/profiles.js';
import {
  applySharedSelection, buildShareObject, CLUB_PRIVATE_FIELDS, defaultShareSelection, describeSharedImport,
  hasSharedChanges, isShareFile, mergeSharedList, planSharedImport, shareItemKey
} from '../src/js/core/share.js';
import { describeChanges, formatShareValue } from '../src/js/core/importPlan.js';

const data = {
  customRanges: [{ id: 'r1', name: 'Stand Nord', city: 'Linz', distances: ['25m'] }],
  customAmmo: [{ id: 'a1', manufacturer: 'S&B', caliber: '9×19', bulletWeight: '124', bulletType: 'FMJ' }],
  scoringProfiles: [{ id: 'sp_rings', name: 'Ringwertung', mode: 'rings' }],
  clubs: [{ id: 'c1', name: 'SV Linz', memberNo: '0815', memberSince: '2019', licenseNo: 'L-1', city: 'Linz' }],
  customWeapons: [{ id: 'w1', name: 'Glock 17' }],
  shooter: { name: 'Max Muster' },
  authorityLog: [{ id: 'x' }],
  sessions: [{ id: 's1' }]
};

describe('Stammdaten-Datei erstellen', () => {
  it('enthält nur die gewählten Kategorien, keine Trainings oder persönlichen Daten', () => {
    const obj = buildShareObject(data, ['ranges', 'ammo'], { version: '1.2' }, new Date('2026-12-08T10:00:00Z'));
    expect(obj).toMatchObject({ app: 'SchiessTagebuch', kind: 'stammdaten', appVersion: '1.2', exportedAt: '2026-12-08T10:00:00.000Z' });
    expect(obj.customRanges.map(r => r.name)).toEqual(['Stand Nord']);
    expect(obj.customAmmo.map(a => a.name)).toEqual(['S&B 9×19 124gr FMJ']);
    ['scoringProfiles', 'clubs', 'customWeapons', 'shooterProfile', 'authorityLog', 'sessions'].forEach(k => expect(obj).not.toHaveProperty(k));
    expect(isShareFile(obj)).toBe(true);
  });

  it('entfernt Mitglieds- und Lizenznummer der Vereine', () => {
    const [club] = buildShareObject(data, ['clubs']).clubs;
    CLUB_PRIVATE_FIELDS.forEach(f => expect(club[f]).toBe(''));
    expect(club.city).toBe('Linz');
  });

  it('erkennt vollständige Backups nicht als Stammdaten-Datei', () => {
    expect(isShareFile({ kind: 'stammdaten', sessions: [] })).toBe(false);
    expect(isShareFile({ sessions: [] })).toBe(false);
    expect(isShareFile([])).toBe(false);
    expect(isShareFile(null)).toBe(false);
  });
});

describe('Geteilte Stammdaten zusammenführen', () => {
  const local = sanitizeRangeList([
    { id: 'r1', name: 'Stand Nord', city: 'Linz' },
    { id: 'r_own', name: 'Stand Süd', city: 'Graz' },
    { id: 'r_other', name: 'Mein Keller' }
  ]);

  it('ergänzt neue, aktualisiert vorhandene (ID oder Name) und behält die eigene ID', () => {
    const res = mergeSharedList(local, [
      { id: 'r1', name: 'Stand Nord (neu)', city: 'Linz' }, // gleiche ID, umbenannt
      { id: 'r_maint', name: 'stand süd', city: 'Graz', phone: '123' }, // gleicher Name, andere ID
      { id: 'r_new', name: 'Stand West' }
    ], sanitizeRangeList);
    expect(res).toMatchObject({ added: 1, updated: 2, unchanged: 0, conflicts: 0 });
    const byId = Object.fromEntries(res.list.map(r => [r.id, r]));
    expect(byId.r1.name).toBe('Stand Nord (neu)');
    expect(byId.r_own).toMatchObject({ name: 'stand süd', phone: '123' });
    expect(byId.r_new.name).toBe('Stand West');
    expect(byId.r_other.name).toBe('Mein Keller'); // nicht in der Datei: bleibt
    expect(res.list).toHaveLength(4);
  });

  it('zählt gleiche Stände als unverändert', () => {
    const res = mergeSharedList(local, [{ id: 'r1', name: 'Stand Nord', city: 'Linz' }], sanitizeRangeList);
    expect(res).toMatchObject({ added: 0, updated: 0, unchanged: 1 });
  });

  it('überspringt eine Umbenennung auf einen schon vergebenen Namen', () => {
    const res = mergeSharedList(local, [{ id: 'r1', name: 'Mein Keller' }], sanitizeRangeList);
    expect(res).toMatchObject({ updated: 0, conflicts: 1 });
    expect(res.list.find(r => r.id === 'r1').name).toBe('Stand Nord');
  });

  it('behält eigene Mitglieds- und Lizenznummer beim Aktualisieren eines Vereins', () => {
    const clubs = sanitizeClubList([{ id: 'c_me', name: 'SV Linz', memberNo: '42', licenseNo: 'L-9', city: 'Linz' }]);
    const res = mergeSharedList(clubs, [{ id: 'c1', name: 'SV Linz', memberNo: '', licenseNo: '', city: 'Linz-Urfahr' }], sanitizeClubList, CLUB_PRIVATE_FIELDS);
    expect(res.updated).toBe(1);
    expect(res.list[0]).toMatchObject({ id: 'c_me', memberNo: '42', licenseNo: 'L-9', city: 'Linz-Urfahr' });
  });
});

describe('Import planen', () => {
  it('plant nur enthaltene Kategorien und beschreibt das Ergebnis', () => {
    const file = buildShareObject(data, ['ranges', 'ammo']);
    const plan = planSharedImport({ customRanges: [], customAmmo: data.customAmmo, clubs: [{ id: 'c', name: 'X' }] }, file);
    expect(plan.map(p => p.id)).toEqual(['ranges', 'ammo']);
    expect(hasSharedChanges(plan)).toBe(true);
    expect(describeSharedImport(plan)).toBe('1 neu · 1 gleich');
  });

  it('meldet keine Änderungen, wenn alles aktuell ist', () => {
    const file = buildShareObject(data, ['ranges']);
    const plan = planSharedImport({ customRanges: sanitizeRangeList(data.customRanges) }, file);
    expect(hasSharedChanges(plan)).toBe(false);
    expect(describeSharedImport([])).toBe('keine Stammdaten');
  });
});

describe('Vorschau: Unterschiede je Datensatz', () => {
  const local = sanitizeRangeList([
    { id: 'r1', name: 'Stand Nord', city: 'Linz', openingHours: { mi: { from: '17:00', to: '21:00' } } },
    { id: 'r2', name: 'Stand Süd', city: 'Graz' },
    { id: 'r3', name: 'Mein Keller' },
    { id: 'r4', name: 'Halle' }
  ]);
  const file = {
    kind: 'stammdaten',
    customRanges: [
      { id: 'm1', name: 'Stand Nord', city: 'Linz', phone: '0732 1', openingHours: { mi: { from: '16:00', to: '21:00' }, sa: { from: '10:00', to: '14:00' } } },
      { id: 'r2', name: 'Stand Süd', city: 'Graz' },
      { id: 'r3', name: 'Halle' }, // Umbenennung auf vergebenen Namen
      { id: 'm4', name: 'Stand West', distances: ['25m', '50m'] }
    ]
  };

  it('liefert Status und geänderte Felder mit lesbaren Werten', () => {
    const [p] = planSharedImport({ customRanges: local }, file);
    const byName = Object.fromEntries(p.items.map(it => [`${it.name}#${it.index}`, it]));
    // sortiert wie beim Backup wiederherstellen: neu, geändert, Name vergeben, gleich
    expect(p.items.map(it => it.status)).toEqual(['new', 'changed', 'conflict', 'same']);
    expect(p.items.find(it => it.status === 'same').sub).toBe('gleicher Stand');
    const changed = p.items.find(it => it.status === 'changed');
    expect(changed.name).toBe('Stand Nord');
    expect(changed.changes).toEqual([
      { field: 'phone', label: 'Telefon', from: '—', to: '0732 1' },
      { field: 'openingHours', label: 'Öffnungszeiten', from: 'Mi 17:00–21:00', to: 'Mi 16:00–21:00, Sa 10:00–14:00' }
    ]);
    expect(Object.keys(byName)).toHaveLength(4);
    expect(p.incoming).toHaveLength(4);
  });

  it('wählt neue und geänderte vor und übernimmt nur die Auswahl', () => {
    const plan = planSharedImport({ customRanges: local }, file);
    const selection = defaultShareSelection(plan);
    const [p] = plan;
    const newItem = p.items.find(it => it.status === 'new');
    const changedItem = p.items.find(it => it.status === 'changed');
    expect([...selection].sort()).toEqual([shareItemKey('ranges', newItem.index), shareItemKey('ranges', changedItem.index)].sort());

    // nur der neue Stand, die Änderung abgewählt
    selection.delete(shareItemKey('ranges', changedItem.index));
    const [res] = applySharedSelection({ customRanges: local }, plan, selection);
    expect(res).toMatchObject({ id: 'ranges', key: 'customRanges', added: 1, updated: 0 });
    expect(res.list.find(r => r.id === 'r1').phone).toBe(''); // eigener Stand bleibt
    expect(res.list.map(r => r.name)).toContain('Stand West');
    expect(res.list).toHaveLength(5);
  });

  it('übernimmt eine Änderung mit eigener ID und meldet ohne Auswahl nichts', () => {
    const plan = planSharedImport({ customRanges: local }, file);
    const changedItem = plan[0].items.find(it => it.status === 'changed');
    const [res] = applySharedSelection({ customRanges: local }, plan, new Set([shareItemKey('ranges', changedItem.index)]));
    expect(res).toMatchObject({ added: 0, updated: 1 });
    expect(res.list.find(r => r.id === 'r1')).toMatchObject({ phone: '0732 1' });
    expect(applySharedSelection({ customRanges: local }, plan, new Set())).toEqual([]);
  });

  it('zeigt private Vereinsfelder nicht als Unterschied', () => {
    const clubs = sanitizeClubList([{ id: 'c1', name: 'SV Linz', memberNo: '42', city: 'Linz' }]);
    const [p] = planSharedImport({ clubs }, { kind: 'stammdaten', clubs: [{ id: 'c9', name: 'SV Linz', memberNo: '', city: 'Linz-Urfahr' }] });
    expect(p.items[0].changes).toEqual([{ field: 'city', label: 'Ort', from: 'Linz', to: 'Linz-Urfahr' }]);
    const [res] = applySharedSelection({ clubs }, [p], defaultShareSelection([p]));
    expect(res.list[0]).toMatchObject({ id: 'c1', memberNo: '42', city: 'Linz-Urfahr' });
  });

  it('formatiert Werte für die Anzeige', () => {
    expect(formatShareValue('phone', '')).toBe('—');
    expect(formatShareValue('distances', [])).toBe('—');
    expect(formatShareValue('openingHours', {})).toBe('—');
    expect(formatShareValue('scaled', true)).toBe('ja');
    expect(formatShareValue('distances', ['25m', '50m'])).toBe('25m, 50m');
    expect(formatShareValue('rings', 10)).toBe('10');
    expect(describeChanges({ id: 'a', x: 1 }, { id: 'b', x: 2 })).toEqual([{ field: 'x', label: 'x', from: '1', to: '2' }]);
  });

  it('zeigt Datensätze, die nur auf diesem Gerät stehen, als nicht wählbare Info', () => {
    const plan = planSharedImport({ customRanges: local }, { kind: 'stammdaten', customRanges: [{ id: 'r2', name: 'Stand Süd', city: 'Graz' }] });
    const [p] = plan;
    expect(p.items.map(it => [it.status, it.name])).toEqual([
      ['same', 'Stand Süd'], ['onlyLocal', 'Halle'], ['onlyLocal', 'Mein Keller'], ['onlyLocal', 'Stand Nord']
    ]);
    expect(p.items[1]).toMatchObject({ sub: 'fehlt in der Datei', note: 'Bleibt auf diesem Gerät.', index: expect.stringMatching(/^local-/) });
    expect(describeSharedImport(plan)).toBe('1 gleich · 3 nur auf diesem Gerät');
    expect(defaultShareSelection(plan).size).toBe(0);
    expect(hasSharedChanges(plan)).toBe(false);
    expect(applySharedSelection({ customRanges: local }, plan, new Set(p.items.map(it => shareItemKey('ranges', it.index))))).toEqual([]);
  });

  it('nennt im Unterschied die Scheibe eines Wertungsmodus beim Namen', () => {
    const targets = sanitizeTargetList([{ id: 't1', name: 'LG 10 m' }, { id: 't2', name: 'LP 10 m' }]);
    const profiles = sanitizeScoringProfileList([{ id: 'p1', name: 'Mein Modus', targetId: 't1' }]);
    const [p] = planSharedImport({ targets, scoringProfiles: profiles }, { kind: 'stammdaten', scoringProfiles: [{ id: 'p1', name: 'Mein Modus', targetId: 't2' }] });
    const change = p.items[0].changes.find(c => c.field === 'targetId');
    expect(change).toMatchObject({ from: 'LG 10 m', to: 'LP 10 m' });
  });
});

describe('Stammdaten-Vorlage der App (public/vorlagen/stammdaten.json)', () => {
  const template = JSON.parse(fs.readFileSync(new URL('../public/vorlagen/stammdaten.json', import.meta.url), 'utf8'));

  it('ist eine gültige Stammdaten-Datei, die der Import unverändert übernimmt', () => {
    expect(isShareFile(template)).toBe(true);
    expect(sanitizeTargetList(template.targets)).toEqual(template.targets);
    expect(sanitizeScoringProfileList(template.scoringProfiles)).toEqual(template.scoringProfiles);
    const plan = planSharedImport({}, template);
    expect(plan.map(p => p.id).sort()).toEqual(['profiles', 'targets']);
    expect(plan.every(cat => cat.items.every(it => it.status === 'new'))).toBe(true);
  });

  it('enthält nur Scheiben und Wertungsmodi (öffentlich abrufbar: keine Stände, Vereine oder persönlichen Daten)', () => {
    const lists = Object.keys(template).filter(k => Array.isArray(template[k]));
    expect(lists.sort()).toEqual(['scoringProfiles', 'targets']);
  });

  it('ersetzt die früher automatisch angelegten Standards: alle eingebauten Scheiben und Wertungsmodi', () => {
    // Eine neue App legt nichts mehr an (resolveStartupMasterData) – die Vorlage muss sie vollständig anbieten
    const ids = template.targets.map(t => t.id);
    [...TARGET_TEMPLATES, ...GRID_TARGET_TEMPLATES].forEach(t => expect(ids).toContain(t.id));
    expect(template.scoringProfiles).toEqual(sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES));
    // Ringwertung verweist auf eine Scheibe der Vorlage
    template.scoringProfiles.filter(p => p.mode === 'rings').forEach(p => expect(ids).toContain(p.targetId));
  });
});

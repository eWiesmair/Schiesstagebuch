import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractBackupSessions, normalizeImportedSession } from '../src/js/core/backup.js';
import { sanitizeCardList } from '../src/js/core/cards.js';
import { SESSION_SCHEMA_VERSION } from '../src/js/core/constants.js';
import { hashRecord, sanitizeSettingValue } from '../src/js/core/journal.js';
import { cloneSessionToEditor } from '../src/js/core/model.js';
import { DEFAULT_SCORING_PROFILES, getProfileTarget, sanitizeScoringProfileList } from '../src/js/core/profiles.js';
import { describeSplitReport, linkSessionTarget, needsScoringSplit, resolveSessionScoring, splitScoring, upgradeScoringFile } from '../src/js/core/scoringSplit.js';
import { buildCardKey, resolveShortCodes, sanitizeShortCodes } from '../src/js/core/shortCodes.js';
import { getPlotFace } from '../src/js/core/shotPlot.js';
import { computeStatistics } from '../src/js/core/stats.js';
import { defaultTargets, sanitizeTargetList } from '../src/js/core/targets.js';

// Stammdaten-Vorlage, wie sie bis Format 9 ausgeliefert wurde (8 Scheiben mit Wertung)
const OLD = JSON.parse(fs.readFileSync(new URL('./fixtures/stammdaten-format9.json', import.meta.url), 'utf8'));
const oldTarget = (id) => OLD.targets.find(t => t.id === id);
const clone = (x) => JSON.parse(JSON.stringify(x));

const own = (id, name, over = {}) => ({ ...oldTarget('tg_precision_x'), id, name, code: 'eigene', topDiameter: 60, innerDiameter: 30, ...over });
const profile = (id, name, targetId, over = {}) => ({ id, name, mode: 'rings', ipscFactor: 'minor', targetType: 'target', targetId, sortRoundHitsDesc: true, showXCount: true, ...over });
const session = (id, target, over = {}) => ({
  id, date: '2026-12-01', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', schemaVersion: 9, sessionType: 'training', withFormat: true,
  scoringMode: 'rings', targetType: 'target', target: clone(target), targetFace: 'precision', ringMax: target.ringMax, scoringProfileId: '',
  roundsCount: 1, shotsPerRound: 3, rounds: [['X', '10', '9']], shotPlots: [{ r: 0, s: 0, x: 1, y: 2 }], ...over
});
// Bestand wie in der App: Vorlage, eigene Scheibe in zwei Wertungen, Karten, Kürzel, Einträge
const sample = () => ({
  targets: [...clone(OLD.targets), own('eig_x', 'Verein 1–10 + X'), own('eig_11', 'Verein bis 11', { innerScoring: 'plus', ringMax: 11 })],
  scoringProfiles: [...clone(OLD.scoringProfiles), profile('p11', 'Vereinsmeisterschaft', 'tg_precision_11'), profile('wild', 'Wild', 'tg_rings_10', { targetType: 'wild' })],
  targetCards: [
    { id: 'k1', name: 'CS2-K-FSV-25-P10', rangeId: 'r1', weaponId: 'w1', caliber: '9 mm', distance: '25m', targetId: 'tg_precision_x', ammoId: '' },
    { id: 'k2', name: 'CS2-K-FSV-25-P11', rangeId: 'r1', weaponId: 'w1', caliber: '9 mm', distance: '25m', targetId: 'tg_precision_11', ammoId: '' },
    { id: 'k3', name: 'CS2-K-FSV-25-S10', rangeId: 'r1', weaponId: 'w1', caliber: '9 mm', distance: '25m', targetId: 'tg_duel_x', ammoId: '' }
  ],
  shortCodes: { weapon: { w1: 'CS2' }, caliber: { '9x19': 'K' }, range: { r1: 'FSV' }, target: { tg_precision_x: 'P10', tg_precision_11: 'P11', tg_duel_x: 'S10', tg_lp_12: 'LP12' }, ammo: {} },
  sessions: [
    session('s1', oldTarget('tg_precision_x'), { scoringProfileId: 'sp_rings' }),
    session('s2', oldTarget('tg_precision_11'), { scoringProfileId: 'p11', rounds: [['11', '10', '9']] }),
    session('s3', own('eig_11', 'Verein bis 11', { innerScoring: 'plus', ringMax: 11 }), { rounds: [['11', '10', '9']] }),
    session('s4', oldTarget('tg_rings_10'), { targetType: 'wild', scoringProfileId: 'wild', shotPlots: [] }),
    session('s5', oldTarget('tg_precision_x'), { scoringMode: 'ipsc', target: null, targetType: 'ipsc', rounds: [['A', 'C']] })
  ]
});
const { data, changed, report } = splitScoring(sample());
const find = (key, id) => data[key].find(x => x.id === id);

describe('Scheiben zusammenlegen', () => {
  it('gleiche Maße werden eine Scheibe, eingebaute heißen ohne Wertung, ohne Maße entfällt', () => {
    expect(data.targets.map(t => t.name).sort()).toEqual(['Luftpistole', 'Luftpistole 10 m (ISSF)', 'Präzision', 'Schnellfeuer', 'Verein bis 11']);
    expect(sanitizeTargetList(data.targets)).toEqual(data.targets);
    expect(data.targets.filter(t => t.id.startsWith('tg_'))).toEqual(defaultTargets());
    expect(report.removed).toEqual(['Ringe 0–10 (ohne Maße)']);
  });
  it('eigene Scheiben behalten den meistgenutzten Namen und die erste ID', () => {
    expect(data.targets.at(-1)).toMatchObject({ id: 'eig_11', name: 'Verein bis 11' }); // ein Eintrag gegen keinen
    const more = sample();
    more.sessions.push(session('a', own('eig_x', 'Verein 1–10 + X')), session('b', own('eig_x', 'Verein 1–10 + X')));
    expect(splitScoring(more).data.targets.at(-1)).toMatchObject({ id: 'eig_11', name: 'Verein 1–10 + X' });
  });
  it('andere Maße bleiben getrennt, auch bei gleichem neuen Namen', () => {
    const { data: out } = splitScoring({ targets: [oldTarget('tg_precision_x'), { ...oldTarget('tg_precision_11'), id: 'z', ringWidth: 26, name: 'Präzision' }] });
    expect(out.targets.map(t => [t.id, t.name, t.ringWidth])).toEqual([['tg_precision', 'Präzision', 25], ['z', 'Präzision 2', 26]]);
  });
});

describe('Wertungsmodi, Karten und Kürzel', () => {
  it('Punkte wandern in die Wertungsmodi', () => {
    expect(find('scoringProfiles', 'sp_rings')).toMatchObject({ targetId: 'tg_precision', innerScoring: 'x', ringMax: null });
    expect(find('scoringProfiles', 'p11')).toMatchObject({ targetId: 'tg_precision', innerScoring: 'plus' });
    expect(find('scoringProfiles', 'wild')).toMatchObject({ targetId: '', innerScoring: 'x', ringMax: 10 });
    const clean = sanitizeScoringProfileList(data.scoringProfiles);
    expect(clean).toHaveLength(data.scoringProfiles.length);
    clean.filter(p => p.targetId).forEach(p => expect(getProfileTarget(p, data.targets), p.name).not.toBeNull());
  });
  it('Karten zeigen auf ihren Wertungsmodus; fehlt er, wird er angelegt (F4 A)', () => {
    expect(data.targetCards.map(c => c.profileId)).toEqual(['sp_rings', 'p11', 'sp_tg_duel_x']);
    expect(find('scoringProfiles', 'sp_tg_duel_x')).toMatchObject({ name: 'Schnellfeuer 1–10 + X', targetId: 'tg_duel', innerScoring: 'x' });
    expect(report.profiles).toEqual(['Schnellfeuer 1–10 + X']);
    expect(sanitizeCardList(data.targetCards)).toHaveLength(3);
  });
  it('Kürzel gehen auf den Wertungsmodus über, die Schlüssel der Karten bleiben gleich', () => {
    expect(data.shortCodes).toEqual({ weapon: { w1: 'CS2' }, caliber: { '9x19': 'K' }, range: { r1: 'FSV' }, ammo: {}, profile: { sp_rings: 'P10', p11: 'P11', sp_tg_duel_x: 'S10' } });
    expect(report.codes).toEqual(['LP12']); // kein Wertungsmodus dafür
    const refs = { weapons: [{ id: 'w1', name: 'W', calibers: ['9 mm'] }], ranges: [{ id: 'r1', name: 'R' }], profiles: data.scoringProfiles, targets: data.targets };
    const resolved = resolveShortCodes(data.shortCodes, refs);
    data.targetCards.forEach(card => expect(buildCardKey(card, resolved)).toEqual({ key: card.name, added: [] }));
  });
  it('Modus und Karte mit schon gelöschter Scheibe bleiben und fehlen sichtbar', () => {
    const { data: out } = splitScoring({ targets: [], scoringProfiles: [profile('p', 'P', 'weg')], targetCards: [{ ...sample().targetCards[0], targetId: 'weg2' }] });
    expect(out.scoringProfiles[0].targetId).toBe('weg');
    expect(out.targetCards[0].profileId).toBe('weg2');
    expect(out.scoringProfiles).toHaveLength(1);
  });
  it('Wertungsmodus noch älterer Form: Art der Zielscheibe', () => {
    const old = (over) => ({ ...profile('p', 'P', undefined), ...over });
    const convert = (over) => splitScoring({ scoringProfiles: [old(over)] }).data.scoringProfiles[0];
    expect(convert({})).toMatchObject({ targetId: 'tg_precision', innerScoring: 'x' });
    expect(convert({ targetFace: 'lp' }).targetId).toBe('tg_lp');
    expect(convert({ targetType: 'wild', targetFace: 'lp' })).toMatchObject({ targetId: '', ringMax: 10 });
    expect(convert({ targetFace: 'xyz' }).targetId).toBe('');
  });
});

describe('Einträge', () => {
  it('Ergebnis, Treffer und Trefferbild bleiben gleich', () => {
    sample().sessions.forEach(s => {
      const next = find('sessions', s.id);
      expect(next).toMatchObject({ rounds: s.rounds, shotPlots: s.shotPlots, ringMax: s.ringMax, updatedAt: s.updatedAt, scoringProfileId: s.scoringProfileId });
      const [a, b] = [cloneSessionToEditor(s), cloneSessionToEditor(next)];
      expect(computeStatistics(b)).toEqual(computeStatistics(a));
      const drop = (face) => face && { ...face, id: '' };
      expect(drop(getPlotFace(b))).toEqual(drop(getPlotFace(a)));
    });
  });
  it('Scheibe und Punkte getrennt, mit der zusammengelegten Scheibe verknüpft; IPSC bleibt unberührt', () => {
    expect(changed.map(s => s.id)).toEqual(['s1', 's2', 's3', 's4']);
    expect(find('sessions', 's2')).toMatchObject({ target: { id: 'tg_precision', name: 'Präzision' }, innerScoring: 'plus', ringMax: 11, schemaVersion: SESSION_SCHEMA_VERSION });
    expect(find('sessions', 's2').target).not.toHaveProperty('innerScoring');
    expect(find('sessions', 's3').target.id).toBe('eig_11');
    expect(find('sessions', 's4')).toMatchObject({ target: null, innerScoring: 'x', ringMax: 10 });
  });
  it('einzelner Eintrag (Papierkorb, Entwurf): Verknüpfung über die Maße', () => {
    const s = session('x', own('eig_x', 'Verein 1–10 + X'));
    expect(linkSessionTarget(s, data.targets)).toBe(true);
    expect(s).toMatchObject({ target: { id: 'eig_11' }, innerScoring: 'x', ringMax: 10 });
    expect(linkSessionTarget(s, data.targets)).toBe(false);
    // Scheibe gelöscht: der Eintrag behält sie
    const gone = session('y', own('weg', 'Weg', { ringWidth: 33 }));
    linkSessionTarget(gone, data.targets);
    expect(gone.target).toMatchObject({ id: 'weg', name: 'Weg', ringWidth: 33 });
    expect(linkSessionTarget(null, [])).toBe(false);
  });
  it('Eintrag vor den Stammdaten-Scheiben: Art und Höchstwert', () => {
    expect(resolveSessionScoring({ targetFace: 'duel', ringMax: 11 })).toMatchObject({ target: { id: 'tg_duel' }, innerScoring: 'plus', ringMax: 11 });
    expect(resolveSessionScoring({ targetType: 'wild', ringMax: 5 })).toEqual({ target: null, innerScoring: 'x', ringMax: 5 });
    expect(resolveSessionScoring(null)).toMatchObject({ target: { id: 'tg_precision' }, ringMax: 10 });
  });
});

describe('Ablauf der Umstellung', () => {
  it('läuft nur einmal und verändert die Eingabe nicht', () => {
    const input = sample();
    splitScoring(input);
    expect(input).toEqual(sample());
    expect(needsScoringSplit(input)).toBe(true);
    expect(needsScoringSplit(data)).toBe(false);
    const again = splitScoring(data);
    expect(again.data).toEqual(data);
    expect(again.changed).toEqual([]);
    expect(describeSplitReport(again.report)).toEqual([]);
    ['targets', 'scoringProfiles', 'targetCards', 'shortCodes'].forEach(key => expect(needsScoringSplit({ [key]: sample()[key] }), key).toBe(true));
    expect(needsScoringSplit({})).toBe(false);
    expect(needsScoringSplit({ targets: defaultTargets(), scoringProfiles: DEFAULT_SCORING_PROFILES })).toBe(false);
  });
  it('zwei Geräte kommen unabhängig von der Reihenfolge zum selben Stand: keine Rückfrage beim Abgleich', () => {
    const other = sample();
    Object.keys(other).filter(k => Array.isArray(other[k])).forEach(k => other[k].reverse());
    const second = splitScoring(other).data;
    const hashes = (d) => ['targets', 'scoringProfiles', 'targetCards', 'sessions'].flatMap(k => d[k].map(r => `${k}:${r.id}:${hashRecord(r)}`)).sort();
    expect(hashes(second)).toEqual(hashes(data));
    expect(hashRecord(second.shortCodes)).toBe(hashRecord(data.shortCodes));
  });
  it('gemischter Stand (Datensatz alter Form aus der Cloud): Umgewandeltes bleibt, der alte kommt dazu', () => {
    const mixed = { ...clone(data), targets: [...clone(data.targets), own('neu_x', 'Verein neu')], scoringProfiles: [...clone(data.scoringProfiles), profile('pn', 'Neu', 'neu_x')] };
    const { data: out } = splitScoring(mixed);
    expect(out.targets).toEqual(data.targets);
    expect(out.scoringProfiles.at(-1)).toMatchObject({ targetId: 'eig_11', innerScoring: 'x' });
  });
  it('Kürzel alter Form überstehen den Cloud-Abgleich bis zur Umwandlung', () => {
    const value = sanitizeSettingValue('shortCodes', sample().shortCodes);
    expect(value.target).toEqual(sample().shortCodes.target);
    expect(splitScoring({ ...sample(), shortCodes: value }).data.shortCodes).toEqual(data.shortCodes);
    expect(sanitizeShortCodes(data.shortCodes)).toEqual(data.shortCodes);
  });
  it('Übersicht nennt Zusammengelegtes, Entfallenes und Angelegtes', () => {
    const lines = describeSplitReport(report);
    expect(lines).toContain('Scheibe „Präzision“ statt „Präzision 1–10 + X“, „Präzision 1–11“');
    expect(lines).toContain('Für deine Karten angelegt: Wertungsmodus „Schnellfeuer 1–10 + X“');
    expect(lines).toContain('Kürzel ohne passenden Wertungsmodus entfallen: LP12. Brauchst du eines davon, lege den Wertungsmodus an.');
    expect(lines.some(l => l.startsWith('Keine Scheibe mehr: „Ringe 0–10 (ohne Maße)“'))).toBe(true);
    [null, undefined, {}, 'x', { merged: 'x' }].forEach(r => expect(describeSplitReport(r)).toEqual([]));
  });
});

describe('Backup und Stammdaten-Datei alter Form', () => {
  it('Backup Format 2 wird umgewandelt, Einstellungen bleiben', () => {
    const { shortCodes, ...rest } = sample();
    const file = { app: 'SchiessTagebuch', schemaVersion: 2, settings: { mantisEnabled: true, shortCodes }, ...rest };
    const out = upgradeScoringFile(file);
    expect(out.settings).toEqual({ mantisEnabled: true, shortCodes: data.shortCodes });
    expect(out.targets).toEqual(data.targets);
    expect(normalizeImportedSession(extractBackupSessions(out)[1])).toMatchObject({ innerScoring: 'plus', ringMax: 11 });
    expect(upgradeScoringFile(out)).toBe(out); // heutige Form: unverändert
  });
  it('Scheiben des Geräts mit gleichen Maßen gelten', () => {
    const known = [{ ...defaultTargets()[0], id: 'meine', name: 'Meine Präzision' }];
    const out = upgradeScoringFile(OLD, known);
    expect(out.targets[0]).toMatchObject({ id: 'meine', name: 'Meine Präzision' });
    expect(out.scoringProfiles[0].targetId).toBe('meine');
  });
  it('nur Einträge (sehr altes Backup) und Fremdes', () => {
    const list = upgradeScoringFile([session('a', oldTarget('tg_lp_12'))]);
    expect(list[0]).toMatchObject({ target: { id: 'tg_lp' }, innerScoring: 'plus', ringMax: 12 });
    expect(upgradeScoringFile({ sessions: [session('a', oldTarget('tg_lp_12'))] }).sessions).toEqual(list);
    expect(upgradeScoringFile(null)).toBeNull();
    const foreign = { hallo: 1 };
    expect(upgradeScoringFile(foreign)).toBe(foreign);
  });
  it('alte Vorlage ergibt die heutigen Scheiben und Wertungsmodi (Streuung gab es noch nicht)', () => {
    const out = upgradeScoringFile(OLD);
    expect(out.targets).toEqual(defaultTargets());
    expect(sanitizeScoringProfileList(out.scoringProfiles)).toEqual(sanitizeScoringProfileList(DEFAULT_SCORING_PROFILES.filter(p => p.mode !== 'group')));
  });
});

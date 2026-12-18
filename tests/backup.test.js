import { describe, expect, it } from 'vitest';
import {
  buildBackupObject, extractBackupSessions, mergeBackupMantisIds, mergeMasterList, normalizeImportedSession, planBackupSettings,
  sanitizeBackupSettings
} from '../src/js/core/backup.js';
import { sanitizeAmmoList } from '../src/js/core/ammo.js';
import { sanitizeWeaponList } from '../src/js/core/masterdata.js';
import { sanitizeOpticList } from '../src/js/core/optics.js';
import { mergeComboDope, planComboTruing, sanitizeComboList } from '../src/js/core/combos.js';
import { SESSION_SCHEMA_VERSION } from '../src/js/core/constants.js';
import { createNewEditorState } from '../src/js/core/model.js';
import {
  buildSummary, chronological, getSessionSummary, SUMMARY_VERSION, summaryAvgPerShot, toStoredSession,
  upgradeSessionSummary
} from '../src/js/core/session.js';
import { computeStatistics } from '../src/js/core/stats.js';

function sampleSession(overrides = {}) {
  const st = createNewEditorState({ date: '2026-11-02', weaponName: 'CZ SHADOW 2 - 9×19', distance: '15m', ...overrides });
  st.rounds[0] = ['X', '10', '9', '8', '7'];
  return toStoredSession(st, { id: 'id-1', createdAt: '2026-11-02T10:00:00.000Z', updatedAt: '2026-11-02T10:00:00.000Z' });
}

describe('Gespeichertes Format', () => {
  it('rundet die Kennzahlen auf zwei Stellen', () => {
    const st = createNewEditorState();
    st.rounds[0] = ['10', '9', '9', '', ''];
    const summary = buildSummary(computeStatistics(st));
    expect(summary).toEqual({
      v: SUMMARY_VERSION, totalScore: 28, maxTotal: 500, totalShots: 3, xCount: 0, avgSeries: 28, avgShot: 9.33,
      penalties: 0, hitFactor: null, hitFactorManual: false, hitPoints: 28, activeRoundsCount: 1,
      performancePct: (28 / 30) * 100
    });
    expect(summaryAvgPerShot(summary)).toBeCloseTo(28 / 3, 10);
    expect(summaryAvgPerShot({ ...summary, totalShots: 0 })).toBe(0);
  });

  it('enthält ID, Zeitstempel, Schema-Version und Kennzahlen', () => {
    const s = sampleSession();
    expect(Object.keys(s).slice(0, 3)).toEqual(['id', 'createdAt', 'updatedAt']);
    expect(s.schemaVersion).toBe(SESSION_SCHEMA_VERSION);
    expect(s.summary.totalScore).toBe(44);
    expect(s.summary.xCount).toBe(1);
  });

  it('berechnet fehlende Kennzahlen bei alten Einträgen nach', () => {
    const { summary, ...old } = sampleSession();
    expect(getSessionSummary(old)).toEqual(summary);
  });

  it('upgradeSessionSummary: fehlende/alte Kennzahlen neu, aktuelle und neuere bleiben', () => {
    const fresh = sampleSession();
    const { summary, ...noSummary } = fresh;
    expect(upgradeSessionSummary(noSummary)).toBe(true);
    expect(noSummary.summary).toEqual(summary);
    const old = { ...fresh, summary: { totalScore: 1 } };
    expect(upgradeSessionSummary(old)).toBe(true);
    expect(old.summary).toEqual(summary);
    expect(upgradeSessionSummary(fresh)).toBe(false);
    const newer = { ...fresh, summary: { v: SUMMARY_VERSION + 1, totalScore: 1 } };
    expect(upgradeSessionSummary(newer)).toBe(false);
    expect(newer.summary.totalScore).toBe(1);
    expect(upgradeSessionSummary(null)).toBe(false);
  });

  it('aktuelle gespeicherte Kennzahlen werden direkt verwendet', () => {
    const s = sampleSession();
    expect(getSessionSummary(s)).toBe(s.summary);
  });

  it('veraltete Kennzahlen (ohne/alte Version) werden neu berechnet und je Stand gemerkt', () => {
    const fresh = sampleSession();
    const s = { ...fresh, summary: { totalScore: 1, maxTotal: 1, totalShots: 1 } };
    const first = getSessionSummary(s);
    expect(first).toEqual(fresh.summary);
    expect(getSessionSummary(s)).toBe(first); // gemerkt
    s.rounds = [['10', '10', '', '', ''], ...s.rounds.slice(1)];
    expect(getSessionSummary(s)).toBe(first); // gleicher Stand (updatedAt) → gemerkter Wert
    s.updatedAt = '2026-11-03T10:00:00.000Z';
    expect(getSessionSummary(s).totalScore).toBe(20); // neuer Stand → neu berechnet
  });
});

describe('Reihenfolge', () => {
  it('sortiert nach Datum und bei gleichem Datum nach Erstellung', () => {
    const list = [
      { id: 'c', date: '2026-12-07', createdAt: '2026-12-07T12:00:00Z' },
      { id: 'a', date: '2026-12-01', createdAt: '2026-12-01T08:00:00Z' },
      { id: 'b', date: '2026-12-07', createdAt: '2026-12-07T09:00:00Z' }
    ];
    expect([...list].sort(chronological).map(s => s.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('JSON-Backup', () => {
  it('erkennt Backup-Objekt und reines Array', () => {
    expect(extractBackupSessions({ sessions: [1] })).toEqual([1]);
    expect(extractBackupSessions([2])).toEqual([2]);
    expect(extractBackupSessions({})).toBeNull();
    expect(extractBackupSessions(null)).toBeNull();
  });

  it('übersteht einen Export-Import-Durchlauf unverändert', () => {
    const s = sampleSession();
    const backup = JSON.parse(JSON.stringify(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [s] })));
    expect(backup).toMatchObject({ app: 'SchiessTagebuch', schemaVersion: 1 });
    expect(normalizeImportedSession(backup.sessions[0])).toEqual(s);
  });

  it('Ballistik: Optiken, Laufdaten und Ballistik-Angaben überstehen Export und Import (ältere Backups ohne Optiken)', () => {
    const customOptics = sanitizeOpticList([{ name: 'Testoptik 4-16x44', focalPlane: 'sfp', calibrationMag: 12, clickValue: 0.1, reticleId: 'vpa2', zeroStop: true, travelAboveZero: 8 }]);
    const customWeapons = sanitizeWeaponList([{ name: 'Testbüchse', icon: 'precision', calibers: ['.22 lr'], barrels: [{ caliber: '.22 lr', lengthMm: 500, twistIn: 16 }] }]);
    const customAmmo = sanitizeAmmoList([{ manufacturer: 'Testmarke', caliber: '.22 lr', ballistics: { dragModel: 'g1', bc: 0.12, tempCoef: 0.8 } }]);
    const backup = JSON.parse(JSON.stringify(buildBackupObject({ customWeapons, customAmmo, customOptics, sessions: [], ballisticsEnabled: true })));
    expect(mergeMasterList([], backup.customOptics, sanitizeOpticList)).toEqual(customOptics);
    expect(mergeMasterList([], backup.customWeapons, sanitizeWeaponList)).toEqual(customWeapons);
    expect(mergeMasterList([], backup.customAmmo, sanitizeAmmoList)).toEqual(customAmmo);
    expect(backup.settings).toEqual({ ballisticsEnabled: true });
    expect(planBackupSettings({}, backup.settings)).toEqual({ ballisticsEnabled: true });
    // Backup einer älteren App-Version: ohne Feld customOptics, Waffen/Munition ohne Ballistik
    const old = buildBackupObject({ customWeapons: [{ name: 'Alt', calibers: ['9x19'] }], customAmmo: [], sessions: [] });
    delete old.customOptics;
    expect(mergeMasterList([], old.customOptics, sanitizeOpticList)).toEqual([]);
    expect(sanitizeWeaponList(old.customWeapons)[0]).not.toHaveProperty('barrels');
  });

  it('Ballistik: Kombinationen überstehen Export und Import, Zusammenführen nach ID (ältere Backups ohne Kombinationen)', () => {
    const customCombos = sanitizeComboList([{
      id: 'cmb_1', weaponId: 'w_1', caliber: '.22 lr', opticId: 'opt_1', ammoId: 'ammo_1', sightHeightMm: 55, zeroDistanceM: 50,
      zeroTempC: 12, zeroPressureHpa: 980, measuredV0: 320, name: 'Test-KK', remark: 'Testmontage'
    }]);
    const backup = JSON.parse(JSON.stringify(buildBackupObject({ customWeapons: [], customAmmo: [], customCombos, sessions: [] })));
    expect(mergeMasterList([], backup.customCombos, sanitizeComboList)).toEqual(customCombos);
    // gleiche ID schon vorhanden → lokaler Stand bleibt, neue IDs kommen dazu
    const local = sanitizeComboList([{ ...customCombos[0], name: 'Lokal' }]);
    const other = { ...customCombos[0], id: 'cmb_2' };
    expect(mergeMasterList(local, [...backup.customCombos, other], sanitizeComboList).map(c => [c.id, c.name])).toEqual([['cmb_1', 'Lokal'], ['cmb_2', 'Test-KK']]);
    const old = buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [] });
    delete old.customCombos;
    expect(mergeMasterList([], old.customCombos, sanitizeComboList)).toEqual([]);
  });

  it('Ballistik Phase 3: Messpunkte und Abgleich überstehen Export und Import; fehlende Messpunkte kommen zu vorhandenen Kombinationen', () => {
    const point = (id, distanceM, upMrad, date = '2026-05-01') => ({ id, date, distanceM, upMrad, clicks: Math.round(upMrad * 10), offsetCm: -2, tempC: 6, pressureHpa: 968, humidity: 70, lookAngleDeg: 0 });
    const customCombos = sanitizeComboList([{
      id: 'cmb_1', weaponId: 'w_1', caliber: '.22 lr', opticId: 'opt_1', ammoId: 'ammo_1', zeroDistanceM: 50,
      dope: [point('dp_1', 100, 2.5), point('dp_2', 150, 5.7)],
      truing: { kind: 'v0', v0: 311.4, at: '2026-05-01', points: 2, prev: { kind: 'v0', v0: 315, at: '2026-04-01', points: 1 } }
    }]);
    const backup = JSON.parse(JSON.stringify(buildBackupObject({ customWeapons: [], customAmmo: [], customCombos, sessions: [] })));
    expect(mergeMasterList([], backup.customCombos, sanitizeComboList)).toEqual(customCombos);
    expect(customCombos[0].dope).toHaveLength(2);
    expect(customCombos[0].truing.prev).toMatchObject({ kind: 'v0', v0: 315 });
    // vorhandene Kombination mit einem eigenen Punkt: Backup-Punkte kommen dazu, Abgleich und Name bleiben lokal
    const local = sanitizeComboList([{ ...customCombos[0], name: 'Lokal', truing: null, dope: [point('dp_1', 100, 2.5), point('dp_9', 200, 9.1, '2026-06-01')] }]);
    const merged = mergeMasterList(mergeComboDope(local, backup.customCombos), backup.customCombos, sanitizeComboList);
    expect(merged).toHaveLength(1);
    expect(merged[0].name).toBe('Lokal');
    expect(merged[0].truing).toBeNull();
    expect(merged[0].dope.map(p => p.id)).toEqual(['dp_1', 'dp_2', 'dp_9']);
    // ältere Backups: Kombination ohne Messpunkte
    expect(sanitizeComboList([{ id: 'cmb_x', weaponId: 'w', opticId: 'o', ammoId: 'a' }])[0]).toMatchObject({ dope: [], truing: null });
  });

  it('V4: anderer Abgleich im Backup wird erkannt; gewählt kommen Abgleich und Häkchen, sonst bleibt der lokale', () => {
    const point = (id, use = true) => ({ id, date: '2026-12-02', distanceM: 100, upMrad: 2.5, use });
    const base = { id: 'cmb_1', weaponId: 'w_1', caliber: '.22 lr', opticId: 'opt_1', ammoId: 'ammo_1', zeroDistanceM: 50 };
    const local = sanitizeComboList([{ ...base, name: 'Lokal', dope: [point('dp_1'), point('dp_2')],
      truing: { kind: 'v0', v0: 312.4, at: '2026-12-02', points: 2 } }]);
    const file = JSON.parse(JSON.stringify(sanitizeComboList([{ ...base, dope: [point('dp_1'), point('dp_2', false), point('dp_3')],
      truing: { kind: 'v0', v0: 309.8, at: '2026-12-16', points: 2, prev: { kind: 'v0', v0: 312.4, at: '2026-12-02', points: 2 } } }])));
    const plan = planComboTruing(local, file);
    expect(plan).toEqual([{
      id: 'cmb_1', newer: 'file',
      local: { truing: local[0].truing, used: 2, total: 2 },
      file: { truing: file[0].truing, used: 2, total: 3 }
    }]);
    // nicht gewählt: wie bisher (lokaler Abgleich und Häkchen bleiben, neuer Punkt kommt dazu)
    const keep = mergeComboDope(local, file)[0];
    expect(keep.truing.v0).toBe(312.4);
    expect(keep.dope.map(p => [p.id, p.use])).toEqual([['dp_1', true], ['dp_2', true], ['dp_3', true]]);
    // gewählt (7A): Abgleich samt „vorher“ und Häkchen aus dem Backup
    const take = mergeComboDope(local, file, ['cmb_1'])[0];
    expect(take.truing).toMatchObject({ v0: 309.8, at: '2026-12-16', prev: { v0: 312.4 } });
    expect(take.dope.map(p => [p.id, p.use])).toEqual([['dp_1', true], ['dp_2', false], ['dp_3', true]]);
    expect(take.name).toBe('Lokal');
    // gleicher Abgleich, nur ein neuer Punkt: kein Vergleich nötig; ohne Abgleich auf beiden Seiten ebenso
    expect(planComboTruing(take ? [take] : [], file)).toEqual([]);
    expect(planComboTruing(sanitizeComboList([{ ...base, dope: [point('dp_1')] }]), [{ ...base, dope: [point('dp_1', false)] }])).toEqual([]);
    // nur Häkchen verschieden (bei Abgleich): erkannt, Datum gleich → newer leer
    const flags = planComboTruing(local, [{ ...local[0], dope: [point('dp_1', false), point('dp_2')] }]);
    expect(flags).toHaveLength(1);
    expect(flags[0].newer).toBe('');
  });

  it('enthält die MantisX-IDs gelöschter Einträge (bereinigt, sortiert)', () => {
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [], mantisDeletedIds: ['200', 'x', '100', '200'] }).mantisDeletedIds)
      .toEqual(['100', '200']);
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [] }).mantisDeletedIds).toEqual([]);
  });

  it('übernimmt MantisX-IDs aus einem Backup als Vereinigung (nichts geht verloren)', () => {
    expect(mergeBackupMantisIds(['100', '300'], ['200', '300', 'x'])).toEqual({ list: ['100', '200', '300'], added: 1 });
    expect(mergeBackupMantisIds(['100'], undefined)).toEqual({ list: ['100'], added: 0 });
    expect(mergeBackupMantisIds([], ['100', '100'])).toEqual({ list: ['100'], added: 1 });
  });

  it('sichert die Einstellungen (nur gültige Werte)', () => {
    const backup = buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [], mantisEnabled: true, afterSaveOffer: false, recordOptions: { period: 'year' }, activeView: 'backup' });
    // afterSaveOffer: entfernte Einstellung – wird nicht mehr gesichert
    expect(backup.settings).toEqual({ mantisEnabled: true, recordOptions: expect.objectContaining({ period: 'year', showResults: true }) });
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [] }).settings).toEqual({});
    expect(sanitizeBackupSettings({ mantisEnabled: 'ja', recordOptions: [], autoSync: false })).toEqual({});
    expect(sanitizeBackupSettings(null)).toEqual({});
  });

  it('übernimmt Einstellungen nur, wo hier noch nichts eingestellt ist und der Wert vom Standard abweicht', () => {
    const incoming = { mantisEnabled: true, afterSaveOffer: false, recordOptions: { period: '12m' } };
    // nichts gespeichert: MantisX übernehmen; Nachweis-Optionen = Standard → nichts zu tun;
    // „afterSaveOffer“ (entfernte Einstellung aus älteren Backups) wird übergangen
    expect(planBackupSettings({ mantisEnabled: null, recordOptions: null }, incoming)).toEqual({ mantisEnabled: true });
    // hier schon gesetzt (auch auf den Standard): bleibt
    expect(planBackupSettings({ mantisEnabled: false }, incoming)).toEqual({});
    // ältere Backups ohne Einstellungen
    expect(planBackupSettings({}, undefined)).toEqual({});
  });

  it('vermerkt die App-Version, mit der das Backup erstellt wurde', () => {
    const buildInfo = { version: 'a3f9c01b7e22', commit: '', date: '2026-12-08T13:11:57+01:00', pr: '' };
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [], buildInfo }))
      .toMatchObject({ appVersion: 'a3f9c01b7e22', appBuildDate: '2026-12-08T13:11:57+01:00' });
    expect(buildBackupObject({ customWeapons: [], customAmmo: [], sessions: [] }))
      .toMatchObject({ appVersion: null, appBuildDate: null });
  });

  it('ergänzt beim Import fehlende ID und Zeitstempel', () => {
    const imported = normalizeImportedSession({ weaponName: 'Test' }, '2026-01-01T00:00:00.000Z');
    expect(imported.id).toBeTruthy();
    expect(imported.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(imported.summary.totalShots).toBe(0);
    expect(normalizeImportedSession('kaputt')).toBeNull();
  });
});

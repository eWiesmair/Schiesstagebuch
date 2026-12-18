import { describe, expect, it } from 'vitest';
import { SYNC_LIST_KINDS } from '../src/js/core/journal.js';
import { MASTER_LIST_KEYS, mergeBackupMasterList, readMasterData } from '../src/js/core/masterLists.js';
import { sanitizeList } from '../src/js/core/util.js';

const fakeMeta = (values) => async (key, fallback) => (key in values ? values[key] : fallback);

describe('Stammdaten-Tabelle (core/masterLists.js)', () => {
  it('enthält genau die abgeglichenen Listen', () => {
    expect([...MASTER_LIST_KEYS].sort()).toEqual(Object.keys(SYNC_LIST_KINDS).sort());
  });

  it('readMasterData: neue App ohne Wertungsmodi und Scheiben, beides wird einmal gespeichert', async () => {
    const { values, persist } = await readMasterData(fakeMeta({}));
    MASTER_LIST_KEYS.forEach(key => expect(values[key], key).toEqual([]));
    expect(values.shooter).toBeTruthy();
    expect(Object.keys(persist).sort()).toEqual(['scoringProfiles', 'targets']);
  });

  it('readMasterData: gespeicherte Listen werden geprüft (doppelte Namen raus, sortiert)', async () => {
    const { values, persist } = await readMasterData(fakeMeta({
      customWeapons: [{ id: 'w2', name: 'Zeta' }, { id: 'w1', name: 'Alpha' }, { id: 'w3', name: 'alpha' }],
      scoringProfiles: [], targets: []
    }));
    expect(values.customWeapons.map(w => w.id)).toEqual(['w1', 'w2']);
    expect(persist).toEqual({});
  });

  it('mergeBackupMasterList: vorhandene bleiben, neue kommen dazu; unbekannte Liste → Fehler', () => {
    const local = [{ id: 'w1', name: 'Hier umbenannt' }];
    const merged = mergeBackupMasterList('customWeapons', local, [{ id: 'w1', name: 'Alt' }, { id: 'w2', name: 'Neu' }]);
    expect(merged.map(w => [w.id, w.name])).toEqual([['w1', 'Hier umbenannt'], ['w2', 'Neu']]);
    expect(() => mergeBackupMasterList('unbekannt', [], [])).toThrow();
  });
});

describe('sanitizeList (core/util.js)', () => {
  const pass = (r) => (r && r.name ? { ...r } : null);
  let n = 0;
  const newId = () => `neu${++n}`;

  it('verwirft Ungültiges und doppelte Namen, vergibt doppelte IDs neu', () => {
    const out = sanitizeList([{ id: 'a', name: 'X' }, null, { id: 'a', name: 'Y' }, { id: 'b', name: 'x' }, { id: 'c' }], pass, { newId });
    expect(out).toEqual([{ id: 'a', name: 'X' }, { id: 'neu1', name: 'Y' }]);
  });

  it('uniqueName: false behält gleiche Namen', () => {
    expect(sanitizeList([{ id: 'a', name: 'X' }, { id: 'b', name: 'X' }], pass, { newId, uniqueName: false })).toHaveLength(2);
    expect(sanitizeList('kein Array', pass, { newId })).toEqual([]);
  });
});

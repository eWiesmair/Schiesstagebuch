import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SYNC_LIST_KINDS } from '../src/js/core/journal.js';
import { MASTER_LIST_KEYS, readMasterData } from '../src/js/core/masterLists.js';
import { sanitizeList } from '../src/js/core/util.js';

const fakeMeta = (values) => async (key, fallback) => (key in values ? values[key] : fallback);

describe('Stammdaten-Tabelle (core/masterLists.js)', () => {
  it('enthält genau die abgeglichenen Listen', () => {
    expect([...MASTER_LIST_KEYS].sort()).toEqual(Object.keys(SYNC_LIST_KINDS).sort());
  });

  it('jede Liste hat einen Zähler unter Einstellungen → Datenbank → Gespeicherte Daten (ui/dbView.js)', () => {
    const html = readFileSync(new URL('../src/views/backup.html', import.meta.url), 'utf8');
    const counters = [...html.matchAll(/data-db-count="([^"]+)"/g)].map(m => m[1]);
    expect([...counters].sort()).toEqual([...MASTER_LIST_KEYS].sort());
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

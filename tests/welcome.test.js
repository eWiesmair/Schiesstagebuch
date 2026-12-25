import { describe, expect, it } from 'vitest';
import { MASTER_LIST_KEYS } from '../src/js/core/masterLists.js';
import { isAppEmpty } from '../src/js/core/welcome.js';

describe('isAppEmpty: Auswahl statt der Startseite', () => {
  const empty = { sessions: [], trash: [], shooter: null, isDirty: false, ...Object.fromEntries(MASTER_LIST_KEYS.map(k => [k, []])) };
  it('nur ohne jede Art von Daten', () => {
    expect(isAppEmpty(empty)).toBe(true);
    for (const key of ['sessions', 'trash', ...MASTER_LIST_KEYS]) expect(isAppEmpty({ ...empty, [key]: [{ id: 'a' }] }), key).toBe(false);
    expect(isAppEmpty({ ...empty, isDirty: true })).toBe(false);
    expect(isAppEmpty({ ...empty, shooter: { name: 'Max Muster' } })).toBe(false);
  });
});

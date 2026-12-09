import { describe, expect, it } from 'vitest';
import { addToTrash, daysUntilPurge, getTrashExpiry, pruneTrash, restoreTrashedSession, sanitizeTrash, TRASH_DAYS } from '../src/js/core/trash.js';

const NOW = '2026-12-09T12:00:00.000Z';
const s = (id, extra = {}) => ({ id, date: '2026-12-01', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', ...extra });

describe('Papierkorb', () => {
  it('legt Einträge mit Löschzeit ab, neueste zuerst, je ID einmal', () => {
    let trash = addToTrash([], [s('a')], '2026-12-05T10:00:00.000Z');
    trash = addToTrash(trash, [s('b'), s('a', { note: 'neu' })], NOW);
    expect(trash.map(t => t.id)).toEqual(['b', 'a']);
    expect(trash.find(t => t.id === 'a')).toMatchObject({ deletedAt: NOW, session: { note: 'neu' } });
  });

  it('verwirft unbrauchbare Einträge', () => {
    expect(sanitizeTrash([null, { deletedAt: NOW }, { session: { id: 'x' } }, { deletedAt: NOW, session: { id: ' ' } }])).toEqual([]);
    expect(sanitizeTrash('kaputt')).toEqual([]);
  });

  it('entfernt Abgelaufenes und wieder Vorhandenes', () => {
    const trash = [
      { deletedAt: '2026-11-01T12:00:00.000Z', session: s('alt') },
      { deletedAt: '2026-12-01T12:00:00.000Z', session: s('frisch') },
      { deletedAt: '2026-12-08T12:00:00.000Z', session: s('lebt') }
    ];
    expect(pruneTrash(trash, ['lebt'], NOW).map(t => t.id)).toEqual(['frisch']);
  });

  it('berechnet Ablaufdatum und verbleibende Tage', () => {
    const item = { deletedAt: '2026-12-01T12:00:00.000Z', session: s('a') };
    expect(TRASH_DAYS).toBe(30);
    expect(getTrashExpiry(item)).toBe('2026-12-31T12:00:00.000Z');
    expect(daysUntilPurge(item, NOW)).toBe(22);
    expect(daysUntilPurge({ deletedAt: '2026-10-01T00:00:00.000Z' }, NOW)).toBe(0);
  });

  it('Wiederherstellen: gleiche ID und Erstellung, Bearbeitungszeit „jetzt“, aktuelles Format', () => {
    const restored = restoreTrashedSession({ id: 'a', deletedAt: NOW, session: s('a', { weaponName: 'Glock' }) }, NOW);
    expect(restored).toMatchObject({ id: 'a', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: NOW, weaponName: 'Glock' });
    expect(restored.summary).toBeTruthy();
    expect(restored.schemaVersion).toBeGreaterThan(0);
    expect(restoreTrashedSession(null)).toBeNull();
  });
});

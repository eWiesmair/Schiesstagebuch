// Papierkorb für gelöschte Einträge (reine Funktionen, ohne DOM/IndexedDB).
// Gelöschte Einträge bleiben TRASH_DAYS Tage wiederherstellbar, danach werden sie endgültig entfernt.
import { cloneSessionToEditor } from './model.js';
import { toStoredSession } from './session.js';

export const TRASH_DAYS = 30;
// Bis Datenbank-Version 1 lag der Papierkorb als ein Meta-Wert unter diesem Schlüssel (ab 2: Store „trash“)
export const LEGACY_TRASH_META_KEY = 'trash';
const DAY_MS = 86400000;

const validIso = (v) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : '');

// Gespeicherte Liste prüfen: [{ id, deletedAt, session }], neueste Löschung zuerst, je ID nur einmal
export function sanitizeTrash(raw) {
  const byId = new Map();
  (Array.isArray(raw) ? raw : []).forEach(item => {
    if (!item || typeof item !== 'object' || !item.session || typeof item.session !== 'object') return;
    const id = String(item.session.id || '').trim();
    const deletedAt = validIso(item.deletedAt);
    if (!id || !deletedAt) return;
    const prev = byId.get(id);
    if (!prev || Date.parse(deletedAt) > Date.parse(prev.deletedAt)) byId.set(id, { id, deletedAt, session: item.session });
  });
  return [...byId.values()].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

// Einträge in den Papierkorb legen (gleiche ID: der neue Stand ersetzt den alten)
export function addToTrash(trash, sessions, nowIso = new Date().toISOString()) {
  const added = (sessions || []).filter(s => s && s.id).map(s => ({ id: s.id, deletedAt: nowIso, session: s }));
  const ids = new Set(added.map(t => t.id));
  return sanitizeTrash([...added, ...sanitizeTrash(trash).filter(t => !ids.has(t.id))]);
}

// Abgelaufene Einträge entfernen sowie solche, die wieder im Tagebuch stehen (z. B. per Import)
export function pruneTrash(trash, liveIds = [], nowIso = new Date().toISOString()) {
  const live = new Set(liveIds);
  const limit = Date.parse(nowIso) - TRASH_DAYS * DAY_MS;
  return sanitizeTrash(trash).filter(t => !live.has(t.id) && Date.parse(t.deletedAt) > limit);
}

// Datum, ab dem der Eintrag endgültig gelöscht wird (ISO)
export function getTrashExpiry(item) {
  const t = Date.parse(item && item.deletedAt);
  return Number.isFinite(t) ? new Date(t + TRASH_DAYS * DAY_MS).toISOString() : '';
}

// Ganze Tage bis zum endgültigen Löschen (mindestens 0)
export function daysUntilPurge(item, nowIso = new Date().toISOString()) {
  const expiry = Date.parse(getTrashExpiry(item));
  if (!Number.isFinite(expiry)) return 0;
  return Math.max(0, Math.ceil((expiry - Date.parse(nowIso)) / DAY_MS));
}

// Eintrag wiederherstellen: aktuelles Format, Bearbeitungszeit „jetzt“ (gilt damit als neuer als die Löschung)
export function restoreTrashedSession(item, nowIso = new Date().toISOString()) {
  const s = item && item.session;
  if (!s || !s.id) return null;
  return toStoredSession(cloneSessionToEditor(s), {
    id: s.id,
    createdAt: validIso(s.createdAt) || nowIso,
    updatedAt: nowIso
  });
}

// Änderungen am Papierkorb-Store: vorhandene Zeilen → gewünschte Liste. Liefert { puts, deletes } (nur Unterschiede).
export function diffTrash(existing, next) {
  const old = new Map((existing || []).filter(t => t && t.id).map(t => [t.id, t.deletedAt]));
  const keep = new Set((next || []).map(t => t.id));
  return {
    puts: (next || []).filter(t => old.get(t.id) !== t.deletedAt),
    deletes: [...old.keys()].filter(id => !keep.has(id))
  };
}

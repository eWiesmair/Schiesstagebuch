// Schnappschuss vor einem Import (E4): reine Funktionen, ohne DOM/IndexedDB.
//
// Vor jedem Import bzw. Zusammenführen (JSON-Backup, Stammdaten-Datei, Vorlage, MantisX, Laser) merkt sich die App
// nur die Datensätze, die der Import ändert: ihren Stand davor (null = neu dazugekommen) und den Fingerabdruck
// danach. „Rückgängig“ setzt nur Datensätze zurück, die seit dem Import unverändert sind; inzwischen bearbeitete
// bleiben (Entscheidung 4A). Neu dazugekommene Einträge gehen in den Papierkorb (5A) – außer bei MantisX/Laser
// (trashNew false): dort zählt ein Eintrag im Papierkorb als gelöscht und sperrte den erneuten Import derselben CSV.
// Gespeichert gerätebezogen unter IMPORT_UNDO_META_KEY (nicht abgeglichen, nicht im Backup); nur der letzte Import,
// höchstens IMPORT_UNDO_DAYS Tage (3A).
import { hashRecord, SYNC_LIST_KINDS } from './journal.js';
import { plural } from './format.js';

export const IMPORT_UNDO_VERSION = 1;
export const IMPORT_UNDO_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;
const isList = (key) => Object.prototype.hasOwnProperty.call(SYNC_LIST_KINDS, key);
const fingerprint = (value) => (value === null || value === undefined ? null : hashRecord(value));
const copy = (value) => (value === null || value === undefined ? null : JSON.parse(JSON.stringify(value)));

/**
 * Geänderte Datensätze zweier Listen (nach id): [{ id, before, after }] – before = Datensatz davor (null = neu),
 * after = Fingerabdruck danach (null = nicht mehr vorhanden).
 */
export function diffRecords(beforeList, afterList) {
  const byId = (list) => new Map((Array.isArray(list) ? list : []).filter(r => r && r.id).map(r => [String(r.id), r]));
  const before = byId(beforeList);
  const after = byId(afterList);
  const out = [];
  new Set([...before.keys(), ...after.keys()]).forEach(id => {
    const b = before.get(id) || null;
    const a = after.get(id) || null;
    const h = fingerprint(a);
    if (fingerprint(b) !== h) out.push({ id, before: copy(b), after: h });
  });
  return out;
}

/**
 * Schnappschuss aus dem Stand vor und nach dem Import. before/after: { sessions: [...], meta: { key: Wert } }
 * (meta: synchronisierte Meta-Schlüssel; Listen je Datensatz, alles andere als ganzer Wert).
 * Liefert null, wenn der Import nichts geändert hat.
 */
export function buildImportUndo({ label, at = new Date().toISOString(), before, after, trashNew = true }) {
  const sessions = diffRecords(before.sessions, after.sessions);
  const meta = [];
  const keys = new Set([...Object.keys(before.meta || {}), ...Object.keys(after.meta || {})]);
  keys.forEach(key => {
    const b = before.meta ? before.meta[key] : undefined;
    const a = after.meta ? after.meta[key] : undefined;
    if (isList(key)) {
      const items = diffRecords(b, a);
      if (items.length) meta.push({ key, items });
    } else if (fingerprint(b) !== fingerprint(a)) {
      meta.push({ key, before: copy(b), after: fingerprint(a) });
    }
  });
  if (!sessions.length && !meta.length) return null;
  return {
    v: IMPORT_UNDO_VERSION,
    at,
    label: String(label || 'Import').slice(0, 60),
    trashNew: trashNew !== false,
    added: sessions.filter(s => !s.before).length,
    updated: sessions.filter(s => s.before).length,
    records: meta.reduce((n, m) => n + (m.items ? m.items.length : 1), 0),
    sessions,
    meta
  };
}

const validItems = (list) => (Array.isArray(list) ? list : [])
  .filter(it => it && typeof it.id === 'string' && it.id && (it.after === null || typeof it.after === 'string')
    && (it.before === null || (typeof it.before === 'object' && !Array.isArray(it.before))));

// Gespeicherten Schnappschuss prüfen (null = keiner bzw. unbrauchbar)
export function sanitizeImportUndo(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== IMPORT_UNDO_VERSION) return null;
  if (typeof raw.at !== 'string' || !Number.isFinite(Date.parse(raw.at))) return null;
  const meta = (Array.isArray(raw.meta) ? raw.meta : []).filter(m => m && typeof m.key === 'string' && m.key)
    .map(m => (isList(m.key)
      ? { key: m.key, items: validItems(m.items) }
      : { key: m.key, before: m.before === undefined ? null : m.before, after: typeof m.after === 'string' ? m.after : null }));
  return {
    v: IMPORT_UNDO_VERSION,
    at: raw.at,
    label: String(raw.label || 'Import').slice(0, 60),
    trashNew: raw.trashNew !== false,
    added: Number.isInteger(raw.added) ? raw.added : 0,
    updated: Number.isInteger(raw.updated) ? raw.updated : 0,
    records: Number.isInteger(raw.records) ? raw.records : 0,
    sessions: validItems(raw.sessions),
    meta
  };
}

export function isImportUndoExpired(undo, nowIso = new Date().toISOString()) {
  return !undo || Date.parse(nowIso) - Date.parse(undo.at) > IMPORT_UNDO_DAYS * DAY_MS;
}

// Ein Datensatz zurück: nur wenn er seit dem Import unverändert ist (Fingerabdruck gleich)
function revertItems(items, currentList) {
  const list = (Array.isArray(currentList) ? currentList : []).map(r => r);
  const index = new Map(list.map((r, i) => [r && r.id ? String(r.id) : '', i]));
  const put = [];
  const remove = [];
  let kept = 0;
  items.forEach(it => {
    const i = index.has(it.id) ? index.get(it.id) : -1;
    const cur = i >= 0 ? list[i] : null;
    if (fingerprint(cur) !== it.after) { kept += 1; return; }
    if (it.before) {
      if (i >= 0) list[i] = copy(it.before); else list.push(copy(it.before));
      put.push(copy(it.before));
    } else if (i >= 0) {
      list[i] = null;
      remove.push(it.id);
    }
  });
  return { list: list.filter(Boolean), put, remove, kept };
}

/**
 * Plant „Rückgängig“, ohne etwas zu schreiben. current: { sessions: [...], meta: { key: Wert } } (heutiger Stand).
 * Liefert { sessions: { put, trash }, meta: { key: neuer Wert }, reverted, kept }:
 * put = Einträge mit altem Stand zurückschreiben, trash = neu importierte Einträge in den Papierkorb,
 * kept = seit dem Import bearbeitete Datensätze (bleiben).
 */
export function planImportUndo(undo, current) {
  const s = revertItems(undo.sessions, current.sessions);
  const meta = {};
  let kept = s.kept;
  let reverted = s.put.length + s.remove.length;
  undo.meta.forEach(m => {
    const cur = current.meta ? current.meta[m.key] : undefined;
    if (m.items) {
      const r = revertItems(m.items, cur);
      kept += r.kept;
      if (r.put.length || r.remove.length) {
        meta[m.key] = r.list;
        reverted += r.put.length + r.remove.length;
      }
    } else if (fingerprint(cur) === m.after) {
      meta[m.key] = copy(m.before);
      reverted += 1;
    } else {
      kept += 1;
    }
  });
  return { sessions: { put: s.put, trash: s.remove }, meta, reverted, kept };
}

// „JSON-Backup · 12 neu, 3 aktualisiert, 2 Stammdaten“ (ohne Datum)
export function describeImportUndo(undo) {
  const parts = [
    undo.added ? `${undo.added} neu` : '',
    undo.updated ? `${undo.updated} aktualisiert` : '',
    undo.records ? `${plural(undo.records, 'Stammdaten-Änderung', 'Stammdaten-Änderungen')}` : ''
  ].filter(Boolean);
  return `${undo.label} · ${parts.join(', ') || 'keine Änderungen'}`;
}

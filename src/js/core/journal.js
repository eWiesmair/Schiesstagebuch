// Änderungsprotokoll für den Cloud-Abgleich (reine Funktionen, ohne DOM/IndexedDB).
// Siehe docs/Firebase-Sync-Konzept.md, Abschnitt 7.
//
// Das Journal merkt sich je Datensatz (Eintrag, Waffe, Munition, …) einen Fingerabdruck des Inhalts,
// den Zeitpunkt der letzten Änderung und eine fortlaufende Änderungsnummer dieses Geräts. Gelöschte
// Datensätze bleiben als „Grabstein“ (Löschzeitpunkt) stehen, damit der Abgleich sie nicht zurückbringt.
// Die Datensätze selbst bleiben unverändert (Backups, Stammdaten-Dateien und Tests sind nicht betroffen).
//
// journal = { version, deviceId, seq, entries: { "kind:id": { u, h, r, d?, y?, c? } } }
//   u = Änderungszeit (ISO), h = Fingerabdruck, r = Änderungsnummer, d = Löschzeit (nur bei Grabsteinen),
//   y = Änderungsnummer, die zuletzt mit der Cloud abgeglichen wurde (fehlt/≠ r → noch hochzuladen),
//   c = Änderungszeit des Cloud-Stands beim letzten Abgleich (Basis: weicht die Cloud davon ab, wurde sie
//       inzwischen anderswo geändert → bei eigener Änderung „beide geändert“). Ältere Journale ohne c:
//       abgeglichene Einträge (y = r) nehmen u; bei ausstehenden ist die Basis unbekannt.
import { MAX_MANTIS_DELETED } from './constants.js';

const JOURNAL_VERSION = 1;
// Gespeichert (ab Datenbank-Version 2): Kopf { version, deviceId, seq } in meta, Einträge je Zeile im Store „journal“
// ({ k: "kind:id", ...Eintrag }). Bis Version 1 lag das ganze Journal als ein Meta-Wert unter LEGACY_JOURNAL_META_KEY.
export const JOURNAL_HEAD_META_KEY = 'syncJournalHead';
export const LEGACY_JOURNAL_META_KEY = 'syncJournal';

// Meta-Schlüssel der synchronisierten Stammdaten-Listen → Datensatz-Art
export const SYNC_LIST_KINDS = {
  customWeapons: 'weapon',
  customAmmo: 'ammo',
  customOptics: 'optic',
  customCombos: 'combo',
  customRanges: 'range',
  scoringProfiles: 'profile',
  targets: 'target',
  clubs: 'club',
  authorityLog: 'authority'
};
export const SHOOTER_META_KEY = 'shooterProfile';
const SHOOTER_RECORD_ID = 'me';
// MantisX-IDs gelöschter Einträge (der CSV-Import legt sie nicht erneut an): ein Datensatz „mantis:deleted“ { ids }
export const MANTIS_DELETED_META_KEY = 'mantisDeletedIds';
const MANTIS_DELETED_RECORD_ID = 'deleted';
// Geräteübergreifende Einstellungen: je Einstellung ein Datensatz „setting:<Meta-Schlüssel>“ { value }.
// Bewusst NICHT synchronisiert (gerätebezogen): automatischer Abgleich, Cloud-Zugang/Schlüssel, letztes Backup.
export const SYNC_SETTINGS = {
  mantisEnabled: 'boolean',  // Einstellungen → Funktionen: MantisX
  laserEnabled: 'boolean',   // Einstellungen → Funktionen: Laser Academy
  ballisticsEnabled: 'boolean', // Einstellungen → Funktionen: Ballistik
  recordOptions: 'object'    // Optionen des Trainingsnachweises
};
export const SYNC_SETTING_KEYS = Object.keys(SYNC_SETTINGS);
export const isSyncSettingKey = (key) => Object.prototype.hasOwnProperty.call(SYNC_SETTINGS, key);
// Entfernte Einstellungen, die ältere App-Versionen noch abgleichen (afterSaveOffer: „Nach dem Speichern Backup & PNG
// anbieten“). Sie werden weder übernommen noch gemeldet noch gelöscht: das Journal spiegelt nur den Cloud-Stand, damit
// „Cloud-Stand prüfen“ keine Abweichung zeigt und ältere Geräte ihren eigenen Wert behalten.
export const RETIRED_SYNC_SETTING_KEYS = ['afterSaveOffer'];
export const isRetiredSyncSetting = (kind, id) => kind === 'setting' && RETIRED_SYNC_SETTING_KEYS.includes(id);
const RETIRED_JOURNAL_KEYS = new Set(RETIRED_SYNC_SETTING_KEYS.map(key => `setting:${key}`));

/**
 * Wert einer synchronisierten Einstellung prüfen: gültiger Wert oder undefined (dann nicht synchronisieren bzw.
 * nicht übernehmen). Objekte werden als JSON-Kopie übernommen; die genaue Prüfung macht der jeweilige Leser.
 */
export function sanitizeSettingValue(key, value) {
  const type = isSyncSettingKey(key) ? SYNC_SETTINGS[key] : '';
  if (type === 'boolean') return typeof value === 'boolean' ? value : undefined;
  if (type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    try { return JSON.parse(JSON.stringify(value)); } catch { return undefined; }
  }
  return undefined;
}

// Alle Meta-Schlüssel, deren Änderung das Journal betrifft
export const SYNC_META_KEYS = [...Object.keys(SYNC_LIST_KINDS), SHOOTER_META_KEY, MANTIS_DELETED_META_KEY, ...SYNC_SETTING_KEYS];

// Datensatz-Art eines synchronisierten Meta-Schlüssels (sonst undefined)
export function metaKeyKind(key) {
  if (key === SHOOTER_META_KEY) return 'shooter';
  if (key === MANTIS_DELETED_META_KEY) return 'mantis';
  if (isSyncSettingKey(key)) return 'setting';
  return SYNC_LIST_KINDS[key];
}

/**
 * Journal-Ausschnitt eines synchronisierten Meta-Schlüssels: { kind } (alle Datensätze der Art liegen unter dem
 * Schlüssel) bzw. { key } (Einstellungen: mehrere Meta-Schlüssel teilen sich die Art „setting“). Sonst null.
 */
export function metaKeyScope(key) {
  if (isSyncSettingKey(key)) return { key: `setting:${key}` };
  const kind = metaKeyKind(key);
  return kind ? { kind } : null;
}

// MantisX-ID (Ziffern) oder Laser-Academy-ID mit Präfix „la:“ (eigene Nummernfolge)
const MANTIS_ID_RE = /^(?:la:)?\d{1,20}$/;
// Erst MantisX, dann Laser Academy; je Art numerisch (gleich lange Ziffernfolgen ohne führende Nullen)
const splitMantisId = (id) => (id.startsWith('la:') ? [1, id.slice(3)] : [0, id]);
const compareMantisIds = (a, b) => {
  const [ga, na] = splitMantisId(a);
  const [gb, nb] = splitMantisId(b);
  return ga - gb || na.length - nb.length || (na < nb ? -1 : na > nb ? 1 : 0);
};

/**
 * Liste gelöschter MantisX-IDs bereinigen bzw. mehrere Listen vereinigen: eindeutig, aufsteigend sortiert, höchstens
 * MAX_MANTIS_DELETED (die neuesten = größten IDs bleiben). Sortiert, damit alle Geräte denselben Stand erreichen.
 */
export function mergeMantisDeletedIds(...lists) {
  const ids = new Set();
  lists.forEach(list => (Array.isArray(list) ? list : []).forEach(v => {
    const id = String(v === null || v === undefined ? '' : v).trim().replace(/^(la:)?0+(?=\d)/, '$1');
    if (MANTIS_ID_RE.test(id)) ids.add(id);
  }));
  return [...ids].sort(compareMantisIds).slice(-MAX_MANTIS_DELETED);
}

const validIso = (v) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : '');
const time = (v) => { const t = Date.parse(v || ''); return Number.isFinite(t) ? t : 0; };

// JSON mit sortierten Schlüsseln: gleicher Inhalt → gleicher Text, unabhängig von der Reihenfolge
export function stableStringify(value) {
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const keys = Object.keys(value).filter(k => value[k] !== undefined).sort();
  return `{${keys.map(k => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

// Fingerabdruck (cyrb53, 53 Bit) des Inhalts – nur zum Erkennen von Änderungen, kein Schutz
export function hashRecord(record) {
  const str = stableStringify(record);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// Schütze gilt als vorhanden, sobald irgendein Feld (außer dem vorbelegten Land) ausgefüllt ist
export function hasShooterData(shooter) {
  return Boolean(shooter && typeof shooter === 'object'
    && Object.entries(shooter).some(([k, v]) => k !== 'country' && String(v === null || v === undefined ? '' : v).trim()));
}

/**
 * Alle synchronisierten Datensätze als flache Liste: [{ kind, id, updatedAt, record }]
 * sessions: gespeicherte Einträge; meta: { customWeapons: [...], …, shooterProfile: {...} }
 */
export function collectSyncRecords({ sessions = [], meta = {} } = {}) {
  const out = [];
  (Array.isArray(sessions) ? sessions : []).forEach(s => {
    if (s && s.id) out.push({ kind: 'session', id: String(s.id), updatedAt: validIso(s.updatedAt), record: s });
  });
  Object.entries(SYNC_LIST_KINDS).forEach(([key, kind]) => {
    const list = Array.isArray(meta[key]) ? meta[key] : [];
    list.forEach(r => {
      if (r && r.id) out.push({ kind, id: String(r.id), updatedAt: validIso(r.updatedAt), record: r });
    });
  });
  const shooter = meta[SHOOTER_META_KEY];
  if (hasShooterData(shooter)) out.push({ kind: 'shooter', id: SHOOTER_RECORD_ID, updatedAt: '', record: shooter });
  const mantisIds = mergeMantisDeletedIds(meta[MANTIS_DELETED_META_KEY]);
  if (mantisIds.length) out.push({ kind: 'mantis', id: MANTIS_DELETED_RECORD_ID, updatedAt: '', record: { ids: mantisIds } });
  SYNC_SETTING_KEYS.forEach(key => {
    const value = sanitizeSettingValue(key, meta[key]);
    if (value !== undefined) out.push({ kind: 'setting', id: key, updatedAt: '', record: { value } });
  });
  return out;
}

export function createJournal(deviceId) {
  return { version: JOURNAL_VERSION, deviceId: String(deviceId || ''), seq: 0, entries: {} };
}

// Gespeichertes Journal prüfen; Unbrauchbares wird verworfen (dann gilt beim nächsten Abgleich alles als neu)
export function sanitizeJournal(raw, deviceIdFallback = '') {
  if (!raw || typeof raw !== 'object' || raw.version !== JOURNAL_VERSION || !raw.entries || typeof raw.entries !== 'object') {
    return createJournal(raw && typeof raw.deviceId === 'string' && raw.deviceId ? raw.deviceId : deviceIdFallback);
  }
  const entries = {};
  let maxRev = 0;
  Object.entries(raw.entries).forEach(([key, e]) => {
    if (!e || typeof e !== 'object' || !/^[a-z]+:.+/.test(key)) return;
    const r = Number.isInteger(e.r) && e.r > 0 ? e.r : 0;
    const d = validIso(e.d);
    const u = validIso(e.u) || d;
    if (!r || !u) return;
    entries[key] = d ? { u, h: '', r, d } : { u, h: String(e.h || ''), r };
    if (Number.isInteger(e.y) && e.y > 0 && e.y <= r) entries[key].y = e.y;
    const c = validIso(e.c) || (entries[key].y === r ? u : '');
    if (c) entries[key].c = c;
    maxRev = Math.max(maxRev, r);
  });
  return {
    version: JOURNAL_VERSION,
    deviceId: String(raw.deviceId || deviceIdFallback || ''),
    seq: Math.max(Number.isInteger(raw.seq) ? raw.seq : 0, maxRev),
    entries
  };
}

/**
 * Journal mit dem aktuellen Datenbestand abgleichen (verändert das übergebene Journal nicht).
 * - neu oder Inhalt geändert → neue Änderungsnummer; Änderungszeit = eigene updatedAt des Datensatzes,
 *   wenn sie neuer ist als der bisherige Stand (bzw. Grabstein), sonst „jetzt“
 * - nicht mehr vorhanden → Grabstein mit Löschzeit „jetzt“
 * Liefert { journal, changed } (changed = Anzahl geänderter Einträge).
 *
 * scope (optional) begrenzt den Abgleich auf einen Ausschnitt – records enthält dann genau dessen aktuellen Stand:
 *   { keys: ["session:<id>", …] } und/oder { kinds: ["weapon", …] }. Grabsteine entstehen nur für Datensätze
 *   im Ausschnitt; alles andere bleibt unverändert (so muss beim Speichern eines Eintrags nicht alles gehasht werden).
 */
// Zuletzt abgeglichene Änderungsnummer und Cloud-Basis bleiben bei einer neuen Änderung erhalten (Datensatz war
// schon in der Cloud – wichtig für Löschungen und um „beide geändert“ zu erkennen)
const syncedRev = (prev) => ({ ...(prev && prev.y ? { y: prev.y } : {}), ...(prev && prev.c ? { c: prev.c } : {}) });

// Prüft, ob ein Journal-Schlüssel ("kind:id") im Ausschnitt liegt (ohne scope: immer)
function inScope(scope) {
  if (!scope) return () => true;
  const keys = new Set(scope.keys || []);
  const kinds = new Set(scope.kinds || []);
  return (key) => keys.has(key) || kinds.has(key.slice(0, key.indexOf(':')));
}

export function reconcileJournal(journal, records, nowIso = new Date().toISOString(), scope = null) {
  const base = sanitizeJournal(journal);
  const covers = inScope(scope);
  const now = time(nowIso);
  const entries = { ...base.entries };
  let seq = base.seq;
  let changed = 0;
  const seen = new Set();

  (records || []).forEach(({ kind, id, updatedAt, record }) => {
    const key = `${kind}:${id}`;
    if (seen.has(key) || !covers(key)) return;
    seen.add(key);
    const h = hashRecord(record);
    const prev = entries[key];
    if (prev && !prev.d && prev.h === h) return;
    const own = time(updatedAt);
    const prevStamp = prev ? time(prev.d || prev.u) : 0;
    const u = own && own > prevStamp && own <= now ? updatedAt : nowIso;
    seq += 1;
    entries[key] = { u, h, r: seq, ...syncedRev(prev) };
    changed += 1;
  });

  Object.entries(entries).forEach(([key, e]) => {
    if (seen.has(key) || e.d || !covers(key) || RETIRED_JOURNAL_KEYS.has(key)) return;
    seq += 1;
    entries[key] = { u: nowIso, h: '', r: seq, d: nowIso, ...syncedRev(e) };
    changed += 1;
  });

  return { journal: { ...base, seq, entries }, changed };
}

// Änderungen nach einer Änderungsnummer („seit Nummer X“; der Cloud-Abgleich nutzt listPendingChanges bzw. y)
export function listChangesSince(journal, sinceRev = 0) {
  const j = sanitizeJournal(journal);
  return Object.entries(j.entries)
    .filter(([, e]) => e.r > sinceRev)
    .sort((a, b) => a[1].r - b[1].r)
    .map(([key, e]) => ({ ...splitKey(key), updatedAt: e.u, deletedAt: e.d || null, rev: e.r }));
}

const splitKey = (key) => {
  const i = key.indexOf(':');
  return { kind: key.slice(0, i), id: key.slice(i + 1) };
};

// Noch nicht mit der Cloud abgeglichene Änderungen (älteste zuerst)
export function listPendingChanges(journal) {
  const j = sanitizeJournal(journal);
  return Object.entries(j.entries)
    .filter(([, e]) => e.y !== e.r)
    .sort((a, b) => a[1].r - b[1].r)
    .map(([key, e]) => ({ ...splitKey(key), updatedAt: e.u, deletedAt: e.d || null, rev: e.r }));
}

/**
 * Hochgeladene Stände als abgeglichen markieren: items = [{ kind, id, rev, cloudAt? }].
 * cloudAt = Änderungszeit, die jetzt in der Cloud steht (Standard: u des Eintrags) → neue Basis c.
 * Wurde ein Datensatz inzwischen erneut geändert (r ≠ rev), bleibt er ausstehend; die Basis rückt trotzdem nach
 * (sonst sähe der eigene hochgeladene Stand beim nächsten Abgleich wie eine fremde Änderung aus).
 */
export function markSynced(journal, items) {
  const j = sanitizeJournal(journal);
  const entries = { ...j.entries };
  (items || []).forEach(item => {
    const key = `${item.kind}:${item.id}`;
    const e = entries[key];
    if (!e) return;
    const cloudAt = validIso(item.cloudAt);
    if (e.r === item.rev) entries[key] = { ...e, y: item.rev, c: cloudAt || e.u };
    else if (cloudAt) entries[key] = { ...e, c: cloudAt };
  });
  return { ...j, entries };
}

/**
 * „Stand dieses Geräts gilt“ (Abgleich-Dialog ohne Häkchen, Nutzer D1 A): Eintrag erneut als eigene Änderung
 * vormerken – mit Zeit nach dem Cloud-Stand (die Regeln verlangen einen neueren Stand) und dem gesehenen
 * Cloud-Stand als Basis. items = [{ kind, id, expectRev, cloudAt }]; nur wenn der Eintrag seit dem Dialog
 * unverändert ist (r = expectRev). Grabsteine bleiben Grabsteine (die Löschung wird erneut hochgeladen).
 */
export function keepLocalEntries(journal, items, nowIso = new Date().toISOString()) {
  const j = sanitizeJournal(journal);
  const entries = { ...j.entries };
  let seq = j.seq;
  let kept = 0;
  (items || []).forEach(({ kind, id, expectRev, cloudAt }) => {
    const key = `${kind}:${id}`;
    const e = entries[key];
    const base = validIso(cloudAt);
    if (!e || e.r !== expectRev || !base) return;
    const stamp = time(nowIso) > time(base) ? nowIso : new Date(time(base) + 1).toISOString();
    seq += 1;
    entries[key] = e.d ? { ...e, u: stamp, d: stamp, r: seq, c: base } : { ...e, u: stamp, r: seq, c: base };
    kept += 1;
  });
  return { journal: { ...j, seq, entries }, kept };
}

/**
 * Einen aus der Cloud eingespielten Stand eintragen: gilt sofort als abgeglichen (kein Zurückschicken).
 * remote = { kind, id, updatedAt, deletedAt, record } – record ist der Datensatz, wie er lokal gespeichert wurde.
 */
export function applyRemoteEntry(journal, { kind, id, updatedAt, deletedAt = null, record = null }) {
  const j = sanitizeJournal(journal);
  const seq = j.seq + 1;
  const d = validIso(deletedAt);
  const u = validIso(updatedAt) || d;
  if (!kind || !id || !u) return j;
  const entry = d ? { u, h: '', r: seq, d, y: seq, c: u } : { u, h: hashRecord(record), r: seq, y: seq, c: u };
  return { ...j, seq, entries: { ...j.entries, [`${kind}:${id}`]: entry } };
}

/* ---------------- Speicherform (Kopf + eine Zeile je Datensatz) ---------------- */

// Kopf des Journals (ohne Einträge)
export function journalHead(journal) {
  return { version: journal.version, deviceId: journal.deviceId, seq: journal.seq };
}

// Journal aus Kopf und Zeilen zusammensetzen; ohne Kopf gibt es (noch) kein Journal → null
export function journalFromRows(head, rows = []) {
  if (!head || typeof head !== 'object') return null;
  const entries = {};
  (rows || []).forEach(row => {
    if (!row || typeof row.k !== 'string') return;
    const { k, ...entry } = row;
    entries[k] = entry;
  });
  return { version: head.version, deviceId: head.deviceId, seq: head.seq, entries };
}

const sameEntry = (a, b) => Boolean(a && b) && a.u === b.u && a.h === b.h && a.r === b.r
  && (a.d || '') === (b.d || '') && (a.y || 0) === (b.y || 0) && (a.c || '') === (b.c || '');

// Zeilen, die sich gegenüber dem vorherigen Stand geändert haben (neu oder anders) – nur diese werden geschrieben
export function changedJournalRows(before, after) {
  const prev = (before && before.entries) || {};
  return Object.entries((after && after.entries) || {})
    .filter(([k, e]) => !sameEntry(prev[k], e))
    .map(([k, e]) => ({ k, ...e }));
}

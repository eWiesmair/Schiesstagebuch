// Cloud-Abgleich: Vergleich lokal ↔ Cloud und Einspielen von Cloud-Ständen (reine Funktionen, ohne DOM/IndexedDB/Netz).
// Siehe docs/Firebase-Sync-Konzept.md, Abschnitt 7.
//
// Grundlage ist das Änderungsprotokoll (journal.js): je Datensatz „kind:id“ die Änderungszeit u (bzw. Löschzeit d).
// In der Cloud liegt je Datensatz ein Dokument mit updatedAt/deletedAt (unverschlüsselt) und dem verschlüsselten Inhalt.
// Entscheidung je Datensatz: nur eine Seite geändert → deren Stand; beide geändert bzw. in der Cloud gelöscht → wartet
// auf den Abgleich-Dialog (cloudPlan.js). „Cloud geändert“ = updatedAt ≠ Basis c im Journal (Stand beim letzten Abgleich).
import { SESSION_SCHEMA_VERSION } from './constants.js';
import {
  applyRemoteEntry, collectSyncRecords, isRetiredSyncSetting, isSyncSettingKey, MANTIS_DELETED_META_KEY, mergeMantisDeletedIds, reconcileJournal,
  sanitizeJournal, sanitizeSettingValue, SHOOTER_META_KEY, SYNC_LIST_KINDS
} from './journal.js';
import { addToTrash, sanitizeTrash } from './trash.js';
import { plural } from './format.js';

// Format, mit dem diese App-Version schreibt (Regel: ein älteres Format darf ein neueres nicht überschreiben)
export const SYNC_SCHEMA_VERSION = SESSION_SCHEMA_VERSION;
// { projectId, uid, at, uploaded, downloaded, cursor, fullAt } letzter Abgleich; cursor/fullAt: Lesezeiger (planCloudRead)
export const CLOUD_SYNC_META_KEY = 'cloudSync';

// Anzeigereihenfolge und Bezeichnungen der Datensatz-Arten
export const SYNC_KINDS = ['session', 'weapon', 'ammo', 'optic', 'combo', 'range', 'target', 'profile', 'card', 'club', 'authority', 'shooter', 'mantis', 'setting'];
export const SYNC_KIND_LABELS = {
  session: 'Einträge',
  weapon: 'Waffen',
  ammo: 'Munition',
  optic: 'Optiken',
  combo: 'Kombinationen',
  range: 'Schießstände',
  target: 'Scheiben',
  profile: 'Wertungsmodi',
  card: 'Scheibenkarten',
  club: 'Vereine',
  authority: 'Behördenkontakte',
  shooter: 'Schützendaten',
  mantis: 'Gelöschte MantisX-Sessions',
  setting: 'Einstellungen'
};

const KIND_META_KEY = Object.fromEntries(Object.entries(SYNC_LIST_KINDS).map(([key, kind]) => [kind, key]));

const time = (v) => { const t = Date.parse(v || ''); return Number.isFinite(t) ? t : 0; };
const validIso = (v) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : '');

const splitKey = (key) => {
  const i = key.indexOf(':');
  return { kind: key.slice(0, i), id: key.slice(i + 1) };
};

/**
 * Cloud-Dokument prüfen: { kind, id, updatedAt (ISO), deletedAt (ISO|null), schemaVersion, enc } oder null.
 */
export function sanitizeRemoteRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = typeof raw.kind === 'string' ? raw.kind : '';
  const id = typeof raw.id === 'string' ? raw.id : '';
  const updatedAt = validIso(raw.updatedAt);
  if (!/^[a-z]+$/.test(kind) || !id || !updatedAt) return null;
  return {
    kind,
    id,
    updatedAt,
    deletedAt: validIso(raw.deletedAt) || null,
    schemaVersion: Number.isInteger(raw.schemaVersion) ? raw.schemaVersion : 0,
    enc: typeof raw.enc === 'string' ? raw.enc : ''
  };
}

/* ---------- Lesezeiger: nur Änderungen seit dem letzten Abgleich lesen ---------- */

export const CLOUD_READ_OVERLAP_MS = 10 * 60 * 1000;          // Kontrolle: Überlappung und Wartezeit (verspätet sichtbare Schreibvorgänge)
export const CLOUD_FULL_READ_MS = 7 * 24 * 60 * 60 * 1000;    // spätestens nach 7 Tagen wieder alles lesen
export const CLOUD_OPEN_FULL_READ_MS = 24 * 60 * 60 * 1000;   // zu viele offene Datensätze: höchstens 1× am Tag alles lesen
export const CLOUD_OPEN_MAX = 20;                             // bis so viele Datensätze werden einzeln gelesen

const stringKeys = (list) => [...new Set((Array.isArray(list) ? list : []).filter(k => typeof k === 'string' && k))];

/**
 * Was aus der Cloud gelesen wird: { since, keys, check }.
 * since: ISO-Zeit (nur Dokumente mit neuerer serverTime) oder '' (alle Dokumente); keys: zusätzlich einzeln zu lesende
 * Datensätze („kind:id“); check: Die Kontrolle ist fällig – einmal, 10 min nach der letzten neu gelesenen Änderung, wird
 * ab checkFrom noch einmal gelesen (verspätet sichtbare Schreibvorgänge). Sonst wird Gelesenes nicht erneut gelesen.
 * last: letzter Abgleich dieses Geräts mit diesem Projekt/Benutzer (CLOUD_SYNC_META_KEY) oder null; last.open: nicht
 * übernommene Datensätze. keys (Option): weitere Datensätze, z. B. beim Hochladen als „inzwischen geändert“ abgelehnt.
 * Alles lesen: full (manuell „Jetzt abgleichen“), erster Abgleich, kein Lesezeiger, letzter Komplett-Abgleich zu alt,
 * zu viele keys; bei zu vielen offenen Datensätzen höchstens 1× am Tag.
 */
export function planCloudRead(last, { full = false, keys = [], now = Date.now() } = {}) {
  const cursor = time(last && last.cursor);
  const fullAt = time(last && last.fullAt);
  // Ohne Angabe (Lesezeiger einer älteren App-Version) oder bei verstellter Uhr: gleich kontrollieren
  const due = time(last && last.checkDue);
  const check = Boolean(cursor) && (last.checkFrom === undefined
    || (Boolean(last.checkFrom) && (now >= due || due > now + CLOUD_READ_OVERLAP_MS)));
  const all = { since: '', keys: [], check };
  if (full || !cursor || !fullAt || now - fullAt >= CLOUD_FULL_READ_MS) return all;
  const open = stringKeys(last.open);
  const tooManyOpen = open.length > CLOUD_OPEN_MAX;
  if (tooManyOpen && now - fullAt >= CLOUD_OPEN_FULL_READ_MS) return all;
  const single = stringKeys([...keys, ...(tooManyOpen ? [] : open)]);
  if (stringKeys(keys).length > CLOUD_OPEN_MAX) return all;
  const from = check ? (time(last.checkFrom) || cursor - CLOUD_READ_OVERLAP_MS) : cursor;
  return { since: new Date(from).toISOString(), keys: single, check };
}

/**
 * Lesestand nach einem Abgleich: { cursor: späteste gelesene serverTime, fullAt: letzter Komplett-Abgleich,
 * checkFrom/checkDue: ausstehende Kontrolle (ab wann lesen, wann fällig; '' = keine), open: „kind:id“ der nicht
 * übernommenen Datensätze }. read: Plan aus planCloudRead. unresolved: diesmal nicht übernommen (nicht entschlüsselbar,
 * gleicher Name, neuere App-Version, beim Hochladen abgelehnt) – nur sie werden beim nächsten Abgleich erneut gelesen.
 */
export function nextReadCursor(previous, { remoteList = [], read = { since: '', keys: [], check: false }, unresolved = [], at }) {
  const before = time(previous && previous.cursor);
  let max = read.since ? before : 0;
  remoteList.forEach(r => { max = Math.max(max, time(r && r.serverTime)); });

  let checkFrom = read.check ? '' : validIso(previous && previous.checkFrom);
  let checkDue = checkFrom ? validIso(previous.checkDue) : '';
  if (max > before) {
    // Neues gelesen: Kontrolle (wieder) in 10 min; eine noch ausstehende beginnt weiter an ihrer früheren Stelle
    const from = max - CLOUD_READ_OVERLAP_MS;
    checkFrom = new Date(checkFrom ? Math.min(time(checkFrom), from) : from).toISOString();
    checkDue = new Date(time(at) + CLOUD_READ_OVERLAP_MS).toISOString();
  }

  const seen = new Set([...read.keys, ...remoteList.map(r => `${r.kind}:${r.id}`)]);
  const kept = read.since ? stringKeys(previous && previous.open).filter(k => !seen.has(k)) : [];
  return {
    cursor: max ? new Date(max).toISOString() : '',
    fullAt: read.since ? validIso(previous && previous.fullAt) : validIso(at),
    checkFrom,
    checkDue,
    open: stringKeys([...kept, ...unresolved])
  };
}

/**
 * Cloud-Stand nach dem Hochladen: gelesene Dokumente, ergänzt um die hochgeladenen ([{ kind, id, updatedAt, deletedAt }]).
 * Damit lässt sich nach „Jetzt abgleichen“ vergleichen, ohne die Cloud ein zweites Mal zu lesen.
 */
export function withUploaded(remoteList, uploaded) {
  const byKey = new Map((remoteList || []).map(r => [`${r.kind}:${r.id}`, r]));
  (uploaded || []).forEach(({ kind, id, updatedAt, deletedAt }) => {
    byKey.set(`${kind}:${id}`, { kind, id, updatedAt, deletedAt: deletedAt || null, schemaVersion: SYNC_SCHEMA_VERSION, enc: '' });
  });
  return [...byKey.values()];
}

const emptyKindStats = () => ({ local: 0, cloud: 0, same: 0, upload: 0, download: 0, wait: 0 });

// Basis für das abgesicherte Hochladen (Nutzer D4 A, firebase.js putRecord): Cloud-Stand beim letzten Abgleich;
// null = war nie in der Cloud (darf dort nicht stehen); undefined = unbekannt (älteres Journal: ohne Prüfung)
const uploadBase = (e) => (e.c ? e.c : (e.y ? undefined : null));
const uploadItem = (kind, id, e) => ({ kind, id, updatedAt: e.u, deletedAt: e.d || null, rev: e.r, base: uploadBase(e) });

/**
 * Lokalen Stand (Journal) mit der Cloud vergleichen (Grundsatz Nutzer 2026-12-19: Strittiges entscheidet die App
 * nicht selbst). Je Datensatz: hier geändert = Journal ausstehend (y ≠ r); in der Cloud geändert = Cloud-Zeit weicht
 * von der Basis c ab (älteres Journal ohne c: Cloud neuer als u).
 * - nur hier geändert                    → upload
 * - nur in der Cloud geändert oder neu  → download (eindeutig, 1A)
 * - nur in der Cloud gelöscht           → cloudDeleted (wartet auf den Dialog, 1A/4A)
 * - beide geändert                      → conflicts (wartet auf den Dialog; gleicher Inhalt klärt executeSync)
 * - gleiche Zeit bzw. beide gelöscht    → markOnly (nur als abgeglichen merken)
 * MantisX-Löschliste: beide geändert → download (wird vereinigt, 6A).
 * partial: remoteList enthält nur die seit dem Lesezeiger geänderten Dokumente. Dann werden nur diese und die
 * ausstehenden lokalen Änderungen verglichen; fehlt ein ausstehender Datensatz in der Liste, wird er hochgeladen
 * (Löschung nur, wenn er schon einmal abgeglichen war) – außer er wartet schon auf eine Entscheidung (waiting).
 * Liefert {
 *   upload:   [{ kind, id, updatedAt, deletedAt, rev, base }]
 *   download: [remote + { expectRev }]     – expectRev: Änderungsnummer hier (0 = fehlt), Schutz beim Einspielen
 *   conflicts, cloudDeleted: [remote + { local: { rev, u, d, h } }]
 *   markOnly: [{ kind, id, rev, cloudAt }]
 *   newerApp: Anzahl Cloud-Stände aus einer neueren App-Version (nicht übernommen); newerKeys: deren „kind:id“
 *   byKind:   { kind: { local, cloud, same, upload, download, wait } } – local/cloud zählen vorhandene Datensätze
 *   totals:   Summen wie byKind
 * }
 */
export function compareSyncState(journal, remoteList, { partial = false, waiting = [] } = {}) {
  const j = sanitizeJournal(journal);
  const remote = new Map();
  (remoteList || []).forEach(raw => {
    const r = sanitizeRemoteRecord(raw);
    if (r) remote.set(`${r.kind}:${r.id}`, r);
  });

  const result = { upload: [], download: [], conflicts: [], cloudDeleted: [], markOnly: [], newerApp: 0, newerKeys: [], byKind: {}, totals: emptyKindStats(), partial };
  const stats = (kind) => {
    if (!result.byKind[kind]) result.byKind[kind] = emptyKindStats();
    return result.byKind[kind];
  };
  const parked = new Set(partial ? waiting : []);
  const localKeys = Object.keys(j.entries)
    .filter(key => !partial || (j.entries[key].y !== j.entries[key].r && !parked.has(key)));
  const keys = new Set([...localKeys, ...remote.keys()]);
  const newer = (key) => { result.newerApp += 1; result.newerKeys.push(key); };

  [...keys].sort().forEach(key => {
    const { kind, id } = splitKey(key);
    const local = j.entries[key];
    const cloud = remote.get(key);
    const s = stats(kind);
    if (local && !local.d) s.local += 1;
    if (cloud && !cloud.deletedAt) s.cloud += 1;
    const pending = Boolean(local) && local.y !== local.r;

    if (local && !cloud) {
      if (local.d && (!partial || !local.y)) {
        // Hier gelöscht, in der Cloud nie vorhanden: nichts hochzuladen
        if (pending) result.markOnly.push({ kind, id, rev: local.r });
        return;
      }
      // fehlt in der Cloud (bzw. nur Änderungen gelesen): eigene Änderung/Löschung hochladen
      result.upload.push(uploadItem(kind, id, local));
      s.upload += 1;
      return;
    }
    if (!local) {
      if (cloud.schemaVersion > SYNC_SCHEMA_VERSION) { newer(key); return; }
      result.download.push({ ...cloud, expectRev: 0 });
      if (!cloud.deletedAt) s.download += 1;
      return;
    }
    const tLocal = time(local.u);
    const tCloud = time(cloud.updatedAt);
    if ((local.d && cloud.deletedAt) || (tLocal === tCloud && Boolean(local.d) === Boolean(cloud.deletedAt))) {
      // Auf beiden Seiten gelöscht bzw. gleicher Stand: nur merken
      s.same += 1;
      if (pending) result.markOnly.push({ kind, id, rev: local.r, cloudAt: cloud.updatedAt });
      return;
    }
    if (cloud.schemaVersion > SYNC_SCHEMA_VERSION) { newer(key); return; }
    let cloudChanged;
    if (local.c) cloudChanged = time(local.c) !== tCloud;
    else if (local.y) cloudChanged = tCloud > tLocal; // älteres Journal: Basis unbekannt → wie bisher nach Zeit
    else cloudChanged = true;                       // hier nie abgeglichen, aber in der Cloud vorhanden
    const both = { ...cloud, local: { rev: local.r, u: local.u, d: local.d || null, h: local.h } };
    if (pending && !cloudChanged) {
      result.upload.push(uploadItem(kind, id, local));
      s.upload += 1;
    } else if (!cloudChanged) {
      s.same += 1;
    } else if (kind === 'mantis' || (!pending && !cloud.deletedAt)) {
      result.download.push({ ...cloud, expectRev: local.r });
      s.download += 1;
    } else if (!pending) {
      result.cloudDeleted.push(both);
      s.wait += 1;
    } else {
      result.conflicts.push(both);
      s.wait += 1;
    }
  });

  Object.values(result.byKind).forEach(s => {
    Object.keys(result.totals).forEach(k => { result.totals[k] += s[k]; });
  });
  return result;
}

// Schlüssel der Datensätze, die auf eine Entscheidung warten („kind:id“)
export const waitingKeys = (cmp) => [...(cmp.conflicts || []), ...(cmp.cloudDeleted || [])].map(r => `${r.kind}:${r.id}`);

// Kurztext eines Vergleichs, z. B. „3 hochladen · 2 herunterladen“ ('' = alles abgeglichen)
export function describeSyncPlan(cmp) {
  const parts = [];
  const wait = waitingKeys(cmp).length;
  if (cmp.upload.length) parts.push(`${cmp.upload.length} hochladen`);
  if (cmp.download.length) parts.push(`${cmp.download.length} herunterladen`);
  if (wait) parts.push(`${wait} zu entscheiden`);
  return parts.join(' · ');
}

// Lokalen Datensatz zu „kind:id“ finden (für das Hochladen); null = nicht (mehr) vorhanden
export function buildLocalRecordIndex({ sessions = [], meta = {} } = {}) {
  const index = new Map();
  collectSyncRecords({ sessions, meta }).forEach(r => index.set(`${r.kind}:${r.id}`, r.record));
  return index;
}

const normName = (v) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Cloud-Stände einspielen (innerhalb einer IndexedDB-Transaktion aufgerufen; prüft den Stand erneut).
 * state = { sessions: [...], meta: { customWeapons: [...], …, shooterProfile }, journal, trash }
 * items = [{ kind, id, updatedAt, deletedAt, record, expectRev? }] – record entschlüsselt (null bei Löschung);
 *   expectRev (aus dem Vergleich bzw. Dialog): nur einspielen, wenn das Journal hier noch diese Änderungsnummer hat
 *   (0 = Datensatz fehlt hier) – auch wenn der Cloud-Stand älter ist (im Dialog gewählt)
 * Liefert {
 *   sessionPuts, sessionDeletes (IDs), meta (nur geänderte Schlüssel), trash (null = unverändert), journal,
 *   applied: Anzahl übernommen, trashed: Anzahl in den Papierkorb verschoben,
 *   skipped: [{ kind, id, reason: 'name' | 'kind' }],
 *   localChanges: Anzahl beim Zusammenführen entstandener eigener Änderungen (im Journal ausstehend → hochladen)
 * }
 * Regeln: Ohne expectRev nur, wenn der Cloud-Stand neuer ist als das Journal. Gelöschte Einträge kommen in den Papierkorb,
 * gelöschte Stammdaten werden entfernt. Stammdaten mit gleichem Namen, aber anderer ID werden nicht übernommen
 * (sonst verwürfe die Bereinigung beim Laden einen davon stillschweigend).
 * MantisX-Löschliste („mantis“): Vereinigung beider Stände statt Ersetzen (IDs gehen nie verloren). Enthält die
 * Vereinigung mehr als der Cloud-Stand, gilt sie als eigene Änderung und wird beim nächsten Hochladen übertragen.
 * Einstellungen („setting“, id = Meta-Schlüssel): neuerer Stand gewinnt; unbekannte Einstellungen bzw. ungültige
 * Werte werden nicht übernommen (reason 'kind'), eine Löschung setzt die Einstellung auf den Standard zurück.
 * Entfernte Einstellungen (journal.js: RETIRED_SYNC_SETTING_KEYS) werden still übergangen (nur Journal).
 */
export function planRemoteApply(state, items, nowIso = new Date().toISOString()) {
  let journal = sanitizeJournal(state.journal);
  const sessions = new Map((state.sessions || []).filter(s => s && s.id).map(s => [String(s.id), s]));
  const sessionPuts = new Map();
  const sessionDeletes = new Set();
  const lists = {};
  const meta = {};
  let trash = null;
  let applied = 0;
  let trashed = 0;
  let localChanges = 0;
  const skipped = [];

  const listFor = (key) => {
    if (!lists[key]) lists[key] = Array.isArray(state.meta && state.meta[key]) ? [...state.meta[key]] : [];
    return lists[key];
  };

  (items || []).forEach(item => {
    const { kind, id } = item;
    const deletedAt = validIso(item.deletedAt) || null;
    const updatedAt = validIso(item.updatedAt) || deletedAt;
    if (!kind || !id || !updatedAt) return;
    const current = journal.entries[`${kind}:${id}`];
    if (Number.isInteger(item.expectRev)) {
      if ((current ? current.r : 0) !== item.expectRev) return; // seit dem Vergleich hier geändert
    } else if (current && time(current.u) >= time(updatedAt)) return; // inzwischen hier gleich oder neuer
    const record = deletedAt ? null : item.record;
    if (!deletedAt && (!record || typeof record !== 'object')) return;

    if (kind === 'session') {
      if (deletedAt) {
        const local = sessionPuts.get(id) || sessions.get(id);
        if (local) {
          trash = addToTrash(trash || sanitizeTrash(state.trash), [local], nowIso);
          sessionDeletes.add(id);
          sessionPuts.delete(id);
          trashed += 1;
        }
      } else {
        sessionPuts.set(id, record);
        sessionDeletes.delete(id);
      }
    } else if (KIND_META_KEY[kind]) {
      const key = KIND_META_KEY[kind];
      const list = listFor(key);
      const index = list.findIndex(r => r && String(r.id) === id);
      if (deletedAt) {
        if (index >= 0) list.splice(index, 1);
      } else {
        const name = normName(record.name);
        if (name && list.some(r => r && String(r.id) !== id && normName(r.name) === name)) {
          skipped.push({ kind, id, reason: 'name' });
          return;
        }
        if (index >= 0) list[index] = record;
        else list.push(record);
      }
      meta[key] = list;
    } else if (kind === 'shooter') {
      meta[SHOOTER_META_KEY] = deletedAt ? null : record;
    } else if (isRetiredSyncSetting(kind, id)) {
      // Entfernte Einstellung (ältere App-Version): nur den Cloud-Stand im Journal vermerken, nichts übernehmen
      journal = applyRemoteEntry(journal, { kind, id, updatedAt, deletedAt, record });
      return;
    } else if (kind === 'setting') {
      const value = deletedAt ? null : sanitizeSettingValue(id, record.value);
      if (!isSyncSettingKey(id) || value === undefined) {
        skipped.push({ kind, id, reason: 'kind' });
        return;
      }
      meta[id] = value;
      journal = applyRemoteEntry(journal, { kind, id, updatedAt, deletedAt, record: deletedAt ? null : { value } });
      applied += 1;
      return;
    } else if (kind === 'mantis') {
      const remoteIds = deletedAt ? [] : mergeMantisDeletedIds(record.ids);
      const local = MANTIS_DELETED_META_KEY in meta ? meta[MANTIS_DELETED_META_KEY] : state.meta && state.meta[MANTIS_DELETED_META_KEY];
      const merged = mergeMantisDeletedIds(local, remoteIds);
      meta[MANTIS_DELETED_META_KEY] = merged;
      journal = applyRemoteEntry(journal, { kind, id, updatedAt, deletedAt, record: deletedAt ? null : { ids: remoteIds } });
      if (merged.join() !== remoteIds.join()) {
        const key = `${kind}:${id}`;
        // Änderungszeit nach dem Cloud-Stand (die Regeln verlangen beim Hochladen einen neueren Stand)
        const stamp = time(nowIso) > time(updatedAt) ? nowIso : new Date(time(updatedAt) + 1).toISOString();
        journal = reconcileJournal(journal, [{ kind, id, updatedAt: '', record: { ids: merged } }], stamp, { keys: [key] }).journal;
        localChanges += 1;
      }
      applied += 1;
      return;
    } else {
      skipped.push({ kind, id, reason: 'kind' });
      return;
    }

    journal = applyRemoteEntry(journal, { kind, id, updatedAt, deletedAt, record });
    applied += 1;
  });

  return {
    sessionPuts: [...sessionPuts.values()],
    sessionDeletes: [...sessionDeletes],
    meta,
    trash,
    journal,
    applied,
    trashed,
    skipped,
    localChanges
  };
}

// Nicht übernommene Cloud-Stände je Grund (planRemoteApply → skipped): name = gleicher Name, andere ID;
// kind = Datenart oder Wert in dieser App-Version unbekannt (z. B. von einem Gerät mit neuerer App)
export function countSkipped(skipped) {
  const out = { name: 0, kind: 0 };
  (Array.isArray(skipped) ? skipped : []).forEach(s => { out[s && s.reason === 'name' ? 'name' : 'kind'] += 1; });
  return out;
}

/**
 * Status-Symbol im App-Kopf (Wolke, nur Farbe, keine Zahlen – Nutzer 2026-12-25). Liefert null (nichts anzeigen: nicht
 * eingerichtet bzw. nur als lokale Datei) oder { state, label }; label = Titel des Symbols, nennt Zahlen und nächsten Schritt:
 *   ok (grün) synchron · pending (gelb) Änderungen ausstehend oder noch nicht abgeglichen · busy (gelb, pulsiert) gleicht ab ·
 *   offline (grau, durchgestrichen) keine Verbindung, normal, kein Fehler · attention (rot) Handlung nötig: Einrichtung
 *   offen, Hinweis, Fehler oder Datensätze, die auf eine Entscheidung warten (waiting)
 */
export function describeSyncBadge({
  configured = false, step = '', online = true, busy = false, pending = 0, lastSynced = false, resultTone = '', unreachable = false,
  waiting = 0
} = {}) {
  if (!configured || step === 'unavailable') return null;
  if (step !== 'ready') return { state: 'attention', label: 'Cloud-Abgleich: Einrichtung nicht abgeschlossen – antippen' };
  if (busy) return { state: 'busy', label: 'Gleiche mit der Cloud ab …' };
  const changes = `${plural(pending, 'Änderung', 'Änderungen')} ausstehend`;
  if (resultTone === 'error') {
    return unreachable
      ? { state: 'offline', label: `Cloud nicht erreichbar – Abgleich folgt automatisch${pending ? ` (${changes})` : ''}` }
      : { state: 'attention', label: 'Letzter Abgleich fehlgeschlagen – antippen' };
  }
  if (!online) return { state: 'offline', label: `Offline – Abgleich folgt bei Verbindung${pending ? ` (${changes})` : ''}` };
  // Strittiges wartet auf den Abgleich-Dialog (Nutzer D2 A)
  if (waiting > 0) return { state: 'attention', label: `${plural(waiting, 'Datensatz wartet', 'Datensätze warten')} auf deine Entscheidung – antippen` };
  if (resultTone === 'warn') return { state: 'attention', label: 'Abgleich mit Hinweis – antippen' };
  if (pending > 0) return { state: 'pending', label: changes };
  if (!lastSynced) return { state: 'pending', label: 'Noch nicht abgeglichen' };
  return { state: 'ok', label: 'Mit der Cloud abgeglichen' };
}

// Ergebnis eines Abgleichs als kurzer Text
export function describeSyncResult({
  uploaded = 0, downloaded = 0, trashed = 0, skippedName = 0, skippedKind = 0, failed = 0, newerApp = 0, tooLarge = 0,
  waiting = 0, conflicted = 0, open = 0
} = {}) {
  const parts = [];
  if (uploaded) parts.push(`${uploaded} hochgeladen`);
  if (downloaded) parts.push(`${downloaded} heruntergeladen`);
  if (trashed) parts.push(`${trashed} in den Papierkorb`);
  if (waiting) parts.push(`${plural(waiting, 'Datensatz wartet', 'Datensätze warten')} auf deine Entscheidung („Jetzt abgleichen“)`);
  if (conflicted) parts.push(`${conflicted} inzwischen in der Cloud geändert – folgt beim nächsten Abgleich`);
  if (skippedName) parts.push(`${skippedName} nicht übernommen (gleicher Name, andere ID – bitte einen umbenennen)`);
  if (skippedKind) parts.push(`${skippedKind} nicht übernommen (in dieser App-Version unbekannt – bitte App aktualisieren)`);
  if (newerApp) parts.push(`${newerApp} aus neuerer App-Version – bitte App aktualisieren`);
  // Früher nicht übernommen und zu viele, um sie bei jedem Abgleich einzeln zu lesen (planCloudRead)
  if (open) parts.push(`${plural(open, 'Datensatz', 'Datensätze')} noch nicht übernommen – „Jetzt abgleichen“ versucht es erneut`);
  // Zu groß (verschlüsselt ≥ MAX_ENC_LENGTH): ein erneuter Abgleich hilft nicht – der Eintrag bleibt nur lokal
  if (tooLarge) parts.push(`${plural(tooLarge, 'Datensatz ist', 'Datensätze sind')} zu groß für die Cloud – nur lokal, bitte per JSON-Backup sichern (Einträge mit weniger Durchgängen/Daten aufteilen)`);
  if (failed) parts.push(`${failed} fehlgeschlagen – bitte erneut abgleichen`);
  return parts.join(' · ') || 'Alles aktuell';
}

/**
 * Lokaler Stand laut Journal: { records: vorhandene Datensätze, pending: noch nicht abgeglichene Änderungen }.
 * Löschungen von Datensätzen, die nie abgeglichen wurden, zählen nicht (es gibt nichts hochzuladen).
 */
export function summarizeLocalJournal(journal) {
  const j = sanitizeJournal(journal);
  let records = 0;
  let pending = 0;
  Object.values(j.entries).forEach(e => {
    if (!e.d) records += 1;
    if (e.y !== e.r && (!e.d || e.y)) pending += 1;
  });
  return { records, pending };
}

/* ---------- Automatischer Abgleich ---------- */

export const AUTO_SYNC_META_KEY = 'cloudAutoSync';     // false = automatischer Abgleich auf diesem Gerät aus
export const AUTO_SYNC_DEBOUNCE_MS = 2000;              // nach dem Speichern: kurz warten (mehrere Änderungen bündeln)
export const AUTO_SYNC_RESUME_MS = 2 * 60 * 1000;       // App wieder sichtbar bzw. wieder online: höchstens alle 2 min ein voller Abgleich

/**
 * Noch nicht abgeglichene Änderungen laut Journal – zum schnellen Hochladen ohne Lesen der Cloud.
 * Liefert { upload: [{ kind, id, updatedAt, deletedAt, rev, base }], markOnly: [{ kind, id, rev }] } (älteste zuerst).
 * Löschungen nie abgeglichener Datensätze werden nur markiert (in der Cloud gibt es sie nicht). Datensätze, die auf
 * eine Entscheidung warten (waiting: „kind:id“), bleiben liegen. Hat sich die Cloud seit der Basis geändert, lehnt
 * das abgesicherte Hochladen ab (bzw. die Regeln bei neuerem Stand) → dann folgt ein Abgleich.
 */
export function planPendingUpload(journal, waiting = []) {
  const parked = new Set(waiting);
  const j = sanitizeJournal(journal);
  const upload = [];
  const markOnly = [];
  Object.entries(j.entries)
    .filter(([key, e]) => e.y !== e.r && !parked.has(key))
    .sort((a, b) => a[1].r - b[1].r)
    .forEach(([key, e]) => {
      const { kind, id } = splitKey(key);
      if (e.d && !e.y) markOnly.push({ kind, id, rev: e.r });
      else upload.push(uploadItem(kind, id, e));
    });
  return { upload, markOnly };
}

/**
 * Kontowechsel: Der letzte Abgleich dieses Geräts lief mit einem anderen Konto (oder Firebase-Projekt). Dann wird
 * nicht von selbst abgeglichen – sonst landeten die Daten dieses Geräts ungefragt im neuen Konto –, sondern erst nach
 * Rückfrage. Die erste Einrichtung (noch nie abgeglichen) ist kein Wechsel.
 */
export function isAccountSwitch(last, { projectId, uid } = {}) {
  return Boolean(last && last.uid && uid && (last.uid !== uid || last.projectId !== projectId));
}

/**
 * Soll jetzt automatisch abgeglichen werden? Liefert 'full' (Cloud lesen + abgleichen; gelesen werden nur die Änderungen
 * seit dem Lesezeiger, siehe planCloudRead), 'push' (nur hochladen), 'later' (wieder online kurz nach dem letzten Abgleich:
 * nach Ablauf der 2 min nachholen, Ausstehendes gleich hochladen) oder null.
 * reason: 'start' | 'setup' | 'enable' | 'online' | 'visible' | 'change'
 * synced: auf diesem Gerät schon einmal mit diesem Projekt voll abgeglichen
 */
export function decideAutoSync({ reason, enabled, ready, online, synced, lastAttemptAt = 0, now = Date.now() }) {
  if (!enabled || !ready || !online) return null;
  // Nach dem Speichern nur hochladen – und erst, wenn der erste (ggf. bestätigte) Abgleich gelaufen ist
  if (reason === 'change') return synced ? 'push' : null;
  const recent = now - lastAttemptAt < AUTO_SYNC_RESUME_MS;
  if (reason === 'visible' && recent) return null;
  if (reason === 'online' && recent) return 'later'; // wackeliges Netz: nicht bei jedem „wieder online“ lesen
  return 'full';
}

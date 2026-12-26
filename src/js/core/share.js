// Stammdaten teilen: Export nur allgemeiner Stammdaten (ohne Trainings und persönliche Daten)
// und Import mit Aktualisierung. Einer pflegt die Daten, die anderen importieren die Datei –
// bereits übernommene Datensätze werden dabei auf den Stand der Datei gebracht.
import { sanitizeAmmoList } from './ammo.js';
import { byStatus, describeChanges, describePlanCounts, onlyLocalItem } from './importPlan.js';
import { sanitizeScoringProfileList } from './profiles.js';
import { sanitizeClubList } from './people.js';
import { sanitizeRangeList } from './ranges.js';
import { sanitizeTargetList } from './targets.js';

const SHARE_KIND = 'stammdaten';
const SHARE_SCHEMA_VERSION = 2; // 2: Scheiben nur mit Maßen, Punkte im Wertungsmodus (core/scoringSplit.js wandelt ältere um)

// Persönliche Felder eines Vereins (Mitgliedschaft) – werden nicht geteilt und beim Import behalten
export const CLUB_PRIVATE_FIELDS = ['memberNo', 'memberSince', 'licenseNo'];

// key = Feld im Store und in der Datei (wie im JSON-Backup)
export const SHARE_CATEGORIES = [
  { id: 'ranges', key: 'customRanges', label: 'Schießstände', sanitize: sanitizeRangeList, privateFields: [] },
  { id: 'ammo', key: 'customAmmo', label: 'Munition', sanitize: sanitizeAmmoList, privateFields: [] },
  { id: 'targets', key: 'targets', label: 'Scheiben', sanitize: sanitizeTargetList, privateFields: [] },
  { id: 'profiles', key: 'scoringProfiles', label: 'Wertungsmodi', sanitize: sanitizeScoringProfileList, privateFields: [] },
  { id: 'clubs', key: 'clubs', label: 'Vereine', sanitize: sanitizeClubList, privateFields: CLUB_PRIVATE_FIELDS }
];

const stripFields = (rec, fields) => {
  const out = { ...rec };
  fields.forEach(f => { if (f in out) out[f] = ''; });
  return out;
};

/**
 * Datei zum Teilen: nur die gewählten Kategorien, keine Trainings, Waffen, Schützendaten
 * oder Behördenkontakte. data: Objekt mit den Listen (z. B. der Store).
 */
export function buildShareObject(data, categoryIds, buildInfo = null, now = new Date()) {
  const out = {
    app: 'SchiessTagebuch',
    kind: SHARE_KIND,
    schemaVersion: SHARE_SCHEMA_VERSION,
    appVersion: (buildInfo && buildInfo.version) || null,
    appBuildDate: (buildInfo && buildInfo.date) || null,
    exportedAt: now.toISOString()
  };
  SHARE_CATEGORIES.filter(c => (categoryIds || []).includes(c.id)).forEach(c => {
    out[c.key] = c.sanitize(data && data[c.key]).map(rec => stripFields(rec, c.privateFields));
  });
  return out;
}

// Datei mit geteilten Stammdaten (kein vollständiges Backup)?
export function isShareFile(parsed) {
  return Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    && parsed.kind === SHARE_KIND && !Array.isArray(parsed.sessions));
}

function sameRecord(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every(k => JSON.stringify(a[k]) === JSON.stringify(b[k]));
}

/**
 * Führt geteilte Stammdaten zusammen; die Datei gilt als maßgeblicher Stand.
 * - gleiche ID, sonst gleicher Name (Groß/klein egal) -> derselbe Datensatz: Felder aus der Datei,
 *   die eigene ID bleibt (Verknüpfung der Einträge) und ebenso die privaten Felder
 * - sonst                                            -> neu hinzufügen
 * - neuer Name gehört schon einem anderen Datensatz   -> Konflikt, nichts ändern
 * include(index): nur diese Datensätze der (bereinigten) Datei übernehmen (Auswahl in der Vorschau); ohne = alle.
 * refs: Listen zum Nachschlagen von Namen in den Unterschieden (z. B. { targets } für die Scheibe eines Wertungsmodus).
 * items: je Datensatz der Datei { index, name, status: 'new' | 'changed' | 'same' | 'conflict', changes }.
 */
export function mergeSharedList(existing, incoming, sanitizeList, privateFields = [], include = null, refs = {}) {
  const result = sanitizeList(existing).map(r => ({ ...r })); // vergleichbar machen (ältere Datensätze)
  const stats = { added: 0, updated: 0, unchanged: 0, conflicts: 0 };
  const items = [];
  const nameOf = (r) => String((r && r.name) || '').toLowerCase();
  const wanted = (index) => !include || include(index);

  sanitizeList(incoming).forEach((rec, index) => {
    const key = nameOf(rec);
    const item = { index, name: rec.name, sub: '', status: 'same', changes: [] };
    items.push(item);
    let idx = result.findIndex(r => r.id === rec.id);
    if (idx < 0) idx = result.findIndex(r => nameOf(r) === key);
    if (idx < 0) {
      item.status = 'new';
      if (!wanted(index)) return;
      result.push(rec);
      stats.added += 1;
      return;
    }
    if (result.some((r, i) => i !== idx && nameOf(r) === key)) {
      item.status = 'conflict';
      item.matchedId = result[idx].id;
      stats.conflicts += 1;
      return;
    }
    const local = result[idx];
    const next = { ...rec, id: local.id };
    privateFields.forEach(f => { next[f] = local[f] === undefined ? '' : local[f]; });
    item.matchedId = local.id;
    if (sameRecord(local, next)) {
      item.sub = 'gleicher Stand';
      stats.unchanged += 1;
      return;
    }
    item.status = 'changed';
    item.changes = describeChanges(local, next, { skip: privateFields, refs });
    if (!wanted(index)) return;
    result[idx] = next;
    stats.updated += 1;
  });
  return { list: sanitizeList(result), items, ...stats };
}

/**
 * Plant den Import einer Stammdaten-Datei, ohne etwas zu schreiben.
 * Liefert je enthaltener Kategorie { id, key, label, incoming, items, list, added, updated, unchanged, conflicts }
 * (incoming = bereinigte Datensätze der Datei; items[i].index zeigt darauf). Dazu Zeilen „nur auf diesem Gerät“
 * (status onlyLocal, index „local-n“, nicht wählbar; where: „in der Datei“ / „in der Vorlage“). Sortiert wie beim Backup einspielen (core/importPlan.js).
 */
export function planSharedImport(current, parsed, where = 'in der Datei') {
  const refs = { targets: [...sanitizeTargetList(current && current.targets), ...sanitizeTargetList(parsed && parsed.targets)] };
  return SHARE_CATEGORIES
    .filter(c => parsed && Array.isArray(parsed[c.key]))
    .map(c => {
      const incoming = c.sanitize(parsed[c.key]);
      const res = mergeSharedList(current && current[c.key], incoming, c.sanitize, c.privateFields, null, refs);
      // Datensätze nur auf diesem Gerät: nur zur Info (bleiben), wie beim Backup einspielen
      // (ein gleichnamiger Datensatz der Datei zählt als vorhanden, auch wenn er wegen „Name vergeben“ nicht zugeordnet ist)
      const matched = new Set(res.items.map(it => it.matchedId).filter(Boolean));
      const names = new Set(incoming.map(r => String(r.name || '').toLowerCase()));
      const onlyLocal = c.sanitize(current && current[c.key])
        .filter(r => !matched.has(r.id) && !names.has(String(r.name || '').toLowerCase()))
        .map((r, i) => ({ ...onlyLocalItem(r.name, where), index: `local-${i}` }));
      const items = [...res.items, ...onlyLocal]
        .sort((x, y) => byStatus(x, y) || String(x.name).localeCompare(String(y.name), 'de'));
      return { id: c.id, key: c.key, label: c.label, incoming, ...res, items };
    });
}

// Auswahl-Schlüssel eines Datensatzes in der Vorschau
export const shareItemKey = (categoryId, index) => `${categoryId}:${index}`;

// Wählbar sind neue und geänderte Datensätze; vorausgewählt sind alle wählbaren (außer preselect: false; all: auch diese)
export const isSelectableShareItem = (item) => item.status === 'new' || item.status === 'changed';

export function defaultShareSelection(plan, { all = false } = {}) {
  const out = new Set();
  (plan || []).forEach(p => p.items.forEach(it => {
    if (isSelectableShareItem(it) && (all || it.preselect !== false)) out.add(shareItemKey(p.id, it.index));
  }));
  return out;
}

/**
 * Übernimmt nur die ausgewählten Datensätze (Set von shareItemKey). Liefert je Kategorie mit Änderungen
 * { id, key, label, list, added, updated }.
 */
export function applySharedSelection(current, plan, selection) {
  const out = [];
  (plan || []).forEach(p => {
    const cat = SHARE_CATEGORIES.find(c => c.id === p.id);
    if (!cat) return;
    const res = mergeSharedList(current && current[p.key], p.incoming, cat.sanitize, cat.privateFields,
      (index) => selection.has(shareItemKey(p.id, index)));
    if (res.added || res.updated) out.push({ id: p.id, key: p.key, label: p.label, list: res.list, added: res.added, updated: res.updated });
  });
  return out;
}

export function hasSharedChanges(plan) {
  return (plan || []).some(p => p.added || p.updated);
}

// Zählzeile wie beim Backup einspielen: „1 neu · 2 gleich · 1 nur auf diesem Gerät“
export function describeSharedImport(plan) {
  return describePlanCounts(plan) || 'keine Stammdaten';
}

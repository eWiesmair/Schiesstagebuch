// Stammdaten teilen: Export nur allgemeiner Stammdaten (ohne Trainings und persönliche Daten)
// und Import mit Aktualisierung. Einer pflegt die Daten, die anderen importieren die Datei –
// bereits übernommene Datensätze werden dabei auf den Stand der Datei gebracht.
import { sanitizeAmmoList } from './ammo.js';
import { sanitizeScoringProfileList } from './masterdata.js';
import { sanitizeClubList } from './people.js';
import { sanitizeRangeList } from './ranges.js';
import { sanitizeTargetList } from './targets.js';

export const SHARE_KIND = 'stammdaten';
export const SHARE_SCHEMA_VERSION = 1;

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
 */
export function mergeSharedList(existing, incoming, sanitizeList, privateFields = []) {
  const result = sanitizeList(existing).map(r => ({ ...r })); // vergleichbar machen (ältere Datensätze)
  const stats = { added: 0, updated: 0, unchanged: 0, conflicts: 0 };
  const nameOf = (r) => String((r && r.name) || '').toLowerCase();

  sanitizeList(incoming).forEach(rec => {
    const key = nameOf(rec);
    let idx = result.findIndex(r => r.id === rec.id);
    if (idx < 0) idx = result.findIndex(r => nameOf(r) === key);
    if (idx < 0) {
      result.push(rec);
      stats.added += 1;
      return;
    }
    if (result.some((r, i) => i !== idx && nameOf(r) === key)) {
      stats.conflicts += 1;
      return;
    }
    const local = result[idx];
    const next = { ...rec, id: local.id };
    privateFields.forEach(f => { next[f] = local[f] === undefined ? '' : local[f]; });
    if (sameRecord(local, next)) stats.unchanged += 1;
    else {
      result[idx] = next;
      stats.updated += 1;
    }
  });
  return { list: sanitizeList(result), ...stats };
}

/**
 * Plant den Import einer Stammdaten-Datei, ohne etwas zu schreiben.
 * Liefert je enthaltener Kategorie { id, key, label, list, added, updated, unchanged, conflicts }.
 */
export function planSharedImport(current, parsed) {
  return SHARE_CATEGORIES
    .filter(c => parsed && Array.isArray(parsed[c.key]))
    .map(c => ({ id: c.id, key: c.key, label: c.label, ...mergeSharedList(current && current[c.key], parsed[c.key], c.sanitize, c.privateFields) }));
}

export function hasSharedChanges(plan) {
  return (plan || []).some(p => p.added || p.updated);
}

// "Schießstände: 2 neu, 1 aktualisiert • Munition: 3 unverändert"
export function describeSharedImport(plan) {
  const parts = (plan || []).map(p => {
    const counts = [
      p.added ? `${p.added} neu` : '',
      p.updated ? `${p.updated} aktualisiert` : '',
      p.unchanged ? `${p.unchanged} unverändert` : '',
      p.conflicts ? `${p.conflicts} übersprungen (Name schon vergeben)` : ''
    ].filter(Boolean).join(', ');
    return `${p.label}: ${counts || 'keine'}`;
  });
  return parts.join(' • ') || 'keine Stammdaten';
}

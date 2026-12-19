// Stammdaten teilen: Export nur allgemeiner Stammdaten (ohne Trainings und persönliche Daten)
// und Import mit Aktualisierung. Einer pflegt die Daten, die anderen importieren die Datei –
// bereits übernommene Datensätze werden dabei auf den Stand der Datei gebracht.
import { sanitizeAmmoList } from './ammo.js';
import { sanitizeScoringProfileList } from './masterdata.js';
import { sanitizeClubList } from './people.js';
import { getOpeningRows, sanitizeRangeList } from './ranges.js';
import { sanitizeTargetList } from './targets.js';

const SHARE_KIND = 'stammdaten';
const SHARE_SCHEMA_VERSION = 1;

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

// Feldnamen für die Unterschiede in der Import-Vorschau (Schießstände, Munition, Scheiben, Wertungsmodi, Vereine)
export const SHARE_FIELD_LABELS = {
  name: 'Name', street: 'Straße', zip: 'PLZ', city: 'Ort', country: 'Land', homepage: 'Homepage', phone: 'Telefon',
  email: 'E-Mail', contact: 'Ansprechpartner', federation: 'Verband',
  openingHours: 'Öffnungszeiten', closedOnHolidays: 'An Feiertagen geschlossen', appointmentOnly: 'Nur nach Voranmeldung',
  openingNote: 'Hinweis Öffnungszeiten', distances: 'Distanzen',
  manufacturer: 'Hersteller', product: 'Produkt', caliber: 'Kaliber', bulletType: 'Geschossart', bulletWeight: 'Geschossgewicht',
  velocityClass: 'Geschwindigkeitsklasse', velocity: 'Geschwindigkeit', velocityUnit: 'Einheit Geschwindigkeit',
  articleNo: 'Artikelnummer', lotNo: 'Losnummer', packSize: 'Packungsgröße', remark: 'Bemerkung',
  code: 'Kennung', scaled: 'Maßstabsgetreu', ringMax: 'Höchstwert', innerLabel: 'Bezeichnung Mitte', innerScoring: 'Wertung Mitte',
  rings: 'Ringe', topDiameter: 'Durchmesser (mm)', ringWidth: 'Ringbreite (mm)', innerDiameter: 'Innenzehner (mm)',
  blackFrom: 'Spiegel ab Ring',
  mode: 'Wertung', ipscFactor: 'IPSC-Faktor', targetType: 'Zielscheiben-Art', targetId: 'Scheibe',
  sortRoundHitsDesc: 'Treffer absteigend sortieren', showXCount: 'Innenzehner zählen'
};

const isEmptyValue = (v) => v === null || v === undefined || v === ''
  || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && v !== null && !Object.keys(v).length);

// Wert für die Anzeige der Unterschiede: leer → „—“, Öffnungszeiten je Tag, Listen mit Komma
export function formatShareValue(field, value) {
  if (isEmptyValue(value)) return '—';
  if (typeof value === 'boolean') return value ? 'ja' : 'nein';
  if (field === 'openingHours') return getOpeningRows(value).map(r => `${r.day} ${r.time}`).join(', ') || '—';
  if (Array.isArray(value)) return value.map(String).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

// Geänderte Felder (ohne ID und private Felder): [{ field, label, from, to }]
export function describeRecordChanges(local, next, privateFields = []) {
  const skip = new Set(['id', ...privateFields]);
  const keys = [...new Set([...Object.keys(local || {}), ...Object.keys(next || {})])].filter(k => !skip.has(k));
  return keys
    .filter(k => JSON.stringify(local[k]) !== JSON.stringify(next[k]))
    .map(k => ({ field: k, label: SHARE_FIELD_LABELS[k] || k, from: formatShareValue(k, local[k]), to: formatShareValue(k, next[k]) }));
}

/**
 * Führt geteilte Stammdaten zusammen; die Datei gilt als maßgeblicher Stand.
 * - gleiche ID, sonst gleicher Name (Groß/klein egal) -> derselbe Datensatz: Felder aus der Datei,
 *   die eigene ID bleibt (Verknüpfung der Einträge) und ebenso die privaten Felder
 * - sonst                                            -> neu hinzufügen
 * - neuer Name gehört schon einem anderen Datensatz   -> Konflikt, nichts ändern
 * include(index): nur diese Datensätze der (bereinigten) Datei übernehmen (Auswahl in der Vorschau); ohne = alle.
 * items: je Datensatz der Datei { index, name, status: 'new' | 'changed' | 'same' | 'conflict', changes }.
 */
export function mergeSharedList(existing, incoming, sanitizeList, privateFields = [], include = null) {
  const result = sanitizeList(existing).map(r => ({ ...r })); // vergleichbar machen (ältere Datensätze)
  const stats = { added: 0, updated: 0, unchanged: 0, conflicts: 0 };
  const items = [];
  const nameOf = (r) => String((r && r.name) || '').toLowerCase();
  const wanted = (index) => !include || include(index);

  sanitizeList(incoming).forEach((rec, index) => {
    const key = nameOf(rec);
    const item = { index, name: rec.name, status: 'same', changes: [] };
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
      stats.conflicts += 1;
      return;
    }
    const local = result[idx];
    const next = { ...rec, id: local.id };
    privateFields.forEach(f => { next[f] = local[f] === undefined ? '' : local[f]; });
    if (sameRecord(local, next)) {
      stats.unchanged += 1;
      return;
    }
    item.status = 'changed';
    item.changes = describeRecordChanges(local, next, privateFields);
    if (!wanted(index)) return;
    result[idx] = next;
    stats.updated += 1;
  });
  return { list: sanitizeList(result), items, ...stats };
}

/**
 * Plant den Import einer Stammdaten-Datei, ohne etwas zu schreiben.
 * Liefert je enthaltener Kategorie { id, key, label, incoming, items, list, added, updated, unchanged, conflicts }
 * (incoming = bereinigte Datensätze der Datei; items[i].index zeigt darauf).
 */
export function planSharedImport(current, parsed) {
  return SHARE_CATEGORIES
    .filter(c => parsed && Array.isArray(parsed[c.key]))
    .map(c => {
      const incoming = c.sanitize(parsed[c.key]);
      return { id: c.id, key: c.key, label: c.label, incoming, ...mergeSharedList(current && current[c.key], incoming, c.sanitize, c.privateFields) };
    });
}

// Auswahl-Schlüssel eines Datensatzes in der Vorschau
export const shareItemKey = (categoryId, index) => `${categoryId}:${index}`;

// Wählbar sind neue und geänderte Datensätze; vorausgewählt sind alle wählbaren (außer preselect: false)
export const isSelectableShareItem = (item) => item.status === 'new' || item.status === 'changed';

export function defaultShareSelection(plan) {
  const out = new Set();
  (plan || []).forEach(p => p.items.forEach(it => {
    if (isSelectableShareItem(it) && it.preselect !== false) out.add(shareItemKey(p.id, it.index));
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

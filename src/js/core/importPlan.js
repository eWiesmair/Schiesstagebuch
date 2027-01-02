// Gemeinsame Bausteine der Abgleich-Pläne (Backup einspielen: core/backupPlan.js, Stammdaten-Datei/Vorlage:
// core/share.js): Feldnamen, Werte für die Anzeige, Unterschiede „alt → neu“, Sortierung nach Status, Zählzeile.
// Dialog: ui/sharedImport.js. Status je Datensatz: new · changed · merge · conflict · same · onlyLocal.
import { formatCount, formatShortDate } from './format.js';
import { stableStringify } from './journal.js';
import { getOpeningRows } from './ranges.js';
import { formatMaintenanceValue } from './maintenance.js';
import { sanitizeTruing } from './combos.js';
import { formatDrops, formatWindRows, opticReticleLabel, RETICLE_NUMBERS, RING_SHAPES } from './ownReticles.js';

export const same = (a, b) => stableStringify(a) === stableStringify(b);
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

// Feldnamen der Stammdaten-Datei (Schießstände, Munition, Scheiben, Wertungsmodi, Vereine)
export const SHARE_FIELD_LABELS = {
  name: 'Name', street: 'Straße', zip: 'PLZ', city: 'Ort', country: 'Land', homepage: 'Homepage', phone: 'Telefon',
  email: 'E-Mail', contact: 'Ansprechpartner', federation: 'Verband',
  openingHours: 'Öffnungszeiten', closedOnHolidays: 'An Feiertagen geschlossen', appointmentOnly: 'Nur nach Voranmeldung',
  openingNote: 'Hinweis Öffnungszeiten', distances: 'Distanzen',
  manufacturer: 'Hersteller', product: 'Produkt', caliber: 'Kaliber', bulletType: 'Geschossart', bulletWeight: 'Geschossgewicht',
  velocityClass: 'Geschwindigkeitsklasse', velocity: 'Geschwindigkeit', velocityUnit: 'Einheit Geschwindigkeit',
  articleNo: 'Artikelnummer', lotNo: 'Losnummer', packSize: 'Packungsgröße', remark: 'Bemerkung',
  code: 'Kennung', ringMax: 'Höchstwert', innerLabel: 'Bezeichnung Mitte', innerScoring: 'Punkte',
  rings: 'Ringe', topDiameter: 'Durchmesser (mm)', ringWidth: 'Ringbreite (mm)', innerDiameter: 'Innenzehner (mm)',
  blackFrom: 'Spiegel ab Ring',
  kind: 'Art der Scheibe', halfMm: 'Raster von der Mitte (mm)', stepMm: 'Rasterweite (mm)', boldEvery: 'Dicke Linie alle (Felder)',
  diamondMm: 'Raute (mm)', diamondInnerMm: 'Innenraute (mm)', ringMm: 'Ring in der Raute (mm)',
  mode: 'Wertung', ipscFactor: 'IPSC-Faktor', targetType: 'Zielscheiben-Art', targetId: 'Scheibe', profileId: 'Wertungsmodus',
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

// Weitere Feldnamen (Backup: Waffen, Optiken, Kombinationen, Behördenkontakte, Schütze)
export const FIELD_LABELS = {
  name: 'Name', icon: 'Art', calibers: 'Kaliber', barrels: 'Läufe', caliber: 'Kaliber', remark: 'Bemerkung',
  catalogId: 'Katalog', focalPlane: 'Bildebene', calibrationMag: 'Kalibrier-Vergrößerung', magMin: 'Vergrößerung von',
  magMax: 'Vergrößerung bis', unit: 'Einheit', clickValue: 'Klickwert', travelElevation: 'Verstellweg Höhe',
  travelWindage: 'Verstellweg Seite', zeroStop: 'Zero-Stop', travelAboveZero: 'Verstellweg über Null',
  turretCaps: 'Turmkappen', reticleId: 'Absehen', reticleName: 'Absehen',
  // Absehen (core/ownReticles.js)
  maker: 'Hersteller', drops: 'Fallpunkte', windRows: 'Windpunkte', ringShape: 'Kreis: Form', postLine: 'Feine Linie bis zum Balken',
  source: 'Quelle', verified: 'Mit der Herstellerzeichnung verglichen',
  ...Object.fromEntries(Object.entries(RETICLE_NUMBERS).map(([key, [, , label]]) => [key, label])),
  weaponId: 'Waffe', opticId: 'Optik', ammoId: 'Munition', sightHeightMm: 'Visierhöhe (mm)', zeroDistanceM: 'Fleck (m)',
  zeroTempC: 'Temperatur Fleck (°C)', zeroPressureHpa: 'Luftdruck Fleck (hPa)', measuredV0: 'V0 gemessen (m/s)',
  zeroGee: 'Auf GEE eingeschossen', geeCheckM: 'Einschießen auf (m)',
  rangeId: 'Schießstand', distance: 'Distanz', printedAs: 'Gedruckt als',
  maintenance: 'Wartung', shotsBefore: 'Schuss vor der App', cleanAfterShots: 'Reinigung nach (Schuss)', cleanAfterMonths: 'Reinigung nach (Monaten)',
  truing: 'Abgleich', dopeUse: 'Im Abgleich verwendet',
  date: 'Datum', type: 'Art', authority: 'Behörde', person: 'Person', reference: 'Aktenzeichen', subject: 'Betreff',
  result: 'Ergebnis', followUp: 'Wiedervorlage', note: 'Notiz',
  birthDate: 'Geburtsdatum', permitNo: 'Waffenpass / WBK', memberNo: 'Mitgliedsnummer', memberSince: 'Mitglied seit',
  licenseNo: 'Lizenznummer'
};
export const fieldLabel = (field) => FIELD_LABELS[field] || SHARE_FIELD_LABELS[field] || field;

// Wert für die Anzeige; Verweise (Waffe, Optik, Munition, Scheibe, Wertungsmodus, Schießstand) mit Namen; Objekte/Listen von Objekten nur als „vorhanden“
// refs: { weapons, optics, reticles, ammo, targets, profiles, ranges } (Listen zum Nachschlagen der Namen)
export function formatValue(field, value, refs = {}) {
  if (field === 'kind' && (value === 'grid' || value === undefined)) return value === 'grid' ? 'Raster' : 'Ringe'; // Art der Scheibe
  if (field === 'truing') {
    const t = sanitizeTruing(value);
    if (!t) return 'kein Abgleich';
    const v = t.kind === 'v0' ? `V0 ${String(t.v0).replace('.', ',')} m/s` : `BC-Faktor ${String(t.bcFactor).replace('.', ',')}`;
    return t.at ? `${v} (${formatShortDate(t.at)})` : v;
  }
  if (field === 'maintenance' || field === 'shotsBefore') return formatMaintenanceValue(field, value);
  if (field === 'drops') return formatDrops(value) || '—';
  if (field === 'windRows') return formatWindRows(value) || '—';
  if (field === 'ringShape') return RING_SHAPES.find(s => s.id === value)?.label || '—';
  const refList = { weaponId: refs.weapons, opticId: refs.optics, ammoId: refs.ammo, targetId: refs.targets, profileId: refs.profiles, rangeId: refs.ranges }[field];
  if (field === 'targetId' && !value) return 'ohne Scheibe';
  if (field === 'innerScoring') return { x: 'Innenzone als X', plus: 'Innenzone als eigene Zahl' }[value] || '—';
  if (refList) {
    const rec = refList.find(r => r.id === value);
    return rec ? rec.name : (value ? 'unbekannt' : '—');
  }
  if (field === 'openingHours') return formatShareValue(field, value);
  if (isObject(value) || (Array.isArray(value) && value.some(v => v && typeof v === 'object'))) {
    return (Array.isArray(value) ? value.length : Object.keys(value).length) ? 'vorhanden' : '—';
  }
  return formatShareValue(field, value);
}

// Geänderte Felder (ohne ID, updatedAt und skip): [{ field, label, from, to }]
export function describeChanges(local, next, { skip = [], refs = {} } = {}) {
  const ignore = new Set(['id', 'updatedAt', ...skip]);
  return [...new Set([...Object.keys(local || {}), ...Object.keys(next || {})])]
    .filter(k => !ignore.has(k) && !same(local[k], next[k]))
    // Absehen einer Optik: Verweis und Name in einer Zeile
    .filter((k, _, all) => k !== 'reticleName' || !all.includes('reticleId'))
    .map(k => {
      const value = (rec) => (k === 'reticleId' ? opticReticleLabel(rec, refs.reticles) || '—' : formatValue(k, rec[k], refs));
      let from = value(local);
      let to = value(next);
      if (from === to) { from = 'bisher'; to = 'geändert'; }
      return { field: k, label: fieldLabel(k), from, to };
    });
}

// Reihenfolge im Dialog: erst Wählbares, dann Info
const STATUS_RANK = { new: 0, changed: 1, merge: 2, conflict: 3, same: 4, onlyLocal: 5, info: 6 };
export const byStatus = (a, b) => (STATUS_RANK[a.status] - STATUS_RANK[b.status]);

// Datensatz, der nur auf diesem Gerät steht (bleibt; where = „im Backup“ / „in der Datei“)
export const onlyLocalItem = (name, where) => ({ name, sub: `fehlt ${where}`, status: 'onlyLocal', changes: [], note: 'Bleibt auf diesem Gerät.' });

// Zählzeile: „2 neu · 1 geändert · 3 gleich · 1 nur auf diesem Gerät“ (nur vorkommende)
export function describePlanCounts(plan) {
  const all = (plan || []).flatMap(p => p.items);
  const n = (s) => all.filter(it => it.status === s).length;
  return [
    n('new') ? `${formatCount(n('new'))} neu` : '',
    n('changed') ? `${formatCount(n('changed'))} geändert` : '',
    n('merge') ? `${formatCount(n('merge'))} ergänzt` : '',
    n('same') ? `${formatCount(n('same'))} gleich` : '',
    n('onlyLocal') ? `${formatCount(n('onlyLocal'))} nur auf diesem Gerät` : '',
    n('conflict') ? `${formatCount(n('conflict'))} Name vergeben` : ''
  ].filter(Boolean).join(' · ');
}

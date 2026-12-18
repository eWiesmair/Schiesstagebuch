// Stammdaten Kombination (Ballistik): Waffe + Kaliber + Optik + Munition mit Visierhöhe, Fleck-Entfernung,
// Fleck-Wetter und gemessener V0. Verweise über die IDs der Stammdaten; Zahlen als Zahl (null = keine Angabe).
// Dazu (Phase 3, Schema 7) Messpunkte am Stand (`dope`) und der Abgleich der Rechnung daran (`truing`).
import { normalizeCaliber } from './ammo.js';
import { createId } from './model.js';
import { toNumberOrNull } from './optics.js';
import { formatPlain } from './format.js';

const clean = (v, max) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
const MS_PER_FPS = 0.3048;

export function sanitizeCombo(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const weaponId = clean(raw.weaponId, 80);
  const opticId = clean(raw.opticId, 80);
  const ammoId = clean(raw.ammoId, 80);
  if (!weaponId || !opticId || !ammoId) return null;
  return {
    id: clean(raw.id, 80) || `cmb_${createId()}`,
    name: clean(raw.name, 120), // leer = Name aus Waffe · Optik · Munition
    weaponId,
    caliber: clean(raw.caliber, 40),
    opticId,
    ammoId,
    sightHeightMm: toNumberOrNull(raw.sightHeightMm, 5, 200),
    zeroDistanceM: toNumberOrNull(raw.zeroDistanceM, 5, 2000),
    zeroTempC: toNumberOrNull(raw.zeroTempC, -40, 60),
    zeroPressureHpa: toNumberOrNull(raw.zeroPressureHpa, 500, 1100),
    measuredV0: toNumberOrNull(raw.measuredV0, 30, 2000), // m/s
    remark: clean(raw.remark, 160),
    dope: sanitizeDope(raw.dope),
    truing: sanitizeTruing(raw.truing)
  };
}

/* ------------------------------ Messpunkte (DOPE) ------------------------------ */
export const MAX_DOPE_POINTS = 60;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const round = (n, digits) => (n === null ? null : Number(n.toFixed(digits)));
const intOrNull = (v, min, max) => {
  const n = toNumberOrNull(v, min, max);
  return n === null ? null : Math.round(n);
};

/**
 * Messpunkt: an diesem Tag auf distanceM war upMrad Höhe nötig (Winkel in mrad, + = höher; aus den gedrehten
 * Klicks und der Lage der Gruppe). clicks/offsetCm nur zur Anzeige (offsetCm + = Gruppe lag hoch).
 * Wetter und Schusswinkel des Tages; use = im Abgleich verwenden; sessionId = Tagebuch-Eintrag (leer = Rechner).
 */
export function sanitizeDopePoint(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const distanceM = intOrNull(raw.distanceM, 5, 2000);
  const upMrad = toNumberOrNull(raw.upMrad, -60, 60);
  const date = typeof raw.date === 'string' && ISO_DAY.test(raw.date) ? raw.date : '';
  if (distanceM === null || upMrad === null || !date) return null;
  return {
    id: clean(raw.id, 80) || `dp_${createId()}`,
    date,
    distanceM,
    upMrad: round(upMrad, 3),
    clicks: intOrNull(raw.clicks, -3000, 3000),
    offsetCm: round(toNumberOrNull(raw.offsetCm, -500, 500), 1),
    tempC: round(toNumberOrNull(raw.tempC, -40, 60), 1),
    pressureHpa: round(toNumberOrNull(raw.pressureHpa, 500, 1100), 1),
    humidity: round(toNumberOrNull(raw.humidity, 0, 100), 0),
    lookAngleDeg: round(toNumberOrNull(raw.lookAngleDeg, -60, 60) ?? 0, 1),
    use: raw.use !== false,
    sessionId: clean(raw.sessionId, 100)
  };
}

// Gültige Punkte, IDs eindeutig, nach Datum und Entfernung sortiert; bei mehr als MAX_DOPE_POINTS fallen die ältesten weg
export function sanitizeDope(list) {
  const ids = new Set();
  const out = [];
  (Array.isArray(list) ? list : []).forEach(raw => {
    const p = sanitizeDopePoint(raw);
    if (!p) return;
    if (ids.has(p.id)) p.id = `dp_${createId()}`;
    ids.add(p.id);
    out.push(p);
  });
  out.sort((a, b) => a.date.localeCompare(b.date) || a.distanceM - b.distanceM);
  return out.slice(-MAX_DOPE_POINTS);
}

// Nötige Höhe in mrad: gedrehte Klicks × Klickwert (in mrad) + Lage der Gruppe (tief → mehr Höhe nötig)
export function dopeNeededMrad({ clicks, clickMrad, offsetCm = 0, distanceM }) {
  if (!Number.isFinite(clicks) || !Number.isFinite(clickMrad) || !(distanceM > 0)) return null;
  const off = Number.isFinite(offsetCm) ? offsetCm : 0;
  return clicks * clickMrad - (off * 10) / distanceM;
}

export function addDopePoint(combo, raw) {
  const point = sanitizeDopePoint(raw);
  if (!point) return null;
  return { ...combo, dope: sanitizeDope([...(combo.dope || []), point]) };
}

export function removeDopePoint(combo, pointId) {
  return { ...combo, dope: (combo.dope || []).filter(p => p.id !== pointId) };
}

// Backup-Import: vorhandene Kombination bleibt, fehlende Messpunkte (nach ID) kommen dazu.
// takeTruing: IDs, bei denen der Nutzer den Abgleich aus dem Backup gewählt hat (V4) – dann kommen Abgleich (samt
// „vorher“-Stand) und die Häkchen „im Abgleich verwenden“ der gemeinsamen Messpunkte aus dem Backup (7A).
export function mergeComboDope(local, incoming, takeTruing = []) {
  const list = Array.isArray(local) ? local : [];
  const take = new Set(takeTruing);
  const extra = new Map();
  (Array.isArray(incoming) ? incoming : []).forEach(c => { if (c && typeof c === 'object' && c.id) extra.set(String(c.id).trim(), c); });
  return list.map(c => {
    const other = extra.get(c.id);
    if (!other) return c;
    const more = Array.isArray(other.dope) ? other.dope : [];
    const have = new Set((c.dope || []).map(p => p.id));
    const fresh = more.filter(p => p && !have.has(String(p.id || '').trim()));
    let next = fresh.length ? { ...c, dope: sanitizeDope([...(c.dope || []), ...fresh]) } : c;
    if (take.has(c.id)) {
      const use = new Map(sanitizeDope(more).map(p => [p.id, p.use]));
      next = { ...next, truing: sanitizeTruing(other.truing), dope: next.dope.map(p => (use.has(p.id) ? { ...p, use: use.get(p.id) } : p)) };
    }
    return next;
  });
}

// Kurzfassung des Abgleichs einer Kombination für den Vergleich beim Import
function truingSide(combo, sharedIds) {
  const dope = combo.dope || [];
  return {
    truing: combo.truing || null,
    used: dope.filter(p => p.use).length,
    total: dope.length,
    off: dope.filter(p => sharedIds.has(p.id) && !p.use).map(p => p.id).sort()
  };
}

/**
 * V4: Kombinationen, deren Abgleich im Backup anders ist als hier (Abgleich selbst oder Häkchen „im Abgleich
 * verwenden“ gemeinsamer Messpunkte, sofern eine Seite abgeglichen ist). Liefert
 * [{ id, local, file, newer: 'file' | 'local' | '' }] – local/file: { truing, used, total }; newer nach Abgleich-Datum.
 */
export function planComboTruing(local, incoming) {
  const files = new Map(sanitizeComboList(incoming).map(c => [c.id, c]));
  const out = [];
  (Array.isArray(local) ? local : []).forEach(c => {
    const other = files.get(c.id);
    if (!other || (!c.truing && !other.truing)) return;
    const shared = new Set((c.dope || []).map(p => p.id).filter(id => (other.dope || []).some(p => p.id === id)));
    const a = truingSide(c, shared);
    const b = truingSide(other, shared);
    if (JSON.stringify([a.truing, a.off]) === JSON.stringify([b.truing, b.off])) return;
    const at = (t) => (t && t.at) || '';
    const newer = at(b.truing) > at(a.truing) ? 'file' : at(a.truing) > at(b.truing) ? 'local' : '';
    out.push({ id: c.id, local: { truing: a.truing, used: a.used, total: a.total }, file: { truing: b.truing, used: b.used, total: b.total }, newer });
  });
  return out;
}

/* --------------------------------- Abgleich --------------------------------- */
// Abgleich an den Messpunkten: kind 'v0' (wirksame V0) oder 'bc' (BC-Faktor bei gemessener V0); prev = Stand davor
function sanitizeTruingCore(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const kind = raw.kind === 'bc' ? 'bc' : raw.kind === 'v0' ? 'v0' : null;
  if (!kind) return null;
  const v0 = round(toNumberOrNull(raw.v0, 30, 2000), 1);
  const bcFactor = round(toNumberOrNull(raw.bcFactor, 0.3, 3), 4);
  if (kind === 'v0' ? v0 === null : bcFactor === null) return null;
  return {
    kind,
    v0: kind === 'v0' ? v0 : null,
    bcFactor: kind === 'bc' ? bcFactor : null,
    at: typeof raw.at === 'string' && ISO_DAY.test(raw.at) ? raw.at : '',
    points: intOrNull(raw.points, 0, MAX_DOPE_POINTS) ?? 0
  };
}

export function sanitizeTruing(raw) {
  const t = sanitizeTruingCore(raw);
  if (!t) return null;
  return { ...t, prev: sanitizeTruingCore(raw.prev) };
}

// Entfernt unbrauchbare Einträge, vergibt fehlende/doppelte IDs (Reihenfolge bleibt)
export function sanitizeComboList(list) {
  const out = [];
  const ids = new Set();
  (Array.isArray(list) ? list : []).forEach(raw => {
    const c = sanitizeCombo(raw);
    if (!c) return;
    if (ids.has(c.id)) c.id = `cmb_${createId()}`;
    ids.add(c.id);
    out.push(c);
  });
  return out;
}

/**
 * Geschwindigkeit lesen: "327", "327 m/s", "1073 fps" → m/s (gerundet auf 0,1).
 * Liefert { value } (null bei leer) oder null (ungültig).
 */
export function parseVelocityText(text) {
  const s = String(text === null || text === undefined ? '' : text).trim().toLowerCase();
  if (!s) return { value: null };
  const m = s.match(/^(\d+(?:[.,]\d+)?)\s*(m\/s|ms|fps|ft\/s)?$/);
  if (!m) return null;
  let n = Number(m[1].replace(',', '.'));
  if (m[2] === 'fps' || m[2] === 'ft/s') n *= MS_PER_FPS;
  if (!Number.isFinite(n) || n < 30 || n > 2000) return null;
  return { value: Math.round(n * 10) / 10 };
}

// Verweise einer Kombination auflösen (fehlende Stammdaten → null)
export function resolveCombo(combo, { weapons = [], optics = [], ammo = [] } = {}) {
  const weapon = weapons.find(w => w.id === combo.weaponId) || null;
  const optic = optics.find(o => o.id === combo.opticId) || null;
  const ammunition = ammo.find(a => a.id === combo.ammoId) || null;
  const caliberOk = !!weapon && (weapon.calibers || []).some(c => normalizeCaliber(c) === normalizeCaliber(combo.caliber));
  return { weapon, optic, ammo: ammunition, caliberOk };
}

// Anzeigename: eigener Name oder "Waffe · Optik · Munition"
export function comboLabel(combo, refs) {
  if (combo.name) return combo.name;
  const r = resolveCombo(combo, refs);
  return [
    r.weapon ? r.weapon.name : 'Waffe fehlt',
    r.optic ? r.optic.name : 'Optik fehlt',
    r.ammo ? r.ammo.name : 'Munition fehlt'
  ].join(' · ');
}

// Listenzeile: Titel (eigener Name oder Waffe) und Ausrüstung (Optik · Munition)
export function comboRowText(combo, refs) {
  const r = resolveCombo(combo, refs);
  return {
    title: combo.name || (r.weapon ? r.weapon.name : 'Waffe fehlt'),
    gear: [
      combo.name && r.weapon ? r.weapon.name : '',
      r.optic ? r.optic.name : 'Optik fehlt',
      r.ammo ? r.ammo.name : 'Munition fehlt'
    ].filter(Boolean).join(' · ')
  };
}


// Untertitel für Listen: "Fleck 50 m · Visierhöhe 55 mm · V0 327 m/s (gemessen)"
export function describeCombo(combo, refs) {
  const r = resolveCombo(combo, refs);
  const missing = [!r.weapon && 'Waffe', !r.optic && 'Optik', !r.ammo && 'Munition'].filter(Boolean);
  const v0 = combo.measuredV0 !== null ? `V0 ${formatPlain(combo.measuredV0)} m/s (gemessen)` : '';
  return [
    combo.caliber,
    combo.zeroDistanceM !== null ? `Fleck ${formatPlain(combo.zeroDistanceM)} m` : '',
    combo.sightHeightMm !== null ? `Visierhöhe ${formatPlain(combo.sightHeightMm)} mm` : '',
    v0,
    missing.length ? `fehlt: ${missing.join(', ')}` : (!r.caliberOk ? 'Kaliber fehlt an der Waffe' : '')
  ].filter(Boolean).join(' · ');
}

// Wie viele Kombinationen verweisen auf diese Waffe/Optik/Munition? field: 'weaponId' | 'opticId' | 'ammoId'
export function countCombosUsing(combos, field, id) {
  return (Array.isArray(combos) ? combos : []).filter(c => c && c[field] === id).length;
}

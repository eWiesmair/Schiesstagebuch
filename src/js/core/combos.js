// Stammdaten Kombination (Ballistik): Waffe + Kaliber + Optik + Munition mit Visierhöhe, Fleck-Entfernung,
// Fleck-Wetter und gemessener V0. Verweise über die IDs der Stammdaten; Zahlen als Zahl (null = keine Angabe).
// Dazu (Phase 3, Schema 7) Messpunkte am Stand (`dope`) und der Abgleich der Rechnung daran (`truing`).
import { normalizeCaliber } from './ammo.js';
import { createId, MS_PER_FPS, parseDecimal, sanitizeList, toNumberOrNull } from './util.js';
import { cleanIsoDate, cleanText, formatPlain } from './format.js';


export function sanitizeCombo(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const weaponId = cleanText(raw.weaponId, 80);
  const opticId = cleanText(raw.opticId, 80);
  const ammoId = cleanText(raw.ammoId, 80);
  if (!weaponId || !opticId || !ammoId) return null;
  const rec = {
    id: cleanText(raw.id, 80) || `cmb_${createId()}`,
    name: cleanText(raw.name, 120), // leer = Name aus Waffe · Optik · Munition
    weaponId,
    caliber: cleanText(raw.caliber, 40),
    opticId,
    ammoId,
    sightHeightMm: toNumberOrNull(raw.sightHeightMm, 5, 200),
    zeroDistanceM: toNumberOrNull(raw.zeroDistanceM, 5, 2000),
    zeroTempC: toNumberOrNull(raw.zeroTempC, -40, 60),
    zeroPressureHpa: toNumberOrNull(raw.zeroPressureHpa, 500, 1100),
    measuredV0: toNumberOrNull(raw.measuredV0, 30, 2000), // m/s
    remark: cleanText(raw.remark, 160),
    dope: sanitizeDope(raw.dope),
    truing: sanitizeTruing(raw.truing)
  };
  // GEE (Jagd, Nutzer 2026-12-31): Häkchen „Auf GEE eingeschossen“ und gewählte Einschieß-Entfernung (leer = 100 m bzw. 50 m);
  // nur gespeichert, wenn gesetzt – ältere Kombinationen bleiben unverändert
  if (raw.zeroGee === true) {
    rec.zeroGee = true;
    const check = toNumberOrNull(raw.geeCheckM, 5, 1000);
    if (check !== null) rec.geeCheckM = Math.round(check);
  }
  return rec;
}

/* ------------------------------ Messpunkte (DOPE) ------------------------------ */
export const MAX_DOPE_POINTS = 60;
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
  const date = cleanIsoDate(raw.date);
  if (distanceM === null || upMrad === null || !date) return null;
  return {
    id: cleanText(raw.id, 80) || `dp_${createId()}`,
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
    sessionId: cleanText(raw.sessionId, 100)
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

// Backup-Import: fehlende Messpunkte (nach ID) kommen immer dazu (E2, nichts geht verloren).
// takeTruing: IDs der Kombinationen, die im Abgleich-Dialog angehakt sind – dann kommen Abgleich (samt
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
    at: cleanIsoDate(raw.at),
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
  return sanitizeList(list, sanitizeCombo, { newId: () => `cmb_${createId()}`, uniqueName: false });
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
  let n = parseDecimal(m[1]);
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
    combo.zeroDistanceM !== null ? `Fleck ${formatPlain(combo.zeroDistanceM)} m${combo.zeroGee ? ' (GEE)' : ''}` : '',
    combo.sightHeightMm !== null ? `Visierhöhe ${formatPlain(combo.sightHeightMm)} mm` : '',
    v0,
    missing.length ? `fehlt: ${missing.join(', ')}` : (!r.caliberOk ? 'Kaliber fehlt an der Waffe' : '')
  ].filter(Boolean).join(' · ');
}

// Wie viele Kombinationen verweisen auf diese Waffe/Optik/Munition? field: 'weaponId' | 'opticId' | 'ammoId'
export function countCombosUsing(combos, field, id) {
  return (Array.isArray(combos) ? combos : []).filter(c => c && c[field] === id).length;
}

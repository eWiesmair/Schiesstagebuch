// Stammdaten Kombination (Ballistik): Waffe + Kaliber + Optik + Munition mit Visierhöhe, Fleck-Entfernung,
// Fleck-Wetter und gemessener V0. Verweise über die IDs der Stammdaten; Zahlen als Zahl (null = keine Angabe).
import { normalizeCaliber } from './ammo.js';
import { createId } from './model.js';
import { toNumberOrNull } from './optics.js';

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
    remark: clean(raw.remark, 160)
  };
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

const de = (n) => String(n).replace('.', ',');

// Untertitel für Listen: "Fleck 50 m · Visierhöhe 55 mm · V0 327 m/s (gemessen)"
export function describeCombo(combo, refs) {
  const r = resolveCombo(combo, refs);
  const missing = [!r.weapon && 'Waffe', !r.optic && 'Optik', !r.ammo && 'Munition'].filter(Boolean);
  const v0 = combo.measuredV0 !== null ? `V0 ${de(combo.measuredV0)} m/s (gemessen)` : '';
  return [
    combo.caliber,
    combo.zeroDistanceM !== null ? `Fleck ${de(combo.zeroDistanceM)} m` : '',
    combo.sightHeightMm !== null ? `Visierhöhe ${de(combo.sightHeightMm)} mm` : '',
    v0,
    missing.length ? `fehlt: ${missing.join(', ')}` : (!r.caliberOk ? 'Kaliber fehlt an der Waffe' : '')
  ].filter(Boolean).join(' · ');
}

// Wie viele Kombinationen verweisen auf diese Waffe/Optik/Munition? field: 'weaponId' | 'opticId' | 'ammoId'
export function countCombosUsing(combos, field, id) {
  return (Array.isArray(combos) ? combos : []).filter(c => c && c[field] === id).length;
}

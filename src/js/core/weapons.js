// Stammdaten Waffen: Name, Kaliber (Wechselsystem), Waffenart (Icon), Laufdaten je Kaliber (Ballistik) und Wartung (maintenance.js); dazu die
// Übernahme in einen Eintrag und die passende Munition zur gewählten Waffe.
import { extractCaliberFromWeaponName, normalizeCaliber, sortAmmo } from './ammo.js';
import { cleanText, formatPlain, sortByName } from './format.js';
import { sanitizeWeaponMaintenance } from './maintenance.js';
import { createId, parseDecimal, sanitizeList, toNumberOrNull } from './util.js';

export const WEAPON_TYPES = [
  { id: 'pistol', label: 'Pistole' },
  { id: 'ar', label: 'AR-Gewehr' },
  { id: 'precision', label: 'Präzisionsgewehr' }
];

const WEAPON_TYPE_IDS = WEAPON_TYPES.map(t => t.id);

/** Langwaffe (AR, Präzisionsgewehr) nach der Waffenart */
export const isLongGun = (icon) => icon === 'ar' || icon === 'precision';

const MAX_CALIBERS = 6;

// Kaliber einer Waffe (z. B. Wechselsystem 9×19 + .22lr): ohne Leere und Doppelte (normalisiert verglichen)
export function sanitizeCalibers(raw) {
  const parts = Array.isArray(raw) ? raw : (raw ? [raw] : []);
  const out = [];
  const seen = new Set();
  parts.forEach(c => {
    const text = cleanText(c, 40);
    const key = normalizeCaliber(text);
    if (!text || seen.has(key)) return;
    seen.add(key);
    out.push(text);
  });
  return out.slice(0, MAX_CALIBERS);
}

// Laufdaten je Kaliber (Ballistik): [{ caliber, lengthMm, twistIn, twistDir }] – nur für Kaliber der Waffe,
// ohne Leere und Doppelte. Lauflänge in mm, Drall in Zoll pro Umdrehung (1:16″ → 16).
export function sanitizeBarrels(raw, calibers) {
  const out = [];
  const seen = new Set();
  (Array.isArray(raw) ? raw : []).forEach(b => {
    if (!b || typeof b !== 'object') return;
    const key = normalizeCaliber(b.caliber);
    const caliber = calibers.find(c => normalizeCaliber(c) === key);
    if (!caliber || seen.has(key)) return;
    const lengthMm = toNumberOrNull(b.lengthMm, 50, 2000);
    const twistIn = toNumberOrNull(b.twistIn, 1, 100);
    if (lengthMm === null && twistIn === null) return;
    seen.add(key);
    out.push({ caliber, lengthMm, twistIn, twistDir: b.twistDir === 'left' ? 'left' : 'right' });
  });
  return out;
}

// Lauflänge aus der Eingabe: "457", "457 mm", "45,7 cm", "18\"", "18 in", "18 Zoll" → mm (gerundet auf 0,1);
// { value: null } bei leer, null bei ungültig
export function parseBarrelLength(text) {
  const s = String(text === null || text === undefined ? '' : text).trim().toLowerCase();
  if (!s) return { value: null };
  const m = s.match(/^(\d+(?:[.,]\d+)?)\s*(mm|cm|"|″|in|inch|zoll)?$/);
  if (!m) return null;
  let n = parseDecimal(m[1]);
  if (m[2] === 'cm') n *= 10;
  else if (m[2] && m[2] !== 'mm') n *= 25.4;
  const value = toNumberOrNull(Math.round(n * 10) / 10, 50, 2000);
  return value === null ? null : { value };
}

// Drall aus der Eingabe: "16", "1:16", "1:16\"", "1/7 in", "1:254 mm" → Zoll pro Umdrehung; wie parseBarrelLength
export function parseTwist(text) {
  const s = String(text === null || text === undefined ? '' : text).trim().toLowerCase();
  if (!s) return { value: null };
  const m = s.match(/^(?:1\s*[:/]\s*)?(\d+(?:[.,]\d+)?)\s*(mm|"|″|in|inch|zoll)?$/);
  if (!m) return null;
  let n = parseDecimal(m[1]);
  if (m[2] === 'mm') n /= 25.4;
  const value = toNumberOrNull(Math.round(n * 100) / 100, 1, 100);
  return value === null ? null : { value };
}

// "457 mm · 1:16″" bzw. "1:7″ links" ('' ohne Angaben); Drall-Richtung nur, wenn links
export function describeBarrel(barrel) {
  if (!barrel) return '';
  return [
    barrel.lengthMm !== null ? `${formatPlain(barrel.lengthMm)} mm` : '',
    barrel.twistIn !== null ? `1:${formatPlain(barrel.twistIn)}″${barrel.twistDir === 'left' ? ' links' : ''}` : ''
  ].filter(Boolean).join(' · ');
}

export function getBarrel(weapon, caliber) {
  const key = normalizeCaliber(caliber);
  return (weapon && Array.isArray(weapon.barrels) && weapon.barrels.find(b => normalizeCaliber(b.caliber) === key)) || null;
}

export function sanitizeWeapon(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = cleanText(raw.name, 120);
  if (!name) return null;
  // früher ein einzelnes Feld "caliber"
  const calibers = sanitizeCalibers(Array.isArray(raw.calibers) ? raw.calibers : raw.caliber);
  const weapon = {
    id: cleanText(raw.id, 80) || `w_${createId()}`,
    name,
    icon: WEAPON_TYPE_IDS.includes(raw.icon) ? raw.icon : 'pistol',
    calibers
  };
  const barrels = sanitizeBarrels(raw.barrels, calibers);
  if (barrels.length) weapon.barrels = barrels;
  return Object.assign(weapon, sanitizeWeaponMaintenance(raw, calibers));
}

// Entfernt leere und doppelte Namen, vergibt fehlende/doppelte IDs.
export function sanitizeWeaponList(list) {
  return sortByName(sanitizeList(list, sanitizeWeapon, { newId: () => `w_${createId()}` }));
}

export function findWeaponByName(weapons, name) {
  const key = String(name || '').trim().toLowerCase();
  return key ? (weapons || []).find(w => w.name.toLowerCase() === key) || null : null;
}

// Waffe eines Eintrags: über die ID, sonst (ältere Einträge ohne ID) über den Namen
export function findWeaponForState(weapons, state) {
  const id = state && state.weaponId;
  return (id && (weapons || []).find(w => w.id === id)) || findWeaponByName(weapons, state && state.weaponName);
}

// Kaliber eines Eintrags: gewähltes Kaliber, sonst das einzige der Waffe, sonst aus dem Namen ("Name - Kaliber")
export function getActiveCaliber(weapons, state) {
  const own = cleanText(state && state.weaponCaliber, 40);
  if (own) return own;
  const w = findWeaponForState(weapons, state);
  if (w) return w.calibers.length === 1 ? w.calibers[0] : '';
  return extractCaliberFromWeaponName(state && state.weaponName);
}

// Gruppiert Waffen nach Waffenart (Reihenfolge wie WEAPON_TYPES), innerhalb alphanumerisch: [{ type, label, items }]
export function groupWeaponsByType(weapons) {
  return WEAPON_TYPES
    .map(t => ({ type: t.id, label: t.label, items: sortByName(weapons).filter(w => (WEAPON_TYPE_IDS.includes(w.icon) ? w.icon : 'pistol') === t.id) }))
    .filter(g => g.items.length);
}

// Munition zur Waffe: nur Datensätze mit dem gewählten Kaliber (filtered = true).
// Ohne Waffe bzw. ohne bekanntes Kaliber: alle Datensätze (filtered = false).
export function getAmmoForWeapon(ammo, weapons, state) {
  const weaponCaliber = getActiveCaliber(weapons, state);
  const key = normalizeCaliber(weaponCaliber);
  const sorted = sortAmmo(ammo);
  return { weaponCaliber, filtered: Boolean(key), list: key ? sorted.filter(a => normalizeCaliber(a.caliber) === key) : sorted };
}

/* --------------------- Übernahme in einen Eintrag ----------------------- */

export function applyWeaponToState(state, weapon) {
  state.weaponId = weapon ? weapon.id : '';
  state.weaponName = weapon ? weapon.name : '';
  if (weapon) state.weaponIcon = weapon.icon;
  // Kaliber behalten, wenn die Waffe es hat, sonst das erste der Waffe
  const keep = weapon && weapon.calibers.find(c => normalizeCaliber(c) === normalizeCaliber(state.weaponCaliber));
  state.weaponCaliber = weapon ? (keep || weapon.calibers[0] || '') : '';
  return state;
}

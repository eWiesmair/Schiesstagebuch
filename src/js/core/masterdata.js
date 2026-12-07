// Stammdaten: Waffen und Wertungsmodi. Sie bestimmen Waffen-Icon bzw. Wertung & Zielscheiben-Icon.
import { extractCaliberFromWeaponName, normalizeCaliber } from './ammo.js';
import { cloneSessionToEditor, createId } from './model.js';

export const WEAPON_TYPES = [
  { id: 'pistol', label: 'Pistole' },
  { id: 'ar', label: 'AR-Gewehr' },
  { id: 'precision', label: 'Präzisionsgewehr' }
];

export const TARGET_TYPES = [
  { id: 'target', label: 'Zielscheibe' },
  { id: 'wild', label: 'Wildscheibe' },
  { id: 'ipsc', label: 'IPSC-Ziel' }
];

const WEAPON_TYPE_IDS = WEAPON_TYPES.map(t => t.id);
const TARGET_TYPE_IDS = TARGET_TYPES.map(t => t.id);
const clean = (v, max) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);

/* ------------------------------- Waffen ---------------------------------- */

export function sanitizeWeapon(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clean(raw.name, 120);
  if (!name) return null;
  return {
    id: clean(raw.id, 80) || `w_${createId()}`,
    name,
    icon: WEAPON_TYPE_IDS.includes(raw.icon) ? raw.icon : 'pistol',
    caliber: clean(raw.caliber, 40)
  };
}

// Entfernt leere und doppelte Namen, vergibt fehlende/doppelte IDs.
export function sanitizeWeaponList(list) {
  const out = [];
  const names = new Set();
  const ids = new Set();
  (Array.isArray(list) ? list : []).forEach(raw => {
    const w = sanitizeWeapon(raw);
    if (!w || names.has(w.name.toLowerCase())) return;
    if (ids.has(w.id)) w.id = `w_${createId()}`;
    names.add(w.name.toLowerCase());
    ids.add(w.id);
    out.push(w);
  });
  return out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export function findWeaponByName(weapons, name) {
  const key = String(name || '').trim().toLowerCase();
  return key ? (weapons || []).find(w => w.name.toLowerCase() === key) || null : null;
}

// Kaliber einer Waffe: aus den Stammdaten, sonst aus dem Namen ("Name - Kaliber")
export function getWeaponCaliber(weapons, weaponName) {
  const w = findWeaponByName(weapons, weaponName);
  return (w && w.caliber) || extractCaliberFromWeaponName(weaponName);
}

// Gruppiert Waffen nach Waffenart (Reihenfolge wie WEAPON_TYPES): [{ type, label, items }]
export function groupWeaponsByType(weapons) {
  return WEAPON_TYPES
    .map(t => ({ type: t.id, label: t.label, items: (weapons || []).filter(w => (WEAPON_TYPE_IDS.includes(w.icon) ? w.icon : 'pistol') === t.id) }))
    .filter(g => g.items.length);
}

// Munition nach Kaliber, dann Name sortiert
export function sortAmmo(ammo) {
  return [...(ammo || [])].sort((a, b) => {
    const c = normalizeCaliber(a.caliber).localeCompare(normalizeCaliber(b.caliber), 'de');
    return c !== 0 ? c : a.name.localeCompare(b.name, 'de');
  });
}

// Munition zur Waffe: nur Datensätze mit dem Kaliber der Waffe (filtered = true).
// Ohne Waffe bzw. ohne bekanntes Kaliber: alle Datensätze (filtered = false).
export function getAmmoForWeapon(ammo, weapons, weaponName) {
  const weaponCaliber = getWeaponCaliber(weapons, weaponName);
  const key = normalizeCaliber(weaponCaliber);
  const sorted = sortAmmo(ammo);
  return { weaponCaliber, filtered: Boolean(key), list: key ? sorted.filter(a => normalizeCaliber(a.caliber) === key) : sorted };
}

export function weaponTypeLabel(icon) {
  const t = WEAPON_TYPES.find(x => x.id === icon);
  return t ? t.label : 'Pistole';
}

/* ----------------------------- Wertungsmodi ------------------------------ */

export const DEFAULT_SCORING_PROFILES = [
  { id: 'sp_rings', name: 'Ringwertung', mode: 'rings', ipscFactor: 'minor', targetType: 'target', sortRoundHitsDesc: true, showXCount: true },
  { id: 'sp_ipsc', name: 'IPSC Minor', mode: 'ipsc', ipscFactor: 'minor', targetType: 'ipsc', sortRoundHitsDesc: true, showXCount: false }
];

export function sanitizeScoringProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clean(raw.name, 60);
  if (!name) return null;
  const mode = raw.mode === 'ipsc' ? 'ipsc' : 'rings';
  return {
    id: clean(raw.id, 80) || `sp_${createId()}`,
    name,
    mode,
    ipscFactor: raw.ipscFactor === 'major' ? 'major' : 'minor',
    targetType: TARGET_TYPE_IDS.includes(raw.targetType) ? raw.targetType : (mode === 'ipsc' ? 'ipsc' : 'target'),
    sortRoundHitsDesc: raw.sortRoundHitsDesc !== undefined ? Boolean(raw.sortRoundHitsDesc) : true,
    showXCount: raw.showXCount !== undefined ? Boolean(raw.showXCount) : mode !== 'ipsc'
  };
}

export function sanitizeScoringProfileList(list) {
  const out = [];
  const names = new Set();
  const ids = new Set();
  (Array.isArray(list) ? list : []).forEach(raw => {
    const p = sanitizeScoringProfile(raw);
    if (!p || names.has(p.name.toLowerCase())) return;
    if (ids.has(p.id)) p.id = `sp_${createId()}`;
    names.add(p.name.toLowerCase());
    ids.add(p.id);
    out.push(p);
  });
  return out;
}

const profileKey = (mode, factor, target) => `${mode}|${mode === 'ipsc' ? factor : ''}|${target}`;

// Wertungsmodus einer Aktivität: gespeicherte ID, sonst passende Kombination aus Modus/Faktor/Ziel.
export function findProfileForState(profiles, state) {
  const list = profiles || [];
  const byId = state.scoringProfileId && list.find(p => p.id === state.scoringProfileId);
  if (byId) return byId;
  const key = profileKey(state.scoringMode === 'ipsc' ? 'ipsc' : 'rings', state.ipscFactor, state.targetType || 'target');
  return list.find(p => profileKey(p.mode, p.ipscFactor, p.targetType) === key) || null;
}

export function describeProfile(p) {
  if (!p) return '–';
  const target = TARGET_TYPES.find(t => t.id === p.targetType);
  const mode = p.mode === 'ipsc' ? `IPSC ${p.ipscFactor === 'major' ? 'Major' : 'Minor'}` : 'Ringe/Punkte';
  return `${mode} • ${target ? target.label : ''}`;
}

/* --------------------- Übernahme in eine Aktivität ----------------------- */

export function applyWeaponToState(state, weapon) {
  state.weaponName = weapon ? weapon.name : '';
  if (weapon) state.weaponIcon = weapon.icon;
  return state;
}

// Übernimmt Wertung, Zielscheiben-Icon und Darstellung. Wechselt dabei die Wertungsart
// (Ringe <-> IPSC), passen die Treffer nicht mehr: Ablauf und Treffer starten neu.
export function applyProfileToState(state, profile) {
  if (!profile) return state;
  const modeChanged = (state.scoringMode === 'ipsc' ? 'ipsc' : 'rings') !== profile.mode;
  state.scoringProfileId = profile.id;
  state.scoringMode = profile.mode;
  state.ipscFactor = profile.ipscFactor;
  state.targetType = profile.targetType;
  state.sortRoundHitsDesc = profile.sortRoundHitsDesc;
  state.showXCount = profile.showXCount;
  if (modeChanged) {
    state.rounds = [];
    ['roundsCount', 'shotsPerRound', 'paperTargets', 'hitsPerPaper', 'steelTargets'].forEach(k => { state[k] = undefined; });
  }
  return Object.assign(state, cloneSessionToEditor(state));
}

// Anzahl eingetragener Treffer
export function countHits(rounds) {
  return (rounds || []).reduce((acc, row) => acc + row.filter(Boolean).length, 0);
}

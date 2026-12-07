// Stammdaten: Waffen und Wertungsmodi. Sie bestimmen Waffen-Icon bzw. Wertung & Zielscheiben-Icon.
import { extractCaliberFromWeaponName } from './ammo.js';
import { createId } from './model.js';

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

// Wertungsmodus eines Eintrags: gespeicherte ID, sonst passende Kombination aus Modus/Faktor/Ziel.
export function findProfileForState(profiles, state) {
  const list = profiles || [];
  const byId = state.scoringProfileId && list.find(p => p.id === state.scoringProfileId);
  if (byId) return byId;
  const key = profileKey(state.scoringMode === 'ipsc' ? 'ipsc' : 'rings', state.ipscFactor, state.targetType || 'target');
  return list.find(p => profileKey(p.mode, p.ipscFactor, p.targetType) === key) || null;
}

// Erzeugt Wertungsmodi für alle Kombinationen, die in gespeicherten Einträgen vorkommen (Migration).
export function deriveProfilesFromSessions(existing, sessions) {
  const result = [...existing];
  (sessions || []).forEach(s => {
    const state = { scoringMode: s.scoringMode, ipscFactor: s.ipscFactor, targetType: s.targetType || (s.scoringMode === 'ipsc' ? 'ipsc' : 'target') };
    if (findProfileForState(result, state)) return;
    const mode = state.scoringMode === 'ipsc' ? 'ipsc' : 'rings';
    const target = TARGET_TYPES.find(t => t.id === state.targetType);
    const name = mode === 'ipsc'
      ? `IPSC ${state.ipscFactor === 'major' ? 'Major' : 'Minor'}${state.targetType !== 'ipsc' ? ` (${target ? target.label : ''})` : ''}`
      : `Ringwertung (${target ? target.label : 'Zielscheibe'})`;
    const p = sanitizeScoringProfile({ name, mode, ipscFactor: state.ipscFactor, targetType: state.targetType, sortRoundHitsDesc: s.sortRoundHitsDesc, showXCount: s.showXCount });
    if (p && !result.some(x => x.name.toLowerCase() === p.name.toLowerCase())) result.push(p);
  });
  return result;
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

export function applyProfileToState(state, profile) {
  if (!profile) return state;
  state.scoringProfileId = profile.id;
  state.scoringMode = profile.mode;
  state.ipscFactor = profile.ipscFactor;
  state.targetType = profile.targetType;
  state.sortRoundHitsDesc = profile.sortRoundHitsDesc;
  state.showXCount = profile.showXCount;
  return state;
}

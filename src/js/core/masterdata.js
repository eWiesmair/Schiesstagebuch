// Stammdaten: Waffen und Wertungsmodi. Sie bestimmen Waffen-Icon bzw. Wertung, Scheibe & Zielscheiben-Icon.
import { extractCaliberFromWeaponName, normalizeCaliber } from './ammo.js';
import { compareAlphanumeric, sortByName } from './format.js';
import { cloneSessionToEditor, createId, defaultTargetType } from './model.js';
import { toNumberOrNull } from './optics.js';
import { getRingMax, normalizeScoringMode } from './scoring.js';
import { defaultTargets, legacyProfileTargetId, resolveSessionTarget, sanitizeTargetList } from './targets.js';

export const WEAPON_TYPES = [
  { id: 'pistol', label: 'Pistole' },
  { id: 'ar', label: 'AR-Gewehr' },
  { id: 'precision', label: 'Präzisionsgewehr' }
];

export const TARGET_TYPES = [
  { id: 'target', label: 'Zielscheibe' },
  { id: 'wild', label: 'Wildscheibe' },
  { id: 'ipsc', label: 'IPSC-Ziel' },
  { id: 'plate', label: 'Fallscheibe' }
];

const WEAPON_TYPE_IDS = WEAPON_TYPES.map(t => t.id);
const TARGET_TYPE_IDS = TARGET_TYPES.map(t => t.id);
const clean = (v, max) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
const MAX_CALIBERS = 6;

/* ------------------------------- Waffen ---------------------------------- */

// Kaliber einer Waffe (z. B. Wechselsystem 9×19 + .22lr): ohne Leere und Doppelte (normalisiert verglichen)
export function sanitizeCalibers(raw) {
  const parts = Array.isArray(raw) ? raw : (raw ? [raw] : []);
  const out = [];
  const seen = new Set();
  parts.forEach(c => {
    const text = clean(c, 40);
    const key = normalizeCaliber(text);
    if (!text || seen.has(key)) return;
    seen.add(key);
    out.push(text);
  });
  return out.slice(0, MAX_CALIBERS);
}

export const TWIST_DIRECTIONS = [
  { id: 'right', label: 'rechts' },
  { id: 'left', label: 'links' }
];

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
  let n = Number(m[1].replace(',', '.'));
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
  let n = Number(m[1].replace(',', '.'));
  if (m[2] === 'mm') n /= 25.4;
  const value = toNumberOrNull(Math.round(n * 100) / 100, 1, 100);
  return value === null ? null : { value };
}

// "457 mm · 1:16″" bzw. "1:7″ links" ('' ohne Angaben); Drall-Richtung nur, wenn links
export function describeBarrel(barrel) {
  if (!barrel) return '';
  const de = (n) => String(n).replace('.', ',');
  return [
    barrel.lengthMm !== null ? `${de(barrel.lengthMm)} mm` : '',
    barrel.twistIn !== null ? `1:${de(barrel.twistIn)}″${barrel.twistDir === 'left' ? ' links' : ''}` : ''
  ].filter(Boolean).join(' · ');
}

export function getBarrel(weapon, caliber) {
  const key = normalizeCaliber(caliber);
  return (weapon && Array.isArray(weapon.barrels) && weapon.barrels.find(b => normalizeCaliber(b.caliber) === key)) || null;
}

export function sanitizeWeapon(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clean(raw.name, 120);
  if (!name) return null;
  // früher ein einzelnes Feld "caliber"
  const calibers = sanitizeCalibers(Array.isArray(raw.calibers) ? raw.calibers : raw.caliber);
  const weapon = {
    id: clean(raw.id, 80) || `w_${createId()}`,
    name,
    icon: WEAPON_TYPE_IDS.includes(raw.icon) ? raw.icon : 'pistol',
    calibers
  };
  const barrels = sanitizeBarrels(raw.barrels, calibers);
  if (barrels.length) weapon.barrels = barrels;
  return weapon;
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
  return sortByName(out);
}

export function findWeaponByName(weapons, name) {
  const key = String(name || '').trim().toLowerCase();
  return key ? (weapons || []).find(w => w.name.toLowerCase() === key) || null : null;
}

// Waffe einer Aktivität: über die ID, sonst (ältere Einträge ohne ID) über den Namen
export function findWeaponForState(weapons, state) {
  const id = state && state.weaponId;
  return (id && (weapons || []).find(w => w.id === id)) || findWeaponByName(weapons, state && state.weaponName);
}

// Kaliber einer Aktivität: gewähltes Kaliber, sonst das einzige der Waffe, sonst aus dem Namen ("Name - Kaliber")
export function getActiveCaliber(weapons, state) {
  const own = clean(state && state.weaponCaliber, 40);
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

// Munition nach Kaliber (Gruppen wie bisher), innerhalb des Kalibers alphanumerisch nach Name
export function sortAmmo(ammo) {
  return [...(ammo || [])].sort((a, b) => normalizeCaliber(a.caliber).localeCompare(normalizeCaliber(b.caliber), 'de')
    || compareAlphanumeric(a.name, b.name));
}

// Munition zur Waffe: nur Datensätze mit dem gewählten Kaliber (filtered = true).
// Ohne Waffe bzw. ohne bekanntes Kaliber: alle Datensätze (filtered = false).
export function getAmmoForWeapon(ammo, weapons, state) {
  const weaponCaliber = getActiveCaliber(weapons, state);
  const key = normalizeCaliber(weaponCaliber);
  const sorted = sortAmmo(ammo);
  return { weaponCaliber, filtered: Boolean(key), list: key ? sorted.filter(a => normalizeCaliber(a.caliber) === key) : sorted };
}

export function weaponTypeLabel(icon) {
  const t = WEAPON_TYPES.find(x => x.id === icon);
  return t ? t.label : 'Pistole';
}

/* ----------------------------- Wertungsmodi ------------------------------ */

// Eingebaute Standard-Wertungsmodi: werden nicht mehr automatisch angelegt, sondern kommen über „Vorlage laden“
// (public/vorlagen/stammdaten.json enthält genau diese; Test in tests/share.test.js).
export const DEFAULT_SCORING_PROFILES = [
  { id: 'sp_rings', name: 'Ringwertung', mode: 'rings', ipscFactor: 'minor', targetType: 'target', targetId: 'tg_precision_x', sortRoundHitsDesc: true, showXCount: true },
  { id: 'sp_ipsc', name: 'IPSC Minor', mode: 'ipsc', ipscFactor: 'minor', targetType: 'ipsc', sortRoundHitsDesc: true, showXCount: false },
  { id: 'sp_plates', name: 'Fallscheiben', mode: 'plates', ipscFactor: 'minor', targetType: 'plate', sortRoundHitsDesc: false, showXCount: false }
];

/**
 * Wertungsmodi und Scheiben beim Start aus den gespeicherten Meta-Werten (null = nie gespeichert).
 * Neue App: leere Listen – nichts wird angelegt oder abgeglichen; Wertungsmodi und Scheiben kommen über
 * „Vorlage laden“ oder werden selbst angelegt. `persist` nennt die Listen, die leer gespeichert werden, damit ein
 * späterer Start die App nicht für eine ältere Datenbank hält.
 * Ältere Datenbank mit Wertungsmodi, aber ohne Scheiben-Liste (vor Einführung der Scheiben): eingebaute Scheiben
 * wie bisher, damit Ringwertungen ihre Scheibe behalten.
 * Ergebnis: { profiles, targets, persist: { scoringProfiles?, targets? } }
 */
export function resolveStartupMasterData(savedProfiles, savedTargets) {
  const persist = {};
  const profiles = sanitizeScoringProfileList(savedProfiles || []);
  if (!Array.isArray(savedProfiles)) persist.scoringProfiles = profiles;
  let targets;
  if (Array.isArray(savedTargets)) targets = sanitizeTargetList(savedTargets);
  else {
    targets = Array.isArray(savedProfiles) ? defaultTargets() : [];
    persist.targets = targets;
  }
  return { profiles, targets, persist };
}

export function sanitizeScoringProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clean(raw.name, 60);
  if (!name) return null;
  const mode = normalizeScoringMode(raw.mode);
  const targetType = TARGET_TYPE_IDS.includes(raw.targetType) ? raw.targetType : defaultTargetType(mode);
  return {
    id: clean(raw.id, 80) || `sp_${createId()}`,
    name,
    mode,
    ipscFactor: raw.ipscFactor === 'major' ? 'major' : 'minor',
    targetType,
    // Scheibe aus den Stammdaten (nur Ringwertung); alte Form (Art der Zielscheibe) → passende Vorlage
    targetId: mode !== 'rings' ? '' : (clean(raw.targetId, 80) || legacyProfileTargetId(targetType, raw.targetFace || 'precision')),
    sortRoundHitsDesc: raw.sortRoundHitsDesc !== undefined ? Boolean(raw.sortRoundHitsDesc) : true,
    showXCount: raw.showXCount !== undefined ? Boolean(raw.showXCount) : mode === 'rings'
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

const profileKey = (mode, factor, target, targetId) => `${mode}|${mode === 'ipsc' ? factor : ''}|${target}|${mode === 'rings' ? targetId : ''}`;

// Wertungsmodus einer Aktivität: gespeicherte ID, sonst passende Kombination aus Modus/Faktor/Ziel/Scheibe.
export function findProfileForState(profiles, state) {
  const list = profiles || [];
  const byId = state.scoringProfileId && list.find(p => p.id === state.scoringProfileId);
  if (byId) return byId;
  const mode = normalizeScoringMode(state.scoringMode);
  const targetType = state.targetType || 'target';
  // Gespeicherte Einträge alter Form haben noch keine Scheibe: aus Art + Höchstwert ableiten
  const target = mode !== 'rings' ? null : (state.target || resolveSessionTarget(state, targetType));
  const key = profileKey(mode, state.ipscFactor, targetType, target ? target.id : '');
  return list.find(p => profileKey(p.mode, p.ipscFactor, p.targetType, p.targetId) === key) || null;
}

/** Scheibe eines Wertungsmodus aus den Stammdaten (nur Ringwertung) oder null. */
export function getProfileTarget(profile, targets) {
  if (!profile || profile.mode !== 'rings' || !profile.targetId) return null;
  return (targets || []).find(t => t.id === profile.targetId) || null;
}

export function describeProfile(p, targets = []) {
  if (!p) return '–';
  const target = TARGET_TYPES.find(t => t.id === p.targetType);
  const mode = { ipsc: `IPSC ${p.ipscFactor === 'major' ? 'Major' : 'Minor'}`, plates: 'Fallscheiben (Treffer/Fehler)' }[p.mode] || 'Ringe/Punkte';
  const parts = [mode, target ? target.label : ''];
  if (p.mode === 'rings') {
    const sheet = getProfileTarget(p, targets);
    parts.push(sheet ? sheet.name : 'Scheibe fehlt');
  }
  return parts.filter(Boolean).join(' • ');
}

// Höchstwert nach dem Wechsel auf "profile": gibt die Scheibe des Wertungsmodus vor (sonst bleibt der eingestellte).
// lost = Treffer über dem neuen Höchstwert (entfallen beim Wechsel).
export function ringMaxForProfile(state, profile, targets = []) {
  const current = getRingMax(state);
  const sheet = getProfileTarget(profile, targets);
  const ringMax = sheet ? sheet.ringMax : current;
  const lost = normalizeScoringMode(state.scoringMode) !== 'rings' || (profile && profile.mode !== 'rings') ? 0
    : (state.rounds || []).reduce((acc, row) => acc + row.filter(t => /^\d+$/.test(t) && Number(t) > ringMax).length, 0);
  return { ringMax, lost };
}

/* --------------------- Übernahme in eine Aktivität ----------------------- */

export function applyWeaponToState(state, weapon) {
  state.weaponId = weapon ? weapon.id : '';
  state.weaponName = weapon ? weapon.name : '';
  if (weapon) state.weaponIcon = weapon.icon;
  // Kaliber behalten, wenn die Waffe es hat, sonst das erste der Waffe
  const keep = weapon && weapon.calibers.find(c => normalizeCaliber(c) === normalizeCaliber(state.weaponCaliber));
  state.weaponCaliber = weapon ? (keep || weapon.calibers[0] || '') : '';
  return state;
}

// Übernimmt Wertung, Scheibe (Kopie aus den Stammdaten: Höchstwert, Innenzehner, Maße), Zielscheiben-Icon
// und Darstellung. Treffer über dem Höchstwert der Scheibe entfallen. Wechselt dabei die Wertungsart
// (Ringe, IPSC, Fallscheiben), passen die Treffer nicht mehr: Ablauf und Treffer starten neu.
export function applyProfileToState(state, profile, targets = []) {
  if (!profile) return state;
  const modeChanged = normalizeScoringMode(state.scoringMode) !== profile.mode;
  const sheet = getProfileTarget(profile, targets);
  state.scoringProfileId = profile.id;
  state.scoringMode = profile.mode;
  state.ipscFactor = profile.ipscFactor;
  state.targetType = profile.targetType;
  if (sheet) state.target = { ...sheet };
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

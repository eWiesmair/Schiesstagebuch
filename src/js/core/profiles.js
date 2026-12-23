// Stammdaten Wertungsmodi: Wertung (Ringe/Punkte, IPSC, Fallscheiben), Zielscheiben-Icon, Scheibe (nur Ringwertung)
// und Darstellung; dazu die Übernahme in einen Eintrag und die Standard-Wertungsmodi der Vorlage.
import { cleanText } from './format.js';
import { cloneSessionToEditor, defaultTargetType } from './model.js';
import { getRingMax, normalizeScoringMode } from './scoring.js';
import { getSessionTypeConfig } from './sessionType.js';
import { defaultTargets, legacyProfileTargetId, resolveSessionTarget, sanitizeTargetList } from './targets.js';
import { createId, sanitizeList } from './util.js';

export const TARGET_TYPES = [
  { id: 'target', label: 'Zielscheibe' },
  { id: 'wild', label: 'Wildscheibe' },
  { id: 'ipsc', label: 'IPSC-Ziel' },
  { id: 'plate', label: 'Fallscheibe' }
];

const TARGET_TYPE_IDS = TARGET_TYPES.map(t => t.id);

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
  const name = cleanText(raw.name, 60);
  if (!name) return null;
  const mode = normalizeScoringMode(raw.mode);
  const targetType = TARGET_TYPE_IDS.includes(raw.targetType) ? raw.targetType : defaultTargetType(mode);
  return {
    id: cleanText(raw.id, 80) || `sp_${createId()}`,
    name,
    mode,
    ipscFactor: raw.ipscFactor === 'major' ? 'major' : 'minor',
    targetType,
    // Scheibe aus den Stammdaten (nur Ringwertung); alte Form (Art der Zielscheibe) → passende Vorlage
    targetId: mode !== 'rings' ? '' : (cleanText(raw.targetId, 80) || legacyProfileTargetId(targetType, raw.targetFace || 'precision')),
    sortRoundHitsDesc: raw.sortRoundHitsDesc !== undefined ? Boolean(raw.sortRoundHitsDesc) : true,
    showXCount: raw.showXCount !== undefined ? Boolean(raw.showXCount) : mode === 'rings'
  };
}

export function sanitizeScoringProfileList(list) {
  return sanitizeList(list, sanitizeScoringProfile, { newId: () => `sp_${createId()}` });
}

const profileKey = (mode, factor, target, targetId) => `${mode}|${mode === 'ipsc' ? factor : ''}|${target}|${mode === 'rings' ? targetId : ''}`;

// Wertungsmodus eines Eintrags: gespeicherte ID, sonst passende Kombination aus Modus/Faktor/Ziel/Scheibe.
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

/**
 * Anzahl der Einträge mit diesem Wertungsmodus – zugeordnet wie im Tagebuch (findProfileForState). Einträge mit fehlender
 * oder veralteter ID (Modus gelöscht und neu angelegt) zählen über Wertung/Icon/Scheibe mit, aber nur Arten, die eine
 * Wertung zeigen (nicht DryFire, Weiterbildung).
 */
export function countSessionsWithProfile(sessions, id, profiles) {
  if (!id) return 0;
  const known = new Set((profiles || []).map(p => p.id));
  return (sessions || []).filter(s => {
    if (!s) return false;
    if (s.scoringProfileId === id) return true;
    if (known.has(s.scoringProfileId)) return false;
    const type = getSessionTypeConfig(s);
    if (!type.live && !type.result) return false;
    const profile = findProfileForState(profiles, cloneSessionToEditor(s));
    return Boolean(profile) && profile.id === id;
  }).length;
}

/** Scheibe eines Wertungsmodus aus den Stammdaten (nur Ringwertung) oder null. */
function getProfileTarget(profile, targets) {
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

/* --------------------- Übernahme in einen Eintrag ----------------------- */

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

// Scheibe setzen (Treffer-Link, Scheibenkarte): über einen Wertungsmodus mit dieser Scheibe – bevorzugt mit dem Icon
// „Zielscheibe“ –, sonst direkt in den Eintrag
export function applyTargetToState(state, target, profiles = [], targets = []) {
  const fitting = profiles.filter(p => p.mode === 'rings' && p.targetId === target.id);
  const profile = fitting.find(p => p.targetType === 'target') || fitting[0];
  if (profile) return applyProfileToState(state, profile, targets);
  return Object.assign(state, cloneSessionToEditor({ ...state, scoringProfileId: '', scoringMode: 'rings', targetType: 'target', target: { ...target } }));
}

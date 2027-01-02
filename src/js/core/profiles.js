// Stammdaten Wertungsmodi: Wertung (Ringe/Punkte, IPSC, Fallscheiben, Streuung), Zielscheiben-Icon, bei Ringwertung Scheibe und Punkte,
// bei Streuung die Rasterscheibe
// (Regeln: core/targets.js resolveScoring), Darstellung; dazu die Übernahme in einen Eintrag und die Standard-Wertungsmodi der Vorlage.
import { cleanText } from './format.js';
import { cloneSessionToEditor, defaultTargetType, renormalizeState } from './model.js';
import { getRingMax, normalizeScoringMode } from './scoring.js';
import { resolveSessionScoring } from './scoringSplit.js';
import { getSessionTypeConfig } from './sessionType.js';
import { usesStages } from './stages.js';
import {
  defaultTargets, describeScoredTarget, isGridTarget, resolveScoring, sanitizeTargetList, targetsForMode
} from './targets.js';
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
  { id: 'sp_rings', name: 'Ringwertung', mode: 'rings', ipscFactor: 'minor', targetType: 'target', targetId: 'tg_precision', innerScoring: 'x', ringMax: null, sortRoundHitsDesc: true, showXCount: true },
  { id: 'sp_ipsc', name: 'IPSC Minor', mode: 'ipsc', ipscFactor: 'minor', targetType: 'ipsc', sortRoundHitsDesc: true, showXCount: false },
  { id: 'sp_plates', name: 'Fallscheiben', mode: 'plates', ipscFactor: 'minor', targetType: 'plate', sortRoundHitsDesc: false, showXCount: false },
  { id: 'sp_group', name: 'Streuung MRAD-Raster', mode: 'group', ipscFactor: 'minor', targetType: 'target', targetId: 'tg_mrad_grid', sortRoundHitsDesc: false, showXCount: false }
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
  const rings = mode === 'rings';
  const targetId = rings || mode === 'group' ? cleanText(raw.targetId, 80) : '';
  return {
    id: cleanText(raw.id, 80) || `sp_${createId()}`,
    name,
    mode,
    ipscFactor: raw.ipscFactor === 'major' ? 'major' : 'minor',
    targetType,
    targetId, // Scheibe aus den Stammdaten (Ringwertung: Ringscheibe, '' = ohne; Streuung: Rasterscheibe); sonst ''
    // Punkte (nur Ringwertung): Innenzone als X oder eigene Zahl; der Höchstwert steht nur ohne Scheibe hier, sonst folgt er aus den Ringen
    innerScoring: !rings ? '' : targetId && raw.innerScoring === 'plus' ? 'plus' : 'x',
    ringMax: rings && !targetId ? resolveScoring(null, raw).ringMax : null,
    sortRoundHitsDesc: mode === 'group' ? false : raw.sortRoundHitsDesc !== undefined ? Boolean(raw.sortRoundHitsDesc) : true,
    showXCount: raw.showXCount !== undefined ? Boolean(raw.showXCount) : mode === 'rings'
  };
}

export function sanitizeScoringProfileList(list) {
  return sanitizeList(list, sanitizeScoringProfile, { newId: () => `sp_${createId()}` });
}

const profileKey = (mode, factor, target, scoring) => `${mode}|${mode === 'ipsc' ? factor : ''}|${target}|${scoring}`;
// Punkte und Scheibe als Vergleichswert; ohne Scheibe zählt der Höchstwert. Streuung: nur die Scheibe, sonst ''
const scoringKey = (mode, targetId, innerScoring, ringMax) => (mode === 'rings' ? `${targetId}|${targetId ? innerScoring : ringMax}` : mode === 'group' ? targetId : '');

// Wertungsmodus eines Eintrags: gespeicherte ID, sonst passende Kombination aus Modus/Faktor/Ziel/Scheibe/Punkten.
export function findProfileForState(profiles, state) {
  const list = profiles || [];
  const byId = state.scoringProfileId && list.find(p => p.id === state.scoringProfileId);
  if (byId) return byId;
  const mode = normalizeScoringMode(state.scoringMode);
  const targetType = state.targetType || 'target';
  const { target, innerScoring, ringMax } = mode === 'rings' ? resolveSessionScoring(state, targetType) : { target: state.target };
  const key = profileKey(mode, state.ipscFactor, targetType, scoringKey(mode, target ? target.id : '', innerScoring, ringMax));
  return list.find(p => profileKey(p.mode, p.ipscFactor, p.targetType, scoringKey(p.mode, p.targetId, p.innerScoring, p.ringMax)) === key) || null;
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

/** Scheibe eines Wertungsmodus aus den Stammdaten (Ringwertung, Streuung) oder null (ohne Scheibe bzw. gelöscht). */
export function getProfileTarget(profile, targets) {
  if (!profile || !profile.targetId) return null;
  return targetsForMode(profile.mode, targets).find(t => t.id === profile.targetId) || null;
}

export function describeProfile(p, targets = []) {
  if (!p) return '–';
  const target = TARGET_TYPES.find(t => t.id === p.targetType);
  const mode = { ipsc: `IPSC ${p.ipscFactor === 'major' ? 'Major' : 'Minor'}`, plates: 'Fallscheiben (Treffer/Fehler)', group: 'Streuung (Streukreis)' }[p.mode] || 'Ringe/Punkte';
  const parts = [mode, target ? target.label : ''];
  if (p.mode === 'rings') {
    const sheet = getProfileTarget(p, targets);
    parts.push(sheet || !p.targetId ? describeScoredTarget(sheet, p) : 'Scheibe fehlt');
  }
  if (p.mode === 'group') parts.push((getProfileTarget(p, targets) || { name: 'Scheibe fehlt' }).name);
  return parts.filter(Boolean).join(' • ');
}

// Höchstwert nach dem Wechsel auf "profile" (fehlt dessen Scheibe in den Stammdaten, bleibt der eingestellte).
// lost = Treffer über dem neuen Höchstwert (entfallen beim Wechsel).
export function ringMaxForProfile(state, profile, targets = []) {
  const sheet = getProfileTarget(profile, targets);
  const known = profile && profile.mode === 'rings' && (sheet || !profile.targetId);
  const ringMax = known ? resolveScoring(sheet, profile).ringMax : getRingMax(state);
  const lost = normalizeScoringMode(state.scoringMode) !== 'rings' || (profile && profile.mode !== 'rings') ? 0
    : (state.rounds || []).reduce((acc, row) => acc + row.filter(t => /^\d+$/.test(t) && Number(t) > ringMax).length, 0);
  return { ringMax, lost };
}

/* --------------------- Übernahme in einen Eintrag ----------------------- */

// Übernimmt Wertung, Scheibe (Kopie der Maße aus den Stammdaten), Punkte, Zielscheiben-Icon
// und Darstellung. Treffer über dem Höchstwert entfallen. Wechselt dabei die Wertungsart
// (Ringe, IPSC, Fallscheiben, Streuung), passen die Treffer nicht mehr: Ablauf und Treffer starten neu.
export function applyProfileToState(state, profile, targets = []) {
  if (!profile) return state;
  const hadStages = usesStages(state);
  const modeBefore = normalizeScoringMode(state.scoringMode);
  const modeChanged = modeBefore !== profile.mode;
  const sheet = getProfileTarget(profile, targets);
  state.scoringProfileId = profile.id;
  state.scoringMode = profile.mode;
  state.ipscFactor = profile.ipscFactor;
  state.targetType = profile.targetType;
  if (profile.mode === 'rings' && (sheet || !profile.targetId)) {
    state.target = sheet && { ...sheet };
    Object.assign(state, resolveScoring(sheet, profile));
  }
  if (profile.mode === 'group' && sheet) state.target = { ...sheet }; // fehlt sie, bleibt die des Eintrags bzw. gilt die Vorlage (core/model.js)
  state.sortRoundHitsDesc = profile.sortRoundHitsDesc;
  state.showXCount = profile.showXCount;
  if (modeChanged) {
    state.rounds = [];
    ['roundsCount', 'shotsPerRound', 'paperTargets', 'hitsPerPaper', 'steelTargets'].forEach(k => { state[k] = undefined; });
    ['stages', 'matchPercent'].forEach(k => { delete state[k]; });
    // Training/Bewerb von oder zu IPSC, von oder zu Streuung: Gesamtringe, Hit Factor und Streukreis sind nicht umrechenbar
    if (hadStages || usesStages(state) || [modeBefore, profile.mode].includes('group')) Object.assign(state, { awardResult: '', awardMax: '', manualHitFactor: '' });
  }
  return renormalizeState(state);
}

/**
 * Scheibe setzen (Treffer-Link, Termin): über einen Wertungsmodus mit dieser Scheibe – bevorzugt Innenzone „X“ und Icon
 * „Zielscheibe“ –, sonst direkt in den Eintrag. Eine Rasterscheibe wertet die Streuung. innerScoring: nur diese Punkte ('' = egal).
 */
export function applyTargetToState(state, target, { innerScoring = '', profiles = [], targets = [] } = {}) {
  const mode = isGridTarget(target) ? 'group' : 'rings';
  const [profile] = profiles
    .filter(p => p.mode === mode && p.targetId === target.id && (!innerScoring || p.innerScoring === innerScoring))
    .sort((a, b) => (b.innerScoring === 'x') - (a.innerScoring === 'x') || (b.targetType === 'target') - (a.targetType === 'target'));
  if (profile) return applyProfileToState(state, profile, targets);
  return renormalizeState(state, {
    scoringProfileId: '', scoringMode: mode, targetType: 'target', target: { ...target }, innerScoring: innerScoring || 'x'
  });
}

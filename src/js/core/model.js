// Datenmodell eines Trainings: IDs, leere Serien, Editor-Zustand, Normalisierung.
import { ROUNDS_COUNT, SHOTS_PER_ROUND } from './constants.js';

export function createId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'sess_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
}

export function getTodayIso() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function createEmptyRounds() {
  return Array.from({ length: ROUNDS_COUNT }, () => Array(SHOTS_PER_ROUND).fill(''));
}

export function normalizeRounds(arr) {
  if (!Array.isArray(arr) || arr.length !== ROUNDS_COUNT) {
    return createEmptyRounds();
  }
  return arr.map(row => {
    if (!Array.isArray(row) || row.length !== SHOTS_PER_ROUND) {
      return Array(SHOTS_PER_ROUND).fill('');
    }
    return row.map(v => (v === null || v === undefined ? '' : String(v)));
  });
}

export function createNewEditorState(base = {}) {
  return {
    id: null, // null = noch nicht im Tagebuch gespeichert
    createdAt: null,
    updatedAt: null,
    weaponName: base.weaponName || 'CZ SHADOW 2 - 9×19',
    distance: base.distance || '15m',
    date: base.date || getTodayIso(),
    weaponIcon: base.weaponIcon || 'pistol',
    targetType: base.targetType || 'target',
    scoringMode: base.scoringMode || 'rings',
    ipscFactor: base.ipscFactor || 'minor',
    sortRoundHitsDesc: base.sortRoundHitsDesc !== undefined ? Boolean(base.sortRoundHitsDesc) : true,
    showXCount: base.showXCount !== undefined ? Boolean(base.showXCount) : true,
    ringRounds: base.ringRounds ? normalizeRounds(base.ringRounds) : createEmptyRounds(),
    ipscRounds: base.ipscRounds ? normalizeRounds(base.ipscRounds) : createEmptyRounds(),
    ammo: base.ammo || '',
    location: base.location || '',
    position: base.position || '',
    notes: base.notes || ''
  };
}

export function cloneSessionToEditor(sess) {
  return {
    id: sess.id || null,
    createdAt: sess.createdAt || null,
    updatedAt: sess.updatedAt || null,
    weaponName: sess.weaponName || 'Unbenannt',
    distance: sess.distance || '15m',
    date: sess.date || getTodayIso(),
    weaponIcon: sess.weaponIcon || 'pistol',
    targetType: sess.targetType || 'target',
    scoringMode: sess.scoringMode === 'ipsc' ? 'ipsc' : 'rings',
    ipscFactor: sess.ipscFactor === 'major' ? 'major' : 'minor',
    sortRoundHitsDesc: sess.sortRoundHitsDesc !== undefined ? Boolean(sess.sortRoundHitsDesc) : true,
    showXCount: sess.showXCount !== undefined ? Boolean(sess.showXCount) : true,
    ringRounds: normalizeRounds(sess.ringRounds || (sess.scoringMode !== 'ipsc' ? sess.rounds : null)),
    ipscRounds: normalizeRounds(sess.ipscRounds || (sess.scoringMode === 'ipsc' ? sess.rounds : null)),
    ammo: sess.ammo || '',
    location: sess.location || '',
    position: sess.position || '',
    notes: sess.notes || ''
  };
}

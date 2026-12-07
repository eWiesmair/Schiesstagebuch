// Datenmodell eines Trainings: IDs, leere Serien, Editor-Zustand, Normalisierung.
import {
  DEFAULT_ROUNDS_COUNT, DEFAULT_SHOTS_PER_ROUND, MAX_ROUNDS, MAX_SHOTS_PER_ROUND, MIN_ROUNDS, MIN_SHOTS_PER_ROUND
} from './constants.js';
import { normalizeCompetitionFields } from './competition.js';
import { clampInt, getRingMax } from './scoring.js';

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

export function createEmptyRounds(roundsCount = DEFAULT_ROUNDS_COUNT, shotsPerRound = DEFAULT_SHOTS_PER_ROUND) {
  return Array.from({ length: roundsCount }, () => Array(shotsPerRound).fill(''));
}

// Bringt Serien auf die gewünschte Größe: vorhandene Treffer bleiben erhalten,
// fehlende Felder werden leer ergänzt, überzählige abgeschnitten.
export function normalizeRounds(arr, roundsCount = DEFAULT_ROUNDS_COUNT, shotsPerRound = DEFAULT_SHOTS_PER_ROUND) {
  const source = Array.isArray(arr) ? arr : [];
  return Array.from({ length: roundsCount }, (_, r) => {
    const row = Array.isArray(source[r]) ? source[r] : [];
    return Array.from({ length: shotsPerRound }, (_, s) => {
      const v = row[s];
      return v === null || v === undefined ? '' : String(v);
    });
  });
}

// Anzahl Treffer, die beim Verkleinern auf rounds × shots wegfallen würden.
export function countHitsOutside(arr, roundsCount, shotsPerRound) {
  if (!Array.isArray(arr)) return 0;
  let lost = 0;
  arr.forEach((row, r) => {
    if (!Array.isArray(row)) return;
    row.forEach((v, s) => {
      if (v && (r >= roundsCount || s >= shotsPerRound)) lost += 1;
    });
  });
  return lost;
}

// Ablauf (Runden × Schuss) eines Eintrags: gespeicherte Angabe, sonst aus den Serien abgeleitet.
export function resolveFormat(sess, ...roundArrays) {
  const arrays = roundArrays.filter(Array.isArray);
  const inferredRounds = arrays.reduce((m, a) => Math.max(m, a.length), 0);
  const inferredShots = arrays.reduce((m, a) => a.reduce((mm, row) => Math.max(mm, Array.isArray(row) ? row.length : 0), m), 0);
  return {
    roundsCount: clampInt(sess.roundsCount ?? (inferredRounds || undefined), MIN_ROUNDS, MAX_ROUNDS, DEFAULT_ROUNDS_COUNT),
    shotsPerRound: clampInt(sess.shotsPerRound ?? (inferredShots || undefined), MIN_SHOTS_PER_ROUND, MAX_SHOTS_PER_ROUND, DEFAULT_SHOTS_PER_ROUND)
  };
}

export function createNewEditorState(base = {}) {
  const { roundsCount, shotsPerRound } = resolveFormat(base, base.ringRounds, base.ipscRounds);
  return {
    id: null, // null = noch nicht im Tagebuch gespeichert
    createdAt: null,
    updatedAt: null,
    sessionType: base.sessionType === 'competition' ? 'competition' : 'training',
    ...normalizeCompetitionFields(base),
    weaponName: base.weaponName || '',
    distance: base.distance || '',
    date: base.date || getTodayIso(),
    weaponIcon: base.weaponIcon || 'pistol',
    targetType: base.targetType || 'target',
    scoringProfileId: typeof base.scoringProfileId === 'string' ? base.scoringProfileId : '',
    scoringMode: base.scoringMode || 'rings',
    ipscFactor: base.ipscFactor || 'minor',
    roundsCount,
    shotsPerRound,
    ringMax: getRingMax(base),
    sortRoundHitsDesc: base.sortRoundHitsDesc !== undefined ? Boolean(base.sortRoundHitsDesc) : true,
    showXCount: base.showXCount !== undefined ? Boolean(base.showXCount) : true,
    ringRounds: normalizeRounds(base.ringRounds, roundsCount, shotsPerRound),
    ipscRounds: normalizeRounds(base.ipscRounds, roundsCount, shotsPerRound),
    ammo: base.ammo || '',
    location: base.location || '',
    position: base.position || '',
    notes: base.notes || ''
  };
}

const WEAPON_ICONS = ['pistol', 'ar', 'precision'];
const TARGET_TYPES = ['target', 'wild', 'ipsc'];
const text = (v, max = 200) => (v === null || v === undefined ? '' : String(v)).slice(0, max);
const isoDate = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

export function cloneSessionToEditor(sess) {
  const ringSource = sess.ringRounds || (sess.scoringMode !== 'ipsc' ? sess.rounds : null);
  const ipscSource = sess.ipscRounds || (sess.scoringMode === 'ipsc' ? sess.rounds : null);
  const { roundsCount, shotsPerRound } = resolveFormat(sess, ringSource, ipscSource);
  return {
    id: sess.id ? text(sess.id, 100) : null,
    createdAt: sess.createdAt ? text(sess.createdAt, 40) : null,
    updatedAt: sess.updatedAt ? text(sess.updatedAt, 40) : null,
    sessionType: sess.sessionType === 'competition' ? 'competition' : 'training',
    ...normalizeCompetitionFields(sess),
    weaponName: text(sess.weaponName, 120) || 'Unbenannt',
    distance: text(sess.distance, 40),
    date: isoDate(sess.date) || getTodayIso(),
    weaponIcon: WEAPON_ICONS.includes(sess.weaponIcon) ? sess.weaponIcon : 'pistol',
    targetType: TARGET_TYPES.includes(sess.targetType) ? sess.targetType : 'target',
    scoringProfileId: typeof sess.scoringProfileId === 'string' ? text(sess.scoringProfileId, 80) : '',
    scoringMode: sess.scoringMode === 'ipsc' ? 'ipsc' : 'rings',
    ipscFactor: sess.ipscFactor === 'major' ? 'major' : 'minor',
    roundsCount,
    shotsPerRound,
    ringMax: getRingMax(sess),
    sortRoundHitsDesc: sess.sortRoundHitsDesc !== undefined ? Boolean(sess.sortRoundHitsDesc) : true,
    showXCount: sess.showXCount !== undefined ? Boolean(sess.showXCount) : true,
    ringRounds: normalizeRounds(ringSource, roundsCount, shotsPerRound),
    ipscRounds: normalizeRounds(ipscSource, roundsCount, shotsPerRound),
    ammo: text(sess.ammo),
    location: text(sess.location),
    position: text(sess.position),
    notes: text(sess.notes, 3000)
  };
}

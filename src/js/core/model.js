// Datenmodell eines Trainings: IDs, leere Serien, Editor-Zustand, Normalisierung.
import {
  DEFAULT_IPSC_TARGETS, DEFAULT_ROUNDS_COUNT, DEFAULT_SHOTS_PER_ROUND, IPSC_HITS_PER_TARGET, MAX_ROUNDS,
  MAX_SHOTS_PER_ROUND, MAX_TARGETS, MIN_ROUNDS, MIN_SHOTS_PER_ROUND, MIN_TARGETS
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

const WEAPON_ICONS = ['pistol', 'ar', 'precision'];
const TARGET_TYPES = ['target', 'wild', 'ipsc'];
const text = (v, max = 200) => (v === null || v === undefined ? '' : String(v)).slice(0, max);
const isoDate = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');

/**
 * Ablauf einer Aktivität je Wertung:
 * - Ringe/Punkte: Runden (1–20) × Schuss je Runde (1–20)
 * - IPSC: Ziele (1–30) mit je 2 Treffern
 */
export function resolveFormat(src) {
  if (src.scoringMode === 'ipsc') {
    return {
      roundsCount: clampInt(src.roundsCount, MIN_TARGETS, MAX_TARGETS, DEFAULT_IPSC_TARGETS),
      shotsPerRound: IPSC_HITS_PER_TARGET
    };
  }
  return {
    roundsCount: clampInt(src.roundsCount, MIN_ROUNDS, MAX_ROUNDS, DEFAULT_ROUNDS_COUNT),
    shotsPerRound: clampInt(src.shotsPerRound, MIN_SHOTS_PER_ROUND, MAX_SHOTS_PER_ROUND, DEFAULT_SHOTS_PER_ROUND)
  };
}

// Bringt eine Aktivität (Entwurf, gespeicherter Eintrag oder Import) in das gültige Format.
export function cloneSessionToEditor(src = {}) {
  const scoringMode = src.scoringMode === 'ipsc' ? 'ipsc' : 'rings';
  const { roundsCount, shotsPerRound } = resolveFormat({ ...src, scoringMode });
  return {
    id: src.id ? text(src.id, 100) : null,
    createdAt: src.createdAt ? text(src.createdAt, 40) : null,
    updatedAt: src.updatedAt ? text(src.updatedAt, 40) : null,
    sessionType: src.sessionType === 'competition' ? 'competition' : 'training',
    date: isoDate(src.date) || getTodayIso(),
    ...normalizeCompetitionFields(src),
    // Waffe & Munition (aus den Stammdaten)
    weaponName: text(src.weaponName, 120),
    weaponIcon: WEAPON_ICONS.includes(src.weaponIcon) ? src.weaponIcon : 'pistol',
    ammo: text(src.ammo),
    // Wertung (aus dem Wertungsmodus) & Ablauf
    scoringProfileId: typeof src.scoringProfileId === 'string' ? text(src.scoringProfileId, 80) : '',
    scoringMode,
    ipscFactor: src.ipscFactor === 'major' ? 'major' : 'minor',
    targetType: TARGET_TYPES.includes(src.targetType) ? src.targetType : (scoringMode === 'ipsc' ? 'ipsc' : 'target'),
    sortRoundHitsDesc: src.sortRoundHitsDesc !== undefined ? Boolean(src.sortRoundHitsDesc) : true,
    showXCount: src.showXCount !== undefined ? Boolean(src.showXCount) : scoringMode !== 'ipsc',
    distance: scoringMode === 'ipsc' ? '' : text(src.distance, 40), // bei IPSC ohne Bedeutung
    roundsCount,
    shotsPerRound,
    ringMax: getRingMax(src),
    rounds: normalizeRounds(src.rounds, roundsCount, shotsPerRound),
    // Protokoll
    location: text(src.location),
    position: text(src.position),
    notes: text(src.notes, 3000)
  };
}

// Neue, leere Aktivität (optional mit Vorgaben aus "base")
export function createNewEditorState(base = {}) {
  return cloneSessionToEditor({ ...base, id: null, createdAt: null, updatedAt: null });
}

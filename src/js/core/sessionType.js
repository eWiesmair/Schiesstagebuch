// Art einer Aktivität (Training, Bewerb, DryFire, Weiterbildung, Siegerehrung) und was sie mitbringt.
import { SESSION_TYPES, SESSION_TYPE_IDS } from './constants.js';

// Unbekannte oder fehlende Art -> Training (ältere Einträge, Importe)
export function normalizeSessionType(value) {
  return SESSION_TYPE_IDS.includes(value) ? value : 'training';
}

export function getSessionType(state) {
  return normalizeSessionType(state && state.sessionType);
}

export function getSessionTypeConfig(state) {
  return SESSION_TYPES[getSessionType(state)];
}

export function getSessionTypeLabel(state) {
  return getSessionTypeConfig(state).label;
}

// Mit Treffern, Ablauf und Munition (Training, Bewerb)
export function isShootingSession(state) {
  return getSessionTypeConfig(state).shooting;
}

// Zählt als Termin / Aktivität (alle außer Siegerehrung)
export function isCountedSession(state) {
  return getSessionTypeConfig(state).counted;
}

export function isCeremony(state) {
  return getSessionType(state) === 'ceremony';
}

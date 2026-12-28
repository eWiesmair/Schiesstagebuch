// Art eines Eintrags (Training, Bewerb, DryFire, Weiterbildung, Siegerehrung) und was sie mitbringt.
import { SESSION_TYPES, SESSION_TYPE_IDS } from './constants.js';

// Unbekannte oder fehlende Art -> Training (ältere Einträge, Importe)
export function normalizeSessionType(value) {
  return SESSION_TYPE_IDS.includes(value) ? value : 'training';
}

export function getSessionType(state) {
  return normalizeSessionType(state && state.sessionType);
}

// Training/Bewerb ohne festgelegten Ablauf: keine Treffer (wie ohne Schussdaten), Schusszahl von Hand;
// Munition, Distanz und Wertungsmodus bleiben (live). Bewerb zusätzlich mit Gesamtergebnis von Hand
// (wie die Siegerehrung: Ringe/Punkte „von max.“ bzw. Hit Factor)
const WITHOUT_FORMAT = Object.fromEntries(SESSION_TYPE_IDS.map(id => [
  id,
  SESSION_TYPES[id].shooting
    ? { ...SESSION_TYPES[id], shooting: false, shotCount: true, noFormat: true, result: id === 'competition' }
    : SESSION_TYPES[id]
]));

// Art kann einen Ablauf haben (Häkchen „Ablauf festlegen“, bei IPSC Stages): Training, Bewerb
export function canDefineFormat(state) {
  return SESSION_TYPES[getSessionType(state)].shooting;
}

// Wirksame Einstellungen der Art (Training/Bewerb ohne Ablauf: shooting = false, shotCount = true;
// Bewerb ohne Ablauf: result = true). IPSC hat immer Stages (core/stages.js) – das Häkchen gilt dort nicht.
export function getSessionTypeConfig(state) {
  const type = getSessionType(state);
  return state && state.withFormat === false && state.scoringMode !== 'ipsc' ? WITHOUT_FORMAT[type] : SESSION_TYPES[type];
}

export function getSessionTypeLabel(state) {
  return getSessionTypeConfig(state).label;
}

// Mit Treffern, Ablauf und Munition (Training, Bewerb – mit festgelegtem Ablauf)
export function isShootingSession(state) {
  return getSessionTypeConfig(state).shooting;
}

// Zählt als Termin / Eintrag (alle außer Siegerehrung)
export function isCountedSession(state) {
  return getSessionTypeConfig(state).counted;
}

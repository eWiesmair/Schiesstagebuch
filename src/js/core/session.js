// Gespeichertes Trainings-Format: Kennzahlen und Schema-Version.
import { SESSION_SCHEMA_VERSION } from './constants.js';
import { cloneSessionToEditor } from './model.js';
import { computeStatistics } from './stats.js';

// Version der gespeicherten Kennzahlen: erhöhen, sobald sich die Berechnung (computeStatistics) oder die
// Felder unten ändern – ältere Kennzahlen werden dann nicht mehr verwendet, sondern neu berechnet.
export const SUMMARY_VERSION = 3; // 3: IPSC mit Stages (Schüsse je Stage, Einträge ohne Ablauf)

// Kompakte Kennzahlen, die mit jedem Eintrag gespeichert werden (Tagebuch, Analyse, Startseite –
// ohne jeden Eintrag neu zu berechnen). Siehe docs/Performance-Konzept.md, Schritt B.
export function buildSummary(stats) {
  return {
    v: SUMMARY_VERSION,
    totalScore: stats.totalScore,
    maxTotal: stats.maxTotal,
    totalShots: stats.totalShots,
    xCount: stats.xCount,
    avgSeries: Number(stats.avgPerSeriesExact.toFixed(2)),
    avgShot: Number(stats.avgPerShotExact.toFixed(2)),
    penalties: stats.penalties,
    hitFactor: stats.hitFactor === null ? null : Number(stats.hitFactor.toFixed(4)),
    hitFactorManual: stats.hitFactorManual,
    hitPoints: stats.hitPoints,
    activeRoundsCount: stats.activeRoundsCount,
    performancePct: stats.performancePct,
    // Streuung: Ø und bester Streukreis (mm oder null); bei allen anderen Wertungen fehlen die Felder, daher keine neue Version
    ...(stats.avgSpread !== undefined ? { avgSpread: stats.avgSpread, bestSpread: stats.bestSpread } : {})
  };
}

// Berechnete Kennzahlen von Einträgen mit fehlenden/veralteten gespeicherten Kennzahlen (je Objekt,
// gültig solange sich updatedAt nicht ändert) – so wird jeder Eintrag höchstens einmal je App-Start berechnet.
const computedSummaries = new WeakMap();

// Kennzahlen eines Eintrags: gespeicherte, wenn aktuell; sonst berechnet (und für diesen Stand gemerkt).
export function getSessionSummary(session) {
  const stored = session.summary;
  if (stored && stored.v === SUMMARY_VERSION) return stored;
  const stamp = session.updatedAt || '';
  const cached = computedSummaries.get(session);
  if (cached && cached.stamp === stamp) return cached.summary;
  const summary = buildSummary(computeStatistics(cloneSessionToEditor(session)));
  computedSummaries.set(session, { stamp, summary });
  return summary;
}

/**
 * Gespeicherte Kennzahlen auf die aktuelle Version bringen (verändert das Objekt). true = geändert.
 * Kennzahlen einer NEUEREN Version (von einem Gerät mit neuerer App) bleiben unangetastet – sonst würden
 * sich zwei Geräte über den Cloud-Abgleich gegenseitig zurücksetzen.
 */
export function upgradeSessionSummary(session) {
  if (!session) return false;
  const v = session.summary && Number.isInteger(session.summary.v) ? session.summary.v : 0;
  if (v >= SUMMARY_VERSION) return false;
  session.summary = buildSummary(computeStatistics(cloneSessionToEditor(session)));
  return true;
}

// Ø Wert je Schuss (vor IPSC-Strafen), ungerundet – aus den Kennzahlen
export function summaryAvgPerShot(summary) {
  return summary.totalShots > 0 ? summary.hitPoints / summary.totalShots : 0;
}

// Baut aus einem Editor-Zustand den Datensatz, der in IndexedDB landet.
export function toStoredSession(editorState, meta) {
  return {
    id: meta.id,
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
    ...editorState,
    ...meta,
    schemaVersion: SESSION_SCHEMA_VERSION,
    summary: buildSummary(computeStatistics(editorState))
  };
}

/**
 * Geänderten Eintrag speicherfertig machen (Import, Durchgang verschieben): state mit den Kopfdaten von original,
 * updatedAt = nowIso; ohne createdAt (neuer Eintrag) gilt ebenfalls nowIso.
 */
export function rebuildSession(original, state, nowIso = new Date().toISOString()) {
  const meta = { id: original.id, createdAt: original.createdAt || nowIso, updatedAt: nowIso };
  return toStoredSession(cloneSessionToEditor({ ...state, ...meta }), meta);
}

/**
 * Zeitstempel (createdAt/updatedAt) in der Zukunft auf "jetzt" kürzen (verändert das Objekt). true = geändert.
 * Solche Stände (z. B. aus einer von Hand erzeugten Importdatei) gälten sonst nach jedem Backup weiter
 * als "seit dem letzten Backup geändert" und würden beim Import jeden späteren Stand verdrängen.
 */
export function clampFutureTimestamps(session, nowIso = new Date().toISOString()) {
  if (!session) return false;
  const now = Date.parse(nowIso);
  let changed = false;
  for (const key of ['createdAt', 'updatedAt']) {
    const t = Date.parse(session[key] || '');
    if (Number.isFinite(t) && t > now) { session[key] = nowIso; changed = true; }
  }
  return changed;
}

// Zeitliche Reihenfolge: Datum, bei gleichem Datum nach Erstellung
export function chronological(a, b) {
  return (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || '');
}

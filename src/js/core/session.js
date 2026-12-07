// Gespeichertes Trainings-Format: Kennzahlen und Schema-Version.
import { SESSION_SCHEMA_VERSION } from './constants.js';
import { cloneSessionToEditor } from './model.js';
import { computeStatistics } from './stats.js';

// Kompakte Kennzahlen, die mit jedem Eintrag gespeichert werden
// (für Listen und Sortierung, ohne alles neu zu berechnen).
export function buildSummary(stats) {
  return {
    totalScore: stats.totalScore,
    maxTotal: stats.maxTotal,
    totalShots: stats.totalShots,
    xCount: stats.xCount,
    avgSeries: Number(stats.avgPerSeriesExact.toFixed(2)),
    avgShot: Number(stats.avgPerShotExact.toFixed(2)),
    penalties: stats.penalties,
    hitFactor: stats.hitFactor === null ? null : Number(stats.hitFactor.toFixed(4))
  };
}

// Gespeicherte Kennzahlen eines Eintrags; fehlen sie, werden sie berechnet.
export function getSessionSummary(session) {
  return session.summary || buildSummary(computeStatistics(cloneSessionToEditor(session)));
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

// Zeitliche Reihenfolge: Datum, bei gleichem Datum nach Erstellung
export function chronological(a, b) {
  return (a.date || '').localeCompare(b.date || '') || (a.createdAt || '').localeCompare(b.createdAt || '');
}

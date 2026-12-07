// JSON-Backup und CSV-Export (reine Funktionen, ohne DOM).
import { SESSION_SCHEMA_VERSION } from './constants.js';
import { formatGermanDecimal } from './format.js';
import { cloneSessionToEditor, createId } from './model.js';
import { toStoredSession } from './session.js';
import { computeStatistics, getCurrentRounds } from './stats.js';

export const BACKUP_SCHEMA_VERSION = 1;

export function buildBackupObject({ customWeapons, customAmmo, sessions }, now = new Date()) {
  return {
    app: 'SchiessTagebuch',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    sessionSchemaVersion: SESSION_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    customWeapons,
    customAmmo,
    sessions
  };
}

// Liefert die Einträge eines Backups (Objekt mit "sessions" oder reines Array) oder null.
export function extractBackupSessions(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.sessions)) return parsed.sessions;
  return null;
}

// Bringt einen importierten Eintrag in das aktuelle Speicherformat (null = unbrauchbar).
export function normalizeImportedSession(raw, nowIso = new Date().toISOString()) {
  if (!raw || typeof raw !== 'object') return null;
  return toStoredSession(cloneSessionToEditor(raw), {
    id: raw.id || createId(),
    createdAt: raw.createdAt || nowIso,
    updatedAt: raw.updatedAt || nowIso
  });
}

function csvEscape(value) {
  const s = String(value === null || value === undefined ? '' : value);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const CSV_HEADER = [
  'Datum', 'Waffe', 'Distanz', 'Modus', 'Faktor',
  'Gesamt', 'Maximum', 'Schuesse', 'Innenzehner_X',
  'Schnitt_Serie', 'Schnitt_Schuss', 'Munition', 'Stand', 'Anschlag', 'Notizen',
  'R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08', 'R09', 'R10'
];

// CSV (Semikolon-getrennt, CRLF, mit UTF-8-BOM für Excel).
export function buildCsv(sessions) {
  const lines = [CSV_HEADER.join(';')];
  sessions.forEach(s => {
    const ed = cloneSessionToEditor(s);
    const st = computeStatistics(ed);
    const rounds = getCurrentRounds(ed);
    const roundStrings = rounds.map((r, i) => `${st.roundStats[i].sum} (${r.filter(Boolean).join(',')})`);
    lines.push([
      s.date, s.weaponName, s.distance, s.scoringMode,
      s.scoringMode === 'ipsc' ? s.ipscFactor : '',
      st.totalScore, st.maxTotal, st.totalShots, st.xCount,
      formatGermanDecimal(st.avgPerSeriesExact), formatGermanDecimal(st.avgPerShotExact),
      s.ammo || '', s.location || '', s.position || '', s.notes || '',
      ...roundStrings
    ].map(csvEscape).join(';'));
  });
  return '﻿' + lines.join('\r\n');
}

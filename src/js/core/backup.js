// JSON-Backup und CSV-Export (reine Funktionen, ohne DOM).
import { getCompetitionName, isCompetition } from './competition.js';
import { DEFAULT_ROUNDS_COUNT, SESSION_SCHEMA_VERSION } from './constants.js';
import { formatGermanDecimal } from './format.js';
import { cloneSessionToEditor, createId } from './model.js';
import { getRingMax, getSessionTypeLabel } from './scoring.js';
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

const CSV_BASE_HEADER = [
  'Datum', 'Art', 'Waffe', 'Distanz', 'Modus', 'Faktor',
  'Gesamt', 'Maximum', 'Schuesse', 'Innenzehner_X',
  'Schnitt_Serie', 'Schnitt_Schuss', 'Munition', 'Stand', 'Anschlag', 'Notizen',
  'Runden', 'Schuss_pro_Runde', 'Hoechstwert',
  'Bewerb', 'Platz', 'Teilnehmer', 'Bewerbsbericht'
];

// Kopfzeile: feste Spalten + R01 … Rnn (nn = größte Rundenzahl, mindestens 10)
export function buildCsvHeader(roundColumns = DEFAULT_ROUNDS_COUNT) {
  const rounds = Array.from({ length: roundColumns }, (_, i) => `R${String(i + 1).padStart(2, '0')}`);
  return [...CSV_BASE_HEADER, ...rounds];
}

// CSV (Semikolon-getrennt, CRLF, mit UTF-8-BOM für Excel).
export function buildCsv(sessions) {
  const editors = sessions.map(s => cloneSessionToEditor(s));
  const roundColumns = Math.max(DEFAULT_ROUNDS_COUNT, ...editors.map(ed => ed.roundsCount));
  const lines = [buildCsvHeader(roundColumns).join(';')];
  editors.forEach(ed => {
    const st = computeStatistics(ed);
    const rounds = getCurrentRounds(ed);
    const roundStrings = rounds.map((r, i) => `${st.roundStats[i].sum} (${r.filter(Boolean).join(',')})`);
    while (roundStrings.length < roundColumns) roundStrings.push('');
    lines.push([
      ed.date, getSessionTypeLabel(ed), ed.weaponName, ed.distance, ed.scoringMode,
      ed.scoringMode === 'ipsc' ? ed.ipscFactor : '',
      st.totalScore, st.maxTotal, st.totalShots, st.xCount,
      formatGermanDecimal(st.avgPerSeriesExact), formatGermanDecimal(st.avgPerShotExact),
      ed.ammo, ed.location, ed.position, ed.notes,
      ed.roundsCount, ed.shotsPerRound, ed.scoringMode === 'ipsc' ? '' : getRingMax(ed),
      getCompetitionName(ed), isCompetition(ed) ? ed.placement : '', isCompetition(ed) ? ed.participants : '',
      isCompetition(ed) ? ed.competitionReport : '',
      ...roundStrings
    ].map(csvEscape).join(';'));
  });
  return '\uFEFF' + lines.join('\r\n');
}

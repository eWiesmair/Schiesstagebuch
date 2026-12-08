// JSON-Backup und CSV-Export (reine Funktionen, ohne DOM).
import { getAwardResultParts, getCompetitionName, hasCompetitionReport } from './competition.js';
import { DEFAULT_ROUNDS_COUNT, SESSION_SCHEMA_VERSION } from './constants.js';
import { formatGermanDecimal, formatHitFactor, formatSeconds } from './format.js';
import { cloneSessionToEditor, createId, getShotsFired } from './model.js';
import { getRingMax, getSessionTypeLabel } from './scoring.js';
import { getSessionTypeConfig } from './sessionType.js';
import { clampFutureTimestamps, toStoredSession } from './session.js';
import { computeStatistics, getCurrentRounds } from './stats.js';

export const BACKUP_SCHEMA_VERSION = 1;

export function buildBackupObject({ customWeapons, customAmmo, scoringProfiles = [], customRanges = [], shooter = null, clubs = [], authorityLog = [], sessions, buildInfo = null }, now = new Date()) {
  return {
    app: 'SchiessTagebuch',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    sessionSchemaVersion: SESSION_SCHEMA_VERSION,
    // Mit welcher App-Version erstellt (hilft bei Import-Problemen); fehlt bei älteren Backups
    appVersion: (buildInfo && buildInfo.version) || null,
    appBuildDate: (buildInfo && buildInfo.date) || null,
    exportedAt: now.toISOString(),
    customWeapons,
    customAmmo,
    scoringProfiles,
    customRanges,
    shooterProfile: shooter,
    clubs,
    authorityLog,
    sessions
  };
}

// Liefert die Einträge eines Backups (Objekt mit "sessions" oder reines Array) oder null.
export function extractBackupSessions(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.sessions)) return parsed.sessions;
  return null;
}

/**
 * Stammdaten aus einem Backup zusammenführen, ohne Vorhandenes zu überschreiben.
 * Gleiche ID = derselbe Datensatz (der vorhandene bleibt, auch wenn er hier umbenannt wurde);
 * gleicher Name mit anderer ID wird über sanitizeList ausgefiltert.
 */
export function mergeMasterList(existing, incoming, sanitizeList) {
  const current = Array.isArray(existing) ? existing : [];
  const ids = new Set(current.map(r => r && r.id).filter(Boolean));
  const fresh = (Array.isArray(incoming) ? incoming : []).filter(r => !(r && typeof r === 'object' && ids.has(String(r.id || '').trim())));
  return sanitizeList([...current, ...fresh]);
}

function validIso(v) {
  return typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : '';
}

// Bringt einen importierten Eintrag in das aktuelle Speicherformat (null = unbrauchbar).
export function normalizeImportedSession(raw, nowIso = new Date().toISOString()) {
  if (!raw || typeof raw !== 'object') return null;
  const times = {
    createdAt: validIso(raw.createdAt) || nowIso,
    updatedAt: validIso(raw.updatedAt) || validIso(raw.createdAt) || nowIso
  };
  clampFutureTimestamps(times, nowIso); // Zeitstempel in der Zukunft -> Importzeitpunkt
  return toStoredSession(cloneSessionToEditor(raw), {
    id: (typeof raw.id === 'string' && raw.id.trim()) ? raw.id.trim().slice(0, 100) : createId(),
    ...times
  });
}

/**
 * Plant einen Import, ohne etwas zu schreiben: führt zusammen statt zu überschreiben.
 * - neue ID (oder keine)          -> hinzufügen
 * - gleiche ID, neuer bearbeitet  -> aktualisieren
 * - gleiche ID, gleich alt        -> unverändert (übersprungen)
 * - gleiche ID, älter             -> übersprungen (vorhandener Stand bleibt)
 * - unbrauchbar                   -> ungültig
 */
export function planImport(existingSessions, incomingRaw, nowIso = new Date().toISOString()) {
  const existing = new Map((existingSessions || []).map(s => [s.id, s]));
  const seen = new Set();
  const toWrite = [];
  const stats = { added: 0, updated: 0, unchanged: 0, skippedOlder: 0, invalid: 0 };
  const time = (v) => { const t = Date.parse(v || ''); return Number.isFinite(t) ? t : 0; };

  // Doppelte IDs in der Datei: nur den neuesten Stand berücksichtigen
  const newestById = new Map();
  for (const raw of incomingRaw || []) {
    const session = normalizeImportedSession(raw, nowIso);
    if (!session) { stats.invalid += 1; continue; }
    const prev = newestById.get(session.id);
    if (!prev) { newestById.set(session.id, session); continue; }
    stats.skippedOlder += 1;
    if (time(session.updatedAt) > time(prev.updatedAt)) newestById.set(session.id, session);
  }

  for (const session of newestById.values()) {
    if (seen.has(session.id)) continue;
    seen.add(session.id);
    const current = existing.get(session.id);
    if (!current) { toWrite.push(session); stats.added += 1; continue; }
    const diff = time(session.updatedAt) - time(current.updatedAt);
    if (diff > 0) { toWrite.push(session); stats.updated += 1; }
    else if (diff === 0) stats.unchanged += 1;
    else stats.skippedOlder += 1;
  }
  return { toWrite, stats };
}

export function describeImportPlan(stats) {
  const parts = [];
  if (stats.added) parts.push(`${stats.added} neu`);
  if (stats.updated) parts.push(`${stats.updated} aktualisiert`);
  if (stats.unchanged) parts.push(`${stats.unchanged} unverändert`);
  if (stats.skippedOlder) parts.push(`${stats.skippedOlder} übersprungen (älter als vorhanden)`);
  if (stats.invalid) parts.push(`${stats.invalid} ungültig`);
  return parts.join(' • ') || 'keine Einträge';
}

function csvEscape(value) {
  const s = String(value === null || value === undefined ? '' : value);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const CSV_BASE_HEADER = [
  'Datum', 'Art', 'Waffe', 'Kaliber', 'Distanz', 'Modus', 'Faktor',
  'Gesamt', 'Maximum', 'Schuesse', 'Innenzehner_X',
  'Schnitt_Serie', 'Schnitt_Schuss', 'Munition', 'Stand',
  'Runden_bzw_Ziele', 'Schuss_pro_Runde_bzw_Papierziel', 'Stahlziele', 'Hoechstwert',
  'Bewerb', 'Platz', 'Teilnehmer', 'Bewerbsbericht',
  'IPSC_Zeit_s', 'IPSC_No_Shoots', 'IPSC_Verfahrensfehler', 'IPSC_Strafpunkte', 'IPSC_Hit_Factor'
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
    const type = getSessionTypeConfig(ed);
    const rounds = getCurrentRounds(ed);
    const roundStrings = type.shooting ? rounds.map((r, i) => `${st.roundStats[i].sum} (${r.filter(Boolean).join(',')})`) : [];
    while (roundStrings.length < roundColumns) roundStrings.push('');
    const ipsc = ed.scoringMode === 'ipsc';
    // Ohne Schussdaten (DryFire, Weiterbildung, Siegerehrung): keine Kennzahlen; Siegerehrung: Gesamtergebnis
    // in „Gesamt“ (Höchstwert in „Maximum“) bzw. „IPSC_Hit_Factor“
    const awardParts = getAwardResultParts(ed) || { value: '', max: '' };
    const award = awardParts.value;
    const scoreCols = type.shooting
      ? [st.totalScore, st.maxTotal, st.totalShots, st.xCount, formatGermanDecimal(st.avgPerSeriesExact), formatGermanDecimal(st.avgPerShotExact)]
      : [ipsc ? '' : award, ipsc ? '' : awardParts.max, type.shotCount && ed.shotCount !== '' ? getShotsFired(ed, 0) : '', '', '', ''];
    const ipscCols = !ipsc ? ['', '', '', '', '']
      : type.shooting
        ? [formatSeconds(ed.ipscTime).replace('–', ''), ed.ipscNoShoots, ed.ipscProcedurals, st.penalties, st.hitFactor === null ? '' : formatHitFactor(st.hitFactor)]
        : ['', '', '', '', award];
    lines.push([
      ed.date, getSessionTypeLabel(ed), ed.weaponName, ed.weaponCaliber, ed.distance, type.shooting || type.result ? ed.scoringMode : '',
      ipsc && (type.shooting || type.result) ? ed.ipscFactor : '',
      ...scoreCols,
      ed.ammo, ed.location,
      ...(type.shooting
        ? [ed.roundsCount, ed.shotsPerRound, ipsc ? ed.steelTargets : '', ed.scoringMode === 'rings' ? getRingMax(ed) : '']
        : ['', '', '', '']),
      getCompetitionName(ed), type.placement ? ed.placement : '', type.placement ? ed.participants : '',
      hasCompetitionReport(ed) ? ed.competitionReport : '',
      ...ipscCols,
      ...roundStrings
    ].map(csvEscape).join(';'));
  });
  return '\uFEFF' + lines.join('\r\n');
}

// MantisX-CSV-Import (reine Funktionen, ohne DOM): bildet aus dem Export der MantisX-App (…-sessions.csv: eine Zeile je
// Session; …-shots.csv: eine Zeile je Schuss) je Session einen Durchgang. Datei erkennen: core/sensorCsv.js,
// Einträge planen: core/sensorImportPlan.js.
import { readMantisShot } from './mantisShots.js';
import { createSensorRun } from './sensor.js';
import { parseMantisTime, readExportSessions } from './sensorCsv.js';
import { csvNumber, mean, roundTo } from './util.js';

/**
 * Ein Durchgang je MantisX-Session:
 * - score: Ø der Einzelschüsse (der Session-Score der Liste ist bei manchen Übungen 0 oder bewertet etwas
 *   anderes, z. B. „1-Nachladen-1“); ohne Schuss-Datei der Session-Score (0 → leer)
 * - Übungen mit Ziehzeit („Holster-Total Time“): time = beste, avgTime = Ø Ziehzeit
 * - sonst time = Dauer vom Start der Session bis zum letzten Schuss
 * - problems: Fehlerbilder der Schüsse { CODE: Anzahl }
 * - mantisShots: jeder Schuss (Score, Fehlerbild, Split, Winkel, Ziehzeit, Rückstoß-Werte; core/mantisShots.js)
 * Ergebnis: [{ mantisId, start, date, live, firearm, run }] nach Startzeit; Zeilen ohne ID/Datum entfallen.
 */
export function readMantisSessions(sessionRows, shotRows = [], { timeZone } = {}) {
  return readExportSessions(sessionRows, shotRows, {
    startColumn: 'Date',
    timeZone,
    build: ({ id, row, shots, start }) => ({
      live: /live/i.test(row['Fire Type'] || ''),
      run: buildRun(id, row, shots.map(s => ({ ...s, ts: parseMantisTime(s['Time Stamp']) })).sort((a, b) => (a.ts || 0) - (b.ts || 0)), start)
    })
  });
}

function buildRun(mantisId, row, shots, start) {
  const shotCount = csvNumber(row['Shot Count']);
  const scores = shots.map(s => csvNumber(s.Score)).filter(n => Number.isFinite(n));
  const sessionScore = csvNumber(row.Score);
  const draws = shots.map(s => csvNumber(s['Holster-Total Time'])).filter(n => n > 0);
  const problems = {};
  shots.forEach(s => {
    const code = String(s.Problem || '').trim().toUpperCase();
    if (code) problems[code] = (problems[code] || 0) + 1;
  });
  const last = shots.length ? shots[shots.length - 1].ts : NaN;
  const duration = Number.isFinite(last) ? roundTo((last - start) / 1000, 1) : NaN;
  const time = draws.length ? { time: roundTo(Math.min(...draws), 2), avgTime: roundTo(mean(draws), 2), timeKind: 'draw' }
    : { time: duration > 0 ? duration : '', timeKind: 'duration' };
  return createSensorRun({
    drill: row['Drill Name'] || 'MantisX',
    shots: Number.isInteger(shotCount) && shotCount >= 0 ? shotCount : shots.length,
    score: scores.length ? roundTo(mean(scores), 1) : (sessionScore > 0 ? sessionScore : ''),
    ...time,
    problems,
    mantisId,
    mantisShots: shots.map(readMantisShot)
  });
}

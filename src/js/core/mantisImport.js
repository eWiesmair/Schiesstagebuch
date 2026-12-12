// MantisX-CSV-Import (reine Funktionen, ohne DOM): liest den Export der MantisX-App
// (…-sessions.csv: eine Zeile je Session; …-shots.csv: eine Zeile je Schuss), bildet je MantisX-Session
// einen Durchgang und plant, welche Aktivitäten neu entstehen oder ergänzt werden. Geschrieben wird nichts.
import { MAX_SENSOR_RUNS } from './constants.js';
import { mergeMantisDeletedIds } from './journal.js';
import { applyWeaponToState } from './masterdata.js';
import { readMantisShot } from './mantisShots.js';
import { cloneSessionToEditor, createId } from './model.js';
import { createSensorRun, getMantisIds, isEmptySensorRun, isLaserRun, normalizeMantisIdList } from './sensor.js';
import { getSessionType } from './sessionType.js';
import { toStoredSession } from './session.js';

// Meta-Schlüssel: MantisX-IDs aus gelöschten Einträgen, die nicht erneut importiert werden (Cloud-Abgleich: „mantis:deleted“)
export { MANTIS_DELETED_META_KEY } from './journal.js';

/* ------------------------------- CSV lesen ------------------------------- */

// CSV (Komma, Anführungszeichen mit "" als Escape, Zeilenumbrüche in Feldern) → Zeilen als Arrays
export function parseCsv(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

// Pflichtspalten je Export: MantisX (Sensor) und Mantis Laser Academy (Laser-Trockentraining)
const REQUIRED = {
  mantisx: {
    sessions: ['ID', 'Date', 'Score', 'Fire Type', 'Drill Name', 'Shot Count'],
    shots: ['Session ID', 'Time Stamp', 'Score']
  },
  laser: {
    sessions: ['ID', 'Targets', 'Start Time', 'End Time', 'Drill Name'],
    shots: ['Session ID', 'Score', 'Index', 'Position X', 'Position Y', 'Time']
  }
};

// Bezeichnung des Exports für Texte
export const MANTIS_SOURCE_LABELS = { mantisx: 'MantisX', laser: 'Laser Academy' };

/**
 * Erkennt eine Datei des MantisX- oder Laser-Academy-Exports. Vor der Kopfzeile stehen Angaben wie „Username,…“.
 * Ergebnis { kind: 'sessions' | 'shots', source: 'mantisx' | 'laser', rows: [{ Spalte: Wert }] } oder null.
 */
export function parseMantisCsv(text) {
  const rows = parseCsv(text);
  const headIndex = rows.findIndex(r => ['ID', 'Session ID'].includes(String(r[0] || '').trim()));
  if (headIndex < 0) return null;
  const header = rows[headIndex].map(h => String(h).trim());
  const kind = header[0] === 'Session ID' ? 'shots' : 'sessions';
  const source = ['laser', 'mantisx'].find(src => REQUIRED[src][kind].every(col => header.includes(col)));
  if (!source) return null;
  const records = rows.slice(headIndex + 1)
    .filter(r => r.some(v => String(v).trim() !== ''))
    .map(r => Object.fromEntries(header.map((h, i) => [h, String(r[i] === undefined ? '' : r[i]).trim()])));
  return { kind, source, rows: records };
}

/* ----------------------------- Zeit und Datum ---------------------------- */

// "2026-11-12 17:48:31 UTC", "2026-11-12 17:48:48.890000+00:00" → Millisekunden (UTC) oder NaN
export function parseMantisTime(value) {
  const m = String(value || '').trim()
    .match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.(\d+))?\s*(UTC|Z|[+-]\d{2}:?\d{2})?$/i);
  if (!m) return NaN;
  const ms = m[3] ? `.${(m[3] + '000').slice(0, 3)}` : '';
  const zone = !m[4] || /^(utc|z)$/i.test(m[4]) ? 'Z' : m[4].replace(/^([+-]\d{2})(\d{2})$/, '$1:$2');
  return Date.parse(`${m[1]}T${m[2]}${ms}${zone}`);
}

// Datum (JJJJ-MM-TT) eines Zeitpunkts in der Zeitzone des Geräts bzw. der angegebenen
export function localIsoDate(ms, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(ms)).map(p => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/* --------------------------- Sessions → Durchgänge ----------------------- */

const num = (v) => {
  const s = String(v === undefined || v === null ? '' : v).trim();
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};
const round = (n, digits) => Math.round(n * 10 ** digits) / 10 ** digits;
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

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
  const shotsById = new Map();
  (shotRows || []).forEach(row => {
    const id = String(row['Session ID'] || '').trim();
    if (!id) return;
    if (!shotsById.has(id)) shotsById.set(id, []);
    shotsById.get(id).push({ ...row, ts: parseMantisTime(row['Time Stamp']) });
  });
  const seen = new Set();
  const out = [];
  (sessionRows || []).forEach(row => {
    const mantisId = String(row.ID || '').trim();
    const start = parseMantisTime(row.Date);
    if (!/^\d{1,20}$/.test(mantisId) || !Number.isFinite(start) || seen.has(mantisId)) return;
    seen.add(mantisId);
    const shots = (shotsById.get(mantisId) || []).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    out.push({
      mantisId,
      start,
      date: localIsoDate(start, timeZone),
      live: /live/i.test(row['Fire Type'] || ''),
      firearm: String(row.Firearm || '').trim(),
      run: buildRun(mantisId, row, shots, start)
    });
  });
  return out.sort((a, b) => a.start - b.start);
}

function buildRun(mantisId, row, shots, start) {
  const shotCount = num(row['Shot Count']);
  const scores = shots.map(s => num(s.Score)).filter(n => Number.isFinite(n));
  const sessionScore = num(row.Score);
  const draws = shots.map(s => num(s['Holster-Total Time'])).filter(n => n > 0);
  const problems = {};
  shots.forEach(s => {
    const code = String(s.Problem || '').trim().toUpperCase();
    if (code) problems[code] = (problems[code] || 0) + 1;
  });
  const last = shots.length ? shots[shots.length - 1].ts : NaN;
  const duration = Number.isFinite(last) ? round((last - start) / 1000, 1) : NaN;
  const time = draws.length ? { time: round(Math.min(...draws), 2), avgTime: round(mean(draws), 2), timeKind: 'draw' }
    : { time: duration > 0 ? duration : '', timeKind: 'duration' };
  return createSensorRun({
    drill: row['Drill Name'] || 'MantisX',
    shots: Number.isInteger(shotCount) && shotCount >= 0 ? shotCount : shots.length,
    score: scores.length ? round(mean(scores), 1) : (sessionScore > 0 ? sessionScore : ''),
    ...time,
    problems,
    mantisId,
    mantisShots: shots.map(readMantisShot)
  });
}

/* ----------------------------- Waffe zuordnen ---------------------------- */

const tokens = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);

/**
 * Waffe aus den Stammdaten zum Namen in MantisX ("Muster P1 .9mm", "CZ-USA CZ Shadow 2 9x19mm"):
 * alle Wörter des Waffennamens kommen im MantisX-Namen vor; bei mehreren die mit den meisten Wörtern.
 */
export function matchMantisWeapon(weapons, firearm) {
  const hay = new Set(tokens(firearm));
  if (!hay.size) return null;
  let best = null;
  let bestLen = 0;
  (weapons || []).forEach(w => {
    const words = tokens(w && w.name);
    if (words.length > bestLen && words.every(t => hay.has(t))) { best = w; bestLen = words.length; }
  });
  return best;
}

/* -------------------------------- Planen --------------------------------- */

// Je Tag, Art (DryFire bzw. Training bei „live fire“) und Waffe eine Gruppe, nach Datum
export function groupMantisSessions(items) {
  const groups = new Map();
  (items || []).forEach(item => {
    const sessionType = item.live ? 'training' : 'dryfire';
    const key = `${item.date}|${sessionType}|${item.firearm}`;
    if (!groups.has(key)) groups.set(key, { key, date: item.date, sessionType, firearm: item.firearm, items: [] });
    groups.get(key).items.push(item);
  });
  return [...groups.values()].sort((a, b) => a.date.localeCompare(b.date) || a.items[0].start - b.items[0].start);
}

const sameDrill = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

// Gelöschte Einträge: deren MantisX-IDs (Durchgänge und schon entfernte) an die gemerkte Liste anhängen
export function addDeletedMantisIds(list, sessions) {
  const ids = (sessions || []).flatMap(s => (s ? [...getMantisIds(s.sensorRuns), ...normalizeMantisIdList(s.mantisSkipped)] : []));
  const prev = Array.isArray(list) ? list : [];
  if (!ids.length) return prev;
  return mergeMantisDeletedIds(prev, ids);
}

/**
 * Schon bekannte MantisX-IDs: id → Aktivität mit diesem Durchgang (egal welcher Tag, welche Art, welche Waffe –
 * nach dem Import geänderte Einträge gelten weiter als importiert) bzw. null, wenn der Durchgang entfernt
 * (mantisSkipped) oder der Eintrag gelöscht wurde (Papierkorb, deletedIds).
 */
export function collectKnownMantisIds(sessions, { trash = [], deletedIds = [] } = {}) {
  const known = new Map();
  const removed = (ids) => ids.forEach(id => { if (!known.has(id)) known.set(id, null); });
  (sessions || []).forEach(s => {
    if (!s) return;
    getMantisIds(s.sensorRuns).forEach(id => known.set(id, s));
  });
  (sessions || []).forEach(s => s && removed(normalizeMantisIdList(s.mantisSkipped)));
  (trash || []).forEach(t => {
    const s = t && t.session;
    if (s) removed([...getMantisIds(s.sensorRuns), ...normalizeMantisIdList(s.mantisSkipped)]);
  });
  removed(normalizeMantisIdList(deletedIds));
  return known;
}

// Laser-Academy- und MantisX-Daten stehen in getrennten Einträgen: ein Eintrag „gehört“ der Laser Academy, sobald er
// einen Laser-Durchgang enthält
const hasLaserRuns = (s) => (s.sensorRuns || []).some(r => r && !isEmptySensorRun(createSensorRun(r)) && isLaserRun(r));
const fitsSource = (s, source) => (source === 'laser' ? hasLaserRuns(s) : !hasLaserRuns(s));

// Vorhandene Aktivität für eine Gruppe: zuerst eine mit schon importierten Sessions der Gruppe, sonst gleicher
// Tag und gleiche Art mit derselben Waffe (oder einer Seite ohne Waffe) – nur Einträge desselben Exports
// (Laser Academy: nur Einträge mit Laser-Durchgängen; MantisX: nur Einträge ohne)
function findExisting(list, group, weaponId, source) {
  const ids = new Set(group.items.map(i => i.mantisId));
  const sameDay = list.filter(s => s.date === group.date && getSessionType(s) === group.sessionType && fitsSource(s, source));
  return list.find(s => (s.sensorRuns || []).some(r => r && ids.has(String(r.mantisId || ''))))
    || sameDay.find(s => (s.weaponId || '') === weaponId)
    || sameDay.find(s => !s.weaponId || !weaponId)
    || null;
}

/**
 * Plant den Import ohne zu schreiben:
 * - Gruppe ohne passende Aktivität → neue DryFire bzw. neues Training (ohne Ablauf, Schusszahl = Summe)
 * - mit passender Aktivität → Durchgänge ergänzen; ein von Hand eingetragener Durchgang mit gleicher Übung und
 *   Schusszahl wird durch den importierten ersetzt
 * - schon importierte Sessions (collectKnownMantisIds: in irgendeiner Aktivität, auch nach Änderung von Tag,
 *   Art oder Waffe, sowie entfernte/gelöschte) bleiben unverändert und werden nicht erneut angelegt
 * - Aktivität im Editor offen (editorId) → übersprungen
 * - source 'laser' (Laser Academy): nur Einträge mit Laser-Durchgängen werden ergänzt, sonst ein neuer Eintrag;
 *   'mantisx' (Standard): nie ein Eintrag mit Laser-Durchgängen
 * - schon importierte Durchgänge ohne Einzelschüsse bekommen nur diese nachgetragen (day.filled; im Editor offen →
 *   day.fillBlocked, nichts geändert); action 'filled', wenn sonst nichts geändert wird
 * weaponFor(firearm) liefert die Waffe aus den Stammdaten oder null; trash/deletedIds: siehe collectKnownMantisIds.
 * Ergebnis { toWrite, days: [{ date, sessionType, firearm, weaponName, action, added, replaced, unchanged, removed, skipped,
 *   filled, fillBlocked }], stats }
 */
export function planMantisImport(items, existingSessions, {
  source = 'mantisx', weaponFor = () => null, editorId = '', trash = [], deletedIds = [], nowIso = new Date().toISOString()
} = {}) {
  const known = collectKnownMantisIds(existingSessions, { trash, deletedIds });
  const working = new Map((existingSessions || []).map(s => [s.id, s]));
  const touched = new Map();
  const created = new Set();
  const days = [];
  const stats = { created: 0, updated: 0, unchanged: 0, blocked: 0, runsAdded: 0, runsReplaced: 0, runsSkipped: 0, runsFilled: 0 };
  const save = (state, existing) => {
    const meta = existing
      ? { id: existing.id, createdAt: existing.createdAt || nowIso, updatedAt: nowIso }
      : { id: createId(), createdAt: nowIso, updatedAt: nowIso };
    const stored = toStoredSession(cloneSessionToEditor({ ...state, ...meta }), meta);
    working.set(stored.id, stored);
    touched.set(stored.id, stored);
    return stored;
  };

  // Schon importierte Durchgänge ohne Einzelschüsse (vor dem Einzelschuss-Import angelegt): nur mantisShots nachtragen,
  // sonst bleibt der Durchgang unverändert. Ergebnis { filled, fillBlocked } (Anzahl Durchgänge).
  const fillShots = (knownItems) => {
    const byHolder = new Map();
    knownItems.forEach(item => {
      const holder = known.get(item.mantisId);
      if (!holder || !item.run.mantisShots) return;
      if (!byHolder.has(holder.id)) byHolder.set(holder.id, []);
      byHolder.get(holder.id).push(item);
    });
    let filled = 0;
    let fillBlocked = 0;
    byHolder.forEach((list, holderId) => {
      const current = working.get(holderId);
      if (!current) return;
      const state = cloneSessionToEditor(current);
      let n = 0;
      list.forEach(item => {
        const run = state.sensorRuns.find(r => r.mantisId === item.mantisId);
        if (!run || run.mantisShots) return;
        run.mantisShots = item.run.mantisShots;
        n += 1;
      });
      if (!n) return;
      if (editorId && holderId === editorId) { fillBlocked += n; return; }
      save(state, current);
      filled += n;
    });
    return { filled, fillBlocked };
  };

  groupMantisSessions(items).forEach(group => {
    const weapon = weaponFor(group.firearm) || null;
    const fresh = group.items.filter(i => !known.has(i.mantisId));
    const day = {
      date: group.date, sessionType: group.sessionType, firearm: group.firearm, weaponName: '',
      action: 'new', added: 0, replaced: 0, skipped: 0,
      unchanged: group.items.length - fresh.length,
      removed: group.items.filter(i => known.has(i.mantisId) && !known.get(i.mantisId)).length
    };
    days.push(day);
    const fill = fillShots(group.items.filter(i => known.has(i.mantisId)));
    day.filled = fill.filled;
    day.fillBlocked = fill.fillBlocked;
    stats.runsFilled += fill.filled;
    if (!fresh.length) {
      // Alles schon importiert: Anzeige mit der Aktivität, in der die Durchgänge jetzt stehen
      const holder = group.items.map(i => known.get(i.mantisId)).find(Boolean);
      Object.assign(day, {
        action: day.filled ? 'filled' : 'unchanged',
        sessionType: holder ? getSessionType(holder) : group.sessionType,
        date: holder && holder.date ? holder.date : group.date,
        weaponName: holder ? (holder.weaponName || '') : '',
        deleted: !holder // Eintrag gelöscht (bzw. alle Durchgänge entfernt)
      });
      if (!day.filled) stats.unchanged += 1;
      return;
    }
    const existing = findExisting([...working.values()], group, weapon ? weapon.id : '', source);
    day.weaponName = existing ? (existing.weaponName || '') : (weapon ? weapon.name : '');
    if (existing) day.action = 'update';
    if (existing && editorId && existing.id === editorId) {
      day.action = 'blocked';
      stats.blocked += 1;
      return;
    }

    const state = cloneSessionToEditor(existing || { sessionType: group.sessionType, date: group.date });
    const runs = existing ? state.sensorRuns.slice() : [];
    const replacedIdx = new Set();
    fresh.forEach(({ run }) => {
      const manual = runs.findIndex((r, i) => !r.mantisId && !replacedIdx.has(i) && sameDrill(r.drill, run.drill) && r.shots === run.shots);
      if (manual >= 0) { runs[manual] = run; replacedIdx.add(manual); day.replaced += 1; return; }
      if (runs.length >= MAX_SENSOR_RUNS) { day.skipped += 1; return; }
      runs.push(run);
      day.added += 1;
    });
    stats.runsAdded += day.added;
    stats.runsReplaced += day.replaced;
    stats.runsSkipped += day.skipped;
    if (!day.added && !day.replaced) { // nur über dem Höchstwert
      day.action = day.filled ? 'filled' : 'unchanged';
      if (!day.filled) stats.unchanged += 1;
      return;
    }

    state.sensor = 'mantisx';
    state.sensorRuns = runs;
    if (!existing) {
      if (weapon) applyWeaponToState(state, weapon);
      // DryFire: Quelle als „Übung / Programm“ (zum Suchen); bestehende Einträge behalten ihren Namen
      if (group.sessionType === 'dryfire') state.competitionName = MANTIS_SOURCE_LABELS[source] || '';
      if (group.sessionType === 'training') {
        state.withFormat = false;
        state.shotCount = runs.reduce((acc, r) => acc + (r.shots === '' ? 0 : r.shots), 0);
      }
    }
    const stored = save(state, existing);
    if (!existing) created.add(stored.id);
  });

  stats.created = created.size;
  stats.updated = [...touched.keys()].filter(id => !created.has(id)).length;
  return { toWrite: [...touched.values()], days, stats };
}

// "3 neu · 2 ergänzt · 20 unverändert"
export function describeMantisPlan(stats) {
  const parts = [];
  if (stats.created) parts.push(`${stats.created} neu`);
  if (stats.updated) parts.push(`${stats.updated} ergänzt`);
  if (stats.unchanged) parts.push(`${stats.unchanged} unverändert`);
  if (stats.blocked) parts.push(`${stats.blocked} im Editor offen (übersprungen)`);
  if (stats.runsFilled) parts.push(`Einzelschüsse bei ${stats.runsFilled} ${stats.runsFilled === 1 ? 'Durchgang' : 'Durchgängen'} nachgetragen`);
  return parts.join(' · ') || 'keine Sessions';
}

/**
 * Einmaliges Nachtragen (vor dem Import-Namen angelegte Einträge): DryFire-Eintrag mit importierten Durchgängen und
 * leerem „Übung / Programm“ bekommt die Quelle als Namen („Laser Academy“, wenn alle importierten Durchgänge aus der
 * Laser Academy stammen, sonst „MantisX“). Ändert den gespeicherten Eintrag direkt; true, wenn geändert.
 * updatedAt bleibt: Eine neuere Änderung auf einem anderen Gerät (z. B. Name gelöscht) gewinnt im Cloud-Abgleich.
 */
export function fillImportName(session) {
  if (!session || getSessionType(session) !== 'dryfire' || String(session.competitionName || '').trim()) return false;
  const imported = (Array.isArray(session.sensorRuns) ? session.sensorRuns : [])
    .map(r => createSensorRun(r))
    .filter(r => r.mantisId && !isEmptySensorRun(r));
  if (!imported.length) return false;
  session.competitionName = MANTIS_SOURCE_LABELS[imported.every(isLaserRun) ? 'laser' : 'mantisx'];
  return true;
}

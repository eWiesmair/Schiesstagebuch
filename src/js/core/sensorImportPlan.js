// Import von Sensor-Durchgängen planen (reine Funktionen, ohne DOM), gemeinsam für MantisX und Laser Academy:
// Waffe zuordnen, schon importierte bzw. gelöschte Sessions erkennen, Einträge neu anlegen oder ergänzen, Texte.
// Beide Programme bleiben getrennt (source): nie im selben Eintrag. Geschrieben wird nichts.
import { MAX_SENSOR_RUNS, SESSION_TYPES } from './constants.js';
import { formatShortDate, plural } from './format.js';
import { mergeMantisDeletedIds } from './journal.js';
import { cloneSessionToEditor } from './model.js';
import { createSensorRun, filledRuns, getMantisIds, isLaserRun, normalizeMantisIdList } from './sensor.js';
import { MANTIS_SOURCE_LABELS } from './sensorCsv.js';
import { rebuildSession } from './session.js';
import { getSessionType } from './sessionType.js';
import { createId } from './util.js';
import { applyWeaponToState } from './weapons.js';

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
 * Schon bekannte MantisX-IDs: id → Eintrag mit diesem Durchgang (egal welcher Tag, welche Art, welche Waffe –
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
const hasLaserRuns = (s) => filledRuns(s.sensorRuns).some(isLaserRun);
const fitsSource = (s, source) => (source === 'laser' ? hasLaserRuns(s) : !hasLaserRuns(s));

// Vorhandener Eintrag für eine Gruppe: zuerst einer mit schon importierten Sessions der Gruppe, sonst gleicher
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
 * - Gruppe ohne passenden Eintrag → neue DryFire bzw. neues Training (ohne Ablauf, Schusszahl = Summe)
 * - mit passendem Eintrag → Durchgänge ergänzen; ein von Hand eingetragener Durchgang mit gleicher Übung und
 *   Schusszahl wird durch den importierten ersetzt
 * - schon importierte Sessions (collectKnownMantisIds: in irgendeinem Eintrag, auch nach Änderung von Tag,
 *   Art oder Waffe, sowie entfernte/gelöschte) bleiben unverändert und werden nicht erneut angelegt
 * - Eintrag im Editor offen (editorId) → übersprungen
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
    const stored = rebuildSession(existing || { id: createId() }, state, nowIso);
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
      // Alles schon importiert: Anzeige mit dem Eintrag, in dem die Durchgänge jetzt stehen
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
  if (stats.runsFilled) parts.push(`Einzelschüsse bei ${plural(stats.runsFilled, 'Durchgang', 'Durchgängen')} nachgetragen`);
  return parts.join(' · ') || 'keine Sessions';
}

/**
 * Vorschau-Zeile eines Tages (days aus planMantisImport): { head, detail, muted }, z. B.
 * „12.11.2026 · DryFire · Muster P1“ – „ergänzt: +2 Durchgänge, 1 schon importiert“; muted = nichts zu tun.
 */
export function describeImportDay(day) {
  const head = [formatShortDate(day.date), SESSION_TYPES[day.sessionType].label, day.weaponName].filter(Boolean).join(' · ');
  const atRuns = (n) => plural(n, 'Durchgang', 'Durchgängen');
  const detail = [describeDayAction(day)];
  if (day.action === 'new' || day.action === 'update') {
    if (day.replaced) detail.push(`${day.replaced} manuell eingetragene ersetzt`);
    if (day.unchanged) detail.push(`${day.unchanged} bereits importiert`);
  }
  if (day.skipped) detail.push(`${day.skipped} über dem Höchstwert von ${MAX_SENSOR_RUNS} entfallen`);
  if (day.filled) detail.push(`Einzelschüsse bei ${atRuns(day.filled)} nachgetragen`);
  if (day.fillBlocked) detail.push(`Einzelschüsse bei ${atRuns(day.fillBlocked)} nicht nachgetragen (im Editor offen)`);
  return { head, detail: detail.join(', '), muted: day.action === 'unchanged' };
}

function describeDayAction(day) {
  const added = plural(day.added, 'Durchgang', 'Durchgänge');
  switch (day.action) {
    case 'blocked': return 'im Editor geöffnet, bitte zuerst speichern oder schließen';
    case 'new': return `neu, ${added}`;
    case 'update': return `ergänzt: +${added}`;
    default: // unchanged, filled
      if (day.action === 'unchanged' && day.deleted) return 'bereits importiert, gelöscht';
      return day.action === 'unchanged' && day.removed ? `bereits importiert (${day.removed} entfernt)` : 'bereits importiert';
  }
}

/**
 * Einmaliges Nachtragen (vor dem Import-Namen angelegte Einträge): DryFire-Eintrag mit importierten Durchgängen und
 * leerem „Übung / Programm“ bekommt die Quelle als Namen („Laser Academy“, wenn alle importierten Durchgänge aus der
 * Laser Academy stammen, sonst „MantisX“). Ändert den gespeicherten Eintrag direkt; true, wenn geändert.
 * updatedAt bleibt: Eine neuere Änderung auf einem anderen Gerät (z. B. Name gelöscht) gewinnt im Cloud-Abgleich.
 */
export function fillImportName(session) {
  if (!session || getSessionType(session) !== 'dryfire' || String(session.competitionName || '').trim()) return false;
  const imported = filledRuns(session.sensorRuns).map(createSensorRun).filter(r => r.mantisId);
  if (!imported.length) return false;
  session.competitionName = MANTIS_SOURCE_LABELS[imported.every(isLaserRun) ? 'laser' : 'mantisx'];
  return true;
}

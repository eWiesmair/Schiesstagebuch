// Backup einspielen mit Abgleich-Dialog (reine Funktionen, ohne DOM/IndexedDB).
//
// Grundsatz (Nutzer, 2026-12-19): Die App entscheidet beim Zusammenführen nichts selbst. Der Plan zeigt je
// Datensatz, was das Backup mitbringt, und übernommen wird nur, was im Dialog angehakt ist:
// - neu im Backup                     → angehakt
// - geändert, Backup neuer            → angehakt (Vorschlag)
// - geändert, Gerät neuer             → nicht angehakt
// - geändert, ohne Zeitangabe         → „Unterschied“, nicht angehakt (ältere Backups ohne changedAt)
// - gleich / Name vergeben / nur hier → nur angezeigt (nichts wird gelöscht)
// - Messpunkte von Kombinationen und die MantisX-Löschliste werden immer ergänzt (nichts geht verloren)
// Zeiten: Einträge und Behördenkontakte haben eigene updatedAt; die übrigen Stammdaten, Schützendaten und
// Einstellungen die Änderungszeit aus dem Änderungsprotokoll (Backup: Feld changedAt, Gerät: Journal).
import { BACKUP_SETTING_DEFAULTS, BACKUP_SETTING_LABELS, normalizeImportedSession, sanitizeBackupSettings } from './backup.js';
import { comboLabel, mergeComboDope } from './combos.js';
import { byStatus, describeChanges, FIELD_LABELS, formatShareValue, onlyLocalItem, same } from './importPlan.js';
import { feelingLabel } from './feeling.js';
import { frontSupportLabel, positionLabel, rearSupportLabel } from './position.js';
import { formatDuration, getDuration } from './stages.js';
import { HOME_OPTION_LABELS } from './homeOptions.js';
import { ANALYSIS_OPTION_LABELS, INNER_ZONE_LABELS } from './analysisOptions.js';
import { SHORT_CODE_LABELS } from './shortCodes.js';
import { formatCount, formatShortDate, plural } from './format.js';
import { mergeMantisDeletedIds, SHOOTER_META_KEY, SYNC_LIST_KINDS, SYNC_SETTING_KEYS } from './journal.js';
import { MASTER_LISTS } from './masterLists.js';
import { hasShooter, sanitizeShooter } from './people.js';
import { getSessionSummary } from './session.js';
import { getSessionTypeLabel } from './sessionType.js';
import { formatAvgSpread } from './spread.js';

// Reiter des Dialogs in der Reihenfolge der Cloud-Ansicht (SYNC_KINDS)
const LIST_LABELS = {
  customWeapons: 'Waffen',
  customAmmo: 'Munition',
  customOptics: 'Optiken',
  customReticles: 'Absehen',
  customCombos: 'Kombinationen',
  customRanges: 'Schießstände',
  targets: 'Scheiben',
  scoringProfiles: 'Wertungsmodi',
  targetCards: 'Scheibenkarten',
  clubs: 'Vereine',
  authorityLog: 'Behördenkontakte'
};
const LIST_ORDER = ['customWeapons', 'customAmmo', 'customOptics', 'customReticles', 'customCombos', 'customRanges', 'targets', 'scoringProfiles', 'targetCards', 'clubs', 'authorityLog'];

// Einträge: Felder mit eigener Beschriftung in der Kurzfassung (5A); alle übrigen zählen als „Weitere Angaben“
const SESSION_FIELDS = [
  ['date', 'Datum', (s) => formatShortDate(s.date)],
  ['sessionType', 'Art', (s) => getSessionTypeLabel(s)],
  ['weaponName', 'Waffe', (s) => s.weaponName || '—'],
  ['ammo', 'Munition', (s) => s.ammo || '—'],
  ['location', 'Schießstand', (s) => s.location || '—'],
  ['distance', 'Distanz', (s) => s.distance || '—'],
  ['position', 'Körperhaltung', (s) => positionLabel(s.position) || '—'],
  ['supportFront', 'Auflage vorne', (s) => frontSupportLabel(s.supportFront) || '—'],
  ['supportRear', 'Auflage hinten', (s) => rearSupportLabel(s.supportRear) || '—'],
  ['movingTarget', 'Bewegtes Ziel', (s) => (s.movingTarget ? 'ja' : 'nein')],
  ['shots', 'Schuss', (s) => formatCount(getSessionSummary(s).totalShots)],
  ['score', 'Ergebnis', (s) => sessionResult(s)],
  ['stages', 'Stages', null],
  ['duration', 'Dauer', (s) => formatDuration(getDuration(s)) || '—'],
  ['rounds', 'Treffer', null],
  ['shotPlots', 'Trefferbild', null],
  ['sensorRuns', 'Durchgänge', (s) => String((s.sensorRuns || []).length)],
  ['feeling', 'Gefühl', (s) => feelingLabel(s.feeling) || '—'],
  ['competitionName', 'Bewerb', (s) => s.competitionName || '—'],
  ['competitionReport', 'Bericht', null],
  ['appointment', 'Termin', null]
];
const SESSION_IGNORED = new Set(['id', 'createdAt', 'updatedAt', 'summary', 'schemaVersion']);

const time = (v) => { const t = Date.parse(v || ''); return Number.isFinite(t) ? t : 0; };
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

function sessionResult(s) {
  const sum = getSessionSummary(s);
  if (sum.hitFactor !== null && sum.hitFactor !== undefined) return String(sum.hitFactor).replace('.', ',');
  if (s.scoringMode === 'group') return formatAvgSpread(sum) || '–';
  return sum.maxTotal ? `${formatCount(sum.totalScore)} / ${formatCount(sum.maxTotal)}` : formatCount(sum.totalScore);
}

export function sessionTitle(s) {
  return [formatShortDate(s.date), getSessionTypeLabel(s), s.weaponName].filter(Boolean).join(' · ');
}

// Kurzfassung der Unterschiede eines Eintrags: [{ field, label, from, to }]
export function describeSessionChanges(local, incoming) {
  const out = [];
  const covered = new Set(['summary']);
  SESSION_FIELDS.forEach(([field, label, show]) => {
    const keys = field === 'shots' || field === 'score' ? [] : [field];
    keys.forEach(k => covered.add(k));
    const differs = field === 'shots' || field === 'score'
      ? (show(local) !== show(incoming))
      : !same(local[field], incoming[field]);
    if (!differs) return;
    out.push(show ? { field, label, from: show(local), to: show(incoming) } : { field, label, from: 'bisher', to: 'geändert' });
  });
  const rest = [...new Set([...Object.keys(local), ...Object.keys(incoming)])]
    .filter(k => !covered.has(k) && !SESSION_IGNORED.has(k) && !same(local[k], incoming[k]));
  if (rest.length) out.push({ field: 'other', label: 'Weitere Angaben', from: 'bisher', to: 'geändert' });
  return out;
}

// Kombination ohne Messpunkte (die kommen immer dazu, E2) plus Häkchen „im Abgleich verwenden“ gemeinsamer Punkte
function comboCore(combo, sharedIds) {
  const { dope, ...rest } = combo;
  const use = (dope || []).filter(p => sharedIds.has(p.id)).map(p => [p.id, p.use]).sort((a, b) => a[0].localeCompare(b[0]));
  return { ...rest, dopeUse: use };
}

// „geändert 16.12.2026 (Backup) · 02.12.2026 (Gerät)“ aus zwei ISO-Zeiten; fehlt eine: „ohne Änderungszeit“
function changedWhen(fileAt, localAt) {
  if (!time(fileAt) || !time(localAt)) return 'ohne Änderungszeit';
  const day = (iso) => formatShortDate(String(iso).slice(0, 10));
  return `geändert ${day(fileAt)} (Backup) · ${day(localAt)} (Gerät)`;
}

function comboUseText(combo, sharedIds) {
  const shared = (combo.dope || []).filter(p => sharedIds.has(p.id));
  return `${shared.filter(p => p.use).length} von ${shared.length}`;
}

/**
 * Zeitvergleich: { status, statusLabel, preselect } für einen geänderten Datensatz.
 * fileAt/localAt: ISO-Zeiten ('' = unbekannt).
 */
function judgeChanged(fileAt, localAt) {
  const f = time(fileAt);
  const l = time(localAt);
  if (f && l && f > l) return { status: 'changed', statusLabel: 'Backup neuer', preselect: true, newer: 'file' };
  if (f && l && l > f) return { status: 'changed', statusLabel: 'Gerät neuer', preselect: false, newer: 'local' };
  return { status: 'changed', statusLabel: 'Unterschied', preselect: false, newer: '' };
}

/* ------------------------------ Einträge ------------------------------ */

function planSessions(localSessions, incomingRaw, nowIso) {
  const local = new Map((localSessions || []).filter(s => s && s.id).map(s => [String(s.id), s]));
  const newest = new Map();
  let invalid = 0;
  (incomingRaw || []).forEach(raw => {
    const s = normalizeImportedSession(raw, nowIso);
    if (!s) { invalid += 1; return; }
    const prev = newest.get(s.id);
    if (!prev || time(s.updatedAt) > time(prev.updatedAt)) newest.set(s.id, s);
  });
  const items = [];
  newest.forEach(s => {
    const mine = local.get(s.id);
    const base = { name: sessionTitle(s), date: s.date, incoming: s };
    if (!mine) {
      items.push({ ...base, sub: `${formatCount(getSessionSummary(s).totalShots)} Schuss`, status: 'new', changes: [] });
      return;
    }
    const mineNorm = normalizeImportedSession(mine, nowIso) || mine;
    const strip = (x) => ({ ...x, updatedAt: '', createdAt: '', summary: null });
    if (same(strip(mineNorm), strip(s))) {
      items.push({ ...base, sub: 'gleicher Stand', status: 'same', changes: [] });
      return;
    }
    const judged = judgeChanged(s.updatedAt, mine.updatedAt);
    items.push({
      ...base, ...judged,
      sub: `${changedWhen(s.updatedAt, mine.updatedAt)}`,
      changes: describeSessionChanges(mineNorm, s)
    });
  });
  local.forEach((s, id) => {
    if (newest.has(id)) return;
    items.push({ ...onlyLocalItem(sessionTitle(s), 'im Backup'), date: s.date });
  });
  items.sort((a, b) => byStatus(a, b) || String(b.date || '').localeCompare(String(a.date || '')));
  return { items, invalid };
}

/* ------------------------------ Stammdaten ------------------------------ */

const recordName = (key, rec, refs) => {
  if (key === 'customCombos') return comboLabel(rec, refs);
  if (key === 'authorityLog') return `${formatShortDate(rec.date)} · ${rec.authority}`;
  return rec.name || rec.id;
};

function planList(def, localList, incomingList, { fileTimes, localTimes, refs }) {
  const { key, sanitize } = def;
  const kind = SYNC_LIST_KINDS[key];
  const localS = sanitize(localList);
  const incomingS = sanitize(incomingList);
  const localById = new Map(localS.map(r => [r.id, r]));
  const fileIds = new Set(incomingS.map(r => r.id));
  const stampOf = (rec, times) => (key === 'authorityLog' ? rec.updatedAt : (times[`${kind}:${rec.id}`] || ''));
  const items = [];

  incomingS.forEach(rec => {
    const mine = localById.get(rec.id);
    const name = recordName(key, mine || rec, refs); // vorhandene unter dem Namen dieses Geräts
    // Würde die Liste den Datensatz so annehmen? (gleicher Name eines anderen Datensatzes → fällt beim Prüfen weg)
    const tentative = sanitize(mine ? localS.map(r => (r.id === rec.id ? rec : r)) : [...localS, rec]);
    const core = (r) => (r ? { ...r, updatedAt: '' } : r);
    const accepted = tentative.length === localS.length + (mine ? 0 : 1)
      && same(core(tentative.find(r => r.id === rec.id)), core(rec));
    if (!mine) {
      items.push(accepted
        ? { name, sub: '', status: 'new', changes: [], incoming: rec }
        : { name, sub: 'anderer eigener Datensatz trägt diesen Namen', status: 'conflict', changes: [], note: 'Bleibt unverändert.' });
      return;
    }
    let fresh = 0;
    let changes;
    let equal;
    if (key === 'customCombos') {
      const sharedIds = new Set((mine.dope || []).map(p => p.id).filter(id => (rec.dope || []).some(p => p.id === id)));
      fresh = (rec.dope || []).filter(p => !(mine.dope || []).some(q => q.id === p.id)).length;
      const a = comboCore(mine, sharedIds);
      const b = comboCore(rec, sharedIds);
      equal = same(a, b);
      changes = equal ? [] : describeChanges(a, b, { skip: ['dopeUse'], refs });
      if (!same(a.dopeUse, b.dopeUse)) changes.push({ field: 'dopeUse', label: FIELD_LABELS.dopeUse, from: comboUseText(mine, sharedIds), to: comboUseText(rec, sharedIds) });
    } else {
      equal = same(mine, rec);
      changes = equal ? [] : describeChanges(mine, rec, { refs });
    }
    const note = fresh ? `${plural(fresh, 'neuer Messpunkt wird', 'neue Messpunkte werden')} immer ergänzt.` : '';
    if (equal) {
      items.push(fresh
        ? { name, sub: 'Messpunkte ergänzt', status: 'merge', changes: [], note }
        : { name, sub: 'gleicher Stand', status: 'same', changes: [] });
      return;
    }
    if (!accepted) {
      items.push({ name, sub: 'neuer Name ist bereits an einen anderen Datensatz vergeben', status: 'conflict', changes, note: note || 'Bleibt unverändert.', ...(fresh ? { adds: fresh } : {}) });
      return;
    }
    const fileAt = stampOf(rec, fileTimes);
    const localAt = stampOf(mine, localTimes);
    const judged = judgeChanged(fileAt, localAt);
    const when = changedWhen(fileAt, localAt);
    items.push({ name, sub: when, ...judged, changes, note, incoming: rec, ...(fresh ? { adds: fresh } : {}) });
  });
  localS.forEach(rec => {
    if (fileIds.has(rec.id)) return;
    items.push(onlyLocalItem(recordName(key, rec, refs), 'im Backup'));
  });
  items.sort((a, b) => byStatus(a, b) || String(a.name).localeCompare(String(b.name), 'de'));
  return items;
}

/* ------------------------- Schützendaten, Einstellungen ------------------------- */

function planShooter(localRaw, incomingRaw, { fileTimes, localTimes, refs }) {
  const incoming = sanitizeShooter(incomingRaw);
  if (!hasShooter(incoming)) return [];
  const local = sanitizeShooter(localRaw);
  const name = 'Schützendaten';
  if (!hasShooter(local)) return [{ name, sub: incoming.name || '', status: 'new', changes: [], incoming }];
  if (same(local, incoming)) return [{ name, sub: 'gleicher Stand', status: 'same', changes: [] }];
  const fileAt = fileTimes['shooter:me'] || '';
  const localAt = localTimes['shooter:me'] || '';
  return [{
    name, sub: changedWhen(fileAt, localAt),
    ...judgeChanged(fileAt, localAt), changes: describeChanges(local, incoming, { refs }), incoming
  }];
}

const RECORD_OPTION_LABELS = {
  period: 'Zeitraum', from: 'Von', to: 'Bis', excludedTypes: 'Abgewählte Arten', showResults: 'Ergebnisse zeigen',
  showSignatureColumn: 'Spalte Unterschrift', showShooterDeclaration: 'Erklärung des Schützen',
  showClubConfirmation: 'Bestätigung des Vereins', excludedClubIds: 'Abgewählte Vereine'
};
// Einstellungen aus mehreren Feldern: Bezeichnung je Feld
const OPTION_LABELS = { recordOptions: RECORD_OPTION_LABELS, homeOptions: HOME_OPTION_LABELS, analysisOptions: ANALYSIS_OPTION_LABELS, shortCodes: SHORT_CODE_LABELS, calendarSource: { url: 'Link' } };

// Werte als Text statt Schlüssel (z. B. „Nur Trefferlage gemeinsam“ statt „plot“)
const OPTION_VALUE_LABELS = { analysisOptions: { innerZone: INNER_ZONE_LABELS } };

export function settingChanges(key, from, to) {
  const show = (v) => (typeof v === 'boolean' ? (v ? 'ein' : 'aus') : v === null || v === undefined ? 'nicht gesetzt' : v === 0 ? 'aus'
    : key === 'shortCodes' ? Object.values(v).join(', ') || '—' : formatShareValue('', v));
  const labels = OPTION_LABELS[key];
  if (!labels || !isObject(to)) return [{ field: key, label: 'Wert', from: show(from), to: show(to) }];
  return Object.keys(labels)
    .filter(k => !same(from?.[k], to[k]))
    .map(k => {
      const named = (v) => OPTION_VALUE_LABELS[key]?.[k]?.[v] || show(v);
      return { field: k, label: labels[k], from: named(from?.[k]), to: named(to[k]) };
    });
}

function planSettings(stored, incomingRaw, { fileTimes, localTimes }) {
  const current = sanitizeBackupSettings(stored); // geprüft wie die Datei: ein neues Feld (Standard) ist kein Unterschied
  const incoming = sanitizeBackupSettings(incomingRaw);
  const items = [];
  SYNC_SETTING_KEYS.forEach(key => {
    if (!(key in incoming)) return;
    const value = incoming[key];
    const mine = current[key];
    const name = BACKUP_SETTING_LABELS[key] || key;
    if (mine === null || mine === undefined) {
      if (same(value, BACKUP_SETTING_DEFAULTS[key])) return; // Standard: nichts zu übernehmen
      items.push({ name, sub: 'auf diesem Gerät nicht gesetzt', status: 'new', changes: settingChanges(key, null, value), settingKey: key, incoming: value });
      return;
    }
    if (same(mine, value)) {
      items.push({ name, sub: 'gleicher Stand', status: 'same', changes: [] });
      return;
    }
    const fileAt = fileTimes[`setting:${key}`] || '';
    const localAt = localTimes[`setting:${key}`] || '';
    items.push({
      name, sub: changedWhen(fileAt, localAt),
      ...judgeChanged(fileAt, localAt), changes: settingChanges(key, mine, value), settingKey: key, incoming: value
    });
  });
  return items;
}

/* ------------------------------ Gesamtplan ------------------------------ */

// Änderungszeiten aus dem Journal: { "kind:id": ISO } (ohne Grabsteine)
export function journalTimes(journal) {
  const out = {};
  const entries = journal && isObject(journal.entries) ? journal.entries : {};
  Object.entries(entries).forEach(([k, e]) => { if (e && e.u && !e.d) out[k] = e.u; });
  return out;
}

// Änderungszeiten eines Backups (Feld changedAt, ab Backup-Format 2); ältere Backups: {}
export function backupTimes(parsed) {
  const raw = parsed && isObject(parsed.changedAt) ? parsed.changedAt : {};
  const out = {};
  Object.entries(raw).forEach(([k, v]) => { if (/^[a-z]+:.+/.test(k) && time(v)) out[k] = v; });
  return out;
}

/**
 * Plan für den Abgleich-Dialog. current: { sessions, <Meta-Schlüssel der Listen>, shooter, settings: { key: Wert|null },
 * mantisDeletedIds }; parsed: Backup-Datei; localTimes: journalTimes(Journal dieses Geräts).
 * Liefert { plan: [{ id, key, label, items }], invalid, mantisAdded, choices, merges }
 * items[i] = { index, name, sub, status, statusLabel?, preselect?, changes, note?, incoming?, adds? } (Dialog: ui/sharedImport.js;
 * adds = Anzahl Messpunkte, die auch ohne Häkchen dazukommen).
 */
export function planBackupRestore(current, parsed, { localTimes = {}, nowIso = new Date().toISOString() } = {}) {
  const fileTimes = backupTimes(parsed);
  const merged = (key) => [...(Array.isArray(current[key]) ? current[key] : []), ...(Array.isArray(parsed[key]) ? parsed[key] : [])];
  const refs = { weapons: merged('customWeapons'), optics: merged('customOptics'), reticles: merged('customReticles'), ammo: merged('customAmmo'), targets: merged('targets'), profiles: merged('scoringProfiles'), ranges: merged('customRanges') };
  const ctx = { fileTimes, localTimes, refs };
  const plan = [];
  const push = (id, key, label, items) => { if (items.length) plan.push({ id, key, label, items: items.map((it, index) => ({ ...it, index })) }); };

  const sessions = planSessions(current.sessions, extractSessions(parsed), nowIso);
  push('sessions', 'sessions', 'Einträge', sessions.items);
  LIST_ORDER.forEach(key => {
    if (!Array.isArray(parsed[key])) return; // ältere Backups ohne diese Liste: unverändert
    const def = MASTER_LISTS.find(l => l.key === key);
    push(key, key, LIST_LABELS[key], planList(def, current[key], parsed[key], ctx));
  });
  push('shooter', SHOOTER_META_KEY, 'Schützendaten', planShooter(current.shooter, parsed.shooterProfile, ctx));
  push('settings', 'settings', 'Einstellungen', planSettings(current.settings, parsed.settings, ctx));

  const before = new Set(mergeMantisDeletedIds(current.mantisDeletedIds));
  const mantisAdded = mergeMantisDeletedIds(current.mantisDeletedIds, parsed.mantisDeletedIds).filter(id => !before.has(id)).length;
  if (mantisAdded) {
    push('info', 'info', 'Info', [{
      name: 'Gelöschte MantisX-Sessions', sub: `+${formatCount(mantisAdded)} ${mantisAdded === 1 ? 'ID' : 'IDs'}`, status: 'merge', changes: [],
      note: 'Wird immer ergänzt, damit gelöschte Sessions beim nächsten MantisX-Import nicht erneut angelegt werden.'
    }]);
  }
  const all = plan.flatMap(p => p.items);
  return {
    plan,
    invalid: sessions.invalid,
    mantisAdded,
    choices: all.filter(it => it.status === 'new' || it.status === 'changed').length,
    // immer Ergänztes: eigene Info-Zeilen und neue Messpunkte an geänderten Kombinationen (auch ohne Häkchen)
    merges: all.filter(it => it.status === 'merge' || it.adds).length
  };
}

function extractSessions(parsed) {
  if (Array.isArray(parsed)) return parsed;
  return parsed && Array.isArray(parsed.sessions) ? parsed.sessions : [];
}


/**
 * Auswahl übernehmen. selection: Set von shareItemKey(Bereich, index). Liefert, was zu speichern ist:
 * { sessions: [Einträge], meta: { <Meta-Schlüssel>: Liste }, shooter: Objekt|undefined, settings: { key: Wert },
 *   mantisDeletedIds: Liste|undefined, added, updated }
 * Listen erscheinen in meta, wenn sich etwas ändert (auch nur ergänzte Messpunkte).
 */
export function applyRestoreSelection(current, parsed, plan, selection, keyOf) {
  const chosen = (p) => p.items.filter(it => it.incoming !== undefined && selection.has(keyOf(p.id, it.index)));
  const out = { sessions: [], meta: {}, shooter: undefined, settings: {}, mantisDeletedIds: undefined, added: 0, updated: 0 };
  const count = (it) => { if (it.status === 'new') out.added += 1; else out.updated += 1; };

  plan.forEach(p => {
    const picks = chosen(p);
    if (p.id === 'sessions') {
      picks.forEach(it => { out.sessions.push(it.incoming); count(it); });
    } else if (p.id === 'shooter') {
      picks.forEach(it => { out.shooter = it.incoming; count(it); });
    } else if (p.id === 'settings') {
      picks.forEach(it => { out.settings[it.settingKey] = it.incoming; count(it); });
    }
  });

  LIST_ORDER.forEach(key => {
    if (!Array.isArray(parsed[key])) return;
    const def = MASTER_LISTS.find(l => l.key === key);
    const p = plan.find(x => x.id === key);
    const picks = p ? chosen(p) : [];
    const take = new Map(picks.map(it => [it.incoming.id, it.incoming]));
    let list = def.sanitize(current[key]);
    if (key === 'customCombos') {
      // Messpunkte kommen immer dazu (E2); gewählte Kombinationen übernehmen Felder, Abgleich und Häkchen
      list = mergeComboDope(list, def.sanitize(parsed[key]), [...take.keys()])
        .map(c => (take.has(c.id) ? { ...take.get(c.id), dope: c.dope, truing: c.truing } : c));
    } else {
      list = list.map(r => (take.has(r.id) ? take.get(r.id) : r));
    }
    const ids = new Set(list.map(r => r.id));
    take.forEach((rec, id) => { if (!ids.has(id)) list.push(rec); });
    list = def.sanitize(list);
    picks.forEach(count);
    if (!same(list, def.sanitize(current[key]))) out.meta[key] = list;
  });

  const mantis = mergeMantisDeletedIds(current.mantisDeletedIds, parsed.mantisDeletedIds);
  if (mantis.length !== mergeMantisDeletedIds(current.mantisDeletedIds).length) out.mantisDeletedIds = mantis;
  return out;
}

/**
 * Zwei Vorauswahlen für den Abgleich-Dialog (Nutzer 2026-12-26, 3A): „Fehlendes ergänzen“ (Vorgabe) wie im Grundsatz oben,
 * „Vollständig zurücksetzen“ hakt auch an, was auf diesem Gerät neuer ist. Danach entscheiden weiter die Häkchen je Datensatz.
 * Liefert [], wenn beide dasselbe anhaken würden. cloud: Cloud-Abgleich eingerichtet.
 */
export function restoreModes(plan, { cloud = false } = {}) {
  if (!plan.some(p => p.items.some(it => it.status === 'changed' && it.preselect === false))) return [];
  return [
    { id: 'add', label: 'Fehlendes ergänzen', text: 'Ergänzt Daten, die hier fehlen oder im Backup neuer sind. Spätere Änderungen bleiben erhalten.' },
    {
      id: 'all', label: 'Vollständig zurücksetzen', all: true,
      text: `Setzt auch spätere Änderungen auf den Stand des Backups zurück. Später angelegte Daten bleiben erhalten.${cloud ? ' Mit Cloud-Abgleich gilt dies danach auf allen Geräten.' : ''}`
    }
  ];
}

export const RESTORE_HINT = 'Ausgewählt: Stand aus dem Backup wird übernommen. Nicht ausgewählt: Der Stand dieses Geräts bleibt erhalten. Es wird nichts gelöscht. Messpunkte und gelöschte MantisX-Sessions werden immer ergänzt.';

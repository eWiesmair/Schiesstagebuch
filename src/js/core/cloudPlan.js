// Cloud-Abgleich mit Dialog (reine Funktionen, ohne DOM/IndexedDB/Netz).
//
// Grundsatz (Nutzer, 2026-12-19): Strittiges entscheidet die App nicht selbst. „Jetzt abgleichen“ zeigt, was aus der
// Cloud kommt, im gemeinsamen Abgleich-Dialog (ui/sharedImport.js), je Datensatz-Art ein Reiter:
// - neu aus der Cloud                     → „Neu“, wird übernommen (eindeutig, 1A; nur Info)
// - nur in der Cloud geändert            → „Cloud neuer“, angehakt
// - beide geändert                        → neuerer Stand vorgeschlagen: „Beide geändert · Cloud neuer“ angehakt,
//                                           „… Gerät neuer“ nicht (3A)
// - in der Cloud gelöscht                 → nie angehakt (4A); angehakt = hier löschen (Einträge → Papierkorb)
// - kein Häkchen                          → Stand dieses Geräts gilt überall: wird erneut hochgeladen (D1 A)
// - gleicher Name, andere ID / unbekannt  → nicht wählbar
// - eigene Änderungen                     → Reiter „Hochladen“ (nur Info)
import { BACKUP_SETTING_LABELS } from './backup.js';
import { describeSessionChanges, sessionTitle, settingChanges } from './backupPlan.js';
import { planRemoteApply, SYNC_KIND_LABELS, SYNC_KINDS } from './cloudSync.js';
import { comboLabel } from './combos.js';
import { formatCount, formatDateTime, formatShortDate } from './format.js';
import { describeChanges } from './importPlan.js';
import { collectSyncRecords, hashRecord, isRetiredSyncSetting } from './journal.js';

const time = (v) => { const t = Date.parse(v || ''); return Number.isFinite(t) ? t : 0; };
const keyOf = (r) => `${r.kind}:${r.id}`;
const UPLOAD_CATEGORY = 'upload';

/**
 * Beide geändert, aber gleicher Inhalt (Fingerabdruck): kein Nachfragen, nur als abgeglichen merken.
 * records: Map „kind:id“ → entschlüsselter Cloud-Datensatz. Liefert { conflicts, markOnly } (markOnly zusätzlich).
 */
export function settleEqualConflicts(conflicts, records) {
  const rest = [];
  const markOnly = [];
  (conflicts || []).forEach(c => {
    const record = records.get(keyOf(c));
    if (!c.deletedAt && !c.local.d && record && hashRecord(record) === c.local.h) {
      markOnly.push({ kind: c.kind, id: c.id, rev: c.local.rev, cloudAt: c.updatedAt });
    } else {
      rest.push(c);
    }
  });
  return { conflicts: rest, markOnly };
}

// Datensätze dieses Geräts je „kind:id“ (für Namen und Unterschiede); gelöschte Einträge aus dem Papierkorb
function localIndex(state) {
  const index = new Map();
  collectSyncRecords({ sessions: state.sessions, meta: state.meta }).forEach(r => index.set(keyOf(r), r.record));
  (state.trash || []).forEach(t => {
    if (t && t.session && t.session.id && !index.has(`session:${t.session.id}`)) index.set(`session:${t.session.id}`, t.session);
  });
  return index;
}

// Nachschlagen von Waffe, Optik, Munition, Scheibe, Schießstand (Namen in Kombinationen und Unterschieden)
function buildRefs(state, records) {
  const list = (key, kind) => {
    const mine = Array.isArray(state.meta && state.meta[key]) ? state.meta[key] : [];
    const ids = new Set(mine.map(r => r && r.id));
    const cloud = [...records.entries()].filter(([k, r]) => k.startsWith(`${kind}:`) && r && !ids.has(r.id)).map(([, r]) => r);
    return [...mine, ...cloud];
  };
  return {
    weapons: list('customWeapons', 'weapon'), optics: list('customOptics', 'optic'), reticles: list('customReticles', 'reticle'),
    ammo: list('customAmmo', 'ammo'), targets: list('targets', 'target'), profiles: list('scoringProfiles', 'profile'),
    ranges: list('customRanges', 'range')
  };
}

function recordName(kind, id, rec, refs) {
  if (!rec) return `${SYNC_KIND_LABELS[kind] || kind} (${id})`;
  if (kind === 'session') return sessionTitle(rec) || id;
  if (kind === 'combo') return comboLabel(rec, refs);
  if (kind === 'authority') return [formatShortDate(rec.date), rec.authority].filter(Boolean).join(' · ') || id;
  if (kind === 'shooter') return SYNC_KIND_LABELS.shooter;
  if (kind === 'setting') return BACKUP_SETTING_LABELS[id] || id;
  if (kind === 'mantis') return SYNC_KIND_LABELS.mantis;
  return rec.name || id;
}

function recordChanges(kind, id, local, remote, refs) {
  if (!local || !remote) return [];
  if (kind === 'session') return describeSessionChanges(local, remote);
  if (kind === 'setting') return settingChanges(id, local.value, remote.value);
  return describeChanges(local, remote, { refs });
}

const when = (cloudAt, localAt) => `Cloud ${formatDateTime(cloudAt)} · Gerät ${formatDateTime(localAt)}`;
const deleteNote = (kind) => (kind === 'session'
  ? 'Ausgewählt: wird hier in den Papierkorb verschoben. Nicht ausgewählt: bleibt erhalten und wird wieder in die Cloud geladen.'
  : 'Ausgewählt: wird hier entfernt. Nicht ausgewählt: bleibt erhalten und wird wieder in die Cloud geladen.');
const KEEP_NOTE = 'Nicht ausgewählt: Der Stand dieses Geräts gilt überall.';
const TAKE_NOTE = 'Ausgewählt: Cloud-Stand wird übernommen. Nicht ausgewählt: Der Stand dieses Geräts gilt überall.';

/**
 * Plan für den Dialog „Cloud abgleichen“.
 * cmp: compareSyncState (vollständig gelesen; Konflikte mit gleichem Inhalt schon herausgenommen)
 * records: Map „kind:id“ → entschlüsselter Cloud-Datensatz (für download und conflicts, ohne Löschungen)
 * state: dbReadSyncState() – { sessions, meta, journal, trash }
 * Liefert {
 *   plan: [{ id, key, label, items }] (Form wie planSharedImport; Reiter „Hochladen“ zuletzt),
 *   silent: [Einspiel-Posten] – ohne Anzeige immer einspielen (z. B. Grabsteine nie gesehener Datensätze),
 *   uploads: Anzahl eigener Änderungen
 * }
 * Posten: item.remote = { kind, id, updatedAt, deletedAt, record, expectRev } (einspielen), item.choice = true →
 * ohne Häkchen „Stand dieses Geräts gilt“ (item.keep = { kind, id, expectRev, cloudAt }).
 */
export function planCloudDialog(cmp, records, state) {
  const local = localIndex(state);
  const refs = buildRefs(state, records);
  const byKind = new Map();
  const silent = [];
  const add = (kind, item) => {
    if (!byKind.has(kind)) byKind.set(kind, []);
    byKind.get(kind).push(item);
  };
  const remoteOf = (r, expectRev) => ({
    kind: r.kind, id: r.id, updatedAt: r.updatedAt, deletedAt: r.deletedAt || null,
    record: r.deletedAt ? null : (records.get(keyOf(r)) || null), expectRev
  });

  (cmp.download || []).forEach(r => {
    const key = keyOf(r);
    const mine = local.get(key);
    const remote = remoteOf(r, r.expectRev || 0);
    if (!r.deletedAt && !remote.record) return; // nicht entschlüsselbar: zählt beim Einspielen als fehlgeschlagen
    const name = recordName(r.kind, r.id, mine || remote.record, refs);
    if (r.kind === 'mantis') {
      add(r.kind, { index: key, name, sub: 'wird vereinigt', status: 'merge', statusLabel: 'Ergänzt', changes: [], remote, cat: 'new' });
      return;
    }
    if (!mine) {
      // Grabstein eines hier nie gesehenen Datensatzes bzw. entfernte Einstellung: nur im Journal vermerken
      if (r.deletedAt || isRetiredSyncSetting(r.kind, r.id)) silent.push(remote);
      else add(r.kind, { index: key, name, sub: r.kind === 'setting' ? 'auf diesem Gerät nicht gesetzt' : 'aus der Cloud', status: 'merge', statusLabel: 'Neu', changes: [], remote, cat: 'new' });
      return;
    }
    const localAt = (state.journal && state.journal.entries && state.journal.entries[key] || {}).u || '';
    add(r.kind, {
      index: key, name, sub: when(r.updatedAt, localAt),
      status: 'changed', statusLabel: 'Cloud neuer', preselect: true, choice: true,
      changes: recordChanges(r.kind, r.id, mine, remote.record, refs), note: KEEP_NOTE,
      remote, keep: { kind: r.kind, id: r.id, expectRev: r.expectRev, cloudAt: r.updatedAt }, cat: 'cloud'
    });
  });

  (cmp.cloudDeleted || []).forEach(r => {
    const key = keyOf(r);
    add(r.kind, {
      index: key, name: recordName(r.kind, r.id, local.get(key), refs), sub: `in der Cloud gelöscht ${formatDateTime(r.deletedAt || r.updatedAt)}`,
      status: 'changed', statusLabel: 'In der Cloud gelöscht', tone: 'deleted', preselect: false, choice: true,
      changes: [], note: deleteNote(r.kind),
      remote: remoteOf(r, r.local.rev), keep: { kind: r.kind, id: r.id, expectRev: r.local.rev, cloudAt: r.updatedAt }, cat: 'deleted'
    });
  });

  (cmp.conflicts || []).forEach(r => {
    const key = keyOf(r);
    const mine = local.get(key);
    const remote = remoteOf(r, r.local.rev);
    if (!r.deletedAt && !remote.record) return;
    const cloudNewer = time(r.updatedAt) > time(r.local.u);
    let label;
    let tone;
    let preselect = cloudNewer;
    let note = TAKE_NOTE;
    if (r.deletedAt) {
      label = 'In der Cloud gelöscht · hier geändert'; tone = 'deleted'; preselect = false; note = deleteNote(r.kind);
    } else if (r.local.d) {
      label = 'Hier gelöscht · Cloud geändert'; tone = 'both';
      note = 'Ausgewählt: Cloud-Stand wird wiederhergestellt. Nicht ausgewählt: bleibt gelöscht, auch in der Cloud.';
    } else {
      label = `Beide geändert · ${cloudNewer ? 'Cloud neuer' : 'Gerät neuer'}`; tone = cloudNewer ? 'both' : 'device';
    }
    add(r.kind, {
      index: key, name: recordName(r.kind, r.id, mine || remote.record, refs), sub: when(r.updatedAt, r.local.u),
      status: 'changed', statusLabel: label, tone, preselect, choice: true,
      changes: recordChanges(r.kind, r.id, mine, remote.record, refs), note,
      remote, keep: { kind: r.kind, id: r.id, expectRev: r.local.rev, cloudAt: r.updatedAt }, cat: 'both'
    });
  });

  // Würde das Einspielen etwas ablehnen (gleicher Name, andere ID; unbekannte Art)? → nicht wählbar
  const candidates = [...byKind.values()].flat().map(it => it.remote).filter(Boolean);
  const skipped = new Map(planRemoteApply(state, candidates, new Date(0).toISOString())
    .skipped.map(s => [`${s.kind}:${s.id}`, s.reason]));
  byKind.forEach(items => items.forEach(it => {
    const reason = skipped.get(it.index);
    if (!reason || (it.remote && it.remote.deletedAt)) return;
    Object.assign(it, reason === 'name'
      ? { status: 'conflict', statusLabel: 'Name vergeben', note: 'Dieser Name ist bereits vergeben. Bitte benenne einen Datensatz um.', cat: 'name' }
      : { status: 'conflict', statusLabel: 'Unbekannt', note: 'In dieser App-Version unbekannt. Bitte aktualisiere die App.', cat: 'name' });
    delete it.choice;
    delete it.remote;
  }));

  const order = { cloud: 0, both: 1, deleted: 2, new: 3, name: 4 };
  const plan = SYNC_KINDS.filter(k => byKind.has(k)).map(kind => ({
    id: kind, key: kind, label: SYNC_KIND_LABELS[kind],
    items: byKind.get(kind).sort((a, b) => order[a.cat] - order[b.cat] || String(a.name).localeCompare(String(b.name), 'de'))
  }));

  const uploads = (cmp.upload || []).map(u => {
    const key = keyOf(u);
    return {
      index: key, name: recordName(u.kind, u.id, local.get(key), refs), sub: SYNC_KIND_LABELS[u.kind] || u.kind,
      status: 'info', statusLabel: u.deletedAt ? 'Löschung wird hochgeladen' : 'Wird hochgeladen', changes: [], cat: 'upload'
    };
  });
  if (uploads.length) plan.push({ id: UPLOAD_CATEGORY, key: UPLOAD_CATEGORY, label: 'Hochladen', items: uploads });
  return { plan, silent, uploads: uploads.length };
}

// Zählzeile eines Reiters: „1 neu · 2 Cloud neuer · 1 beide geändert · 1 in der Cloud gelöscht · 3 werden hochgeladen“
export function describeCloudCounts(plan) {
  const all = (plan || []).flatMap(p => p.items);
  const n = (cat) => all.filter(it => it.cat === cat).length;
  return [
    n('new') ? `${formatCount(n('new'))} neu` : '',
    n('cloud') ? `${formatCount(n('cloud'))} Cloud neuer` : '',
    n('both') ? `${formatCount(n('both'))} beide geändert` : '',
    n('deleted') ? `${formatCount(n('deleted'))} in der Cloud gelöscht` : '',
    n('upload') ? `${formatCount(n('upload'))} ${n('upload') === 1 ? 'wird' : 'werden'} hochgeladen` : '',
    n('name') ? `${formatCount(n('name'))} nicht übernehmbar` : ''
  ].filter(Boolean).join(' · ');
}

/**
 * Auswahl des Dialogs umsetzen. selection: Set von „Reiter:index“ (shareItemKey).
 * Liefert { apply: [Einspiel-Posten], keep: [{ kind, id, expectRev, cloudAt }] } – keep: Stand dieses Geräts gilt
 * (journal.js keepLocalEntries), danach wird er hochgeladen.
 */
export function resolveCloudSelection(result, selection, keyFn) {
  const apply = [...(result.silent || [])];
  const keep = [];
  (result.plan || []).forEach(p => p.items.forEach(it => {
    if (!it.remote) return;
    if (!it.choice || selection.has(keyFn(p.id, it.index))) apply.push(it.remote);
    else if (it.keep) keep.push(it.keep);
  }));
  return { apply, keep };
}

export const CLOUD_HINT = 'Ausgewählt: Cloud-Stand wird übernommen. Nicht ausgewählt: Der Stand dieses Geräts gilt überall und wird hochgeladen. Neue Daten aus der Cloud und eigene Änderungen werden immer übertragen.';

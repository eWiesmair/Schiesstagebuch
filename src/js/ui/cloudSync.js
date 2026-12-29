// Cloud-Abgleich: manueller („Jetzt abgleichen“) und automatischer Abgleich sowie „Cloud-Stand prüfen“ (Anzeige: ui/dbView.js).
// Automatisch (abschaltbar): voller Abgleich beim Start, nach der Einrichtung, wenn das Netz zurückkommt und wenn die
// App wieder sichtbar wird (beides höchstens alle 2 min); nach dem Speichern werden nur die Änderungen hochgeladen.
// Automatisch wird nur gelesen, was seit dem letzten Abgleich in der Cloud geändert wurde (Lesezeiger, planCloudRead);
// „Jetzt abgleichen“, „Cloud-Stand prüfen“ und der erste Abgleich eines Geräts lesen alles.
// Logik: core/cloudSync.js; Firebase: cloud/firebase.js. Siehe docs/Firebase-Sync-Konzept.md, Abschnitt 7.
import { MAX_ENC_LENGTH } from '../core/cloudRules.js';
import { describeCloudError, isKnownCloudError } from '../core/cloudSetup.js';
import {
  CLOUD_HINT, describeCloudCounts, planCloudDialog, resolveCloudSelection, settleEqualConflicts
} from '../core/cloudPlan.js';
import {
  AUTO_SYNC_DEBOUNCE_MS, AUTO_SYNC_META_KEY, AUTO_SYNC_RESUME_MS, buildLocalRecordIndex, CLOUD_SYNC_META_KEY, compareSyncState,
  decideAutoSync, countSkipped, describeSyncBadge, describeSyncPlan, describeSyncResult, isAccountSwitch,
  nextReadCursor, planCloudRead, planPendingUpload, summarizeLocalJournal, SYNC_SCHEMA_VERSION, waitingKeys, withUploaded
} from '../core/cloudSync.js';
import { CryptoError, decryptJson, encryptJson } from '../core/crypto.js';
import {
  dbApplyRemoteChanges, dbClearSyncedMarks, dbDeleteMeta, dbGetJournal, dbGetMeta, dbKeepLocal, dbMarkSynced,
  dbReadSyncState, dbSetMeta, onJournalChange
} from '../core/db.js';
import { formatDateTime, plural } from '../core/format.js';
import { sanitizeJournal } from '../core/journal.js';
import { deleteAllRecords, listRecords, listRecordsSince, putRecord, readRecords } from '../cloud/firebase.js';
import { refreshAfterMasterImport } from './masterRefresh.js';
import { refreshAppointmentsIfStale } from './appointments.js';
import { getCloudContext, waitForCloud } from './cloud.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { refreshView, switchView } from './router.js';
import { openSettings } from './settingsLink.js';
import { applyIncomingRecordOptions } from './record.js';
import { showScoringReport } from './scoringReport.js';
import { openSharedImportModal } from './sharedImport.js';
import { shareItemKey } from '../core/share.js';
import { loadStoreFromDb } from './storeLoad.js';

const UPLOAD_PARALLEL = 8;

const sync = {
  busy: false,
  last: null,       // { projectId, uid, at, uploaded, downloaded, waiting, cursor, fullAt, checkFrom, checkDue, open }
                    // letzter Abgleich (Meta cloudSync; Lesestand: core/cloudSync.js nextReadCursor);
                    // waiting: „kind:id“ der Datensätze, die auf eine Entscheidung warten (beide geändert, in der Cloud gelöscht)
  dialogOpen: false, // Abgleich-Dialog offen: automatischer Abgleich wartet
  result: '',       // Ergebnis des letzten Abgleichs in dieser Sitzung
  resultTone: '',   // '' | 'ok' | 'warn' | 'error'
  compare: null,    // { at, cmp } letzter Vergleich lokal ↔ Cloud
  compareBusy: false,
  compareError: '',
  pending: 0,       // noch nicht hochgeladene Änderungen laut Journal (Anzeige im Cloud-Abgleich)
  unreachable: false // letzter Abgleich scheiterte an der Verbindung (Status-Symbol grau statt rot)
};

const auto = {
  enabled: true,      // Meta cloudAutoSync (Standard: an)
  timer: null,        // wartendes Hochladen nach dem Speichern
  resumeTimer: null,  // nach „wieder online“ nachzuholender Abgleich (2-min-Sperre)
  readAll: false,     // nach dem Einrichten/Entsperren: nächster Abgleich liest alles (vorher evtl. nicht Lesbares)
  queued: null,       // 'full' | 'push': während eines laufenden Abgleichs angefordert
  lastAttemptAt: 0    // letzter automatischer voller Abgleich (ms)
};

// Kontowechsel (Entscheidung F1 A): je angemeldetem Konto höchstens einmal je Sitzung von selbst fragen
const accountGate = { askedFor: '' };
const ACCOUNT_PAUSED = 'Abgleich angehalten: Das Konto weicht vom letzten Abgleich ab. „Jetzt abgleichen“ fragt erneut nach.';

const isOnline = () => navigator.onLine !== false;

export async function initCloudSync() {
  sync.last = await dbGetMeta(CLOUD_SYNC_META_KEY, null);
  setPending(summarizeLocalJournal(await dbGetJournal()).pending);
  auto.enabled = (await dbGetMeta(AUTO_SYNC_META_KEY, true)) !== false;
  onJournalChange((journal) => {
    const { pending } = summarizeLocalJournal(journal);
    setPending(pending);
    if (pending) requestAutoSync('change');
  });
  window.addEventListener('online', () => { renderCloudSyncPanel(); requestAutoSync('online'); });
  window.addEventListener('offline', () => renderCloudSyncPanel());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') requestAutoSync('visible');
  });
}

// Nach Abmelden/Projekt entfernen: Vergleich verwerfen
export function resetCloudCompare() {
  sync.compare = null;
  sync.compareError = '';
  sync.result = '';
  accountGate.askedFor = '';
}

// Letzter Abgleich gehört zum aktuellen Projekt/Benutzer?
function lastSyncForContext(ctx) {
  const last = sync.last;
  return last && ctx.config && ctx.user && last.projectId === ctx.config.projectId && last.uid === ctx.user.uid ? last : null;
}

/** Zeitpunkt des letzten Abgleichs dieses Geräts oder '' (Zeile „Cloud-Abgleich“ unter Daten & Sicherung) */
export const lastSyncedAt = () => lastSyncForContext(getCloudContext())?.at || '';

const isReady = (ctx) => ctx.step === 'ready' && ctx.user && ctx.localKey && ctx.localKey.key;

// Dieses Gerät lief zuletzt mit einem anderen Konto/Projekt → erst fragen
const switchedAccount = (ctx) => !lastSyncForContext(ctx)
  && isAccountSwitch(sync.last, { projectId: ctx.config && ctx.config.projectId, uid: ctx.user && ctx.user.uid });

/* ---------- Anzeige: Cloud-Abgleich ---------- */

const BADGE_TONES = {
  ok: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
  pending: 'bg-amber-500/15 border-amber-500/45 text-amber-300',
  busy: 'bg-amber-500/15 border-amber-500/45 text-amber-300 animate-pulse',
  offline: 'bg-white/5 border-white/15 text-slate-300',
  attention: 'bg-red-500/15 border-red-500/45 text-red-300'
};

// Wolke im App-Kopf, Zustand über die Farbe (nur mit eingerichteter Cloud); Tippen öffnet den Cloud-Abgleich, vor dem Ende der Einrichtung die Verbindung
function renderSyncBadge() {
  const el = byId('syncBadge');
  if (!el) return;
  const ctx = getCloudContext();
  const badge = describeSyncBadge({
    configured: Boolean(ctx.config), step: ctx.step, online: isOnline(), busy: sync.busy, pending: sync.pending,
    lastSynced: Boolean(lastSyncForContext(ctx)), resultTone: sync.resultTone, unreachable: sync.unreachable,
    waiting: waitingNow(ctx).length
  });
  el.classList.toggle('hidden', !badge);
  if (!badge) return;
  el.className = `header-icon ${BADGE_TONES[badge.state]}`;
  el.dataset.state = badge.state;
  byId('syncBadgeOff').classList.toggle('hidden', badge.state !== 'offline');
  el.title = badge.label;
  el.setAttribute('aria-label', `Cloud-Abgleich: ${badge.label}`);
}

export function renderCloudSyncPanel(cloudBusy = false) {
  renderSyncBadge();
  const btn = byId('btnCloudSync');
  if (!btn) return;
  const ctx = getCloudContext();
  btn.disabled = cloudBusy || sync.busy || !isReady(ctx);
  byId('btnCloudReupload').disabled = btn.disabled;
  btn.querySelector('span').textContent = sync.busy ? 'Abgleich läuft …' : 'Jetzt abgleichen';
  renderSyncInfo();
  byId('inputCloudAutoSync').checked = auto.enabled;
  const result = byId('cloudSyncResult');
  result.textContent = sync.result;
  result.classList.toggle('hidden', !sync.result);
  result.classList.toggle('text-emerald-300', sync.resultTone === 'ok');
  result.classList.toggle('text-amber-300', sync.resultTone === 'warn');
  result.classList.toggle('text-red-300', sync.resultTone === 'error');
}

// Stand unter „Jetzt abgleichen“: letzter Abgleich, ausstehende Änderungen, offline
function renderSyncInfo() {
  const el = byId('cloudSyncInfo');
  if (!el) return;
  const last = lastSyncForContext(getCloudContext());
  const parts = [last ? `Zuletzt abgeglichen: ${formatDateTime(last.at)}` : 'Noch nicht abgeglichen'];
  const waiting = waitingNow(getCloudContext()).length;
  if (waiting) parts.push(`⚠ ${plural(waiting, 'Datensatz wartet', 'Datensätze warten')} auf deine Entscheidung: „Jetzt abgleichen“`);
  if (last && sync.pending) parts.push(`${plural(sync.pending, 'Änderung', 'Änderungen')} ausstehend`);
  if (auto.enabled && !isOnline()) parts.push('offline, Abgleich folgt bei Verbindung');
  el.textContent = parts.join(' · ');
}

function setPending(pending) {
  if (sync.pending === pending) return;
  sync.pending = pending;
  renderSyncInfo();
  renderSyncBadge();
}

/* ---------- Stand für die Datenbank-Seite (ui/dbView.js) ---------- */

// Vergleich lokal ↔ Cloud; compare nur bei eingerichteter Cloud
export function getCompareState() {
  const ctx = getCloudContext();
  const ready = Boolean(isReady(ctx));
  return {
    ready, busy: sync.busy, compareBusy: sync.compareBusy, compare: ready ? sync.compare : null,
    error: sync.compareError, projectId: ctx.config ? ctx.config.projectId : ''
  };
}

export const updatePending = (pending) => setPending(pending);

// Neu zeichnen der Datenbank-Seite; meldet ui/dbView.js an (part 'cloud': nur der Vergleich)
let renderDb = () => {};
export function onCompareChange(render) { renderDb = render; }

/* ---------- Aktionen ---------- */

function logUnexpected(err) {
  if (!(err && err.userMessage) && !isKnownCloudError(err)) console.error('Cloud-Abgleich:', err);
}

// Aus der Cloud lesen, was planCloudRead vorsieht; einzelne Datensätze nur, wenn sie nicht schon dabei sind
async function readRemote(uid, { since, keys }) {
  if (!since) return listRecords(uid);
  const changed = await listRecordsSince(uid, since);
  const seen = new Set(changed.map(r => `${r.kind}:${r.id}`));
  const missing = keys.filter(k => !seen.has(k));
  return missing.length ? [...changed, ...await readRecords(uid, missing)] : changed;
}

// Lokalen Stand und Cloud lesen und vergleichen; full = false: nur Änderungen seit dem Lesezeiger (sofern vorhanden)
// und die Datensätze keys („kind:id“)
async function loadComparison(ctx, { full = true, keys = [] } = {}) {
  await waitForCloud();
  const state = await dbReadSyncState();
  const read = planCloudRead(lastSyncForContext(ctx), { full, keys });
  const { since } = read;
  const remote = await readRemote(ctx.user.uid, read);
  return { state, remote, read, since, cmp: compareSyncState(state.journal, remote, { partial: Boolean(since), waiting: waitingNow(ctx) }) };
}

async function checkCloudState() {
  const ctx = getCloudContext();
  if (!isReady(ctx) || sync.compareBusy || sync.busy) return;
  sync.compareBusy = true;
  sync.compareError = '';
  renderDb('cloud');
  try {
    const { cmp } = await loadComparison(ctx);
    sync.compare = { at: new Date().toISOString(), cmp };
  } catch (err) {
    logUnexpected(err);
    sync.compareError = describeCloudError(err);
  } finally {
    sync.compareBusy = false;
    renderDb();
  }
}

const isFatalUploadError = (err) => /^(?:firestore\/)?(unavailable|deadline-exceeded|resource-exhausted|unauthenticated|not-connected)$/.test(String((err && err.code) || ''));

// Cloud-Stände entschlüsseln: Map „kind:id“ → Datensatz (Löschungen brauchen nichts); failed = „kind:id“ der nicht lesbaren
async function decryptRecords(list, key) {
  const records = new Map();
  const failed = [];
  for (const r of list) {
    if (r.deletedAt) continue;
    try {
      records.set(`${r.kind}:${r.id}`, await decryptJson(key, r.enc, `${r.kind}:${r.id}`));
    } catch {
      failed.push(`${r.kind}:${r.id}`);
    }
  }
  // Nichts lesbar → falscher Schlüssel (z. B. Sync-Passwort auf einem anderen Gerät neu festgelegt)
  if (failed.length && !records.size) throw new CryptoError('decrypt-failed', 'Cloud-Daten nicht entschlüsselbar');
  return { records, failed };
}

// Nichts entschlüsselbar: Lesestand trotzdem merken (nichts übernommen → alles offen), sonst läse jeder weitere Abgleich
// dasselbe noch einmal. Vor dem ersten gelungenen Abgleich wird nichts gemerkt.
async function rememberUnread(ctx, { remote, read, cmp }) {
  const previous = lastSyncForContext(ctx);
  if (!previous) return;
  const unresolved = [...[...cmp.download, ...cmp.conflicts, ...cmp.cloudDeleted].map(r => `${r.kind}:${r.id}`), ...cmp.newerKeys];
  sync.last = { ...previous, ...nextReadCursor(previous, { remoteList: remote, read, unresolved, at: new Date().toISOString() }) };
  await dbSetMeta(CLOUD_SYNC_META_KEY, sync.last);
}

/**
 * Lesen, vergleichen, entschlüsseln: { state, remote, read, since, cmp, records, decryptFailed („kind:id“) }. Beide geändert mit gleichem
 * Inhalt wird dabei nur als abgeglichen gemerkt (kein Nachfragen).
 */
async function prepareSync(ctx, { full = true, keys = [] } = {}) {
  const loaded = await loadComparison(ctx, { full, keys });
  const { cmp } = loaded;
  let decrypted;
  try {
    decrypted = await decryptRecords([...cmp.download, ...cmp.conflicts], ctx.localKey.key);
  } catch (err) {
    await rememberUnread(ctx, loaded);
    throw err;
  }
  const { records, failed } = decrypted;
  const settled = settleEqualConflicts(cmp.conflicts, records);
  return {
    ...loaded,
    cmp: { ...cmp, conflicts: settled.conflicts, markOnly: [...cmp.markOnly, ...settled.markOnly] },
    records,
    decryptFailed: failed
  };
}

const toApplyItem = (r, records) => ({
  kind: r.kind, id: r.id, updatedAt: r.updatedAt, deletedAt: r.deletedAt || null,
  record: r.deletedAt ? null : (records.get(`${r.kind}:${r.id}`) || null), expectRev: r.expectRev
});

// Cloud-Stände einspielen (nicht entschlüsselbare fallen weg – sie zählen als fehlgeschlagen)
async function applyRemote(items) {
  const usable = items.filter(i => i.deletedAt || i.record);
  const plan = usable.length ? await dbApplyRemoteChanges(usable) : { applied: 0, trashed: 0, skipped: [] };
  const skipped = countSkipped(plan.skipped);
  return { applied: plan.applied, trashed: plan.trashed, skipped: plan.skipped.map(s => `${s.kind}:${s.id}`), skippedName: skipped.name, skippedKind: skipped.kind };
}

/**
 * Lokale Änderungen verschlüsseln und abgesichert hochladen (Basis base, Nutzer D4 A); erfolgreiche und markOnly im
 * Journal als abgeglichen markieren. sent: hochgeladene Stände; conflicted („kind:id“): in der Cloud inzwischen anders
 * → nächster Abgleich klärt es; rejected („kind:id“): aus anderem Grund abgelehnt.
 */
async function uploadAll(items, markOnly, state, uid, key) {
  const index = buildLocalRecordIndex(state);
  const deviceId = sanitizeJournal(state.journal).deviceId;
  const done = [...markOnly];
  const sent = [];
  const rejected = [];
  const conflicted = [];
  let tooLarge = 0;
  const uploadOne = async (item) => {
    const aad = `${item.kind}:${item.id}`;
    const record = item.deletedAt ? null : index.get(aad);
    if (!item.deletedAt && !record) return; // inzwischen gelöscht: nächster Abgleich
    const enc = record ? await encryptJson(key, record, aad) : '';
    if (enc.length >= MAX_ENC_LENGTH) { tooLarge += 1; return; } // bleibt ausstehend; Wiederholen hilft nicht
    try {
      await putRecord(uid, {
        kind: item.kind, id: item.id, updatedAt: item.updatedAt, deletedAt: item.deletedAt,
        schemaVersion: SYNC_SCHEMA_VERSION, deviceId, enc, base: item.base
      });
      done.push({ kind: item.kind, id: item.id, rev: item.rev, cloudAt: item.updatedAt });
      sent.push({ kind: item.kind, id: item.id, updatedAt: item.updatedAt, deletedAt: item.deletedAt });
    } catch (err) {
      if (isFatalUploadError(err)) throw err;
      if (err && err.code === 'sync-conflict') { conflicted.push(aad); return; }
      // z. B. permission-denied: inzwischen neuerer Stand in der Cloud (nächster Abgleich holt ihn)
      console.warn(`Hochladen von ${aad} fehlgeschlagen:`, err);
      rejected.push(aad);
    }
  };
  try {
    for (let i = 0; i < items.length; i += UPLOAD_PARALLEL) {
      await Promise.all(items.slice(i, i + UPLOAD_PARALLEL).map(uploadOne));
    }
  } finally {
    await dbMarkSynced(done); // auch bei Abbruch: Erfolgreiches nicht erneut hochzuladen
  }
  return { uploaded: sent.length, sent, failed: rejected.length, rejected, tooLarge, conflicted };
}

// Store und Ansichten nach eingespielten Cloud-Ständen neu laden
async function reloadFromDb() {
  await loadStoreFromDb(); // Stammdaten, Einstellungen, MantisX-Löschliste, Papierkorb
  applyIncomingRecordOptions(); // offener Trainingsnachweis-Dialog
  await refreshAfterMasterImport(); // zeichnet auch das Erfassen neu (MantisX-Karte je nach Einstellung)
  refreshView('backup'); // Schalter in den Einstellungen
  refreshAppointmentsIfStale(); // Kalender-Link von einem anderen Gerät
  await showScoringReport(); // Datensätze alter Form aus der Cloud
}

// Wartende Datensätze nach einem Abgleich: vollständig gelesen → genau die neu erkannten; nur Änderungen gelesen →
// bisher wartende, die nicht neu gelesen wurden, bleiben dazu
function nextWaiting(previous, { since, remote, cmp }) {
  const found = waitingKeys(cmp);
  if (!since) return found;
  const seen = new Set((remote || []).map(r => `${r.kind}:${r.id}`));
  const kept = ((previous && previous.waiting) || []).filter(k => !seen.has(k));
  return [...new Set([...kept, ...found])];
}

const waitingNow = (ctx) => {
  const last = lastSyncForContext(ctx);
  return (last && Array.isArray(last.waiting)) ? last.waiting : [];
};

/**
 * Abgleich ausführen. Ohne choices (automatisch bzw. nichts zu entscheiden): Eindeutiges übernehmen und hochladen,
 * Strittiges (beide geändert, in der Cloud gelöscht) wartet (Nutzer 1A). choices (Abgleich-Dialog):
 * { apply, keep } aus resolveCloudSelection – danach wartet nichts mehr.
 * quiet (automatisch): Hinweis nur, wenn Cloud-Stände übernommen wurden oder erstmals etwas wartet; nur Änderungen
 * lesen (Lesekontingent), dazu die Datensätze keys („kind:id“).
 */
async function executeSync(ctx, prepared = null, { quiet = false, full = !quiet, keys = [], choices = null, retried = false } = {}) {
  const uid = ctx.user.uid;
  const key = ctx.localKey.key;
  const previous = lastSyncForContext(ctx);
  const p = prepared || await prepareSync(ctx, { full, keys });
  const { state, remote, read, cmp, records } = p;

  const down = await applyRemote(choices ? choices.apply : cmp.download.map(r => toApplyItem(r, records)));
  if (choices && choices.keep.length) await dbKeepLocal(choices.keep);
  let upload = cmp.upload;
  let markOnly = cmp.markOnly;
  let upState = state;
  if (choices) {
    // nach den Entscheidungen alles Ausstehende hochladen (auch „Stand dieses Geräts gilt“)
    upState = await dbReadSyncState();
    const plan = planPendingUpload(upState.journal);
    upload = plan.upload;
    markOnly = [...cmp.markOnly, ...plan.markOnly];
  }
  const up = await uploadAll(upload, markOnly, upState, uid, key);
  if (down.applied) await reloadFromDb();

  const at = new Date().toISOString();
  const waiting = choices ? [] : nextWaiting(previous, p);
  const unresolved = [...p.decryptFailed, ...down.skipped, ...cmp.newerKeys, ...up.conflicted];
  sync.last = {
    projectId: ctx.config.projectId, uid, at, uploaded: up.uploaded, downloaded: down.applied, waiting,
    ...nextReadCursor(previous, { remoteList: remote, read, unresolved, at })
  };
  await dbSetMeta(CLOUD_SYNC_META_KEY, sync.last);

  // Automatisch: in der Cloud inzwischen geändert → diese Datensätze gleich noch einmal lesen (erkennt „beide geändert“)
  if (quiet && up.conflicted.length && !retried) {
    await executeSync(ctx, null, { quiet, keys: up.conflicted, retried: true });
    return;
  }

  const failed = p.decryptFailed.length + up.failed;
  const open = sync.last.open.filter(k => !unresolved.includes(k)).length; // früher nicht übernommen, diesmal nicht gelesen
  sync.result = describeSyncResult({
    uploaded: up.uploaded, downloaded: down.applied, trashed: down.trashed, waiting: waiting.length,
    skippedName: down.skippedName, skippedKind: down.skippedKind, failed, newerApp: cmp.newerApp, tooLarge: up.tooLarge,
    conflicted: up.conflicted.length, open
  });
  sync.resultTone = failed || up.tooLarge || down.skipped.length || cmp.newerApp || waiting.length || up.conflicted.length || open ? 'warn' : 'ok';
  if (!quiet || down.applied) showToast(`Abgleich: ${sync.result}`);
  if (quiet && waiting.length) hintWaitingOnce(waiting.length);

  // Vergleich nach dem Abgleich: aus dem Gelesenen und dem Hochgeladenen berechnet, ohne die Cloud erneut zu lesen
  // (automatisch bzw. nur Änderungen gelesen: verwerfen, „Cloud-Stand prüfen“ liest bei Bedarf alles)
  sync.compare = null;
  if (quiet || read.since) return;
  const { journal } = await dbReadSyncState();
  sync.compare = { at, cmp: compareSyncState(journal, withUploaded(remote, up.sent)) };
}

// Einmal je Sitzung: Hinweis, dass Datensätze auf eine Entscheidung warten (Nutzer D2 A: kein Fenster von selbst)
const waitHint = { shown: false };
function hintWaitingOnce(count) {
  if (waitHint.shown) return;
  waitHint.shown = true;
  showToast(`Cloud-Abgleich: ${plural(count, 'Datensatz wartet', 'Datensätze warten')} auf deine Entscheidung`, {
    action: { label: 'Ansehen', run: () => switchView('backup:cloud') }
  });
}

// background: Ergebnis des letzten Abgleichs stehen lassen, bis der neue eines liefert
async function runSyncTask(task, { background = false } = {}) {
  if (sync.busy) return;
  sync.busy = true;
  if (!background) sync.result = '';
  sync.unreachable = false;
  renderCloudSyncPanel();
  renderDb('cloud');
  try {
    await task();
  } catch (err) {
    logUnexpected(err);
    sync.result = (err && err.userMessage) || describeCloudError(err);
    sync.resultTone = 'error';
    sync.unreachable = /^(?:firestore\/)?(unavailable|deadline-exceeded|not-connected)$|^auth\/network-request-failed$/.test(String((err && err.code) || ''));
  } finally {
    sync.busy = false;
    renderCloudSyncPanel();
    renderDb();
    refreshView('backup'); // Zeitpunkt in der Zeile „Cloud-Abgleich“
    runQueuedAutoSync();
  }
}

/* ---------- Automatischer Abgleich ---------- */

/**
 * Automatischen Abgleich anstoßen (reason siehe decideAutoSync). Ohne Verbindung passiert nichts –
 * das Ereignis „online“ holt es nach. Kurz nach dem letzten Abgleich wieder online ('later'): Ausstehendes gleich
 * hochladen, gelesen wird erst nach Ablauf der Sperre (ist die App dann verdeckt, übernimmt es „wieder sichtbar“).
 * Voller Abgleich: liefert das Promise bis zum Ende.
 */
export function requestAutoSync(reason) {
  const ctx = getCloudContext();
  const mode = decideAutoSync({
    reason, enabled: auto.enabled, ready: Boolean(isReady(ctx)), online: isOnline(),
    synced: Boolean(lastSyncForContext(ctx)), lastAttemptAt: auto.lastAttemptAt, now: Date.now()
  });
  if (mode === 'push') {
    clearTimeout(auto.timer);
    auto.timer = setTimeout(() => { auto.timer = null; runAutoSync('push'); }, AUTO_SYNC_DEBOUNCE_MS);
  } else if (mode === 'later') {
    clearTimeout(auto.resumeTimer);
    auto.resumeTimer = setTimeout(() => {
      auto.resumeTimer = null;
      if (document.visibilityState === 'visible') requestAutoSync('online');
    }, Math.max(0, auto.lastAttemptAt + AUTO_SYNC_RESUME_MS - Date.now()));
    if (sync.pending) requestAutoSync('change');
  } else if (mode === 'full') {
    if (reason === 'setup') auto.readAll = true;
    return runAutoSync('full');
  }
  return undefined;
}

function runAutoSync(mode) {
  if (!auto.enabled) return undefined;
  // Läuft ein Abgleich oder ist der Abgleich-Dialog offen: vormerken (die Auswahl soll zum gezeigten Stand passen)
  if (sync.busy || sync.dialogOpen) {
    auto.queued = auto.queued === 'full' || mode === 'full' ? 'full' : 'push';
    return undefined;
  }
  const ctx = getCloudContext();
  if (!isReady(ctx) || !isOnline()) return undefined;
  if (mode !== 'full') return runSyncTask(() => pushPending(ctx), { background: true });
  auto.lastAttemptAt = Date.now();
  clearTimeout(auto.resumeTimer);
  auto.resumeTimer = null;
  return runSyncTask(() => autoFullSync(ctx), { background: true }).then(() => {
    if (sync.unreachable) auto.lastAttemptAt = 0; // an der Verbindung gescheitert: sperrt den nächsten Versuch nicht
  });
}

function runQueuedAutoSync() {
  const mode = auto.queued;
  auto.queued = null;
  if (mode) setTimeout(() => runAutoSync(mode), 0);
}

// Rückfrage beim Kontowechsel; bis zur Antwort (und bei „Nicht abgleichen“) bleibt der Abgleich angehalten
function confirmAccountSwitch(ctx, cmp) {
  accountGate.askedFor = ctx.user.uid;
  sync.result = ACCOUNT_PAUSED;
  sync.resultTone = 'warn';
  const plan = describeSyncPlan(cmp);
  openConfirm(
    'Anderes Konto angemeldet',
    `Dieses Gerät wurde bisher mit einem anderen Konto abgeglichen. Sollen die Daten dieses Geräts mit dem Konto ${ctx.user.email || ctx.user.uid} abgeglichen werden?${plan ? ` (${plan})` : ''} Der Abgleich-Dialog zeigt danach alle Änderungen aus der Cloud. Ohne Abgleich bleiben die Daten unverändert.`,
    () => startCloudSync({ accountConfirmed: true }),
    { okLabel: 'Ja, abgleichen', cancelLabel: 'Nicht abgleichen', onCancel: () => renderCloudSyncPanel() }
  );
}

// Abgleich im Hintergrund (liest nur Änderungen seit dem Lesezeiger); erster Abgleich mit Daten auf beiden Seiten
// braucht „Jetzt abgleichen“ (Dialog), ein Kontowechsel eine Rückfrage
async function autoFullSync(ctx) {
  if (switchedAccount(ctx)) {
    if (accountGate.askedFor === ctx.user.uid) {
      sync.result = ACCOUNT_PAUSED;
      sync.resultTone = 'warn';
      return;
    }
    confirmAccountSwitch(ctx, (await loadComparison(ctx)).cmp);
    return;
  }
  const prepared = await prepareSync(ctx, { full: auto.readAll });
  auto.readAll = false;
  const { cmp } = prepared;
  if (!lastSyncForContext(ctx) && cmp.upload.length && (cmp.download.length || waitingKeys(cmp).length)) {
    sync.result = `Erster Abgleich dieses Geräts (${describeSyncPlan(cmp)}): Bitte tippe auf „Jetzt abgleichen“.`;
    sync.resultTone = 'warn';
    return;
  }
  await executeSync(ctx, prepared, { quiet: true });
}

// Nach dem Speichern: nur die ausstehenden Änderungen hochladen (ohne die Cloud zu lesen; Wartendes bleibt liegen)
async function pushPending(ctx) {
  await waitForCloud();
  const state = await dbReadSyncState();
  const plan = planPendingUpload(state.journal, waitingNow(ctx));
  if (!plan.upload.length) {
    await dbMarkSynced(plan.markOnly);
    return;
  }
  const up = await uploadAll(plan.upload, plan.markOnly, state, ctx.user.uid, ctx.localKey.key);
  // Abgelehnt (in der Cloud inzwischen anders bzw. neuer): Abgleich klärt es („beide geändert“ → wartet)
  if (up.failed || up.conflicted.length) {
    await executeSync(ctx, null, { quiet: true, keys: [...up.conflicted, ...up.rejected] });
    return;
  }
  sync.result = describeSyncResult({ uploaded: up.uploaded, tooLarge: up.tooLarge, waiting: waitingNow(ctx).length });
  sync.resultTone = up.tooLarge || waitingNow(ctx).length ? 'warn' : 'ok';
  sync.compare = null;
}

async function setAutoSync(enabled) {
  auto.enabled = enabled;
  if (!enabled) {
    clearTimeout(auto.timer);
    clearTimeout(auto.resumeTimer);
    auto.timer = null;
    auto.resumeTimer = null;
    auto.queued = null;
  }
  await dbSetMeta(AUTO_SYNC_META_KEY, enabled);
  renderCloudSyncPanel();
  if (enabled) requestAutoSync('enable');
}

// Zeile unter dem Titel des Dialogs: „Cloud · zuletzt geändert 15.12.2026, 19:40“
function describeCloudSource(remote) {
  const latest = (remote || []).reduce((max, r) => (r.updatedAt > max ? r.updatedAt : max), '');
  return latest ? `Cloud · zuletzt geändert ${formatDateTime(latest)}` : 'Cloud';
}

/**
 * „Jetzt abgleichen“: liest alles. Kommt etwas aus der Cloud oder wartet etwas, zeigt der Abgleich-Dialog jeden
 * Datensatz mit Häkchen (Nutzer 2026-12-19, D3 A: auch beim ersten Abgleich eines Geräts). Nur Hochladen → ohne
 * Dialog (E3). Kontowechsel → erst Rückfrage.
 */
function startCloudSync({ accountConfirmed = false } = {}) {
  const ctx = getCloudContext();
  if (!isReady(ctx) || sync.busy || sync.dialogOpen) return;
  return runSyncTask(async () => {
    const prepared = await prepareSync(ctx, { full: true });
    if (!accountConfirmed && switchedAccount(ctx)) {
      confirmAccountSwitch(ctx, prepared.cmp);
      return;
    }
    const dialog = planCloudDialog(prepared.cmp, prepared.records, prepared.state);
    if (!dialog.plan.some(c => c.id !== 'upload')) {
      await executeSync(ctx, prepared);
      return;
    }
    sync.dialogOpen = true;
    openSharedImportModal(dialog.plan, describeCloudSource(prepared.remote), (plan, selection) => runSyncTask(() => {
      const now = getCloudContext();
      if (!isReady(now)) throw Object.assign(new Error('nicht bereit'), { userMessage: 'Cloud-Abgleich ist nicht mehr eingerichtet.' });
      return executeSync(now, prepared, { choices: resolveCloudSelection(dialog, selection, shareItemKey) });
    }), {
      title: 'Cloud abgleichen',
      hint: CLOUD_HINT,
      okLabel: (n) => (n ? `Übernehmen (${n})` : 'Abgleichen'),
      allowEmpty: true,
      counts: (p) => describeCloudCounts([p]),
      onClose: () => {
        sync.dialogOpen = false;
        renderCloudSyncPanel();
        runQueuedAutoSync();
      }
    });
  });
}

/**
 * „Jetzt sichern“ (ui/dataPage.js): derselbe Abgleich wie „Jetzt abgleichen“. Liefert 'off' (nicht eingerichtet), 'busy'
 * (läuft gerade), 'dialog' (etwas wartet auf eine Entscheidung), 'ok', 'warn' oder 'error'.
 */
export async function syncNow() {
  if (!isReady(getCloudContext())) return 'off';
  if (sync.busy || sync.dialogOpen) return 'busy';
  await startCloudSync();
  if (!sync.result) return 'dialog'; // Abgleich-Dialog oder Rückfrage zum Kontowechsel
  return sync.resultTone || 'ok';
}

/**
 * „Cloud neu aufbauen“: alle Datensätze in der Cloud löschen (Schlüsselbund/Sync-Passwort bleiben),
 * die Abgleich-Markierungen und den Lesezeiger dieses Geräts zurücksetzen und danach alles von diesem Gerät hochladen.
 * Andere Geräte laden beim nächsten Abgleich nichts Neues: gleiche Stände gelten als gleich, nur dort noch vorhandene
 * (hier fehlende) Datensätze laden sie wieder hoch.
 */
function startCloudReupload() {
  const ctx = getCloudContext();
  if (!isReady(ctx) || sync.busy) return;
  openConfirm(
    'Cloud neu aufbauen?',
    'Alle Datensätze in der Cloud werden gelöscht und anschließend vollständig von diesem Gerät neu hochgeladen. Nur sinnvoll, wenn der Cloud-Stand fehlerhaft ist. Änderungen, die nur auf einem anderen Gerät oder in der Cloud liegen und hier fehlen, gehen verloren, bis dieses andere Gerät sie wieder hochlädt. Sync-Passwort und Anmeldung bleiben. Tipp: vorher ein JSON-Backup sichern.',
    () => runSyncTask(async () => {
      const now = getCloudContext();
      if (!isReady(now)) throw Object.assign(new Error('nicht bereit'), { userMessage: 'Cloud-Abgleich ist nicht mehr eingerichtet.' });
      await waitForCloud();
      const removed = await deleteAllRecords(now.user.uid);
      await dbClearSyncedMarks();
      await dbDeleteMeta(CLOUD_SYNC_META_KEY);
      sync.last = null;
      sync.compare = null;
      showToast(`${removed} Cloud-Datensätze gelöscht, Daten werden neu hochgeladen …`);
      await executeSync(now);
    }),
    { okLabel: 'Neu aufbauen' }
  );
}

export function bindCloudSyncEvents() {
  byId('syncBadge').addEventListener('click', () => {
    openSettings(getCloudContext().step === 'ready' ? 'cloud' : 'conn-cloud'); // nicht fertig eingerichtet: gleich dorthin
  });
  byId('btnCloudReupload').addEventListener('click', startCloudReupload);
  byId('btnCloudSync').addEventListener('click', startCloudSync);
  byId('btnCloudCompare').addEventListener('click', checkCloudState);
  byId('inputCloudAutoSync').addEventListener('change', (e) => setAutoSync(e.target.checked));
}

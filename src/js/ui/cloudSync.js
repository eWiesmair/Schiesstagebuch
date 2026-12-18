// Cloud-Abgleich: manueller („Jetzt abgleichen“) und automatischer Abgleich sowie Datenbank-Übersicht (Lokal / Cloud).
// Automatisch (abschaltbar): voller Abgleich beim Start, nach der Einrichtung, wenn das Netz zurückkommt und wenn die
// App wieder sichtbar wird (höchstens alle 2 min); nach dem Speichern werden nur die Änderungen hochgeladen.
// Automatisch wird nur gelesen, was seit dem letzten Abgleich in der Cloud geändert wurde (Lesezeiger, planCloudRead);
// „Jetzt abgleichen“, „Cloud-Stand prüfen“ und der erste Abgleich eines Geräts lesen alles.
// Logik: core/cloudSync.js; Firebase: cloud/firebase.js. Siehe docs/Firebase-Sync-Konzept.md, Abschnitt 7.
import { MAX_ENC_LENGTH } from '../core/cloudRules.js';
import { describeCloudError, isKnownCloudError } from '../core/cloudSetup.js';
import {
  AUTO_SYNC_DEBOUNCE_MS, AUTO_SYNC_META_KEY, buildLocalRecordIndex, CLOUD_SYNC_META_KEY, compareSyncState, decideAutoSync,
  countSkipped, describeSyncBadge, describeSyncPlan, describeSyncResult, isAccountSwitch, nextReadCursor, planCloudRead, planPendingUpload, summarizeLocalJournal,
  SYNC_KIND_LABELS, SYNC_KINDS, SYNC_SCHEMA_VERSION
} from '../core/cloudSync.js';
import { CryptoError, decryptJson, encryptJson } from '../core/crypto.js';
import { sanitizeAmmoList } from '../core/ammo.js';
import { sanitizeOpticList } from '../core/optics.js';
import { sanitizeComboList } from '../core/combos.js';
import { sanitizeAuthorityLog } from '../core/authority.js';
import {
  dbApplyRemoteChanges, dbClearSyncedMarks, dbDeleteMeta, dbGetJournal, dbGetMeta, dbGetTrash, dbMarkSynced, dbReadSyncState, dbSetMeta, onJournalChange
} from '../core/db.js';
import { formatDateTime } from '../core/format.js';
import { MANTIS_DELETED_META_KEY, mergeMantisDeletedIds, sanitizeJournal } from '../core/journal.js';
import { resolveStartupMasterData, sanitizeWeaponList } from '../core/masterdata.js';
import { sanitizeClubList, sanitizeShooter } from '../core/people.js';
import { sanitizeRangeList } from '../core/ranges.js';
import { sanitizeTrash } from '../core/trash.js';
import { deleteAllRecords, listRecords, listRecordsSince, putRecord } from '../cloud/firebase.js';
import { store } from '../store.js';
import { refreshAfterMasterImport, renderBackupView } from './backup.js';
import { getCloudContext, waitForCloud } from './cloud.js';
import { setSectionSummary } from './collapsible.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { switchView } from './editor.js';
import { applyIncomingRecordOptions } from './record.js';
import { loadSettingsFromDb } from './storage.js';

const UPLOAD_PARALLEL = 8;

const sync = {
  busy: false,
  last: null,       // { projectId, uid, at, uploaded, downloaded, cursor, fullAt } letzter Abgleich (Meta cloudSync)
  result: '',       // Ergebnis des letzten Abgleichs in dieser Sitzung
  resultTone: '',   // '' | 'ok' | 'warn' | 'error'
  compare: null,    // { at, cmp } letzter Vergleich lokal ↔ Cloud
  compareBusy: false,
  compareError: '',
  pending: 0,       // noch nicht hochgeladene Änderungen laut Journal (Anzeige im Cloud-Abgleich)
  unreachable: false // letzter Abgleich scheiterte an der Verbindung (Status-Symbol ⏸ statt ⚠)
};

const auto = {
  enabled: true,      // Meta cloudAutoSync (Standard: an)
  timer: null,        // wartendes Hochladen nach dem Speichern
  queued: null,       // 'full' | 'push': während eines laufenden Abgleichs angefordert
  lastAttemptAt: 0    // letzter automatischer voller Abgleich (ms)
};

// Kontowechsel (Entscheidung F1 A): je angemeldetem Konto höchstens einmal je Sitzung von selbst fragen
const accountGate = { askedFor: '' };
const ACCOUNT_PAUSED = 'Abgleich angehalten – anderes Konto als beim letzten Abgleich. „Jetzt abgleichen“ fragt erneut.';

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

const isReady = (ctx) => ctx.step === 'ready' && ctx.user && ctx.localKey && ctx.localKey.key;

// Dieses Gerät lief zuletzt mit einem anderen Konto/Projekt → erst fragen
const switchedAccount = (ctx) => !lastSyncForContext(ctx)
  && isAccountSwitch(sync.last, { projectId: ctx.config && ctx.config.projectId, uid: ctx.user && ctx.user.uid });

/* ---------- Anzeige: Cloud-Abgleich ---------- */

const BADGE_TONES = {
  ok: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
  pending: 'bg-gold-500/15 border-gold-500/35 text-gold-300',
  busy: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
  offline: 'bg-white/5 border-white/15 text-slate-300',
  attention: 'bg-amber-500/15 border-amber-500/45 text-amber-300'
};

// Status-Symbol im App-Kopf (nur mit eingerichteter Cloud); Tippen öffnet Einstellungen → Cloud-Abgleich
export function renderSyncBadge() {
  const el = byId('syncBadge');
  if (!el) return;
  const ctx = getCloudContext();
  const badge = describeSyncBadge({
    configured: Boolean(ctx.config), step: ctx.step, online: isOnline(), busy: sync.busy, pending: sync.pending,
    lastSynced: Boolean(lastSyncForContext(ctx)), resultTone: sync.resultTone, unreachable: sync.unreachable
  });
  el.classList.toggle('hidden', !badge);
  if (!badge) return;
  el.className = `shrink-0 min-w-[2.25rem] h-9 px-2.5 rounded-xl border text-xs font-bold tabular-nums transition active:scale-95 ${BADGE_TONES[badge.state]}`;
  el.dataset.state = badge.state;
  byId('syncBadgeSymbol').textContent = badge.symbol;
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
  btn.querySelector('span').textContent = sync.busy ? 'Gleiche ab …' : 'Jetzt abgleichen';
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
  if (last && sync.pending) parts.push(`${sync.pending} ${sync.pending === 1 ? 'Änderung' : 'Änderungen'} ausstehend`);
  if (auto.enabled && !isOnline()) parts.push('offline – Abgleich folgt bei Verbindung');
  el.textContent = parts.join(' · ');
}

function setPending(pending) {
  if (sync.pending === pending) return;
  sync.pending = pending;
  renderSyncInfo();
  renderSyncBadge();
}

/* ---------- Anzeige: Datenbank dieses Geräts, Cloud-Stand prüfen ---------- */

export function renderDbSections() {
  if (!byId('backupDbLocal')) return;
  renderDbLocal();
  renderDbCloud();
}

// Anzahl Datensätze (inkl. Einstellungen) als Kurzinfo von „Gespeicherte Daten“; der letzte Abgleich steht nur unter „Jetzt abgleichen“
async function renderDbLocal() {
  const { records, pending } = summarizeLocalJournal(await dbGetJournal());
  setPending(pending);
  setSectionSummary('backupDbLocal', `${records} Datensätze`);
}

function cell(text, className = '') {
  const td = document.createElement('td');
  td.className = `px-2 py-1.5 text-right tabular-nums ${className}`;
  td.textContent = text;
  return td;
}

function compareRow(label, s, bold = false) {
  const tr = document.createElement('tr');
  if (bold) tr.className = 'bg-tactical-950 font-semibold';
  const th = document.createElement('th');
  th.scope = 'row';
  th.className = 'px-2.5 py-1.5 text-left font-semibold text-slate-300';
  th.textContent = label;
  tr.append(
    th,
    cell(String(s.local)),
    cell(String(s.cloud), s.cloud < s.local ? 'text-amber-300' : ''),
    cell(s.upload ? String(s.upload) : '–', s.upload ? 'text-amber-300' : 'text-slate-500'),
    cell(s.download ? String(s.download) : '–', s.download ? 'text-sky-300' : 'text-slate-500')
  );
  tr.lastChild.classList.add('pr-2.5');
  return tr;
}

// Ergebnis eines Vergleichs als Satz
function describeCompare(cmp) {
  const up = cmp.upload.length;
  const down = cmp.download.length;
  if (!up && !down) {
    return cmp.totals.local
      ? { text: 'Alle Daten dieses Geräts liegen aktuell in der Cloud.', tone: 'ok' }
      : { text: 'Weder hier noch in der Cloud sind Daten vorhanden.', tone: '' };
  }
  const parts = [];
  if (up) parts.push(`${up} ${up === 1 ? 'Datensatz ist' : 'Datensätze sind'} hier neuer oder fehlen in der Cloud`);
  if (down) parts.push(`${down} ${down === 1 ? 'Datensatz ist' : 'Datensätze sind'} in der Cloud neuer oder fehlen hier`);
  return { text: `${parts.join('; ')}. „Jetzt abgleichen“ (Cloud-Abgleich) bringt beide auf den gleichen Stand.`, tone: 'warn' };
}

function renderDbCloud() {
  const ctx = getCloudContext();
  const ready = isReady(ctx); // nicht eingerichtet: Menüpunkt ist ausgeblendet (renderCloudSection)
  byId('btnCloudCompare').disabled = !ready || sync.compareBusy || sync.busy;
  byId('btnCloudCompare').querySelector('span').textContent = sync.compareBusy ? 'Prüfe …' : 'Cloud-Stand prüfen';

  const compare = ready ? sync.compare : null;
  byId('dbCloudTableWrap').classList.toggle('hidden', !compare);
  byId('dbCloudSummary').classList.toggle('hidden', !compare);
  byId('dbCloudChecked').classList.toggle('hidden', !compare);
  if (compare) {
    const { cmp } = compare;
    const rows = SYNC_KINDS.filter(kind => cmp.byKind[kind]).map(kind => compareRow(SYNC_KIND_LABELS[kind], cmp.byKind[kind]));
    Object.keys(cmp.byKind).filter(kind => !SYNC_KINDS.includes(kind)).forEach(kind => rows.push(compareRow(kind, cmp.byKind[kind])));
    rows.push(compareRow('Gesamt', cmp.totals, true));
    byId('dbCloudRows').replaceChildren(...rows);
    const summary = describeCompare(cmp);
    const el = byId('dbCloudSummary');
    el.textContent = summary.text;
    el.className = `text-xs font-semibold ${summary.tone === 'ok' ? 'text-emerald-300' : summary.tone === 'warn' ? 'text-amber-300' : 'text-slate-300'}`;
    byId('dbCloudChecked').textContent = `Geprüft: ${formatDateTime(compare.at)} · Projekt ${ctx.config.projectId}${cmp.newerApp ? ` · ${cmp.newerApp} Datensätze aus einer neueren App-Version` : ''}`;
  }
  byId('dbCloudError').textContent = sync.compareError;
  byId('dbCloudError').classList.toggle('hidden', !sync.compareError);

  let summaryText = 'Nicht geprüft';
  let tone = '';
  if (compare) {
    const diff = compare.cmp.upload.length + compare.cmp.download.length;
    summaryText = diff ? `${diff} Unterschiede` : 'Gleicher Stand';
    tone = diff ? 'warn' : 'ok';
  }
  setSectionSummary('backupDbCloud', summaryText, tone);
}

/* ---------- Aktionen ---------- */

function logUnexpected(err) {
  if (!(err && err.userMessage) && !isKnownCloudError(err)) console.error('Cloud-Abgleich:', err);
}

// Lokalen Stand und Cloud lesen und vergleichen; full = false: nur Änderungen seit dem Lesezeiger (sofern vorhanden)
async function loadComparison(ctx, { full = true } = {}) {
  await waitForCloud();
  const state = await dbReadSyncState();
  const since = planCloudRead(lastSyncForContext(ctx), { full });
  const remote = since ? await listRecordsSince(ctx.user.uid, since) : await listRecords(ctx.user.uid);
  return { state, remote, since, cmp: compareSyncState(state.journal, remote, { partial: Boolean(since) }) };
}

export async function checkCloudState() {
  const ctx = getCloudContext();
  if (!isReady(ctx) || sync.compareBusy || sync.busy) return;
  sync.compareBusy = true;
  sync.compareError = '';
  renderDbCloud();
  try {
    const { cmp } = await loadComparison(ctx);
    sync.compare = { at: new Date().toISOString(), cmp };
  } catch (err) {
    logUnexpected(err);
    sync.compareError = describeCloudError(err);
  } finally {
    sync.compareBusy = false;
    renderDbSections();
  }
}

const isFatalUploadError = (err) => /^(?:firestore\/)?(unavailable|deadline-exceeded|resource-exhausted|unauthenticated|not-connected)$/.test(String((err && err.code) || ''));

// Cloud-Stände entschlüsseln und einspielen
async function downloadAll(cmp, key) {
  const items = [];
  let failed = 0;
  for (const r of cmp.download) {
    if (r.deletedAt) {
      items.push({ kind: r.kind, id: r.id, updatedAt: r.updatedAt, deletedAt: r.deletedAt, record: null });
      continue;
    }
    try {
      const record = await decryptJson(key, r.enc, `${r.kind}:${r.id}`);
      items.push({ kind: r.kind, id: r.id, updatedAt: r.updatedAt, deletedAt: null, record });
    } catch {
      failed += 1;
    }
  }
  // Nichts lesbar → falscher Schlüssel (z. B. Sync-Passwort auf einem anderen Gerät neu festgelegt)
  if (failed && !items.some(i => i.record)) throw new CryptoError('decrypt-failed', 'Cloud-Daten nicht entschlüsselbar');
  const plan = items.length ? await dbApplyRemoteChanges(items) : { applied: 0, trashed: 0, skipped: [] };
  const skipped = countSkipped(plan.skipped);
  return { applied: plan.applied, trashed: plan.trashed, skipped: plan.skipped.length, skippedName: skipped.name, skippedKind: skipped.kind, failed };
}

// Lokale Änderungen verschlüsseln und hochladen; erfolgreiche im Journal als abgeglichen markieren
async function uploadAll(cmp, state, uid, key) {
  const index = buildLocalRecordIndex(state);
  const deviceId = sanitizeJournal(state.journal).deviceId;
  const done = [...cmp.markOnly];
  let uploaded = 0;
  let failed = 0;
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
        schemaVersion: SYNC_SCHEMA_VERSION, deviceId, enc
      });
      done.push({ kind: item.kind, id: item.id, rev: item.rev });
      uploaded += 1;
    } catch (err) {
      if (isFatalUploadError(err)) throw err;
      // z. B. permission-denied: inzwischen neuerer Stand in der Cloud (nächster Abgleich holt ihn)
      console.warn(`Hochladen von ${aad} fehlgeschlagen:`, err);
      failed += 1;
    }
  };
  try {
    for (let i = 0; i < cmp.upload.length; i += UPLOAD_PARALLEL) {
      await Promise.all(cmp.upload.slice(i, i + UPLOAD_PARALLEL).map(uploadOne));
    }
  } finally {
    await dbMarkSynced(done); // auch bei Abbruch: Erfolgreiches nicht erneut hochladen
  }
  return { uploaded, failed, tooLarge };
}

// Store und Ansichten nach eingespielten Cloud-Ständen neu laden
async function reloadFromDb() {
  store.customWeapons = sanitizeWeaponList(await dbGetMeta('customWeapons', []));
  store.customAmmo = sanitizeAmmoList(await dbGetMeta('customAmmo', []));
  store.customOptics = sanitizeOpticList(await dbGetMeta('customOptics', []));
  store.customCombos = sanitizeComboList(await dbGetMeta('customCombos', []));
  store.customRanges = sanitizeRangeList(await dbGetMeta('customRanges', []));
  store.shooter = sanitizeShooter(await dbGetMeta('shooterProfile', null));
  store.clubs = sanitizeClubList(await dbGetMeta('clubs', []));
  store.authorityLog = sanitizeAuthorityLog(await dbGetMeta('authorityLog', []));
  const master = resolveStartupMasterData(await dbGetMeta('scoringProfiles', null), await dbGetMeta('targets', null));
  store.scoringProfiles = master.profiles;
  store.targets = master.targets;
  store.trash = sanitizeTrash(await dbGetTrash());
  store.mantisDeletedIds = mergeMantisDeletedIds(await dbGetMeta(MANTIS_DELETED_META_KEY, []));
  await loadSettingsFromDb();
  applyIncomingRecordOptions(); // offener Trainingsnachweis-Dialog
  await refreshAfterMasterImport(); // zeichnet auch das Erfassen neu (MantisX-Karte je nach Einstellung)
  if (store.activeView === 'backup') renderBackupView(); // Schalter in den Einstellungen
}

// quiet (automatisch): Hinweis nur, wenn Cloud-Stände übernommen wurden; nur Änderungen lesen und danach die Cloud
// nicht erneut lesen (Lesekontingent)
async function executeSync(ctx, prepared = null, { quiet = false } = {}) {
  const uid = ctx.user.uid;
  const key = ctx.localKey.key;
  const previous = lastSyncForContext(ctx);
  const { state, remote, since, cmp } = prepared || await loadComparison(ctx, { full: !quiet });
  const down = await downloadAll(cmp, key);
  const up = await uploadAll(cmp, state, uid, key);
  if (down.applied) await reloadFromDb();

  const at = new Date().toISOString();
  const clean = !down.failed && !down.skipped && !cmp.newerApp;
  sync.last = {
    projectId: ctx.config.projectId, uid, at, uploaded: up.uploaded, downloaded: down.applied,
    ...nextReadCursor(previous, { remoteList: remote, since, clean, at })
  };
  await dbSetMeta(CLOUD_SYNC_META_KEY, sync.last);

  const failed = down.failed + up.failed;
  sync.result = describeSyncResult({
    uploaded: up.uploaded, downloaded: down.applied, trashed: down.trashed,
    skippedName: down.skippedName, skippedKind: down.skippedKind, failed, newerApp: cmp.newerApp, tooLarge: up.tooLarge
  });
  sync.resultTone = failed || up.tooLarge || down.skipped || cmp.newerApp ? 'warn' : 'ok';
  if (!quiet || down.applied) showToast(`Abgleich: ${sync.result}`);

  // Vergleich nach dem Abgleich auffrischen (automatisch: verwerfen, „Cloud-Stand prüfen“ liest bei Bedarf neu)
  if (quiet) {
    sync.compare = null;
    return;
  }
  try {
    const after = await loadComparison(ctx);
    sync.compare = { at: new Date().toISOString(), cmp: after.cmp };
  } catch {
    sync.compare = null;
  }
}

// background: Ergebnis des letzten Abgleichs stehen lassen, bis der neue eines liefert
async function runSyncTask(task, { background = false } = {}) {
  if (sync.busy) return;
  sync.busy = true;
  if (!background) sync.result = '';
  sync.unreachable = false;
  renderCloudSyncPanel();
  renderDbCloud();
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
    renderDbSections();
    runQueuedAutoSync();
  }
}

/* ---------- Automatischer Abgleich ---------- */

/**
 * Automatischen Abgleich anstoßen (reason siehe decideAutoSync). Ohne Verbindung passiert nichts –
 * das Ereignis „online“ holt es nach.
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
  } else if (mode === 'full') {
    runAutoSync('full');
  }
}

function runAutoSync(mode) {
  if (!auto.enabled) return;
  if (sync.busy) {
    auto.queued = auto.queued === 'full' || mode === 'full' ? 'full' : 'push';
    return;
  }
  const ctx = getCloudContext();
  if (!isReady(ctx) || !isOnline()) return;
  if (mode === 'full') auto.lastAttemptAt = Date.now();
  runSyncTask(() => (mode === 'full' ? autoFullSync(ctx) : pushPending(ctx)), { background: true });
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
    `Dieses Gerät wurde bisher mit einem anderen Konto abgeglichen. Sollen die Daten dieses Geräts mit dem Konto ${ctx.user.email || ctx.user.uid} abgeglichen werden?${plan ? ` (${plan})` : ''} Bei gleichen Datensätzen gewinnt jeweils der neuere Stand. Ohne Abgleich bleibt alles, wie es ist.`,
    () => runSyncTask(() => {
      const now = getCloudContext();
      if (!isReady(now)) throw Object.assign(new Error('nicht bereit'), { userMessage: 'Cloud-Abgleich ist nicht mehr eingerichtet.' });
      return executeSync(now);
    }),
    { okLabel: 'Ja, abgleichen', cancelLabel: 'Nicht abgleichen', onCancel: () => renderCloudSyncPanel() }
  );
}

// Abgleich im Hintergrund (liest nur Änderungen seit dem Lesezeiger); erster Abgleich mit Daten auf beiden Seiten
// braucht die Bestätigung („Jetzt abgleichen“), ein Kontowechsel eine Rückfrage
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
  const prepared = await loadComparison(ctx, { full: false });
  const { cmp } = prepared;
  if (!lastSyncForContext(ctx) && cmp.upload.length && cmp.download.length) {
    sync.result = `Erster Abgleich dieses Geräts (${describeSyncPlan(cmp)}): bitte „Jetzt abgleichen“ antippen und bestätigen.`;
    sync.resultTone = 'warn';
    return;
  }
  await executeSync(ctx, prepared, { quiet: true });
}

// Nach dem Speichern: nur die ausstehenden Änderungen hochladen (ohne die Cloud zu lesen)
async function pushPending(ctx) {
  await waitForCloud();
  const state = await dbReadSyncState();
  const plan = planPendingUpload(state.journal);
  if (!plan.upload.length) {
    await dbMarkSynced(plan.markOnly);
    return;
  }
  const up = await uploadAll(plan, state, ctx.user.uid, ctx.localKey.key);
  // Abgelehnt (z. B. in der Cloud inzwischen neuer): voller Abgleich klärt es
  if (up.failed) {
    await executeSync(ctx, null, { quiet: true });
    return;
  }
  sync.result = describeSyncResult({ uploaded: up.uploaded, tooLarge: up.tooLarge });
  sync.resultTone = up.tooLarge ? 'warn' : 'ok';
  sync.compare = null;
}

async function setAutoSync(enabled) {
  auto.enabled = enabled;
  if (!enabled) {
    clearTimeout(auto.timer);
    auto.timer = null;
    auto.queued = null;
  }
  await dbSetMeta(AUTO_SYNC_META_KEY, enabled);
  renderCloudSyncPanel();
  if (enabled) requestAutoSync('enable');
}

/**
 * „Jetzt abgleichen“. Erster Abgleich dieses Geräts mit Daten auf beiden Seiten: vorher Rückfrage mit Vorschau.
 */
export function startCloudSync() {
  const ctx = getCloudContext();
  if (!isReady(ctx) || sync.busy) return;
  return runSyncTask(async () => {
    const prepared = await loadComparison(ctx);
    const { cmp } = prepared;
    if (switchedAccount(ctx)) {
      confirmAccountSwitch(ctx, cmp);
      return;
    }
    const first = !lastSyncForContext(ctx);
    if (first && cmp.upload.length && cmp.download.length) {
      openConfirm(
        'Erster Abgleich dieses Geräts',
        `Hier und in der Cloud liegen bereits Daten: ${describeSyncPlan(cmp)}. Bei gleichen Datensätzen gewinnt jeweils der neuere Stand; in der Cloud gelöschte Einträge kommen hier in den Papierkorb. Tipp: vorher ein JSON-Backup sichern.`,
        () => runSyncTask(() => {
          const now = getCloudContext();
          if (!isReady(now)) throw Object.assign(new Error('nicht bereit'), { userMessage: 'Cloud-Abgleich ist nicht mehr eingerichtet.' });
          return executeSync(now);
        }),
        { okLabel: 'Abgleichen' }
      );
      return;
    }
    await executeSync(ctx, prepared);
  });
}

/**
 * „Cloud-Daten löschen und neu hochladen“: alle Datensätze in der Cloud löschen (Schlüsselbund/Sync-Passwort bleiben),
 * die Abgleich-Markierungen und den Lesezeiger dieses Geräts zurücksetzen und danach alles von diesem Gerät hochladen.
 * Andere Geräte laden beim nächsten Abgleich nichts Neues: gleiche Stände gelten als gleich, nur dort noch vorhandene
 * (hier fehlende) Datensätze laden sie wieder hoch.
 */
export function startCloudReupload() {
  const ctx = getCloudContext();
  if (!isReady(ctx) || sync.busy) return;
  openConfirm(
    'Cloud-Daten löschen und neu hochladen?',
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
      showToast(`${removed} Cloud-Datensätze gelöscht – lade neu hoch …`);
      await executeSync(now);
    }),
    { okLabel: 'Löschen & hochladen' }
  );
}

export function bindCloudSyncEvents() {
  byId('syncBadge').addEventListener('click', () => {
    switchView('backup:cloud', { openSection: 'backupCloud' });
  });
  byId('btnCloudReupload').addEventListener('click', startCloudReupload);
  byId('btnCloudSync').addEventListener('click', startCloudSync);
  byId('btnCloudCompare').addEventListener('click', checkCloudState);
  byId('inputCloudAutoSync').addEventListener('change', (e) => setAutoSync(e.target.checked));
}

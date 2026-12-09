// Backup-Ansicht: JSON-Backup, Import, Stammdaten teilen, CSV, Direkt-Synchronisierung.
import { sanitizeAmmoList } from '../core/ammo.js';
import { mergeAuthorityLog } from '../core/authority.js';
import { dbDeleteMeta, dbGetMeta, dbPutSessions, dbSetMeta } from '../core/db.js';
import { buildBackupObject, buildCsv, describeImportPlan, extractBackupSessions, mergeMasterList, planImport } from '../core/backup.js';
import { formatDateTime } from '../core/format.js';
import { getBackupReminder, isMobileDevice } from '../core/storage.js';
import { getTodayIso } from '../core/model.js';
import { sanitizeScoringProfileList, sanitizeWeaponList } from '../core/masterdata.js';
import { hasShooter, sanitizeClubList, sanitizeShooter } from '../core/people.js';
import { sanitizeRangeList } from '../core/ranges.js';
import { getSessionSummary } from '../core/session.js';
import { buildShareObject, describeSharedImport, hasSharedChanges, isShareFile, planSharedImport } from '../core/share.js';
import { store } from '../store.js';
import { renderAboutCard } from './about.js';
import { renderAmmoPresetsUI } from './ammo.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { setSectionSummary } from './collapsible.js';
import { markBackupDone, renderStorageStatus, shareOrDownloadJson } from './storage.js';
import { renderAllEditorUI } from './editor.js';
import { renderMasterView } from './master.js';
import { renderProofView } from './proof.js';
import { triggerBlobDownload } from './export.js';
import { applyMasterDataChange } from './sessions.js';
import { renderTrashSection } from './trash.js';
import { renderCloudSection } from './cloud.js';

export function renderBackupView() {
  const totalShots = store.sessions.reduce((acc, s) => acc + getSessionSummary(s).totalShots, 0);
  byId('backupCountSessions').textContent = String(store.sessions.length);
  byId('backupCountShots').textContent = String(totalShots);
  byId('backupCountWeapons').textContent = String(store.customWeapons.length);
  byId('backupCountAmmo').textContent = String(store.customAmmo.length);
  byId('backupCountRanges').textContent = String(store.customRanges.length);
  byId('backupLastExport').textContent = store.lastBackupAt ? formatDateTime(store.lastBackupAt) : 'Noch keines';

  byId('toggleAfterSaveOffer').checked = store.afterSaveOffer;
  renderStorageStatus();
  renderAboutCard();

  const reminder = getBackupReminder(store.lastBackupAt, store.sessions);
  setSectionSummary('backupJson',
    reminder.due ? '⚠ Backup fällig' : (store.lastBackupAt ? `Zuletzt ${formatDateTime(store.lastBackupAt).slice(0, 10)}` : ''),
    reminder.due ? 'warn' : '');
  setSectionSummary('backupDb', `${store.sessions.length} Einträge`);
  setSectionSummary('backupCsv', '');
  setSectionSummary('backupReset', '');
  renderShareSelection();
  renderFileSyncStatus();
  renderTrashSection();
  renderCloudSection();
}

/* ---------- Stammdaten teilen ---------- */

const SHARE_COUNT_IDS = { ranges: 'shareCountRanges', ammo: 'shareCountAmmo', profiles: 'shareCountProfiles', clubs: 'shareCountClubs' };
const SHARE_STORE_KEYS = { ranges: 'customRanges', ammo: 'customAmmo', profiles: 'scoringProfiles', clubs: 'clubs' };

function getSelectedShareCategories() {
  return [...document.querySelectorAll('input[name="shareCategory"]:checked')].map(el => el.value);
}

function countSelectedShareRecords() {
  return getSelectedShareCategories().reduce((acc, id) => acc + (store[SHARE_STORE_KEYS[id]] || []).length, 0);
}

// Anzahl je Kategorie; Export nur mit mindestens einem Datensatz in der Auswahl
export function renderShareSelection() {
  Object.entries(SHARE_COUNT_IDS).forEach(([id, elId]) => {
    byId(elId).textContent = String((store[SHARE_STORE_KEYS[id]] || []).length);
  });
  const count = countSelectedShareRecords();
  byId('btnExportShared').disabled = count === 0;
  setSectionSummary('backupShare', count ? `${count} ${count === 1 ? 'Datensatz' : 'Datensätze'}` : '');
}

export async function exportSharedMasterData() {
  const categories = getSelectedShareCategories();
  if (!countSelectedShareRecords()) return showToast('Keine Stammdaten in der Auswahl.');
  const json = JSON.stringify(buildShareObject(store, categories, store.buildInfo), null, 2);
  const filename = `SchiessTagebuch_Stammdaten_${getTodayIso()}.json`;
  const result = await shareOrDownloadJson(json, filename, 'Schießtagebuch-Stammdaten');
  if (result === 'shared') showToast('Stammdaten geteilt');
  else if (result === 'downloaded') showToast(`Stammdaten gespeichert: ${filename}`);
}

function importSharedMasterData(parsed) {
  const plan = planSharedImport(store, parsed);
  if (!plan.length) return showToast('Die Datei enthält keine Stammdaten.');
  if (!hasSharedChanges(plan)) return showToast(`Stammdaten sind bereits aktuell (${describeSharedImport(plan)}).`);
  openConfirm(
    'Stammdaten importieren?',
    `${describeSharedImport(plan)}. Bereits vorhandene Datensätze (gleicher Name) werden auf den Stand der Datei gebracht. Trainings, Waffen und persönliche Daten bleiben unberührt.`,
    () => { applySharedImport(plan); }
  );
}

async function applySharedImport(plan) {
  try {
    for (const p of plan) {
      if (!p.added && !p.updated) continue;
      store[p.key] = p.list;
      await dbSetMeta(p.key, p.list);
    }
    await refreshAfterMasterImport();
    const added = plan.reduce((acc, p) => acc + p.added, 0);
    const updated = plan.reduce((acc, p) => acc + p.updated, 0);
    showToast(`Stammdaten: ${added} neu, ${updated} aktualisiert`);
  } catch (err) {
    console.error('Stammdaten-Import fehlgeschlagen:', err);
    showToast('Import fehlgeschlagen.');
  }
}

// Nach einem Import von Stammdaten: Einträge verknüpfen (Umbenennungen nachführen) und Ansichten neu zeichnen
async function refreshAfterMasterImport() {
  await applyMasterDataChange();
  renderAllEditorUI();
  if (store.activeView === 'master') renderMasterView();
  if (store.activeView === 'proof') renderProofView();
  renderAmmoPresetsUI();
}

export function buildBackupJsonString() {
  return JSON.stringify(buildBackupObject(store), null, 2);
}

export async function exportJsonBackup() {
  const jsonStr = buildBackupJsonString();
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const filename = `SchiessTagebuch_Backup_${getTodayIso()}.json`;
  triggerBlobDownload(blob, filename);
  await markBackupDone();
  showToast(`Backup gespeichert: ${filename}`);
}

/* ---------- Direkt-Sync: verknüpfte Backup-Datei (File System Access API) ---------- */
// Die Verknüpfung (FileSystemFileHandle) wird in IndexedDB gespeichert, damit sie einen
// Neustart übersteht. Nach dem Neustart verlangt der Browser meist eine erneute Freigabe
// per Klick („Zugriff erneut erlauben“) – ohne Klick darf die App nicht nachfragen.

// Am Handy/Tablet abgeschaltet: Android-Chrome verweigert dort schon die Dateiauswahl
// („Zugriff verweigert“, Nutzer-Rückmeldung) – Ersatz ist das Backup über das Teilen-Menü.
function isMobile() {
  return isMobileDevice(navigator.userAgent, navigator.userAgentData?.mobile);
}

export function isFileSyncSupported() {
  return typeof window.showSaveFilePicker === 'function' && !isMobile();
}

function renderFileSyncStatus() {
  const supported = isFileSyncSupported();
  const mobile = isMobile();
  byId('fsSyncUnsupported').classList.toggle('hidden', supported || mobile);
  byId('fsSyncMobileOff').classList.toggle('hidden', !mobile);
  byId('fsSyncIntro').classList.toggle('hidden', mobile);
  byId('fsSyncPanel').classList.toggle('hidden', !supported);

  const handle = store.backupFileHandle;
  const needsPermission = Boolean(handle) && store.backupFilePermission !== 'granted';
  const { at, error } = store.backupFileSync || {};

  const badge = byId('fsSyncBadge');
  badge.textContent = handle ? handle.name : 'Nicht verknüpft';
  badge.className = `text-right font-semibold break-all ${handle ? (needsPermission ? 'text-amber-300' : 'text-emerald-400') : 'text-slate-300'}`;
  byId('fsSyncLast').textContent = handle && at ? formatDateTime(at) : '–';
  const errEl = byId('fsSyncError');
  const errText = handle && needsPermission
    ? 'Der Browser hat den Zugriff nach dem Neustart zurückgesetzt – „Zugriff erneut erlauben“ tippen.'
    : (handle && error ? `Letzter Schreibversuch fehlgeschlagen: ${error}` : '');
  errEl.textContent = errText;
  errEl.classList.toggle('hidden', !errText);

  byId('btnResumeSyncFile').classList.toggle('hidden', !needsPermission);
  byId('btnSyncNowFile').classList.toggle('hidden', !handle || needsPermission);
  byId('btnUnlinkBackupFile').classList.toggle('hidden', !handle);

  let summary = ['Nicht verknüpft', ''];
  if (mobile) summary = ['Nur am PC', ''];
  else if (!supported) summary = ['Nicht verfügbar', ''];
  else if (needsPermission) summary = ['Zugriff nötig', 'warn'];
  else if (handle && error) summary = ['⚠ Fehler', 'warn'];
  else if (handle) summary = ['Verknüpft', 'ok'];
  setSectionSummary('backupSync', ...summary);
}

async function queryFilePermission(handle, request) {
  if (!handle || typeof handle.queryPermission !== 'function') return 'granted';
  try {
    let state = await handle.queryPermission({ mode: 'readwrite' });
    if (state === 'prompt' && request) state = await handle.requestPermission({ mode: 'readwrite' });
    return state;
  } catch {
    return 'prompt';
  }
}

function describeFileError(err) {
  const name = err && err.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Zugriff verweigert';
  if (name === 'NotFoundError') return 'Datei nicht gefunden (verschoben oder gelöscht?) – bitte neu verknüpfen';
  if (name === 'NoModificationAllowedError' || name === 'InvalidStateError') return 'Datei ist gesperrt oder nicht beschreibbar (z. B. Cloud-Ordner)';
  if (name === 'QuotaExceededError') return 'Kein Speicherplatz';
  return `${name || 'Fehler'}${err && err.message ? `: ${err.message}` : ''}`;
}

async function saveFileSyncState() {
  try {
    await dbSetMeta('backupFileSync', store.backupFileSync);
  } catch (err) {
    console.warn('Sync-Status nicht gespeichert:', err);
  }
}

// Absturzschutz: Manche Chrome-Versionen beenden die Seite beim Lesen einer gespeicherten
// Verknüpfung. Steht die Markierung beim nächsten Start noch, ist das passiert → Verknüpfung
// verwerfen (ohne sie zu lesen), statt bei jedem Start erneut abzustürzen.
const RESTORE_GUARD_KEY = 'schiesstagebuch_fsHandleRestorePending';

function setRestoreGuard(on) {
  try {
    if (on) localStorage.setItem(RESTORE_GUARD_KEY, '1');
    else localStorage.removeItem(RESTORE_GUARD_KEY);
  } catch { /* kein localStorage: ohne Schutz weiter */ }
}

function hasRestoreGuard() {
  try {
    return localStorage.getItem(RESTORE_GUARD_KEY) === '1';
  } catch {
    return false;
  }
}

// Beim Start: gespeicherte Verknüpfung laden (ohne nachzufragen).
export async function restoreLinkedBackupFile() {
  if (!isFileSyncSupported()) return;
  if (hasRestoreGuard()) {
    await dbDeleteMeta('backupFileHandle');
    await dbDeleteMeta('backupFileSync');
    setRestoreGuard(false);
    showToast('Direkt-Sync: Verknüpfung konnte nicht geladen werden – bitte Backup-Datei neu verknüpfen.');
    return;
  }
  setRestoreGuard(true);
  const handle = await dbGetMeta('backupFileHandle', null);
  setRestoreGuard(false);
  if (!handle || typeof handle.createWritable !== 'function') return;
  store.backupFileHandle = handle;
  store.backupFileSync = (await dbGetMeta('backupFileSync', null)) || { at: null, error: null };
  store.backupFilePermission = await queryFilePermission(handle, false);
}

export async function linkLocalBackupFile() {
  let handle;
  try {
    handle = await window.showSaveFilePicker({
      suggestedName: 'SchiessTagebuch_Datenbank.json',
      types: [{ description: 'JSON-Datenbank', accept: { 'application/json': ['.json'] } }]
    });
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    console.warn('Datei-Verknüpfung fehlgeschlagen:', err);
    showToast(`Datei konnte nicht verknüpft werden: ${describeFileError(err)}`);
    return;
  }
  store.backupFileHandle = handle;
  store.backupFilePermission = 'granted'; // Auswahl im Dialog gilt als Freigabe
  store.backupFileSync = { at: null, error: null };
  try {
    await dbSetMeta('backupFileHandle', handle);
  } catch (err) {
    // Verknüpfung gilt dann nur bis zum Schließen der App
    console.warn('Verknüpfung nicht dauerhaft gespeichert:', err);
  }
  await writeBackupToLinkedFile(false);
}

export async function resumeLinkedBackupFile() {
  if (!store.backupFileHandle) return;
  store.backupFilePermission = await queryFilePermission(store.backupFileHandle, true);
  if (store.backupFilePermission === 'granted') await writeBackupToLinkedFile(false);
  else {
    renderBackupView();
    showToast('Zugriff nicht erlaubt – Datei bleibt verknüpft, wird aber nicht beschrieben.');
  }
}

export async function unlinkBackupFile() {
  store.backupFileHandle = null;
  store.backupFilePermission = null;
  store.backupFileSync = null;
  await dbDeleteMeta('backupFileHandle');
  await dbDeleteMeta('backupFileSync');
  renderBackupView();
  showToast('Verknüpfung gelöst');
}

// Schreibt das Backup in die verknüpfte Datei. silent = automatisch nach Änderungen
// (kein Toast, keine Rückfrage nach Zugriff). Liefert true bei Erfolg.
export async function writeBackupToLinkedFile(silent = false) {
  const handle = store.backupFileHandle;
  if (!handle) return false;
  store.backupFilePermission = await queryFilePermission(handle, !silent);
  if (store.backupFilePermission !== 'granted') {
    renderBackupView();
    if (!silent) showToast('Kein Zugriff auf die Backup-Datei – „Zugriff erneut erlauben“ tippen.');
    return false;
  }
  try {
    const writable = await handle.createWritable();
    await writable.write(buildBackupJsonString());
    await writable.close();
    store.backupFileSync = { at: new Date().toISOString(), error: null };
    await saveFileSyncState();
    await markBackupDone(); // zeichnet die Backup-Ansicht neu
    if (!silent) showToast(`Synchronisiert: ${handle.name}`);
    return true;
  } catch (err) {
    console.warn('Direkt-Sync fehlgeschlagen:', err);
    store.backupFileSync = { at: store.backupFileSync?.at || null, error: describeFileError(err) };
    await saveFileSyncState();
    renderBackupView();
    if (!silent) showToast(`Schreiben fehlgeschlagen: ${describeFileError(err)}`);
    return false;
  }
}

export async function importJsonBackup(file) {
  if (!file) return;
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch (err) {
    console.error('Import fehlgeschlagen:', err);
    return showToast('Datei ist kein gültiges JSON-Backup.');
  }
  if (isShareFile(parsed)) return importSharedMasterData(parsed);
  const incomingSessions = extractBackupSessions(parsed);
  if (!incomingSessions) return showToast('Ungültiges Backup-Format.');

  const { toWrite, stats } = planImport(store.sessions, incomingSessions);
  const added = (list, incoming, sanitizeList) => mergeMasterList(list, incoming, sanitizeList).length - list.length;
  const newWeapons = added(store.customWeapons, parsed.customWeapons, sanitizeWeaponList);
  const newProfiles = added(store.scoringProfiles, parsed.scoringProfiles, sanitizeScoringProfileList);
  const newRanges = added(store.customRanges, parsed.customRanges, sanitizeRangeList);
  const newClubs = added(store.clubs, parsed.clubs, sanitizeClubList);
  const newShooter = !hasShooter(store.shooter) && hasShooter(sanitizeShooter(parsed.shooterProfile));
  const authorityPlan = mergeAuthorityLog(store.authorityLog, parsed.authorityLog);
  const newAuthority = authorityPlan.added + authorityPlan.updated;
  const newAmmo = added(store.customAmmo, parsed.customAmmo, sanitizeAmmoList);

  const extras = [
    newWeapons ? `${newWeapons} Waffen` : '', newAmmo ? `${newAmmo} Munitions-Datensätze` : '',
    newRanges ? `${newRanges} Schießstände` : '', newProfiles ? `${newProfiles} Wertungsmodi` : '',
    newClubs ? `${newClubs} Vereine` : '', newShooter ? 'Schützendaten' : '',
    newAuthority ? `${newAuthority} Behördenkontakte/Kontrollen` : ''
  ].filter(Boolean).join(', ');
  if (!toWrite.length && !newWeapons && !newAmmo && !newRanges && !newProfiles && !newClubs && !newShooter && !newAuthority) {
    return showToast(`Nichts Neues im Backup (${describeImportPlan(stats)}).`);
  }
  openConfirm(
    'Backup importieren?',
    `Einträge: ${describeImportPlan(stats)}.${extras ? ` Zusätzlich: ${extras}.` : ''} Vorhandene Einträge werden nur durch neuere Stände ersetzt, nichts wird gelöscht.`,
    () => { applyImport(parsed, toWrite, stats); }
  );
}

async function applyImport(parsed, toWrite, stats) {
  try {
    if (toWrite.length) await dbPutSessions(toWrite); // alles oder nichts

    if (Array.isArray(parsed.customWeapons)) {
      store.customWeapons = mergeMasterList(store.customWeapons, parsed.customWeapons, sanitizeWeaponList);
      await dbSetMeta('customWeapons', store.customWeapons);
    }
    if (Array.isArray(parsed.customRanges)) {
      store.customRanges = mergeMasterList(store.customRanges, parsed.customRanges, sanitizeRangeList);
      await dbSetMeta('customRanges', store.customRanges);
    }
    if (Array.isArray(parsed.clubs)) {
      store.clubs = mergeMasterList(store.clubs, parsed.clubs, sanitizeClubList);
      await dbSetMeta('clubs', store.clubs);
    }
    // Schützendaten nur übernehmen, wenn hier noch keine angelegt sind (nichts überschreiben)
    if (!hasShooter(store.shooter) && hasShooter(sanitizeShooter(parsed.shooterProfile))) {
      store.shooter = sanitizeShooter(parsed.shooterProfile);
      await dbSetMeta('shooterProfile', store.shooter);
    }
    if (Array.isArray(parsed.authorityLog)) {
      store.authorityLog = mergeAuthorityLog(store.authorityLog, parsed.authorityLog).list;
      await dbSetMeta('authorityLog', store.authorityLog);
    }
    if (Array.isArray(parsed.scoringProfiles)) {
      store.scoringProfiles = mergeMasterList(store.scoringProfiles, parsed.scoringProfiles, sanitizeScoringProfileList);
      await dbSetMeta('scoringProfiles', store.scoringProfiles);
    }

    let importedAmmoCount = 0;
    if (Array.isArray(parsed.customAmmo)) {
      const before = store.customAmmo.length;
      store.customAmmo = mergeMasterList(store.customAmmo, parsed.customAmmo, sanitizeAmmoList);
      importedAmmoCount = store.customAmmo.length - before;
      await dbSetMeta('customAmmo', store.customAmmo);
    }

    // Einträge (auch ältere ohne IDs) mit den zusammengeführten Stammdaten verknüpfen
    await refreshAfterMasterImport();
    showToast(`Import: ${stats.added} neu, ${stats.updated} aktualisiert${importedAmmoCount > 0 ? ` • ${importedAmmoCount} Munitions-Datensätze` : ''}`);
  } catch (err) {
    console.error('Import fehlgeschlagen:', err);
    showToast('Import fehlgeschlagen – es wurde nichts geändert.');
  }
}

export function exportCsv() {
  if (store.sessions.length === 0) {
    showToast('Keine Einträge für CSV-Export vorhanden.');
    return;
  }
  const blob = new Blob([buildCsv(store.sessions)], { type: 'text/csv;charset=utf-8' });
  const filename = `SchiessTagebuch_${getTodayIso()}.csv`;
  triggerBlobDownload(blob, filename);
  showToast(`CSV exportiert: ${filename}`);
}

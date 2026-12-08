// Daten-Ansicht: JSON-Backup, Import, CSV, Direkt-Synchronisierung.
import { createAmmoId, sanitizeAmmoList } from '../core/ammo.js';
import { mergeAuthorityLog } from '../core/authority.js';
import { dbPutSessions, dbSetMeta } from '../core/db.js';
import { buildBackupObject, buildCsv, describeImportPlan, extractBackupSessions, planImport } from '../core/backup.js';
import { formatDateTime } from '../core/format.js';
import { getTodayIso } from '../core/model.js';
import { sanitizeScoringProfileList, sanitizeWeaponList } from '../core/masterdata.js';
import { hasShooter, sanitizeClubList, sanitizeShooter } from '../core/people.js';
import { sanitizeRangeList } from '../core/ranges.js';
import { getSessionSummary } from '../core/session.js';
import { store } from '../store.js';
import { renderAmmoPresetsUI } from './ammo.js';
import { openConfirm, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { markBackupDone, renderStorageStatus } from './storage.js';
import { renderAllEditorUI } from './editor.js';
import { renderMasterView } from './master.js';
import { renderProofView } from './proof.js';
import { triggerBlobDownload } from './export.js';
import { refreshSessionsFromDb } from './sessions.js';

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

  const fsSupported = typeof window.showSaveFilePicker === 'function';
  byId('fsSyncCard').classList.toggle('hidden', !fsSupported);
  if (store.backupFileHandle) {
    byId('fsSyncBadge').textContent = `Verknüpft: ${store.backupFileHandle.name}`;
    byId('fsSyncBadge').className = 'text-[11px] font-semibold text-emerald-400';
    byId('btnSyncNowFile').classList.remove('hidden');
  }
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

export async function linkLocalBackupFile() {
  try {
    store.backupFileHandle = await window.showSaveFilePicker({
      suggestedName: 'SchiessTagebuch_Datenbank.json',
      types: [{ description: 'JSON-Datenbank', accept: { 'application/json': ['.json'] } }]
    });
    await writeBackupToLinkedFile(false);
    renderBackupView();
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    console.warn('Datei-Verknüpfung fehlgeschlagen:', err);
    showToast('Datei konnte nicht verknüpft werden.');
  }
}

export async function writeBackupToLinkedFile(silent = false) {
  if (!store.backupFileHandle) return false;
  try {
    const writable = await store.backupFileHandle.createWritable();
    await writable.write(buildBackupJsonString());
    await writable.close();
    await markBackupDone();
    if (!silent) showToast(`Synchronisiert: ${store.backupFileHandle.name}`);
    return true;
  } catch (err) {
    console.warn('Direkt-Sync fehlgeschlagen:', err);
    if (!silent) showToast('Schreiben in verknüpfte Datei fehlgeschlagen.');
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
  const incomingSessions = extractBackupSessions(parsed);
  if (!incomingSessions) return showToast('Ungültiges Backup-Format.');

  const { toWrite, stats } = planImport(store.sessions, incomingSessions);
  const newWeapons = sanitizeWeaponList([...store.customWeapons, ...(Array.isArray(parsed.customWeapons) ? parsed.customWeapons : [])]).length - store.customWeapons.length;
  const newProfiles = sanitizeScoringProfileList([...store.scoringProfiles, ...(Array.isArray(parsed.scoringProfiles) ? parsed.scoringProfiles : [])]).length - store.scoringProfiles.length;
  const newRanges = sanitizeRangeList([...store.customRanges, ...(Array.isArray(parsed.customRanges) ? parsed.customRanges : [])]).length - store.customRanges.length;
  const newClubs = sanitizeClubList([...store.clubs, ...(Array.isArray(parsed.clubs) ? parsed.clubs : [])]).length - store.clubs.length;
  const newShooter = !hasShooter(store.shooter) && hasShooter(sanitizeShooter(parsed.shooterProfile));
  const authorityPlan = mergeAuthorityLog(store.authorityLog, parsed.authorityLog);
  const newAuthority = authorityPlan.added + authorityPlan.updated;
  const ammoNames = new Set(store.customAmmo.map(a => a.name.toLowerCase()));
  const newAmmo = sanitizeAmmoList(parsed.customAmmo).filter(r => !ammoNames.has(r.name.toLowerCase())).length;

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
      store.customWeapons = sanitizeWeaponList([...store.customWeapons, ...parsed.customWeapons]);
      await dbSetMeta('customWeapons', store.customWeapons);
    }
    if (Array.isArray(parsed.customRanges)) {
      store.customRanges = sanitizeRangeList([...store.customRanges, ...parsed.customRanges]);
      await dbSetMeta('customRanges', store.customRanges);
    }
    if (Array.isArray(parsed.clubs)) {
      store.clubs = sanitizeClubList([...store.clubs, ...parsed.clubs]);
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
      store.scoringProfiles = sanitizeScoringProfileList([...store.scoringProfiles, ...parsed.scoringProfiles]);
      await dbSetMeta('scoringProfiles', store.scoringProfiles);
    }

    let importedAmmoCount = 0;
    if (Array.isArray(parsed.customAmmo)) {
      const existingNames = new Set(store.customAmmo.map(a => a.name.toLowerCase()));
      const existingIds = new Set(store.customAmmo.map(a => a.id));
      sanitizeAmmoList(parsed.customAmmo).forEach(rec => {
        if (existingNames.has(rec.name.toLowerCase())) return;
        if (existingIds.has(rec.id)) rec.id = createAmmoId();
        store.customAmmo.push(rec);
        existingNames.add(rec.name.toLowerCase());
        existingIds.add(rec.id);
        importedAmmoCount += 1;
      });
      await dbSetMeta('customAmmo', store.customAmmo);
    }

    await refreshSessionsFromDb();
    renderAllEditorUI();
    if (store.activeView === 'master') renderMasterView();
    if (store.activeView === 'proof') renderProofView();
    renderAmmoPresetsUI();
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

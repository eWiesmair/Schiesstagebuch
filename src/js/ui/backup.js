// Daten-Ansicht: JSON-Backup, Import, CSV, Direkt-Synchronisierung.
import { createAmmoId, sanitizeAmmoList } from '../core/ammo.js';
import { dbPutSession, dbSetMeta } from '../core/db.js';
import { buildBackupObject, buildCsv, extractBackupSessions, normalizeImportedSession } from '../core/backup.js';
import { formatDateTime } from '../core/format.js';
import { getTodayIso } from '../core/model.js';
import { getSessionSummary } from '../core/session.js';
import { store } from '../store.js';
import { renderAmmoPresetsUI } from './ammo.js';
import { showToast } from './dialogs.js';
import { renderWeaponPresetsUI } from './editor.js';
import { triggerBlobDownload } from './export.js';
import { refreshSessionsFromDb } from './sessions.js';

export function renderBackupView() {
  const totalShots = store.sessions.reduce((acc, s) => acc + getSessionSummary(s).totalShots, 0);
  document.getElementById('backupCountSessions').textContent = String(store.sessions.length);
  document.getElementById('backupCountShots').textContent = String(totalShots);
  document.getElementById('backupCountWeapons').textContent = String(store.customWeapons.length);
  document.getElementById('backupCountAmmo').textContent = String(store.customAmmo.length);
  document.getElementById('backupLastExport').textContent = store.lastBackupAt ? formatDateTime(store.lastBackupAt) : 'Noch keines';

  const fsSupported = typeof window.showSaveFilePicker === 'function';
  document.getElementById('fsSyncCard').classList.toggle('hidden', !fsSupported);
  if (store.backupFileHandle) {
    document.getElementById('fsSyncBadge').textContent = `Verknüpft: ${store.backupFileHandle.name}`;
    document.getElementById('fsSyncBadge').className = 'text-[11px] font-semibold text-emerald-400';
    document.getElementById('btnSyncNowFile').classList.remove('hidden');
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

  store.lastBackupAt = new Date().toISOString();
  await dbSetMeta('lastBackupAt', store.lastBackupAt);
  renderBackupView();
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
  if (!store.backupFileHandle) return;
  try {
    const writable = await store.backupFileHandle.createWritable();
    await writable.write(buildBackupJsonString());
    await writable.close();
    store.lastBackupAt = new Date().toISOString();
    await dbSetMeta('lastBackupAt', store.lastBackupAt);
    if (!silent) showToast(`Synchronisiert: ${store.backupFileHandle.name}`);
  } catch (err) {
    console.warn('Direkt-Sync fehlgeschlagen:', err);
    if (!silent) showToast('Schreiben in verknüpfte Datei fehlgeschlagen.');
  }
}

export async function importJsonBackup(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const incomingSessions = extractBackupSessions(parsed);
    if (!incomingSessions) {
      showToast('Ungültiges Backup-Format.');
      return;
    }

    let importedCount = 0;
    for (const raw of incomingSessions) {
      const payload = normalizeImportedSession(raw);
      if (!payload) continue;
      await dbPutSession(payload);
      importedCount += 1;
    }

    if (Array.isArray(parsed.customWeapons)) {
      const existingNames = new Set(store.customWeapons.map(w => w.name.toLowerCase()));
      parsed.customWeapons.forEach(w => {
        if (w && w.name && !existingNames.has(w.name.toLowerCase())) {
          store.customWeapons.push({ name: w.name, icon: w.icon || 'pistol' });
          existingNames.add(w.name.toLowerCase());
        }
      });
      await dbSetMeta('customWeapons', store.customWeapons);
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
    renderWeaponPresetsUI();
    renderAmmoPresetsUI();
    showToast(`${importedCount} Einträge erfolgreich importiert${importedAmmoCount > 0 ? ` • ${importedAmmoCount} Munitions-Datensätze` : ''}`);
  } catch (err) {
    console.error('Import fehlgeschlagen:', err);
    showToast('JSON-Import fehlgeschlagen.');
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

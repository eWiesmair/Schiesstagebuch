// Speicherschutz, Speicherort, Backup-Erinnerung, Backup teilen und "Nach dem Speichern".
import { dbSetMeta } from '../core/db.js';
import { getTodayIso } from '../core/model.js';
import { describeStorageLocation, detectBrowser, getBackupReminder } from '../core/storage.js';
import { store } from '../store.js';
import { buildBackupJsonString, renderBackupView } from './backup.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { openPngModal, triggerBlobDownload } from './export.js';
import { renderHomeView } from './home.js';

// Browser bitten, die Daten nicht von selbst zu löschen (Safari: 7-Tage-Regel, Android: Speicherknappheit).
export async function requestPersistentStorage() {
  try {
    if (!navigator.storage || !navigator.storage.persisted) { store.storagePersisted = null; return; }
    let persisted = await navigator.storage.persisted();
    if (!persisted && navigator.storage.persist) persisted = await navigator.storage.persist();
    store.storagePersisted = persisted;
  } catch {
    store.storagePersisted = null;
  }
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes)) return '–';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

export async function renderStorageStatus() {
  const loc = describeStorageLocation(window.location);
  byId('storageLocation').textContent = `${loc.label} • ${detectBrowser(navigator.userAgent)}`;
  byId('storageLocationDetail').textContent = loc.detail;

  const el = byId('storagePersisted');
  const hint = byId('storagePersistHint');
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (store.storagePersisted === true) {
    el.textContent = 'Ja';
    el.className = 'font-semibold text-emerald-400';
    hint.classList.add('hidden');
  } else {
    el.textContent = store.storagePersisted === false ? 'Nein' : 'Unbekannt';
    el.className = 'font-semibold text-amber-300';
    hint.textContent = isIos
      ? 'iPhone/iPad: Seite über „Teilen → Zum Home-Bildschirm“ als App installieren – sonst löscht Safari die Daten nach ca. 7 Tagen ohne Nutzung. Regelmäßig Backups sichern.'
      : 'Der Browser kann die Daten bei Speicherknappheit löschen. Seite als App installieren (Menü → „App installieren“/„Zum Startbildschirm“) und regelmäßig Backups sichern.';
    hint.classList.remove('hidden');
  }

  try {
    if (navigator.storage && navigator.storage.estimate) {
      const { usage } = await navigator.storage.estimate();
      byId('storageUsage').textContent = formatBytes(usage);
    }
  } catch {}
}

export function renderBackupReminder() {
  const box = byId('backupReminder');
  const reminder = getBackupReminder(store.lastBackupAt, store.sessions);
  const show = reminder.due && !store.reminderDismissed;
  box.classList.toggle('hidden', !show);
  if (show) byId('backupReminderText').textContent = `⚠ ${reminder.reason}`;
}

export async function markBackupDone() {
  store.lastBackupAt = new Date().toISOString();
  await dbSetMeta('lastBackupAt', store.lastBackupAt);
  renderBackupView();
  renderBackupReminder();
  if (store.activeView === 'home') renderHomeView(); // Kachel „Backup fällig“ aktualisieren
}

// JSON-Datei über das Teilen-Menü (Handy: iCloud Drive, Google Drive, Mail, Messenger …), sonst als Download.
// Liefert 'shared', 'downloaded' oder 'aborted' (Teilen abgebrochen).
export async function shareOrDownloadJson(json, filename, title) {
  const file = new File([json], filename, { type: 'application/json' });
  const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (isTouch && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'aborted';
      // Teilen fehlgeschlagen -> Download
    }
  }
  triggerBlobDownload(new Blob([json], { type: 'application/json' }), filename);
  return 'downloaded';
}

// Backup über das Teilen-Menü, sonst als Download.
export async function shareOrDownloadBackup() {
  const filename = `SchiessTagebuch_Backup_${getTodayIso()}.json`;
  const result = await shareOrDownloadJson(buildBackupJsonString(), filename, 'Schießtagebuch-Backup');
  if (result === 'aborted') return;
  await markBackupDone();
  showToast(result === 'shared' ? 'Backup geteilt' : `Backup gespeichert: ${filename}`);
}

export async function setAfterSaveOffer(enabled) {
  store.afterSaveOffer = Boolean(enabled);
  await dbSetMeta('afterSaveOffer', store.afterSaveOffer);
}

// fileSync: 'written' | 'failed' | null (keine Backup-Datei verknüpft)
export function openAfterSaveSheet(fileSync) {
  if (!store.afterSaveOffer) return false;
  byId('afterSaveText').textContent = {
    written: 'In die verknüpfte Backup-Datei geschrieben. PNG erstellen?',
    failed: 'Backup-Datei konnte nicht beschrieben werden (Details: Backup → Direkt-Sync). Jetzt Backup sichern und PNG erstellen?'
  }[fileSync] || 'Jetzt noch Backup sichern und PNG erstellen?';
  byId('afterSaveModal').classList.remove('hidden');
  return true;
}

export function closeAfterSaveSheet() {
  byId('afterSaveModal').classList.add('hidden');
}

export function bindStorageEvents() {
  byId('btnReminderBackup').addEventListener('click', shareOrDownloadBackup);
  byId('btnReminderLater').addEventListener('click', () => {
    store.reminderDismissed = true; // bis zum nächsten Start
    renderBackupReminder();
  });
  byId('toggleAfterSaveOffer').addEventListener('change', (e) => setAfterSaveOffer(e.target.checked));
  byId('btnAfterSaveBackup').addEventListener('click', shareOrDownloadBackup);
  byId('btnAfterSavePng').addEventListener('click', () => {
    closeAfterSaveSheet();
    openPngModal();
  });
  byId('btnAfterSaveClose').addEventListener('click', closeAfterSaveSheet);
  byId('afterSaveModal').addEventListener('click', (e) => {
    if (e.target.id === 'afterSaveModal') closeAfterSaveSheet();
  });
}

// Speicherschutz, Speicherort, Backup-Erinnerung, Backup teilen und "Nach dem Speichern".
import { dbSetMeta } from '../core/db.js';
import { isCompetition } from '../core/competition.js';
import { getTodayIso } from '../core/model.js';
import { describeStorageLocation, detectBrowser, getBackupReminder } from '../core/storage.js';
import { store } from '../store.js';
import { buildBackupJsonString, renderBackupView } from './backup.js';
import { showToast } from './dialogs.js';
import { exportCompetitionReport, sharePng, triggerBlobDownload } from './export.js';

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
  document.getElementById('storageLocation').textContent = `${loc.label} • ${detectBrowser(navigator.userAgent)}`;
  document.getElementById('storageLocationDetail').textContent = loc.detail;

  const el = document.getElementById('storagePersisted');
  const hint = document.getElementById('storagePersistHint');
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
      document.getElementById('storageUsage').textContent = formatBytes(usage);
    }
  } catch {}
}

export function renderBackupReminder() {
  const box = document.getElementById('backupReminder');
  const reminder = getBackupReminder(store.lastBackupAt, store.sessions);
  const show = reminder.due && !store.reminderDismissed;
  box.classList.toggle('hidden', !show);
  if (show) document.getElementById('backupReminderText').textContent = `⚠ ${reminder.reason}`;
}

export async function markBackupDone() {
  store.lastBackupAt = new Date().toISOString();
  await dbSetMeta('lastBackupAt', store.lastBackupAt);
  renderBackupView();
  renderBackupReminder();
}

// Backup über das Teilen-Menü (Handy: iCloud Drive, Google Drive, Mail …), sonst als Download.
export async function shareOrDownloadBackup() {
  const filename = `SchiessTagebuch_Backup_${getTodayIso()}.json`;
  const json = buildBackupJsonString();
  const file = new File([json], filename, { type: 'application/json' });
  const isTouch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (isTouch && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Schießtagebuch-Backup' });
      await markBackupDone();
      showToast('Backup geteilt');
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      // Teilen fehlgeschlagen -> Download
    }
  }
  triggerBlobDownload(new Blob([json], { type: 'application/json' }), filename);
  await markBackupDone();
  showToast(`Backup gespeichert: ${filename}`);
}

export async function setAfterSaveOffer(enabled) {
  store.afterSaveOffer = Boolean(enabled);
  await dbSetMeta('afterSaveOffer', store.afterSaveOffer);
}

export function openAfterSaveSheet(linkedFileWritten) {
  if (!store.afterSaveOffer) return false;
  const comp = isCompetition(store.state);
  document.getElementById('afterSaveText').textContent = linkedFileWritten
    ? 'In die verknüpfte Backup-Datei geschrieben. Grafik teilen?'
    : 'Jetzt noch ein Backup sichern und die Grafik teilen?';
  document.getElementById('btnAfterSaveReport').classList.toggle('hidden', !comp);
  document.getElementById('afterSaveModal').classList.remove('hidden');
  return true;
}

export function closeAfterSaveSheet() {
  document.getElementById('afterSaveModal').classList.add('hidden');
}

export function bindStorageEvents() {
  document.getElementById('btnReminderBackup').addEventListener('click', shareOrDownloadBackup);
  document.getElementById('btnReminderLater').addEventListener('click', () => {
    store.reminderDismissed = true; // bis zum nächsten Start
    renderBackupReminder();
  });
  document.getElementById('toggleAfterSaveOffer').addEventListener('change', (e) => setAfterSaveOffer(e.target.checked));
  document.getElementById('btnAfterSaveBackup').addEventListener('click', shareOrDownloadBackup);
  document.getElementById('btnAfterSaveShare').addEventListener('click', sharePng);
  document.getElementById('btnAfterSaveReport').addEventListener('click', () => exportCompetitionReport());
  document.getElementById('btnAfterSaveClose').addEventListener('click', closeAfterSaveSheet);
  document.getElementById('afterSaveModal').addEventListener('click', (e) => {
    if (e.target.id === 'afterSaveModal') closeAfterSaveSheet();
  });
}

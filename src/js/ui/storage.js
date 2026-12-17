// Speicherschutz, Speicherort, Backup-Erinnerung, Backup teilen und Funktionen (MantisX).
import { dbGetJournal, dbGetMeta, dbSetMeta, onJournalChange } from '../core/db.js';
import { sanitizeRecordOptions } from '../core/record.js';
import { countChangesSince, describeStorageLocation, detectBrowser } from '../core/storage.js';
import { store } from '../store.js';
import { renderBackupView } from './backup.js';
import { renderDisciplineUI } from './discipline.js';
import { renderLaserImport, renderMantisImport } from './mantisImport.js';
import { setSectionSummary } from './collapsible.js';
import { byId } from './dom.js';
import { triggerBlobDownload } from './export.js';
import { renderHomeView } from './home.js';
import { renderBallisticsUI } from './master/optics.js';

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
  const persisted = store.storagePersisted;
  setSectionSummary('backupDbStorage', persisted === true ? 'Geschützt' : persisted === false ? 'Nicht geschützt' : 'Unbekannt', persisted === true ? 'ok' : 'warn');
  if (persisted === true) {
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

// Abzeichen „Backup fällig“ (Startseite) und Zusammenfassung in den Einstellungen aktualisieren
function renderBackupReminderViews() {
  if (store.activeView === 'home') renderHomeView();
  if (store.activeView === 'backup') renderBackupView();
}

export async function markBackupDone() {
  store.lastBackupAt = new Date().toISOString();
  await dbSetMeta('lastBackupAt', store.lastBackupAt);
  store.changedSinceBackup = 0;
  renderBackupView();
  if (store.activeView === 'home') renderHomeView();
}

// Backup-Erinnerung: Schalter (je Gerät) laden und Änderungen seit dem letzten Backup laut Änderungsprotokoll mitzählen
export async function initBackupReminder() {
  store.backupReminderEnabled = (await dbGetMeta('backupReminderEnabled', true)) !== false;
  store.changedSinceBackup = countChangesSince(await dbGetJournal(), store.lastBackupAt);
  onJournalChange((journal) => {
    const count = countChangesSince(journal, store.lastBackupAt);
    if (count === store.changedSinceBackup) return;
    store.changedSinceBackup = count;
    renderBackupReminderViews();
  });
}

export async function setBackupReminderEnabled(enabled) {
  store.backupReminderEnabled = Boolean(enabled);
  await dbSetMeta('backupReminderEnabled', store.backupReminderEnabled);
  renderBackupReminderViews();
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

// Über den Cloud-Abgleich geteilte Einstellungen (journal.js: SYNC_SETTINGS) laden – beim Start und nach dem Einspielen
export async function loadSettingsFromDb() {
  store.mantisEnabled = (await dbGetMeta('mantisEnabled', false)) === true;
  store.laserEnabled = (await dbGetMeta('laserEnabled', false)) === true;
  store.ballisticsEnabled = (await dbGetMeta('ballisticsEnabled', false)) === true;
  store.recordOptions = sanitizeRecordOptions(await dbGetMeta('recordOptions', null));
}

// Einstellungen → Funktionen: MantisX (wird über den Cloud-Abgleich geteilt)
export async function setMantisEnabled(enabled) {
  store.mantisEnabled = Boolean(enabled);
  await dbSetMeta('mantisEnabled', store.mantisEnabled);
  renderDisciplineUI();
  renderMantisImport();
}

// Einstellungen → Funktionen: Laser Academy (wird über den Cloud-Abgleich geteilt)
export async function setLaserEnabled(enabled) {
  store.laserEnabled = Boolean(enabled);
  await dbSetMeta('laserEnabled', store.laserEnabled);
  renderLaserImport();
}

// Einstellungen → Funktionen: Ballistik (wird über den Cloud-Abgleich geteilt)
export async function setBallisticsEnabled(enabled) {
  store.ballisticsEnabled = Boolean(enabled);
  await dbSetMeta('ballisticsEnabled', store.ballisticsEnabled);
  renderBallisticsUI();
}

export function bindStorageEvents() {
  byId('toggleMantis').addEventListener('change', (e) => setMantisEnabled(e.target.checked));
  byId('toggleLaser').addEventListener('change', (e) => setLaserEnabled(e.target.checked));
  byId('toggleBallistics').addEventListener('change', (e) => setBallisticsEnabled(e.target.checked));
  byId('toggleBackupReminder').addEventListener('change', (e) => setBackupReminderEnabled(e.target.checked));
}

// Speicherschutz, Speicherort, Backup-Erinnerung, Backup teilen und Funktionen (MantisX).
import { dbGetJournal, dbGetMeta, onJournalChange } from '../core/db.js';
import { countChangesSince, describeStorageLocation, detectBrowser } from '../core/storage.js';
import { store } from '../store.js';
import { renderDisciplineUI } from './discipline.js';
import { renderLaserImport, renderMantisImport } from './mantisImport.js';
import { refreshAppointmentsIfStale, renderAppointmentSettings } from './appointments.js';
import { setSectionSummary } from './collapsible.js';
import { byId } from './dom.js';
import { renderHeaderHints } from './headerHints.js';
import { refreshView } from './router.js';
import { renderBallisticsUI } from './master.js';
import { persist } from './persist.js';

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
  for (const section of ['backupDbStorage', 'backupDevice']) { // Karte „Speicher“ und Zeile „Dieses Gerät“
    setSectionSummary(section, persisted === true ? 'Geschützt' : persisted === false ? 'Nicht geschützt' : 'Unbekannt', persisted === true ? 'ok' : 'warn');
  }
  if (persisted === true) {
    el.textContent = 'Ja';
    el.className = 'font-semibold text-emerald-400';
    hint.classList.add('hidden');
  } else {
    el.textContent = store.storagePersisted === false ? 'Nein' : 'Unbekannt';
    el.className = 'font-semibold text-amber-300';
    hint.textContent = isIos
      ? 'Installiere die App über „Teilen“ → „Zum Home-Bildschirm“. Andernfalls kann Safari die Daten nach etwa 7 Tagen ohne Nutzung löschen. Erstelle regelmäßig Backups.'
      : 'Der Browser kann die Daten bei Speicherknappheit löschen. Installiere die App über das Browser-Menü („App installieren“ oder „Zum Startbildschirm“) und erstelle regelmäßig Backups.';
    hint.classList.remove('hidden');
  }

  try {
    if (navigator.storage && navigator.storage.estimate) {
      const { usage } = await navigator.storage.estimate();
      byId('storageUsage').textContent = formatBytes(usage);
    }
  } catch {}
}

// Abzeichen „Backup fällig“ (Startseite), Symbol im App-Kopf und Zusammenfassung in den Einstellungen aktualisieren
function renderBackupReminderViews() {
  refreshView('home', 'backup');
  renderHeaderHints();
}

export async function markBackupDone(savedAt = new Date().toISOString()) {
  store.lastBackupAt = savedAt;
  await persist('lastBackupAt', store.lastBackupAt);
  store.changedSinceBackup = countChangesSince(await dbGetJournal(), savedAt);
  renderBackupReminderViews();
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

async function setBackupReminderEnabled(enabled) {
  store.backupReminderEnabled = Boolean(enabled);
  await persist('backupReminderEnabled', store.backupReminderEnabled);
  renderBackupReminderViews();
}

// Einstellungen → Funktionen: Schalter der geteilten Einstellungen und was danach neu gezeichnet wird
const FEATURE_TOGGLES = [
  { key: 'mantisEnabled', toggleId: 'toggleMantis', after: () => { renderDisciplineUI(); renderMantisImport(); } },
  { key: 'laserEnabled', toggleId: 'toggleLaser', after: () => renderLaserImport() },
  { key: 'ballisticsEnabled', toggleId: 'toggleBallistics', after: () => renderBallisticsUI() },
  { key: 'appointmentsEnabled', toggleId: 'toggleAppointments', after: () => { renderAppointmentSettings(); refreshAppointmentsIfStale(); } }
];

/** Schalter der Funktionen auf den Stand der Einstellungen */
export function renderFeatureToggles() {
  FEATURE_TOGGLES.forEach(({ key, toggleId }) => { byId(toggleId).checked = store[key]; });
}

async function setFeatureEnabled({ key, after }, enabled) {
  store[key] = Boolean(enabled);
  await persist(key, store[key]);
  after();
}

/** Funktion von anderer Stelle einschalten (z. B. Ballistik aus dem Optik-Link) */
export const enableFeature = (key) => setFeatureEnabled(FEATURE_TOGGLES.find(t => t.key === key), true);

export function bindStorageEvents() {
  FEATURE_TOGGLES.forEach(toggle => {
    byId(toggle.toggleId).addEventListener('change', (e) => setFeatureEnabled(toggle, e.target.checked));
  });
  byId('toggleBackupReminder').addEventListener('change', (e) => setBackupReminderEnabled(e.target.checked));
}

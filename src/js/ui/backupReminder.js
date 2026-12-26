// Backup-Erinnerung für Startseite und Einstellungen: Schalter, Cloud-Status und Zahl der Änderungen seit dem letzten Backup.
import { getBackupReminder } from '../core/storage.js';
import { store } from '../store.js';

/** always: auch bei ausgeschaltetem Erinnern rechnen (Zustand auf der Seite „Daten & Sicherung“) */
export function currentBackupReminder({ always = false } = {}) {
  const { token, backup, backupKey, backupFailedAt } = store.githubStore;
  return getBackupReminder(store.lastBackupAt, store.sessions, new Date(), {
    enabled: (always || store.backupReminderEnabled) && !store.demoActive, // Demo-Daten braucht niemand zu sichern
    cloud: store.cloudActive,
    github: Boolean(token && backup && (store.cloudActive || backupKey)), // sichert von selbst
    failedAt: backupFailedAt,
    changes: store.changedSinceBackup
  });
}

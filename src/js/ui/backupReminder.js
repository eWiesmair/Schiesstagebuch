// Backup-Erinnerung für Startseite und Einstellungen: Schalter, Cloud-Status und Zahl der Änderungen seit dem letzten Backup.
import { getBackupReminder } from '../core/storage.js';
import { store } from '../store.js';

export function currentBackupReminder() {
  return getBackupReminder(store.lastBackupAt, store.sessions, new Date(), {
    enabled: store.backupReminderEnabled && !store.demoActive, // Demo-Daten braucht niemand zu sichern
    cloud: store.cloudActive,
    changes: store.changedSinceBackup
  });
}

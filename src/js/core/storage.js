// Speicherort, Browser und Backup-Erinnerung (reine Funktionen, ohne DOM).

export const BACKUP_REMINDER_DAYS = 14;
export const BACKUP_REMINDER_ENTRIES = 5;

// Wo liegt die aktuelle Datenbank? Jede Adresse (und jeder Browser) hat eine eigene.
export function describeStorageLocation(loc) {
  const protocol = String(loc && loc.protocol || '');
  const host = String(loc && loc.hostname || '');
  if (protocol === 'file:') {
    return {
      kind: 'file',
      label: 'Lokale Datei',
      detail: 'Datenbank gehört zu dieser lokalen Datei in diesem Browser – getrennt von der GitHub-Seite.'
    };
  }
  if (/\.github\.io$/i.test(host)) {
    return {
      kind: 'github',
      label: 'GitHub-Seite',
      detail: `Datenbank gehört zu ${host} in diesem Browser – getrennt von der lokalen Datei.`
    };
  }
  return {
    kind: 'web',
    label: host || 'Webseite',
    detail: `Datenbank gehört zu ${host || 'dieser Adresse'} in diesem Browser.`
  };
}

export function detectBrowser(userAgent) {
  const ua = String(userAgent || '');
  if (/SamsungBrowser/i.test(ua)) return 'Samsung Internet';
  if (/Edg\//.test(ua)) return 'Edge';
  if (/Firefox|FxiOS/.test(ua)) return 'Firefox';
  if (/CriOS/.test(ua)) return 'Chrome (iOS)';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua) && /Version\//.test(ua)) return 'Safari';
  return 'Browser';
}

// Handy/Tablet? (Direkt-Sync ist dort abgeschaltet: der Browser verweigert den Dateizugriff)
export function isMobileDevice(userAgent, uaDataMobile = false) {
  if (uaDataMobile === true) return true;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(String(userAgent || ''));
}

/**
 * Soll an ein Backup erinnert werden?
 * Fällig, wenn es Einträge gibt und (noch nie gesichert) oder (älter als 14 Tage)
 * oder (mindestens 5 Einträge seit dem letzten Backup geändert).
 */
export function getBackupReminder(lastBackupAt, sessions, now = new Date()) {
  const list = Array.isArray(sessions) ? sessions : [];
  const last = lastBackupAt ? Date.parse(lastBackupAt) : NaN;
  const hasBackup = Number.isFinite(last);
  const unsaved = hasBackup
    ? list.filter(s => Date.parse(s.updatedAt || s.createdAt || 0) > last).length
    : list.length;
  const daysSince = hasBackup ? Math.floor((now.getTime() - last) / 86400000) : null;

  let due = false;
  let reason = '';
  if (list.length > 0) {
    if (!hasBackup) {
      due = true;
      reason = `Noch kein Backup – ${list.length} ${list.length === 1 ? 'Eintrag ist' : 'Einträge sind'} nur in diesem Browser gespeichert.`;
    } else if (unsaved > 0 && daysSince >= BACKUP_REMINDER_DAYS) {
      due = true;
      reason = `Letztes Backup vor ${daysSince} Tagen – ${unsaved} ${unsaved === 1 ? 'Eintrag' : 'Einträge'} seitdem nicht gesichert.`;
    } else if (unsaved >= BACKUP_REMINDER_ENTRIES) {
      due = true;
      reason = `${unsaved} Einträge seit dem letzten Backup nicht gesichert.`;
    }
  }
  return { due, reason, unsaved, daysSince };
}

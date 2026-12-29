// Speicherort, Browser und Backup-Erinnerung (reine Funktionen, ohne DOM).
import { plural } from './format.js';

const BACKUP_REMINDER_DAYS = 14;        // ohne Cloud-Abgleich
const BACKUP_REMINDER_DAYS_CLOUD = 30;  // mit Cloud-Abgleich (Cloud ist eine Kopie, aber kein unabhängiges Backup)
const BACKUP_FAILED_DAYS = 3;             // GitHub-Ablage: so lange klappt das Backup von selbst schon nicht
const BACKUP_REMINDER_ENTRIES = 5;       // ohne Cloud-Abgleich: so viele Änderungen lösen die Erinnerung sofort aus

// Wo liegt die aktuelle Datenbank? Jede Adresse (und jeder Browser) hat eine eigene.
export function describeStorageLocation(loc) {
  const protocol = String(loc && loc.protocol || '');
  const host = String(loc && loc.hostname || '');
  if (protocol === 'file:') {
    return {
      kind: 'file',
      label: 'Lokale Datei',
      detail: 'Die Datenbank gehört zu dieser lokalen Datei in diesem Browser und ist von der Webseite getrennt.'
    };
  }
  if (/\.github\.io$/i.test(host)) {
    return {
      kind: 'github',
      label: 'GitHub-Seite',
      detail: `Die Datenbank gehört zu ${host} in diesem Browser und ist von der lokalen Datei getrennt.`
    };
  }
  return {
    kind: 'web',
    label: host || 'Webseite',
    detail: `Die Datenbank gehört zu ${host || 'dieser Adresse'} in diesem Browser.`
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

const time = (v) => { const t = Date.parse(v || ''); return Number.isFinite(t) ? t : 0; };

/**
 * Datensätze, die seit dem letzten Backup neu oder geändert (auch gelöscht) wurden – über alle Daten laut
 * Änderungsprotokoll: Einträge, Stammdaten (Waffen, Munition, Schießstände …), Schützendaten, Behördenkontakte,
 * MantisX-Löschliste. Einstellungen (Art „setting“) zählen nicht. Ohne Backup: alle vorhandenen Datensätze.
 */
export function countChangesSince(journal, lastBackupAt) {
  const entries = (journal && typeof journal === 'object' && journal.entries) || {};
  const last = time(lastBackupAt);
  let count = 0;
  Object.entries(entries).forEach(([key, e]) => {
    if (!e || key.startsWith('setting:')) return;
    if (last ? time(e.d || e.u) > last : !e.d) count += 1;
  });
  return count;
}


/**
 * Soll an ein Backup erinnert werden?
 * Optionen: enabled (Schalter in den Einstellungen; aus = nie), cloud (Cloud-Abgleich eingerichtet: nur selten erinnern,
 * die Cloud ist eine Kopie, aber kein unabhängiges Backup), changes (countChangesSince; ohne Angabe zählen nur Einträge).
 * github: sichert von selbst in die GitHub-Ablage – dann nur fällig, wenn das seit Tagen nicht klappt (failedAt: erster Fehlschlag).
 * Fällig, wenn es Daten gibt (ohne Backup: Einträge) und (noch nie gesichert) oder (Änderungen seit dem letzten Backup und
 *   ohne Cloud: ≥ 14 Tage her oder ≥ 5 Änderungen · mit Cloud: ≥ 30 Tage her).
 */
export function getBackupReminder(lastBackupAt, sessions, now = new Date(), { enabled = true, cloud = false, changes = null, github = false, failedAt = '' } = {}) {
  const list = Array.isArray(sessions) ? sessions : [];
  const last = lastBackupAt ? Date.parse(lastBackupAt) : NaN;
  const hasBackup = Number.isFinite(last);
  const counted = Number.isInteger(changes) && changes >= 0;
  const unsaved = counted
    ? changes
    : (hasBackup ? list.filter(s => Date.parse(s.updatedAt || s.createdAt || 0) > last).length : list.length);
  const daysSince = hasBackup ? Math.floor((now.getTime() - last) / 86400000) : null;
  // Ohne Backup zählen nur Einträge (Vorlagen wie Standard-Wertungsmodi und -Scheiben sind keine eigenen Daten);
  // nach einem Backup auch Stammdaten-Änderungen
  const hasData = list.length > 0 || (hasBackup && counted && changes > 0);

  let due = false;
  let reason = '';
  if (github) {
    const failedDays = failedAt ? Math.floor((now.getTime() - Date.parse(failedAt)) / 86400000) : 0;
    due = enabled && hasData && failedDays >= BACKUP_FAILED_DAYS;
    if (due) reason = `Das GitHub-Backup schlägt seit ${failedDays} Tagen fehl.`;
  } else if (enabled && hasData) {
    if (!hasBackup) {
      due = true;
      reason = `Kein Backup vorhanden: ${plural(list.length, 'Eintrag ist', 'Einträge sind')} nur in diesem Browser gespeichert.`;
    } else if (cloud) {
      if (unsaved > 0 && daysSince >= BACKUP_REMINDER_DAYS_CLOUD) {
        due = true;
        reason = `Letztes Backup vor ${daysSince} Tagen, seitdem ${plural(unsaved, 'Änderung', 'Änderungen')}. Die Cloud ersetzt kein Backup.`;
      }
    } else if (unsaved > 0 && daysSince >= BACKUP_REMINDER_DAYS) {
      due = true;
      reason = `Letztes Backup vor ${daysSince} Tagen, seitdem ${plural(unsaved, 'ungesicherte Änderung', 'ungesicherte Änderungen')}.`;
    } else if (unsaved >= BACKUP_REMINDER_ENTRIES) {
      due = true;
      reason = `${unsaved} Änderungen seit dem letzten Backup sind nicht gesichert.`;
    }
  }
  return { due, reason, unsaved, daysSince, github };
}

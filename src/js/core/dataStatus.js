// Zustand der Sicherung in Worten: Karte oben auf „Daten & Sicherung“ und Pille in der Einstellungen-Übersicht (reine Funktion).
import { formatWhen, plural } from './format.js';

/**
 * - reminder: getBackupReminder(…) mit enabled: true – die Karte sagt auch dann, was Sache ist, wenn das Erinnern aus ist
 * - github: 'off' | 'locked' (eingeschaltet, aber Passwort bzw. Cloud fehlt noch) | 'ready' (sichert von selbst)
 * - problem: dauerhafter Fehler der Verbindung zu GitHub (Text) oder ''
 * Liefert { tone: 'ok'|'warn'|'', title, text, pill, fix: { label, page }|null } – fix ersetzt „Jetzt sichern“.
 */
export function describeDataStatus({ reminder, lastBackupAt = '', entries = 0, github = 'off', problem = '', cloud = false, demo = false, now = new Date() }) {
  if (demo) {
    return {
      tone: '', title: 'Demo-Daten geladen', text: 'Sie brauchen kein Backup. Der Cloud-Abgleich ist gesperrt, bis du sie entfernst.',
      pill: 'Demo-Daten', fix: { label: 'Zu den Demo-Daten', page: 'template' }
    };
  }
  if (github !== 'off' && (problem || (github === 'ready' && reminder.due))) {
    // ohne dauerhaften Fehler hilft ein neuer Versuch: „Jetzt sichern“ bleibt
    return { tone: 'warn', title: 'Backup klappt nicht', text: problem || reminder.reason, pill: 'Bitte prüfen', fix: problem ? { label: 'Beheben', page: 'conn-github' } : null };
  }
  if (github === 'locked') {
    return {
      tone: 'warn', title: 'Backup noch nicht fertig', text: 'GitHub ist verbunden, für das Backup fehlt noch das Passwort.',
      pill: 'Bitte prüfen', fix: { label: 'Fertig einrichten', page: 'github' }
    };
  }
  if (!lastBackupAt) {
    if (!entries) return { tone: '', title: 'Noch nichts zu sichern', text: 'Sobald du einen Eintrag speicherst, lohnt sich ein Backup.', pill: '', fix: null };
    return {
      tone: 'warn', title: cloud ? 'Noch kein Backup' : 'Nur auf diesem Gerät',
      text: cloud ? 'In der Cloud liegt nur der letzte Stand, sie ersetzt kein Backup.' : `Noch kein Backup. ${plural(entries, 'Eintrag liegt', 'Einträge liegen')} nur hier.`,
      pill: 'Kein Backup', fix: null
    };
  }
  if (reminder.due) return { tone: 'warn', title: 'Backup fällig', text: reminder.reason, pill: 'Backup fällig', fix: null };
  const last = `Letztes Backup ${formatWhen(lastBackupAt, now)}`;
  if (!reminder.unsaved) return { tone: 'ok', title: 'Alles gesichert', text: last, pill: 'Gesichert', fix: null };
  const since = `${last} · ${plural(reminder.unsaved, 'Änderung', 'Änderungen')} seitdem`;
  return { tone: 'ok', title: 'Gesichert', text: github === 'ready' ? `${since}, die App sichert sie von selbst` : since, pill: 'Gesichert', fix: null };
}

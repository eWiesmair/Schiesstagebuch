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
      tone: '', title: 'Demo-Daten geladen', text: 'Für Demo-Daten ist kein Backup erforderlich. Der Cloud-Abgleich ist bis zum Entfernen gesperrt.',
      pill: 'Demo-Daten', fix: { label: 'Zu den Demo-Daten', page: 'template' }
    };
  }
  if (github !== 'off' && (problem || (github === 'ready' && reminder.due))) {
    // ohne dauerhaften Fehler hilft ein neuer Versuch: „Jetzt sichern“ bleibt
    return { tone: 'warn', title: 'Backup fehlgeschlagen', text: problem || reminder.reason, pill: 'Bitte prüfen', fix: problem ? { label: 'Beheben', page: 'conn-github' } : null };
  }
  if (github === 'locked') {
    return {
      tone: 'warn', title: 'Backup nicht vollständig eingerichtet', text: 'GitHub ist verbunden. Für das Backup fehlt noch das Passwort.',
      pill: 'Bitte prüfen', fix: { label: 'Einrichtung abschließen', page: 'github' }
    };
  }
  if (!lastBackupAt) {
    if (!entries) return { tone: '', title: 'Keine Daten zu sichern', text: 'Ein Backup ist ab dem ersten Eintrag sinnvoll.', pill: '', fix: null };
    return {
      tone: 'warn', title: cloud ? 'Kein Backup vorhanden' : 'Nur auf diesem Gerät gespeichert',
      text: cloud ? 'Die Cloud enthält nur den aktuellen Stand und ersetzt kein Backup.' : `Kein Backup für ${plural(entries, 'Eintrag', 'Einträge')} vorhanden.`,
      pill: 'Kein Backup', fix: null
    };
  }
  if (reminder.due) return { tone: 'warn', title: 'Backup fällig', text: reminder.reason, pill: 'Backup fällig', fix: null };
  const last = `Letztes Backup: ${formatWhen(lastBackupAt, now)}`;
  if (!reminder.unsaved) return { tone: 'ok', title: 'Alle Daten gesichert', text: last, pill: 'Gesichert', fix: null };
  const since = `${last}. ${plural(reminder.unsaved, 'neue Änderung', 'neue Änderungen')}`;
  return { tone: 'ok', title: 'Daten gesichert', text: github === 'ready' ? `${since} ${reminder.unsaved === 1 ? 'wird' : 'werden'} automatisch gesichert.` : `${since} seitdem.`, pill: 'Gesichert', fix: null };
}

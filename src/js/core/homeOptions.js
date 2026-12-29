// Startseite: wie viele Zeilen die Blöcke „Termine“ (kommende), „Tagebuch“ (neueste Einträge) und „Analyse“ zeigen (Einstellungen → Startseite).
// Geteilte Einstellung homeOptions (core/settings.js): Cloud-Abgleich und JSON-Backup.
export const HOME_COUNTS = [0, 1, 3, 5]; // 0 = keine Zeilen, nur die Überschrift mit „Alle ›“
export const DEFAULT_HOME_OPTIONS = { appointments: 3, entries: 3, trends: 3 };
export const HOME_OPTION_LABELS = { appointments: 'Termine', entries: 'Tagebuch', trends: 'Analyse' };

/** Fehlendes oder Ungültiges wird zum Standard. */
export function sanitizeHomeOptions(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return Object.fromEntries(Object.entries(DEFAULT_HOME_OPTIONS)
    .map(([key, fallback]) => [key, HOME_COUNTS.includes(src[key]) ? src[key] : fallback]));
}

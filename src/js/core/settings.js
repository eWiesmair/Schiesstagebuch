// Geräteübergreifende Einstellungen: über den Cloud-Abgleich und das JSON-Backup geteilt.
// Eine Tabelle für alle, die sie brauchen: Journal (journal.js SYNC_SETTINGS), Backup und Abgleich-Dialog
// (backup.js), Laden beim Start und nach dem Abgleich sowie die Schalter (ui/storage.js).
// Neue Einstellung: hier eintragen (Schlüssel = Meta- und Store-Schlüssel), dann sind Sync, Backup und Laden dabei.
// Bewusst NICHT geteilt (gerätebezogen): automatischer Abgleich, Cloud-Zugang/Schlüssel, letztes Backup, Backup-Erinnerung.
import { DEFAULT_ANALYSIS_OPTIONS, sanitizeAnalysisOptions } from './analysisOptions.js';
import { DEFAULT_CALENDAR_SOURCE, sanitizeCalendarSource } from './appointments.js';
import { DEFAULT_HOME_OPTIONS, sanitizeHomeOptions } from './homeOptions.js';
import { DEFAULT_RECORD_OPTIONS, sanitizeRecordOptions } from './record.js';
import { DEFAULT_SHORT_CODES, sanitizeShortCodes } from './shortCodes.js';

/**
 * key: Meta-/Store-Schlüssel · type: 'boolean' | 'object' (Prüfung im Abgleich) · fallback: Standardwert ·
 * label: Bezeichnung im Abgleich-Dialog · sanitize: genaue Prüfung eines Objekts (liefert immer einen gültigen Wert)
 */
export const SHARED_SETTINGS = [
  { key: 'mantisEnabled', type: 'boolean', fallback: false, label: 'MantisX' }, // Einstellungen → Funktionen
  { key: 'laserEnabled', type: 'boolean', fallback: false, label: 'Laser Academy' },
  { key: 'ballisticsEnabled', type: 'boolean', fallback: false, label: 'Ballistik' },
  { key: 'appointmentsEnabled', type: 'boolean', fallback: false, label: 'Termine' },
  { key: 'calendarSource', type: 'object', fallback: DEFAULT_CALENDAR_SOURCE, label: 'Kalender-Link', sanitize: sanitizeCalendarSource }, // Funktion „Termine“
  { key: 'recordOptions', type: 'object', fallback: DEFAULT_RECORD_OPTIONS, label: 'Optionen des Trainingsnachweises', sanitize: sanitizeRecordOptions },
  { key: 'homeOptions', type: 'object', fallback: DEFAULT_HOME_OPTIONS, label: 'Startseite', sanitize: sanitizeHomeOptions }, // Einstellungen → Startseite
  { key: 'analysisOptions', type: 'object', fallback: DEFAULT_ANALYSIS_OPTIONS, label: 'Analyse', sanitize: sanitizeAnalysisOptions }, // Einstellungen → Analyse
  { key: 'shortCodes', type: 'object', fallback: DEFAULT_SHORT_CODES, label: 'Kürzel', sanitize: sanitizeShortCodes } // Stammdaten → Kürzel
];

export const SHARED_SETTING_KEYS = SHARED_SETTINGS.map(s => s.key);
const BY_KEY = new Map(SHARED_SETTINGS.map(s => [s.key, s]));
export const getSharedSetting = (key) => BY_KEY.get(key) || null;

/**
 * Gespeicherten Wert (Meta) als Wert für den Store lesen: Schalter nur bei true an, Objekte geprüft
 * (fehlend/ungültig → Standard).
 */
export function readSharedSetting(key, stored) {
  const def = getSharedSetting(key);
  if (!def) return undefined;
  if (def.type === 'boolean') return stored === true;
  return def.sanitize ? def.sanitize(stored) : stored;
}

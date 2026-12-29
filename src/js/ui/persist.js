// Gespeicherte Einstellung oder Stammdaten-Liste (Meta-Schlüssel) schreiben – überall gleich:
// Fehler → Konsole + Hinweis; liefert true/false (die Anzeige arbeitet mit dem Stand im Speicher weiter).
import { dbSetMeta } from '../core/db.js';
import { showToast } from './dialogs.js';

export async function persist(key, value) {
  try {
    await dbSetMeta(key, value);
    return true;
  } catch (err) {
    console.error(`Speichern fehlgeschlagen (${key}):`, err);
    showToast('Die Änderung konnte nicht dauerhaft gespeichert werden.');
    return false;
  }
}

// Gespeicherten Stand aus der Datenbank in den Speicher (store) laden – beim Start und nach dem Cloud-Abgleich.
// Eine Stelle für beide: kommt eine Datenart dazu, wird sie hier ergänzt (siehe CLAUDE.md, Datenkonsistenz).
// Das Tagebuch selbst lädt sessionStore.js (refreshSessionsFromDb), weil es danach verknüpft und neu gezeichnet wird.
import { dbGetMeta, dbGetTrash } from '../core/db.js';
import { MANTIS_DELETED_META_KEY, mergeMantisDeletedIds } from '../core/journal.js';
import { readMasterData } from '../core/masterLists.js';
import { readSharedSetting, SHARED_SETTING_KEYS } from '../core/settings.js';
import { sanitizeTrash } from '../core/trash.js';
import { store } from '../store.js';

/**
 * Stammdaten, geteilte Einstellungen (core/settings.js), MantisX-Löschliste und Papierkorb laden.
 * Liefert die beim Auflösen neu angelegten Stammdaten-Listen (readMasterData: persist), die der Start einmal speichert.
 */
export async function loadStoreFromDb() {
  const master = await readMasterData(dbGetMeta);
  Object.assign(store, master.values);
  for (const key of SHARED_SETTING_KEYS) store[key] = readSharedSetting(key, await dbGetMeta(key, null));
  store.mantisDeletedIds = mergeMantisDeletedIds(await dbGetMeta(MANTIS_DELETED_META_KEY, []));
  store.trash = sanitizeTrash(await dbGetTrash());
  return master.persist;
}

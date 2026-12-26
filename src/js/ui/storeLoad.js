// Gespeicherten Stand aus der Datenbank in den Speicher (store) laden – beim Start und nach dem Cloud-Abgleich.
// Eine Stelle für beide: kommt eine Datenart dazu, wird sie hier ergänzt (siehe CLAUDE.md, Datenkonsistenz).
// Das Tagebuch selbst lädt sessionStore.js (refreshSessionsFromDb), weil es danach verknüpft und neu gezeichnet wird.
import { IMPORT_UNDO_META_KEY, SCORING_REPORT_META_KEY } from '../core/constants.js';
import { dbDeleteMeta, dbGetAllSessions, dbGetMeta, dbGetTrash, dbPutSessionsAndMeta, dbUpdateJournal } from '../core/db.js';
import { MANTIS_DELETED_META_KEY, mergeMantisDeletedIds } from '../core/journal.js';
import { MASTER_LISTS, readMasterData } from '../core/masterLists.js';
import { describeSplitReport, needsScoringSplit, splitScoring } from '../core/scoringSplit.js';
import { readSharedSetting, SHARED_SETTING_KEYS } from '../core/settings.js';
import { sanitizeTrash } from '../core/trash.js';
import { store } from '../store.js';

// Stammdaten bis Format 9 (die Scheibe wertete selbst) einmal umwandeln, samt Kürzeln und Einträgen – alles oder nichts. Auch nach
// dem Cloud-Abgleich: Dort können noch Datensätze alter Form liegen. Was sich geändert hat, zeigt ui/scoringReport.js.
async function splitStoredScoring() {
  const data = {};
  for (const key of ['targets', 'scoringProfiles', 'targetCards', 'shortCodes']) {
    const value = await dbGetMeta(key, null);
    if (value !== null) data[key] = value;
  }
  if (!needsScoringSplit(data)) return;
  const { data: next, changed, report } = splitScoring({ ...data, sessions: await dbGetAllSessions() });
  const lists = MASTER_LISTS.filter(({ key }) => next[key]).map(({ key, sanitize }) => [key, sanitize(next[key])]);
  const meta = { ...Object.fromEntries(lists), ...(next.shortCodes ? { shortCodes: next.shortCodes } : {}) };
  await dbPutSessionsAndMeta(changed, { ...meta, ...(describeSplitReport(report).length ? { [SCORING_REPORT_META_KEY]: report } : {}) });
  await dbDeleteMeta(IMPORT_UNDO_META_KEY); // Schnappschuss alter Form: passt nicht mehr zu den Stammdaten
  await dbUpdateJournal();
}

/**
 * Stammdaten, geteilte Einstellungen (core/settings.js), MantisX-Löschliste und Papierkorb laden.
 * Liefert die beim Auflösen neu angelegten Stammdaten-Listen (readMasterData: persist), die der Start einmal speichert.
 */
export async function loadStoreFromDb() {
  await splitStoredScoring();
  const master = await readMasterData(dbGetMeta);
  Object.assign(store, master.values);
  for (const key of SHARED_SETTING_KEYS) store[key] = readSharedSetting(key, await dbGetMeta(key, null));
  store.mantisDeletedIds = mergeMantisDeletedIds(await dbGetMeta(MANTIS_DELETED_META_KEY, []));
  store.trash = sanitizeTrash(await dbGetTrash());
  return master.persist;
}

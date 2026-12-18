// Schnappschuss vor jedem Import mit „Rückgängig“ (E4). Alle Import-Wege laufen über runImportWithUndo:
// JSON-Backup, Stammdaten-Datei, Vorlage (ui/backup.js), MantisX und Laser Academy (ui/mantisImport.js).
// Planung und Rückgängig-Regeln: core/importUndo.js.
import { IMPORT_UNDO_META_KEY } from '../core/constants.js';
import { dbDeleteMeta, dbGetMeta, dbPutSessions, dbSetMeta } from '../core/db.js';
import { formatDateTime } from '../core/format.js';
import {
  buildImportUndo, describeImportUndo, isImportUndoExpired, planImportUndo, sanitizeImportUndo
} from '../core/importUndo.js';
import { SHOOTER_META_KEY, SYNC_META_KEYS } from '../core/journal.js';
import { store } from '../store.js';
import { setSectionSummary } from './collapsible.js';
import { byId } from './dom.js';
import { openConfirm, showToast } from './dialogs.js';
import { refreshSessionsFromDb } from './sessions.js';
import { moveSessionsToTrash } from './trash.js';

// Store-Schlüssel eines synchronisierten Meta-Schlüssels (nur Abweichungen)
const storeKey = (metaKey) => (metaKey === SHOOTER_META_KEY ? 'shooter' : metaKey);

// Stand aller abgeglichenen Daten: Einträge (Verweise genügen – Importe schreiben neue Objekte) und Meta-Werte (Kopie)
function captureState() {
  const meta = {};
  SYNC_META_KEYS.forEach(key => {
    const value = store[storeKey(key)];
    meta[key] = value === undefined || value === null ? null : JSON.parse(JSON.stringify(value));
  });
  return { sessions: store.sessions.slice(), meta };
}

let refreshViews = async () => {};
// Ansichten nach einem Rückgängig neu zeichnen (ui/backup.js: refreshAfterMasterImport; vermeidet einen Import-Zyklus)
export function setImportUndoRefresh(fn) { refreshViews = fn; }

export async function loadImportUndo() {
  const undo = sanitizeImportUndo(await dbGetMeta(IMPORT_UNDO_META_KEY, null));
  if (undo && isImportUndoExpired(undo)) {
    await dbDeleteMeta(IMPORT_UNDO_META_KEY);
    store.importUndo = null;
    return;
  }
  store.importUndo = undo;
}

async function clearImportUndo() {
  store.importUndo = null;
  await dbDeleteMeta(IMPORT_UNDO_META_KEY);
  renderImportUndo();
}

// Änderungen eines Rückgängig-Plans schreiben (Einträge, Papierkorb, Meta-Werte)
// toTrash: neu importierte Einträge in den Papierkorb (Rückgängig) bzw. ohne Papierkorb entfernen (Abbruch)
async function applyUndoPlan(plan, { toTrash = true } = {}) {
  if (plan.sessions.put.length) await dbPutSessions(plan.sessions.put);
  // MantisX-IDs nicht als „gelöscht“ merken: der Import soll sich später wiederholen lassen
  if (plan.sessions.trash.length) await moveSessionsToTrash(plan.sessions.trash, { rememberMantis: false, toTrash });
  for (const [key, value] of Object.entries(plan.meta)) {
    await dbSetMeta(key, value);
    store[storeKey(key)] = value;
  }
  await refreshSessionsFromDb();
  await refreshViews();
}

/**
 * Import mit Schnappschuss ausführen. work(): schreibt den Import (wirft bei Fehlern). Danach wird der Schnappschuss
 * gespeichert (ersetzt den vorigen). Schlägt work() fehl, wird alles bereits Geschriebene zurückgesetzt und der
 * Fehler weitergereicht – „es wurde nichts geändert“ stimmt damit auch bei einem Abbruch mittendrin.
 * Liefert den Schnappschuss (null = nichts geändert).
 */
export async function runImportWithUndo(label, work, { trashNew = true } = {}) {
  const before = captureState();
  try {
    await work();
  } catch (err) {
    await rollback(label, before);
    throw err;
  }
  const undo = buildImportUndo({ label, before, after: captureState(), trashNew });
  if (!undo) return null;
  try {
    await dbSetMeta(IMPORT_UNDO_META_KEY, undo);
    store.importUndo = undo;
  } catch (err) {
    console.warn('Schnappschuss nicht gespeichert:', err);
  }
  renderImportUndo();
  return undo;
}

async function rollback(label, before) {
  try {
    await refreshSessionsFromDb(); // Stand der Datenbank (Einträge können schon geschrieben sein)
    const undo = buildImportUndo({ label, before, after: captureState() });
    if (undo) await applyUndoPlan(planImportUndo(undo, captureState()), { toTrash: false });
  } catch (err) {
    console.error('Zurücksetzen nach Import-Fehler fehlgeschlagen:', err);
  }
}

// Hinweis nach einem Import: Text + „Rückgängig“ (nur wenn der Import etwas geändert hat)
export function showImportToast(message, undo) {
  showToast(message, undo ? { action: { label: 'Rückgängig', run: confirmImportUndo } } : {});
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function confirmImportUndo() {
  const undo = store.importUndo;
  if (!undo) return showToast('Kein Import zum Rückgängigmachen.');
  const plan = planImportUndo(undo, captureState());
  if (!plan.reverted) {
    openConfirm('Nichts zurückzusetzen',
      `Alle ${plan.kept} Datensätze dieses Imports wurden inzwischen bearbeitet und bleiben so. Schnappschuss verwerfen?`,
      clearImportUndo, { okLabel: 'Verwerfen' });
    return;
  }
  const lines = [
    plan.sessions.trash.length && undo.trashNew ? `${plural(plan.sessions.trash.length, 'neuer Eintrag kommt', 'neue Einträge kommen')} in den Papierkorb.` : '',
    plan.sessions.trash.length && !undo.trashNew ? `${plural(plan.sessions.trash.length, 'neuer Eintrag wird', 'neue Einträge werden')} entfernt (die Datei lässt sich danach erneut importieren).` : '',
    plan.sessions.put.length ? `${plural(plan.sessions.put.length, 'Eintrag bekommt', 'Einträge bekommen')} den alten Stand.` : '',
    Object.keys(plan.meta).length ? 'Stammdaten und Einstellungen bekommen den alten Stand.' : '',
    plan.kept ? `${plural(plan.kept, 'Datensatz wurde', 'Datensätze wurden')} seit dem Import bearbeitet und ${plan.kept === 1 ? 'bleibt' : 'bleiben'} so.` : '',
    store.cloudActive ? 'Mit Cloud-Abgleich gilt das auch auf deinen anderen Geräten.' : ''
  ].filter(Boolean).join(' ');
  openConfirm('Import rückgängig machen?', `Stand vor dem Import vom ${formatDateTime(undo.at)} (${undo.label}): ${lines}`,
    () => runUndo(plan, undo.trashNew), { okLabel: 'Rückgängig' });
}

async function runUndo(plan, toTrash) {
  try {
    await applyUndoPlan(plan, { toTrash });
    await clearImportUndo();
    const parts = [
      plan.sessions.trash.length ? `${plan.sessions.trash.length} ${toTrash ? 'im Papierkorb' : 'entfernt'}` : '',
      plan.kept ? `${plan.kept} bearbeitete blieben` : ''
    ].filter(Boolean).join(' · ');
    showToast(`Import rückgängig gemacht${parts ? ` · ${parts}` : ''}`);
  } catch (err) {
    console.error('Rückgängig fehlgeschlagen:', err);
    showToast('Rückgängig fehlgeschlagen.');
  }
}

// Zeile „Letzten Import rückgängig machen“ unter Daten & Sicherung → Importieren
export function renderImportUndo() {
  const undo = store.importUndo && !isImportUndoExpired(store.importUndo) ? store.importUndo : null;
  byId('importUndoBox').classList.toggle('hidden', !undo);
  byId('importUndoInfo').textContent = undo ? `${describeImportUndo(undo)} · ${formatDateTime(undo.at)}` : '';
  setSectionSummary('backupImport', undo ? 'Rückgängig möglich' : '', '');
}

export function bindImportUndoEvents() {
  byId('btnImportUndo').addEventListener('click', confirmImportUndo);
}

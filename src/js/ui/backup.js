// Einstellungen → Sicherung: JSON-Backup (Export, Einspielen mit Abgleich-Dialog), Stand des Backups, Importieren,
// Import rückgängig; Bereinigung: Tagebuch leeren, Papierkorb leeren. Stammdaten-Datei und Vorlage: ui/masterShare.js.
import { dbGetJournal, dbGetMeta, dbPutSessions, dbSetMeta } from '../core/db.js';
import { backupChangedAt, buildBackupObject, extractBackupSessions } from '../core/backup.js';
import { applyRestoreSelection, journalTimes, planBackupRestore, RESTORE_HINT } from '../core/backupPlan.js';
import { describePlanCounts } from '../core/importPlan.js';
import { MANTIS_DELETED_META_KEY, SYNC_SETTING_KEYS } from '../core/journal.js';
import { formatDateTime, plural } from '../core/format.js';
import { createNewEditorState, getTodayIso } from '../core/model.js';
import { upgradeScoringFile } from '../core/scoringSplit.js';
import { isShareFile, shareItemKey } from '../core/share.js';
import { MASTER_LIST_KEYS } from '../core/masterLists.js';
import { store } from '../store.js';
import { currentBackupReminder } from './backupReminder.js';
import { registerHeaderHint } from './headerHints.js';
import { bindCollapsibleSections, setSectionSummary } from './collapsible.js';
import { deleteWithUndo, showToast } from './dialogs.js';
import { byId } from './dom.js';
import { saveDraftToLocal } from './draft.js';
import { renderAllEditorUI } from './editor.js';
import { shareOrDownload } from './download.js';
import { bindImportUndoEvents, runImportWithUndo, showImportToast } from './importUndo.js';
import { refreshAfterMasterImport } from './masterRefresh.js';
import { bindMasterShareEvents, importSharedMasterData } from './masterShare.js';
import { refreshView, switchView } from './router.js';
import { openAllSetupCards } from './setupCards.js';
import { openSharedImportModal } from './sharedImport.js';
import { markBackupDone } from './storage.js';
import { confirmEmptyTrash, moveSessionsToTrash, restoreSessionsFromTrash } from './trash.js';

// Stand des Backups: letzter Export, Erinnerung, Kurzinfo an der Karte „Backup“ und in der Übersicht (Seite „Sicherung“),
// damit „Backup fällig“ auch zugeklappt auffällt
export function renderBackupStatus() {
  byId('backupLastExport').textContent = store.lastBackupAt ? formatDateTime(store.lastBackupAt) : 'Noch keines';
  byId('toggleBackupReminder').checked = store.backupReminderEnabled;
  const reminder = currentBackupReminder();
  const backupSummary = reminder.due ? 'Backup fällig' : (store.lastBackupAt ? `Zuletzt ${formatDateTime(store.lastBackupAt).slice(0, 10)}` : '');
  setSectionSummary('backupData', backupSummary, reminder.due ? 'warn' : '');
  setSectionSummary('backupJson', backupSummary, reminder.due ? 'warn' : '');
}

// Backup mit Änderungszeiten aus dem Änderungsprotokoll (für „Backup neuer / Gerät neuer“ beim Einspielen)
export async function buildBackupJsonString() {
  const changedAt = backupChangedAt(await dbGetJournal());
  return JSON.stringify(buildBackupObject({ ...store, changedAt }), null, 2);
}

// Vollständiges Backup: am Handy über das Teilen-Menü (iCloud Drive, Google Drive, Mail …), sonst als Download
async function exportJsonBackup() {
  const filename = `SchiessTagebuch_Backup_${getTodayIso()}.json`;
  const result = await shareOrDownload(new Blob([await buildBackupJsonString()], { type: 'application/json' }), filename, 'Schießtagebuch-Backup');
  if (result === 'aborted') return;
  await markBackupDone();
  showToast(result === 'shared' ? 'Backup geteilt' : `Backup gespeichert: ${filename}`);
}

async function importJsonBackup(file) {
  if (!file) return;
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch (err) {
    console.error('Import fehlgeschlagen:', err);
    return showToast('Datei ist kein gültiges JSON-Backup.');
  }
  if (isShareFile(parsed)) return importSharedMasterData(parsed);
  return restoreBackup(parsed);
}

/** Backup (Datei oder GitHub-Ablage) mit dem Abgleich-Dialog einspielen */
export async function restoreBackup(file) {
  if (!extractBackupSessions(file)) return showToast('Ungültiges Backup-Format.');
  const parsed = upgradeScoringFile(file, store.targets); // Backups bis Format 2: Scheiben mit Wertung

  // Abgleich-Dialog (Nutzer, 2026-12-19): je Datensatz zeigen, was das Backup mitbringt; übernommen wird nur,
  // was angehakt ist (core/backupPlan.js)
  const current = await readRestoreState();
  const { plan, invalid, choices, merges } = planBackupRestore(current, parsed, { localTimes: journalTimes(await dbGetJournal()) });
  if (!choices && !merges) {
    const summary = describePlanCounts(plan);
    return showToast(`Nichts Neues im Backup${summary ? ` (${summary})` : ''}.`);
  }
  openSharedImportModal(plan, describeBackupSource(parsed, invalid), (p, selection) => applyImport(parsed, current, p, selection), {
    title: 'Backup einspielen',
    hint: RESTORE_HINT,
    okLabel: (n) => (n ? `Übernehmen (${n})` : 'Nur Ergänzungen übernehmen'),
    allowEmpty: merges > 0
  });
}

// Zeile unter dem Titel: „Backup · Stand 12.12.2026 · App 3.7 · 2 ungültige Einträge“
function describeBackupSource(parsed, invalid) {
  const date = formatDateTime(parsed && parsed.exportedAt).slice(0, 10);
  return [
    /^\d{2}\.\d{2}\.\d{4}$/.test(date) ? `Backup · Stand ${date}` : 'Backup',
    parsed && parsed.appVersion ? `App ${parsed.appVersion}` : '',
    invalid ? `${plural(invalid, 'ungültiger Eintrag', 'ungültige Einträge')} (übergangen)` : ''
  ].filter(Boolean).join(' · ');
}

// Stand dieses Geräts für den Abgleich: Einträge, Stammdaten, Schützendaten, gespeicherte Einstellungen
// (null = auf diesem Gerät nie gesetzt), MantisX-Löschliste
async function readRestoreState() {
  const lists = Object.fromEntries(MASTER_LIST_KEYS.map(key => [key, store[key]]));
  return {
    sessions: store.sessions,
    ...lists,
    shooter: store.shooter,
    settings: await readStoredSettings(),
    mantisDeletedIds: store.mantisDeletedIds
  };
}

// Gespeicherte Einstellungen (null = auf diesem Gerät nie gesetzt bzw. Standard)
async function readStoredSettings() {
  const out = {};
  for (const key of SYNC_SETTING_KEYS) out[key] = await dbGetMeta(key, null);
  return out;
}

// Angehakte Datensätze speichern (Schnappschuss davor für „Rückgängig“; bricht es mittendrin ab, wird alles
// Geschriebene zurückgesetzt). Messpunkte und MantisX-Löschliste werden immer ergänzt.
async function applyImport(parsed, current, plan, selection) {
  try {
    const result = applyRestoreSelection(current, parsed, plan, selection, shareItemKey);
    const undo = await runImportWithUndo('JSON-Backup', async () => {
      if (result.sessions.length) await dbPutSessions(result.sessions); // alles oder nichts

      // Stammdaten (Tabelle core/masterLists.js): nur Listen mit Änderungen
      for (const key of MASTER_LIST_KEYS) {
        if (!result.meta[key]) continue;
        store[key] = result.meta[key];
        await dbSetMeta(key, store[key]);
      }
      if (result.shooter) {
        store.shooter = result.shooter;
        await dbSetMeta('shooterProfile', store.shooter);
      }
      // MantisX-IDs gelöschter Einträge: vereinigt (der CSV-Import legt sie nicht erneut an)
      if (result.mantisDeletedIds) {
        store.mantisDeletedIds = result.mantisDeletedIds;
        await dbSetMeta(MANTIS_DELETED_META_KEY, result.mantisDeletedIds);
      }
      // Einstellungen: Store-Schlüssel = Meta-Schlüssel
      for (const [key, value] of Object.entries(result.settings)) {
        store[key] = value;
        await dbSetMeta(key, value);
      }

      // Einträge (auch ältere ohne IDs) mit den zusammengeführten Stammdaten verknüpfen
      await refreshAfterMasterImport();
    });
    refreshView('backup'); // Schalter, Zeile „Rückgängig“
    showImportToast(`Backup: ${result.added} neu, ${result.updated} aktualisiert`, undo);
  } catch (err) {
    console.error('Import fehlgeschlagen:', err);
    showToast('Import fehlgeschlagen – es wurde nichts geändert.');
  }
}

// Einstellungen: Backup, Stammdaten-Datei, Import rückgängig, Tagebuch leeren, Papierkorb (Unterseiten: ui/settingsNav.js)
export function bindBackupEvents() {
  registerHeaderHint({
    id: 'backup', icon: '<path d="M12 3v11M8 10l4 4 4-4M4 15v5h16v-5"/>',
    check: () => {
      const reminder = currentBackupReminder();
      return reminder.due ? `Backup fällig: ${reminder.reason}` : '';
    },
    open: () => (currentBackupReminder().github ? switchView('backup:github') : switchView('backup:data', { openSection: 'backupJson' }))
  });
  bindCollapsibleSections('#viewBackup');
  byId('btnExportJson').addEventListener('click', exportJsonBackup);
  byId('inputImportJson').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) importJsonBackup(file); // erkennt Backup- bzw. Stammdaten-Dateien selbst
    e.target.value = '';
  });
  bindMasterShareEvents();
  bindImportUndoEvents(); // Import rückgängig (E4): Zeile unter Importieren
  byId('btnWipeDatabase').addEventListener('click', () => {
    let ids = [];
    deleteWithUndo({
      title: 'Gesamtes Tagebuch leeren?',
      message: `Alle ${store.sessions.length} Einträge kommen in den Papierkorb und können dort 30 Tage lang wiederhergestellt werden. Stammdaten bleiben erhalten.`,
      okLabel: 'Leeren',
      done: 'Tagebuch geleert – Einträge im Papierkorb',
      undone: 'Einträge wiederhergestellt',
      failed: 'Tagebuch leeren fehlgeschlagen.',
      remove: async () => {
        ids = store.sessions.map(s => s.id);
        await moveSessionsToTrash(ids);
        store.state = createNewEditorState();
        store.isDirty = false;
        saveDraftToLocal();
        openAllSetupCards();
        renderAllEditorUI();
      },
      undo: async () => (await restoreSessionsFromTrash(ids)) > 0
    });
  });
  byId('btnEmptyTrash').addEventListener('click', confirmEmptyTrash);
}

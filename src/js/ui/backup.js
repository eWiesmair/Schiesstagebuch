// Einstellungen-Ansicht (intern „backup“): Sicherung (Backup, nur Stammdaten speichern, gemeinsamer Import, Vorlage).
import { dbGetJournal, dbGetMeta, dbPutSessions, dbSetMeta } from '../core/db.js';
import { backupChangedAt, buildBackupObject, extractBackupSessions } from '../core/backup.js';
import { applyRestoreSelection, journalTimes, planBackupRestore, RESTORE_HINT } from '../core/backupPlan.js';
import { describePlanCounts } from '../core/importPlan.js';
import { MANTIS_DELETED_META_KEY, SYNC_SETTING_KEYS } from '../core/journal.js';
import { formatCount, formatDateTime, plural } from '../core/format.js';
import { currentBackupReminder } from './backupReminder.js';
import { getTodayIso } from '../core/model.js';
import { hasShooter } from '../core/people.js';
import { getSessionSummary } from '../core/session.js';
import {
  applySharedSelection, buildShareObject, describeSharedImport, hasSharedChanges, isShareFile, planSharedImport, shareItemKey
} from '../core/share.js';
import { getMasterTemplateUrl } from '../core/appinfo.js';
import { store } from '../store.js';
import { renderAboutCard } from './about.js';
import { renderAmmoPresetsUI } from './ammo.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { setSectionSummary } from './collapsible.js';
import { markBackupDone, renderStorageStatus } from './storage.js';
import { renderAllEditorUI } from './editor.js';
import { renderHomeView } from './home.js';
import { renderMasterView } from './master.js';
import { renderBallisticsUI } from './master/optics.js';
import { renderProofView } from './proof.js';
import { applyMasterDataChange } from './sessions.js';
import { renderTrashSection } from './trash.js';
import { renderCloudSection } from './cloud.js';
import { renderDbSections } from './cloudSync.js';
import { renderLaserImport, renderMantisImport } from './mantisImport.js';
import { openSharedImportModal, sharedImportHint } from './sharedImport.js';
import { renderImportUndo, runImportWithUndo, showImportToast } from './importUndo.js';
import { shareOrDownload } from './export.js';
import { MASTER_LIST_KEYS } from '../core/masterLists.js';
import { bindCollapsibleSections } from './collapsible.js';
import { switchView } from './editor.js';
import { settingsBackTarget } from './settingsNav.js';
import { bindImportUndoEvents, setImportUndoRefresh } from './importUndo.js';
import { deleteWithUndo } from './dialogs.js';
import { confirmEmptyTrash, moveSessionsToTrash, restoreSessionsFromTrash } from './trash.js';
import { createNewEditorState } from '../core/model.js';
import { saveDraftToLocal } from './draft.js';
import { openAllSetupCards } from './setupCards.js';

export function renderBackupView() {
  const totalShots = store.sessions.reduce((acc, s) => acc + getSessionSummary(s).totalShots, 0);
  // Cloud & Datenbank → Gespeicherte Daten: Tagebuch, dann alle Stammdaten in der Reihenfolge der Stammdaten-Ansicht
  const counts = {
    backupCountSessions: store.sessions.length,
    backupCountShots: totalShots,
    backupCountAuthority: store.authorityLog.length,
    backupCountAmmo: store.customAmmo.length,
    backupCountWeapons: store.customWeapons.length,
    backupCountOptics: store.customOptics.length,
    backupCountCombos: store.customCombos.length,
    backupCountProfiles: store.scoringProfiles.length,
    backupCountTargets: store.targets.length,
    backupCountClubs: store.clubs.length,
    backupCountRanges: store.customRanges.length
  };
  Object.entries(counts).forEach(([id, n]) => { byId(id).textContent = formatCount(n); });
  byId('backupCountShooter').textContent = hasShooter(store.shooter) ? 'erfasst' : 'leer';
  byId('backupLastExport').textContent = store.lastBackupAt ? formatDateTime(store.lastBackupAt) : 'Noch keines';

  byId('toggleBackupReminder').checked = store.backupReminderEnabled;
  byId('toggleMantis').checked = store.mantisEnabled;
  byId('toggleLaser').checked = store.laserEnabled;
  renderBallisticsUI(); // Schalter und Status „Ballistik“
  setSectionSummary('featureKi', 'Verfügbar', 'ok'); // KI-Scheibenfoto: ohne Schalter, immer nutzbar
  renderMantisImport();
  renderLaserImport();
  renderStorageStatus();
  renderAboutCard();

  const reminder = currentBackupReminder();
  const backupSummary = reminder.due ? 'Backup fällig' : (store.lastBackupAt ? `Zuletzt ${formatDateTime(store.lastBackupAt).slice(0, 10)}` : '');
  // Backup-Stand an der Karte „Backup“ und in der Übersicht (Seite „Sicherung“), damit „Backup fällig“ auch zugeklappt auffällt
  setSectionSummary('backupData', backupSummary, reminder.due ? 'warn' : '');
  setSectionSummary('backupJson', backupSummary, reminder.due ? 'warn' : '');
  renderShareSelection();
  renderImportUndo();
  renderTrashSection();
  renderCloudSection();
  renderDbSections();
}

/* ---------- Nur Stammdaten speichern (Datei zum Weitergeben) ---------- */

const SHARE_COUNT_IDS = { ranges: 'shareCountRanges', ammo: 'shareCountAmmo', targets: 'shareCountTargets', profiles: 'shareCountProfiles', clubs: 'shareCountClubs' };
const SHARE_STORE_KEYS = { ranges: 'customRanges', ammo: 'customAmmo', targets: 'targets', profiles: 'scoringProfiles', clubs: 'clubs' };

function getSelectedShareCategories() {
  return [...document.querySelectorAll('input[name="shareCategory"]:checked')].map(el => el.value);
}

function countSelectedShareRecords() {
  return getSelectedShareCategories().reduce((acc, id) => acc + (store[SHARE_STORE_KEYS[id]] || []).length, 0);
}

// Anzahl je Kategorie; Export nur mit mindestens einem Datensatz in der Auswahl
function renderShareSelection() {
  Object.entries(SHARE_COUNT_IDS).forEach(([id, elId]) => {
    byId(elId).textContent = String((store[SHARE_STORE_KEYS[id]] || []).length);
  });
  const count = countSelectedShareRecords();
  byId('btnExportShared').disabled = count === 0;
}

async function exportSharedMasterData() {
  const categories = getSelectedShareCategories();
  if (!countSelectedShareRecords()) return showToast('Keine Stammdaten in der Auswahl.');
  const json = JSON.stringify(buildShareObject(store, categories, store.buildInfo), null, 2);
  const filename = `SchiessTagebuch_Stammdaten_${getTodayIso()}.json`;
  const result = await shareOrDownload(new Blob([json], { type: 'application/json' }), filename, 'Schießtagebuch-Stammdaten');
  if (result === 'shared') showToast('Stammdaten geteilt');
  else if (result === 'downloaded') showToast(`Stammdaten gespeichert: ${filename}`);
}

// Stand der Datei bzw. Vorlage für die Vorschau: „Vorlage · Stand 11.12.2026“
function describeShareSource(parsed, prefix) {
  const date = formatDateTime(parsed && parsed.exportedAt).slice(0, 10);
  return /^\d{2}\.\d{2}\.\d{4}$/.test(date) ? `${prefix} · Stand ${date}` : prefix;
}

// Stammdaten-Datei bzw. Vorlage: Vorschau mit Unterschieden, übernommen werden nur die angehakten Datensätze
function importSharedMasterData(parsed, sourceLabel = 'Datei') {
  const plan = planSharedImport(store, parsed, sourceLabel === 'Vorlage' ? 'in der Vorlage' : 'in der Datei');
  if (!plan.some(p => p.incoming.length)) return showToast('Die Datei enthält keine Stammdaten.');
  if (!hasSharedChanges(plan)) return showToast(`Stammdaten sind bereits aktuell (${describeSharedImport(plan)}).`);
  const undoLabel = sourceLabel === 'Vorlage' ? 'Vorlage' : 'Stammdaten-Datei';
  openSharedImportModal(plan, describeShareSource(parsed, sourceLabel), (p, selection) => applySharedImport(p, selection, undoLabel),
    { hint: sharedImportHint(sourceLabel === 'Vorlage' ? 'Vorlage' : 'Datei') });
}

async function applySharedImport(plan, selection, undoLabel) {
  try {
    const changes = applySharedSelection(store, plan, selection);
    const undo = await runImportWithUndo(undoLabel, async () => {
      for (const c of changes) {
        store[c.key] = c.list;
        await dbSetMeta(c.key, c.list);
      }
      await refreshAfterMasterImport();
    });
    if (store.activeView === 'backup') renderBackupView(); // Anzahlen
    const added = changes.reduce((acc, c) => acc + c.added, 0);
    const updated = changes.reduce((acc, c) => acc + c.updated, 0);
    showImportToast(`Stammdaten: ${added} neu, ${updated} aktualisiert`, undo);
  } catch (err) {
    console.error('Stammdaten-Import fehlgeschlagen:', err);
    showToast('Import fehlgeschlagen.');
  }
}

// Vorlage der App (public/vorlagen/stammdaten.json) laden – nur mit Internet, nicht im Offline-Cache
// (Knöpfe: Einstellungen → Importieren und Hinweis auf der Startseite)
const TEMPLATE_BUTTONS = ['btnLoadMasterTemplate', 'btnHomeLoadTemplate'];
const setTemplateButtonsDisabled = (disabled) => TEMPLATE_BUTTONS.forEach(id => { byId(id).disabled = disabled; });

export async function loadMasterTemplate() {
  if (navigator.onLine === false) return showToast('Vorlage nur mit Internet abrufbar.');
  setTemplateButtonsDisabled(true);
  let parsed;
  try {
    const res = await fetch(getMasterTemplateUrl(location), { cache: 'no-store' });
    if (!res.ok) {
      showToast(res.status === 404 ? 'Keine Vorlage verfügbar.' : 'Vorlage konnte nicht geladen werden.');
      return;
    }
    parsed = await res.json();
  } catch (err) {
    console.warn('Vorlage nicht geladen:', err);
    showToast('Vorlage nur mit Internet abrufbar.');
    return;
  } finally {
    setTemplateButtonsDisabled(false);
  }
  if (!isShareFile(parsed)) return showToast('Vorlage ist ungültig.');
  importSharedMasterData(parsed, 'Vorlage');
}

// Nach einem Import von Stammdaten bzw. einem Cloud-Abgleich: Einträge verknüpfen (Umbenennungen nachführen) und Ansichten neu zeichnen
export async function refreshAfterMasterImport() {
  await applyMasterDataChange();
  renderAllEditorUI();
  if (store.activeView === 'master') renderMasterView();
  if (store.activeView === 'proof') renderProofView();
  if (store.activeView === 'home') renderHomeView(); // Hinweis „Noch kein Wertungsmodus“
  renderAmmoPresetsUI();
  renderBallisticsUI(); // Einstellung „Ballistik“ kann mitgekommen sein
}

// Backup mit Änderungszeiten aus dem Änderungsprotokoll (für „Backup neuer / Gerät neuer“ beim Einspielen)
async function buildBackupJsonString() {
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
  if (!extractBackupSessions(parsed)) return showToast('Ungültiges Backup-Format.');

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
    if (store.activeView === 'backup') renderBackupView(); // Schalter, Zeile „Rückgängig“
    showImportToast(`Backup: ${result.added} neu, ${result.updated} aktualisiert`, undo);
  } catch (err) {
    console.error('Import fehlgeschlagen:', err);
    showToast('Import fehlgeschlagen – es wurde nichts geändert.');
  }
}

// Einstellungen: Unterseiten, Backup, Stammdaten-Datei, Import rückgängig, Tagebuch leeren, Papierkorb
export function bindBackupEvents() {
  // Backup
  bindCollapsibleSections('#viewBackup');
  document.querySelectorAll('[data-settings-page]').forEach(el => el.addEventListener('click', () => switchView(`backup:${el.dataset.settingsPage}`)));
  byId('btnSettingsBack').addEventListener('click', () => switchView(settingsBackTarget()));
  byId('btnExportJson').addEventListener('click', exportJsonBackup);
  byId('inputImportJson').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) importJsonBackup(file); // erkennt Backup- bzw. Stammdaten-Dateien selbst
    e.target.value = '';
  });
  byId('btnExportShared').addEventListener('click', exportSharedMasterData);
  byId('btnLoadMasterTemplate').addEventListener('click', loadMasterTemplate);
  // Import rückgängig (E4): Zeile unter Importieren; danach Ansichten wie nach einem Stammdaten-Import nachführen
  bindImportUndoEvents();
  setImportUndoRefresh(refreshAfterMasterImport);
  document.querySelectorAll('input[name="shareCategory"]').forEach(el => el.addEventListener('change', renderShareSelection));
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

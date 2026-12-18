// Einstellungen-Ansicht (intern „backup“): Sicherung (Backup, nur Stammdaten speichern, gemeinsamer Import, Vorlage).
import { sanitizeAmmoList } from '../core/ammo.js';
import { sanitizeOpticList } from '../core/optics.js';
import { buildSetup } from '../core/ballistics/shots.js';
import { comboLabel, mergeComboDope, planComboTruing, sanitizeComboList } from '../core/combos.js';
import { mergeAuthorityLog } from '../core/authority.js';
import { dbGetMeta, dbPutSessions, dbSetMeta } from '../core/db.js';
import {
  BACKUP_SETTING_LABELS, buildBackupObject, describeImportPlan, extractBackupSessions, mergeBackupMantisIds, mergeMasterList,
  planBackupSettings, planImport
} from '../core/backup.js';
import { MANTIS_DELETED_META_KEY, SYNC_SETTING_KEYS } from '../core/journal.js';
import { formatCount, formatDateTime, formatShortDate, plural } from '../core/format.js';
import { currentBackupReminder } from './backupReminder.js';
import { getTodayIso } from '../core/model.js';
import { sanitizeScoringProfileList, sanitizeWeaponList } from '../core/masterdata.js';
import { hasShooter, sanitizeClubList, sanitizeShooter } from '../core/people.js';
import { sanitizeRangeList } from '../core/ranges.js';
import { sanitizeTargetList } from '../core/targets.js';
import { getSessionSummary } from '../core/session.js';
import {
  applySharedSelection, buildShareObject, describeSharedImport, hasSharedChanges, isShareFile, planSharedImport, shareItemKey
} from '../core/share.js';
import { getMasterTemplateUrl } from '../core/appinfo.js';
import { store } from '../store.js';
import { renderAboutCard } from './about.js';
import { renderAmmoPresetsUI } from './ammo.js';
import { openConfirm, showToast } from './dialogs.js';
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
import { openSharedImportModal } from './sharedImport.js';
import { renderImportUndo, runImportWithUndo, showImportToast } from './importUndo.js';
import { refs } from './ballistics/calcState.js';
import { truingValueText } from './ballistics/truing.js';
import { shareOrDownload } from './export.js';
import { MASTER_LIST_KEYS, mergeBackupMasterList } from '../core/masterLists.js';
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
export function renderShareSelection() {
  Object.entries(SHARE_COUNT_IDS).forEach(([id, elId]) => {
    byId(elId).textContent = String((store[SHARE_STORE_KEYS[id]] || []).length);
  });
  const count = countSelectedShareRecords();
  byId('btnExportShared').disabled = count === 0;
}

export async function exportSharedMasterData() {
  const categories = getSelectedShareCategories();
  if (!countSelectedShareRecords()) return showToast('Keine Stammdaten in der Auswahl.');
  const json = JSON.stringify(buildShareObject(store, categories, store.buildInfo), null, 2);
  const filename = `SchiessTagebuch_Stammdaten_${getTodayIso()}.json`;
  const result = await shareOrDownload(new Blob([json], { type: 'application/json' }), filename, 'Schießtagebuch-Stammdaten');
  if (result === 'shared') showToast('Stammdaten geteilt');
  else if (result === 'downloaded') showToast(`Stammdaten gespeichert: ${filename}`);
}

// Stand der Datei für die Vorschau: „Vorlage · Stand 11.12.2026“
function describeShareSource(parsed, prefix) {
  const date = formatDateTime(parsed && parsed.exportedAt).slice(0, 10);
  return /^\d{2}\.\d{2}\.\d{4}$/.test(date) ? `${prefix} · Stand ${date}` : prefix;
}

// Stammdaten-Datei bzw. Vorlage: Vorschau mit Unterschieden, übernommen werden nur die angehakten Datensätze
function importSharedMasterData(parsed, sourceLabel = 'Datei') {
  const plan = planSharedImport(store, parsed);
  if (!plan.some(p => p.items.length)) return showToast('Die Datei enthält keine Stammdaten.');
  if (!hasSharedChanges(plan)) return showToast(`Stammdaten sind bereits aktuell (${describeSharedImport(plan)}).`);
  const undoLabel = sourceLabel === 'Vorlage' ? 'Vorlage' : 'Stammdaten-Datei';
  openSharedImportModal(plan, describeShareSource(parsed, sourceLabel), (p, selection) => applySharedImport(p, selection, undoLabel));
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

export function buildBackupJsonString() {
  return JSON.stringify(buildBackupObject(store), null, 2);
}

// Vollständiges Backup: am Handy über das Teilen-Menü (iCloud Drive, Google Drive, Mail …), sonst als Download
export async function exportJsonBackup() {
  const filename = `SchiessTagebuch_Backup_${getTodayIso()}.json`;
  const result = await shareOrDownload(new Blob([buildBackupJsonString()], { type: 'application/json' }), filename, 'Schießtagebuch-Backup');
  if (result === 'aborted') return;
  await markBackupDone();
  showToast(result === 'shared' ? 'Backup geteilt' : `Backup gespeichert: ${filename}`);
}

export async function importJsonBackup(file) {
  if (!file) return;
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch (err) {
    console.error('Import fehlgeschlagen:', err);
    return showToast('Datei ist kein gültiges JSON-Backup.');
  }
  if (isShareFile(parsed)) return importSharedMasterData(parsed);
  const incomingSessions = extractBackupSessions(parsed);
  if (!incomingSessions) return showToast('Ungültiges Backup-Format.');

  const { toWrite, stats } = planImport(store.sessions, incomingSessions);
  const added = (list, incoming, sanitizeList) => mergeMasterList(list, incoming, sanitizeList).length - list.length;
  const newWeapons = added(store.customWeapons, parsed.customWeapons, sanitizeWeaponList);
  const newProfiles = added(store.scoringProfiles, parsed.scoringProfiles, sanitizeScoringProfileList);
  const newTargets = added(store.targets, parsed.targets, sanitizeTargetList);
  const newRanges = added(store.customRanges, parsed.customRanges, sanitizeRangeList);
  const newClubs = added(store.clubs, parsed.clubs, sanitizeClubList);
  const newShooter = !hasShooter(store.shooter) && hasShooter(sanitizeShooter(parsed.shooterProfile));
  const authorityPlan = mergeAuthorityLog(store.authorityLog, parsed.authorityLog);
  const newAuthority = authorityPlan.added + authorityPlan.updated;
  const newAmmo = added(store.customAmmo, parsed.customAmmo, sanitizeAmmoList);
  const newOptics = added(store.customOptics, parsed.customOptics, sanitizeOpticList);
  const newCombos = added(store.customCombos, parsed.customCombos, sanitizeComboList);
  const dopeCount = (list) => list.reduce((n, c) => n + (c.dope ? c.dope.length : 0), 0);
  const newDope = dopeCount(mergeComboDope(store.customCombos, parsed.customCombos)) - dopeCount(store.customCombos);
  const newMantis = mergeBackupMantisIds(store.mantisDeletedIds, parsed.mantisDeletedIds).added;
  const settings = planBackupSettings(await readStoredSettings(), parsed.settings);
  const settingKeys = Object.keys(settings);
  // V4: Kombinationen mit anderem Abgleich im Backup – vor der Import-Frage von Hand wählen
  const truingPlan = planComboTruing(store.customCombos, parsed.customCombos);

  if (!toWrite.length && !newWeapons && !newAmmo && !newOptics && !newCombos && !newDope && !newRanges && !newProfiles && !newTargets && !newClubs && !newShooter && !newAuthority && !newMantis
    && !settingKeys.length && !truingPlan.length) {
    return showToast(`Nichts Neues im Backup (${describeImportPlan(stats)}).`);
  }
  const confirmImport = (takeTruing) => {
    const extras = [
      newWeapons ? `${newWeapons} Waffen` : '', newAmmo ? `${newAmmo} Munitions-Datensätze` : '', newOptics ? `${newOptics} Optiken` : '', newCombos ? `${newCombos} Kombinationen` : '', newDope ? `${plural(newDope, 'Messpunkt', 'Messpunkte')}` : '',
      takeTruing.length ? `${plural(takeTruing.length, 'Abgleich', 'Abgleiche')} aus dem Backup` : '',
      newRanges ? `${newRanges} Schießstände` : '', newTargets ? `${newTargets} Scheiben` : '', newProfiles ? `${newProfiles} Wertungsmodi` : '',
      newClubs ? `${newClubs} Vereine` : '', newShooter ? 'Schützendaten' : '',
      newAuthority ? `${newAuthority} Behördenkontakte/Kontrollen` : '',
      newMantis ? `${newMantis} gelöschte MantisX-Sessions` : '',
      settingKeys.length ? `Einstellungen (${settingKeys.map(k => BACKUP_SETTING_LABELS[k]).join(', ')})` : ''
    ].filter(Boolean).join(', ');
    if (!toWrite.length && !extras) return showToast(`Nichts übernommen (${describeImportPlan(stats)}).`);
    openConfirm(
      'Backup importieren?',
      `Einträge: ${describeImportPlan(stats)}.${extras ? ` Zusätzlich: ${extras}.` : ''} Vorhandene Einträge werden nur durch neuere Stände ersetzt, nichts wird gelöscht. „Rückgängig“ ist danach möglich.`,
      () => { applyImport(parsed, toWrite, stats, settings, takeTruing); }
    );
  };
  if (truingPlan.length) openTruingChoice(truingPlan, confirmImport);
  else confirmImport([]);
}

// V4: Abgleich je Kombination wählen (Vergleichs-Vorschau wie beim Stammdaten-Import; Häkchen = Backup übernehmen,
// vorausgewählt nur, wo der Abgleich im Backup neuer ist). Weiter auch ohne Häkchen (alles bleibt wie hier).
function openTruingChoice(truingPlan, next) {
  const r = refs();
  const value = (t, combo) => (t ? truingValueText(t, buildSetup(combo, r).baseSetup) : 'kein Abgleich');
  const items = truingPlan.map((t, index) => {
    const combo = store.customCombos.find(c => c.id === t.id);
    const row = (label, from, to) => ({ field: label, label, from, to });
    return {
      index,
      name: comboLabel(combo, r),
      status: 'changed',
      statusLabel: t.newer === 'file' ? 'Backup neuer' : t.newer === 'local' ? 'Gerät neuer' : 'Unterschied',
      preselect: t.newer === 'file',
      changes: [
        row('Abgleich', value(t.local.truing, combo), value(t.file.truing, combo)),
        row('Abgeglichen am', t.local.truing && t.local.truing.at ? formatShortDate(t.local.truing.at) : '—', t.file.truing && t.file.truing.at ? formatShortDate(t.file.truing.at) : '—'),
        row('Messpunkte verwendet', `${t.local.used} von ${t.local.total}`, `${t.file.used} von ${t.file.total}`)
      ].filter(c => c.from !== c.to)
    };
  });
  openSharedImportModal([{ id: 'truing', key: 'customCombos', label: 'Abgleich', items }], 'Je Zeile: dieses Gerät → Backup',
    (plan, selection) => next(truingPlan.filter((t, i) => selection.has(shareItemKey('truing', i))).map(t => t.id)), {
      title: 'Abgleich unterschiedlich',
      hint: 'Häkchen = Abgleich samt Häkchen „im Abgleich verwenden“ aus dem Backup übernehmen; ohne Häkchen bleibt der dieses Geräts. Neue Messpunkte aus dem Backup kommen in jedem Fall dazu.',
      okLabel: () => 'Weiter',
      allowEmpty: true
    });
}

// Gespeicherte Einstellungen (null = auf diesem Gerät nie gesetzt bzw. Standard)
async function readStoredSettings() {
  const out = {};
  for (const key of SYNC_SETTING_KEYS) out[key] = await dbGetMeta(key, null);
  return out;
}

async function applyImport(parsed, toWrite, stats, settings = {}, takeTruing = []) {
  let importedAmmoCount = 0;
  try {
    // Schnappschuss davor (E4); bricht der Import mittendrin ab, wird alles Geschriebene zurückgesetzt
    const undo = await runImportWithUndo('JSON-Backup', async () => {
      if (toWrite.length) await dbPutSessions(toWrite); // alles oder nichts

      // Stammdaten (Tabelle core/masterLists.js): vorhandene bleiben, neue kommen dazu; Kombinationen bringen Messpunkte
      // (bei gewähltem Abgleich auch den Abgleich) mit, Behördenkontakte: neuerer Stand gewinnt. Listen, die in älteren
      // Backups fehlen (z. B. Optiken, Kombinationen), bleiben unverändert.
      const ammoBefore = store.customAmmo.length;
      for (const key of MASTER_LIST_KEYS) {
        if (!Array.isArray(parsed[key])) continue;
        store[key] = mergeBackupMasterList(key, store[key], parsed[key], { takeTruing });
        await dbSetMeta(key, store[key]);
      }
      importedAmmoCount = store.customAmmo.length - ammoBefore;
      // Schützendaten nur übernehmen, wenn hier noch keine angelegt sind (nichts überschreiben)
      if (!hasShooter(store.shooter) && hasShooter(sanitizeShooter(parsed.shooterProfile))) {
        store.shooter = sanitizeShooter(parsed.shooterProfile);
        await dbSetMeta('shooterProfile', store.shooter);
      }

      // MantisX-IDs gelöschter Einträge: vereinigen (der CSV-Import legt sie nicht erneut an)
      const mantis = mergeBackupMantisIds(store.mantisDeletedIds, parsed.mantisDeletedIds);
      if (mantis.added) {
        store.mantisDeletedIds = mantis.list;
        await dbSetMeta(MANTIS_DELETED_META_KEY, mantis.list);
      }

      // Einstellungen: nur auf diesem Gerät noch nicht gesetzte (planBackupSettings); Store-Schlüssel = Meta-Schlüssel
      for (const [key, value] of Object.entries(settings)) {
        store[key] = value;
        await dbSetMeta(key, value);
      }

      // Einträge (auch ältere ohne IDs) mit den zusammengeführten Stammdaten verknüpfen
      await refreshAfterMasterImport();
    });
    if (store.activeView === 'backup') renderBackupView(); // Schalter, Zeile „Rückgängig“
    showImportToast(`Import: ${stats.added} neu, ${stats.updated} aktualisiert${importedAmmoCount > 0 ? ` • ${importedAmmoCount} Munitions-Datensätze` : ''}`, undo);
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

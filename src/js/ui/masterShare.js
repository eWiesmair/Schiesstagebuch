// Einstellungen → Sicherung: Stammdaten-Datei (nur Stammdaten speichern und weitergeben) und Vorlage der App laden;
// danach Ansichten nachführen (refreshAfterMasterImport, auch nach Backup-Import, Cloud-Abgleich und Rückgängig).
import { dbSetMeta } from '../core/db.js';
import { formatDateTime } from '../core/format.js';
import { getTodayIso } from '../core/model.js';
import { applySharedSelection, buildShareObject, describeSharedImport, hasSharedChanges, isShareFile, planSharedImport } from '../core/share.js';
import { getMasterTemplateUrl } from '../core/appinfo.js';
import { store } from '../store.js';
import { renderAmmoPresetsUI } from './ammo.js';
import { showToast } from './dialogs.js';
import { byId } from './dom.js';
import { renderAllEditorUI } from './editor.js';
import { shareOrDownload } from './export.js';
import { renderHomeView } from './home.js';
import { runImportWithUndo, showImportToast } from './importUndo.js';
import { renderBallisticsUI, renderMasterView } from './master.js';
import { renderProofView } from './proof.js';
import { applyMasterDataChange } from './sessionStore.js';
import { renderBackupView } from './settingsNav.js';
import { openSharedImportModal, sharedImportHint } from './sharedImport.js';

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
export function importSharedMasterData(parsed, sourceLabel = 'Datei') {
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

export function bindMasterShareEvents() {
  byId('btnExportShared').addEventListener('click', exportSharedMasterData);
  byId('btnLoadMasterTemplate').addEventListener('click', loadMasterTemplate);
  document.querySelectorAll('input[name="shareCategory"]').forEach(el => el.addEventListener('change', renderShareSelection));
}

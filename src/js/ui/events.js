// Verknüpft alle Bedienelemente mit ihren Aktionen.
import { ALL_STANDARD_PRESETS, ROUNDS_COUNT, SHOTS_PER_ROUND } from '../core/constants.js';
import { dbClearSessions, dbSetMeta } from '../core/db.js';
import { createEmptyRounds, createNewEditorState, getTodayIso } from '../core/model.js';
import { store } from '../store.js';
import { closeAmmoForm, isAmmoFormOpen, openAmmoForm, renderAmmoPresetsUI, saveAmmoForm, selectAmmoPreset, setAmmoFormError, updateAmmoFormPreview } from './ammo.js';
import { exportCsv, exportJsonBackup, importJsonBackup, linkLocalBackupFile, writeBackupToLinkedFile } from './backup.js';
import { closeConfirm, closeZoomModal, openConfirm, openZoomModal, showToast } from './dialogs.js';
import { markDirty, saveDraftToLocal } from './draft.js';
import { renderAllEditorUI, renderSetupUI, renderTabsUI, renderWeaponPresetsUI, selectWeaponPreset, setScoringMode, switchView } from './editor.js';
import { downloadPng, sharePng } from './export.js';
import { handleBackspace, handleClearSlot, handleHitInput, handleNextRound, selectSlot } from './hits.js';
import { renderLogbookView } from './logbook.js';
import { canvas, renderCanvas, renderCanvasMetaSummary } from './preview.js';
import { confirmDeleteSession, loadSessionIntoEditor, refreshSessionsFromDb, saveCurrentSession, seedSampleSessions, startNewSession } from './sessions.js';
import { renderStatsView } from './statsView.js';

export function bindEvents() {
  // Hauptnavigation
  document.getElementById('navBtnEditor').addEventListener('click', () => switchView('editor'));
  document.getElementById('navBtnLogbook').addEventListener('click', () => switchView('logbook'));
  document.getElementById('navBtnStats').addEventListener('click', () => switchView('stats'));
  document.getElementById('navBtnBackup').addEventListener('click', () => switchView('backup'));
  document.getElementById('btnHeaderNewSession').addEventListener('click', startNewSession);

  // Session-Kontextleiste
  document.getElementById('quickSessionSelect').addEventListener('change', (e) => {
    const id = e.target.value;
    if (!id) return;
    if (id === store.state.id) return;
    loadSessionIntoEditor(id);
  });
  document.getElementById('btnSaveSession').addEventListener('click', () => saveCurrentSession(false));
  document.getElementById('btnSaveAsCopy').addEventListener('click', () => saveCurrentSession(true));
  document.getElementById('btnDeleteCurrentSession').addEventListener('click', () => {
    if (store.state.id) confirmDeleteSession(store.state.id);
  });

  // Editor-Tabs
  document.getElementById('tabBtnHits').addEventListener('click', () => { store.activeTab = 'hits'; renderTabsUI(); });
  document.getElementById('tabBtnSetup').addEventListener('click', () => { store.activeTab = 'setup'; renderTabsUI(); });
  document.getElementById('tabBtnDetails').addEventListener('click', () => { store.activeTab = 'details'; renderTabsUI(); });
  document.getElementById('btnQuickJumpSetup').addEventListener('click', () => { store.activeTab = 'setup'; renderTabsUI(); });

  // Vollbild & Export
  canvas.addEventListener('click', openZoomModal);
  document.getElementById('btnOpenZoom').addEventListener('click', openZoomModal);
  document.getElementById('btnCloseZoom').addEventListener('click', closeZoomModal);
  document.getElementById('zoomModal').addEventListener('click', (e) => { if (e.target.id === 'zoomModal') closeZoomModal(); });
  document.getElementById('btnZoomDownload').addEventListener('click', downloadPng);
  document.getElementById('btnZoomShare').addEventListener('click', sharePng);
  document.getElementById('btnDownloadPng').addEventListener('click', downloadPng);
  document.getElementById('btnSharePng').addEventListener('click', sharePng);

  // Confirm Modal
  document.getElementById('btnConfirmCancel').addEventListener('click', closeConfirm);
  document.getElementById('btnConfirmOk').addEventListener('click', () => {
    const cb = store.confirmCallback;
    closeConfirm();
    if (typeof cb === 'function') cb();
  });

  // Keypad
  document.getElementById('btnKeyBackspace').addEventListener('click', handleBackspace);
  document.getElementById('btnKeyClearSlot').addEventListener('click', handleClearSlot);
  document.getElementById('btnKeyNextRound').addEventListener('click', handleNextRound);

  document.getElementById('quickModeRings').addEventListener('click', () => setScoringMode('rings'));
  document.getElementById('quickModeIpsc').addEventListener('click', () => setScoringMode('ipsc'));

  document.getElementById('btnClearAll').addEventListener('click', () => {
    const modeLabel = store.state.scoringMode === 'ipsc' ? 'IPSC-Treffer' : 'Ring-Treffer';
    openConfirm(
      'Alle Treffer leeren?',
      `Möchtest du alle 50 ${modeLabel} im aktuellen Formular leeren?`,
      () => {
        if (store.state.scoringMode === 'ipsc') store.state.ipscRounds = createEmptyRounds();
        else store.state.ringRounds = createEmptyRounds();
        store.activeRound = 0; store.activeShot = 0;
        markDirty(); renderAllEditorUI();
        showToast('Treffer geleert');
      }
    );
  });

  // Setup
  document.getElementById('selectWeaponPreset').addEventListener('change', (e) => {
    const val = e.target.value;
    if (!val || val === '__custom__') return;
    try {
      const parsed = JSON.parse(val);
      if (parsed && parsed.name) {
        selectWeaponPreset(parsed.name, parsed.icon);
        showToast(`${parsed.name} gewählt`);
      }
    } catch {}
  });

  document.getElementById('inputWeaponName').addEventListener('input', (e) => {
    store.state.weaponName = e.target.value;
    markDirty(); renderCanvas(); renderWeaponPresetsUI(); renderAmmoPresetsUI();
  });

  document.getElementById('btnSaveCustomWeapon').addEventListener('click', async () => {
    const name = store.state.weaponName.trim();
    if (!name) return;
    if (ALL_STANDARD_PRESETS.some(p => p.name.toLowerCase() === name.toLowerCase())) {
      return showToast('Bereits in Standard-Waffen enthalten');
    }
    if (store.customWeapons.some(c => c.name.toLowerCase() === name.toLowerCase())) {
      return showToast('Bereits gespeichert');
    }
    store.customWeapons.push({ name, icon: store.state.weaponIcon });
    await dbSetMeta('customWeapons', store.customWeapons);
    renderWeaponPresetsUI();
    showToast('Als eigene Waffe gespeichert');
  });

  document.getElementById('inputDistance').addEventListener('input', (e) => {
    store.state.distance = e.target.value;
    markDirty(); renderCanvas(); renderSetupUI();
  });
  document.querySelectorAll('.dist-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      store.state.distance = btn.dataset.dist;
      document.getElementById('inputDistance').value = store.state.distance;
      markDirty(); renderAllEditorUI();
    });
  });

  document.getElementById('inputDate').addEventListener('change', (e) => {
    store.state.date = e.target.value; markDirty(); renderAllEditorUI();
  });
  document.getElementById('btnDateToday').addEventListener('click', () => {
    store.state.date = getTodayIso();
    document.getElementById('inputDate').value = store.state.date;
    markDirty(); renderAllEditorUI();
    showToast('Heutiges Datum gesetzt');
  });

  document.querySelectorAll('.weapon-icon-btn').forEach(btn => {
    btn.addEventListener('click', () => { store.state.weaponIcon = btn.dataset.weaponIcon; markDirty(); renderAllEditorUI(); });
  });
  document.querySelectorAll('.target-type-btn').forEach(btn => {
    btn.addEventListener('click', () => { store.state.targetType = btn.dataset.targetType; markDirty(); renderAllEditorUI(); });
  });

  document.getElementById('btnModeRings').addEventListener('click', () => setScoringMode('rings'));
  document.getElementById('btnModeIpsc').addEventListener('click', () => setScoringMode('ipsc'));
  document.getElementById('btnFactorMinor').addEventListener('click', () => { store.state.ipscFactor = 'minor'; markDirty(); renderAllEditorUI(); });
  document.getElementById('btnFactorMajor').addEventListener('click', () => { store.state.ipscFactor = 'major'; markDirty(); renderAllEditorUI(); });

  document.getElementById('toggleSortDesc').addEventListener('change', (e) => { store.state.sortRoundHitsDesc = e.target.checked; markDirty(); renderAllEditorUI(); });
  document.getElementById('toggleShowX').addEventListener('change', (e) => { store.state.showXCount = e.target.checked; markDirty(); renderAllEditorUI(); });

  // Tagebuch-Details Inputs
  ['inputAmmo', 'inputLocation', 'inputPosition', 'inputNotes'].forEach(id => {
    const propMap = { inputAmmo: 'ammo', inputLocation: 'location', inputPosition: 'position', inputNotes: 'notes' };
    document.getElementById(id).addEventListener('input', (e) => {
      store.state[propMap[id]] = e.target.value;
      markDirty();
      renderCanvasMetaSummary();
      if (id === 'inputAmmo') renderAmmoPresetsUI();
    });
  });

  // Munitions-Datensätze
  document.getElementById('btnNewAmmo').addEventListener('click', () => {
    if (isAmmoFormOpen() && store.ammoEditId === null) closeAmmoForm();
    else openAmmoForm(null);
  });
  document.getElementById('btnAmmoFormClose').addEventListener('click', closeAmmoForm);
  document.getElementById('btnAmmoFormCancel').addEventListener('click', closeAmmoForm);
  document.getElementById('btnAmmoFormSave').addEventListener('click', saveAmmoForm);
  document.querySelectorAll('.ammo-form-input').forEach(inp => {
    inp.addEventListener('input', () => { setAmmoFormError(''); updateAmmoFormPreview(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveAmmoForm(); }
    });
  });
  document.getElementById('selectAmmoPreset').addEventListener('change', (e) => {
    const rec = store.customAmmo.find(a => a.id === e.target.value);
    if (!rec) return;
    selectAmmoPreset(rec);
    showToast(`${rec.name} gewählt`);
  });

  // Tagebuch-Filter
  ['filterSearch', 'filterWeapon', 'filterDistance', 'filterMode', 'filterSort'].forEach(id => {
    const ev = id === 'filterSearch' ? 'input' : 'change';
    document.getElementById(id).addEventListener(ev, renderLogbookView);
  });
  document.getElementById('btnResetFilters').addEventListener('click', () => {
    document.getElementById('filterSearch').value = '';
    document.getElementById('filterWeapon').value = '';
    document.getElementById('filterDistance').value = '';
    document.getElementById('filterMode').value = '';
    document.getElementById('filterSort').value = 'date_desc';
    renderLogbookView();
  });
  document.getElementById('btnEmptyNewSession').addEventListener('click', startNewSession);
  document.getElementById('btnEmptyLoadSamples').addEventListener('click', seedSampleSessions);

  // Statistik-Filter & Chart-Metrik
  ['statsFilterWeapon', 'statsFilterDistance', 'statsFilterMode'].forEach(id => {
    document.getElementById(id).addEventListener('change', renderStatsView);
  });
  document.querySelectorAll('.chart-metric-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      store.chartMetric = btn.dataset.metric;
      renderStatsView();
    });
  });

  // Daten & Backup
  document.getElementById('btnExportJson').addEventListener('click', exportJsonBackup);
  document.getElementById('inputImportJson').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) importJsonBackup(file);
    e.target.value = '';
  });
  document.getElementById('btnExportCsv').addEventListener('click', exportCsv);
  document.getElementById('btnLinkBackupFile').addEventListener('click', linkLocalBackupFile);
  document.getElementById('btnSyncNowFile').addEventListener('click', () => writeBackupToLinkedFile(false));
  document.getElementById('btnSeedSamples').addEventListener('click', seedSampleSessions);
  document.getElementById('btnWipeDatabase').addEventListener('click', () => {
    openConfirm(
      'Gesamtes Tagebuch löschen?',
      'Alle gespeicherten Trainings werden unwiderruflich aus der lokalen Datenbank gelöscht. Erstelle vorher ein JSON-Backup.',
      async () => {
        await dbClearSessions();
        store.state = createNewEditorState();
        store.isDirty = false;
        saveDraftToLocal();
        await refreshSessionsFromDb();
        renderAllEditorUI();
        showToast('Datenbank geleert');
      }
    );
  });

  // Tastatursteuerung
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      if (store.activeView === 'editor') {
        e.preventDefault();
        saveCurrentSession(false);
      }
      return;
    }

    if (e.key === 'Escape') {
      const confirmOpen = !document.getElementById('confirmModal').classList.contains('hidden');
      const zoomOpen = !document.getElementById('zoomModal').classList.contains('hidden');
      if (!confirmOpen && !zoomOpen && isAmmoFormOpen()) closeAmmoForm();
      closeZoomModal();
      closeConfirm();
      return;
    }

    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (store.activeView !== 'editor' || store.activeTab !== 'hits') return;

    if (e.key === 'Backspace') { e.preventDefault(); handleBackspace(); return; }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (store.activeShot < SHOTS_PER_ROUND - 1) selectSlot(store.activeRound, store.activeShot + 1, true);
      else if (store.activeRound < ROUNDS_COUNT - 1) selectSlot(store.activeRound + 1, 0, true);
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (store.activeShot > 0) selectSlot(store.activeRound, store.activeShot - 1, true);
      else if (store.activeRound > 0) selectSlot(store.activeRound - 1, SHOTS_PER_ROUND - 1, true);
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); selectSlot(store.activeRound + 1, store.activeShot, true); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); selectSlot(store.activeRound - 1, store.activeShot, true); return; }

    const k = e.key.toUpperCase();
    if (store.state.scoringMode === 'ipsc') {
      if (['A', 'C', 'D', 'M'].includes(k)) { e.preventDefault(); handleHitInput(k); }
    } else {
      if (k === 'X') { e.preventDefault(); handleHitInput('X'); }
      else if (/^[0-9]$/.test(k)) { e.preventDefault(); handleHitInput(k); }
      else if (k === 'T' || e.key === '+' || e.key === '*') { e.preventDefault(); handleHitInput('10'); }
    }
  });

  // Warnung bei Browser-Tab schließen mit ungespeicherten Daten
  window.addEventListener('beforeunload', (e) => {
    if (store.isDirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

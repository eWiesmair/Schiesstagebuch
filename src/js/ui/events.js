// Verknüpft alle Bedienelemente mit ihren Aktionen.
import { dbClearSessions } from '../core/db.js';
import { createNewEditorState, getTargetPlan, getTodayIso, normalizeRows } from '../core/model.js';
import { getRingMax, getRoundsCount, getShotsPerRound } from '../core/scoring.js';
import { store } from '../store.js';
import { closeAmmoForm, isAmmoFormOpen, selectAmmoById } from './ammo.js';
import { exportCsv, exportJsonBackup, importJsonBackup, linkLocalBackupFile, writeBackupToLinkedFile } from './backup.js';
import { closeConfirm, closeZoomModal, openConfirm, openZoomModal, showToast } from './dialogs.js';
import { applyFormat, applyIpscFormat, applyRingMax, setSessionType, updateCompetitionField } from './discipline.js';
import { markDirty, saveDraftToLocal } from './draft.js';
import { renderAllEditorUI, renderSetupUI, renderTabsUI, selectRangeById, selectScoringProfileById, selectWeaponById, selectWeaponCaliber, switchView } from './editor.js';
import {
  closePngModal, downloadPng, downloadReport, downloadZoom, enableRepeatDownloads, openPngModal, openReportView,
  sharePng, shareReport, shareZoom
} from './export.js';
import { getKeypadTokens, handleBackspace, setIpscTime, stepIpscPenalty, handleClearSlot, handleHitInput, handleNextRound, selectSlot, stepBack, stepForward } from './hits.js';
import { renderLogbookView, toggleFilterPanel } from './logbook.js';
import { canvas, renderCanvas } from './preview.js';
import { confirmDeleteSession, openCaptureFromHome, refreshSessionsFromDb, saveCurrentSession, startNewSession } from './sessions.js';
import { renderStatsView } from './statsView.js';

export function bindEvents() {
  // Navigation: Logo links oben -> Home-Screen, von dort in die Bereiche
  [
    ['btnHeaderHome', 'home'], ['homeTileLogbook', 'logbook'],
    ['homeTileMaster', 'master'], ['homeTileStats', 'stats'], ['homeTileBackup', 'backup']
  ].forEach(([id, view]) => document.getElementById(id).addEventListener('click', () => switchView(view)));
  document.getElementById('homeTileEditor').addEventListener('click', openCaptureFromHome);
  document.getElementById('btnHeaderNewSession').addEventListener('click', startNewSession);
  document.getElementById('btnLogbookNewSession').addEventListener('click', startNewSession);

  document.getElementById('btnSaveSession').addEventListener('click', () => saveCurrentSession(false));
  document.getElementById('btnSaveAsCopy').addEventListener('click', () => saveCurrentSession(true));
  document.getElementById('btnDeleteCurrentSession').addEventListener('click', () => {
    if (store.state.id) confirmDeleteSession(store.state.id);
  });

  // Editor-Tabs
  document.getElementById('tabBtnHits').addEventListener('click', () => { store.activeTab = 'hits'; renderTabsUI(); });
  document.getElementById('tabBtnSetup').addEventListener('click', () => { store.activeTab = 'setup'; renderTabsUI(); });
  document.getElementById('btnQuickJumpSetup').addEventListener('click', () => { store.activeTab = 'setup'; renderTabsUI(); });

  // Vollbild & Export
  canvas.addEventListener('click', openZoomModal);
  document.getElementById('btnOpenZoom').addEventListener('click', openZoomModal);
  document.getElementById('btnCloseZoom').addEventListener('click', closeZoomModal);
  document.getElementById('zoomModal').addEventListener('click', (e) => { if (e.target.id === 'zoomModal') closeZoomModal(); });
  document.getElementById('btnZoomDownload').addEventListener('click', downloadZoom);
  document.getElementById('btnZoomShare').addEventListener('click', shareZoom);
  enableRepeatDownloads();
  // PNG erstellen (Ergebnis-Grafik / Bewerbsbericht – teilen oder speichern)
  document.getElementById('btnCreatePng').addEventListener('click', openPngModal);
  document.getElementById('btnPngClose').addEventListener('click', closePngModal);
  document.getElementById('pngModal').addEventListener('click', (e) => { if (e.target.id === 'pngModal') closePngModal(); });
  document.getElementById('btnPngShare').addEventListener('click', sharePng);
  document.getElementById('btnPngDownload').addEventListener('click', downloadPng);
  document.getElementById('btnReportShare').addEventListener('click', shareReport);
  document.getElementById('btnReportDownload').addEventListener('click', downloadReport);
  document.getElementById('btnPngView').addEventListener('click', () => { closePngModal(); openZoomModal(); });
  document.getElementById('btnReportView').addEventListener('click', openReportView);

  // Confirm Modal
  document.getElementById('btnConfirmCancel').addEventListener('click', () => {
    const cb = store.confirmCancelCallback;
    closeConfirm();
    if (typeof cb === 'function') cb();
  });
  document.getElementById('btnConfirmOk').addEventListener('click', () => {
    const cb = store.confirmCallback;
    closeConfirm();
    if (typeof cb === 'function') cb();
  });

  // Keypad
  document.getElementById('btnKeyBackspace').addEventListener('click', handleBackspace);
  document.getElementById('btnKeyClearSlot').addEventListener('click', handleClearSlot);
  document.getElementById('btnKeyNextRound').addEventListener('click', handleNextRound);

  document.getElementById('btnClearAll').addEventListener('click', () => {
    const isIpscMode = store.state.scoringMode === 'ipsc';
    openConfirm(
      'Alle Treffer leeren?',
      isIpscMode
        ? 'Alle Treffer sowie Zeit, No-Shoots und Verfahrensfehler dieser Aktivität zurücksetzen?'
        : 'Möchtest du alle eingetragenen Treffer dieser Aktivität leeren?',
      () => {
        store.state.rounds = normalizeRows([], getTargetPlan(store.state));
        if (isIpscMode) Object.assign(store.state, { ipscTime: '', ipscNoShoots: 0, ipscProcedurals: 0 });
        store.activeRound = 0; store.activeShot = 0;
        markDirty(); renderAllEditorUI();
        showToast('Treffer geleert');
      }
    );
  });

  // IPSC: Zeit & Strafen
  document.getElementById('inputIpscTime').addEventListener('input', (e) => setIpscTime(e.target.value));
  document.getElementById('inputIpscTime').addEventListener('change', () => renderAllEditorUI());
  document.querySelectorAll('.ipsc-step-btn').forEach(btn => {
    btn.addEventListener('click', () => stepIpscPenalty(btn.dataset.field, Number(btn.dataset.delta)));
  });

  // Setup: Art & Ablauf
  document.querySelectorAll('.session-type-btn').forEach(btn => {
    btn.addEventListener('click', () => setSessionType(btn.dataset.sessionType));
  });
  document.getElementById('inputRoundsCount').addEventListener('change', (e) => {
    applyFormat(e.target.value, getShotsPerRound(store.state));
  });
  document.getElementById('inputShotsPerRound').addEventListener('change', (e) => {
    applyFormat(getRoundsCount(store.state), e.target.value);
  });
  document.getElementById('inputRingMax').addEventListener('change', (e) => applyRingMax(e.target.value));
  [['inputPaperTargets', 'paperTargets'], ['inputHitsPerPaper', 'hitsPerPaper'], ['inputSteelTargets', 'steelTargets']].forEach(([id, key]) => {
    document.getElementById(id).addEventListener('change', (e) => applyIpscFormat({ [key]: e.target.value }));
  });
  [
    ['inputCompetitionName', 'competitionName'],
    ['inputPlacement', 'placement'],
    ['inputParticipants', 'participants'],
    ['inputCompetitionReport', 'competitionReport']
  ].forEach(([id, field]) => {
    document.getElementById(id).addEventListener('input', (e) => updateCompetitionField(field, e.target.value));
  });

  // Setup: Waffe & Wertungsmodus (aus den Stammdaten)
  document.getElementById('selectWeapon').addEventListener('change', (e) => {
    if (e.target.value === '__current__') return;
    selectWeaponById(e.target.value);
  });
  document.getElementById('weaponCaliberChips').addEventListener('click', (e) => {
    const btn = e.target.closest('.weapon-caliber-chip');
    if (btn) selectWeaponCaliber(btn.dataset.caliber);
  });
  document.getElementById('selectScoringProfile').addEventListener('change', (e) => selectScoringProfileById(e.target.value));

  document.getElementById('inputDistance').addEventListener('input', (e) => {
    store.state.distance = e.target.value;
    markDirty(); renderCanvas(); renderSetupUI();
  });
  // Distanz-Schnellauswahl (Chips werden je nach Schießstand neu aufgebaut)
  document.getElementById('distChips').addEventListener('click', (e) => {
    const btn = e.target.closest('.dist-chip');
    if (!btn) return;
    store.state.distance = btn.dataset.dist;
    document.getElementById('inputDistance').value = store.state.distance;
    markDirty(); renderAllEditorUI();
  });

  // Schießstand (aus den Stammdaten)
  document.getElementById('selectRange').addEventListener('change', (e) => {
    if (e.target.value === '__current__') return;
    selectRangeById(e.target.value);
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

  // Munition (Setup)
  document.getElementById('selectAmmoPreset').addEventListener('change', (e) => {
    if (e.target.value === '__current__') return;
    selectAmmoById(e.target.value);
  });

  // Tagebuch-Filter
  ['filterSearch', 'filterWeapon', 'filterDistance', 'filterMode', 'filterType', 'filterSort'].forEach(id => {
    const ev = id === 'filterSearch' ? 'input' : 'change';
    document.getElementById(id).addEventListener(ev, renderLogbookView);
  });
  document.getElementById('btnToggleFilters').addEventListener('click', toggleFilterPanel);
  document.getElementById('btnResetFilters').addEventListener('click', () => {
    document.getElementById('filterSearch').value = '';
    document.getElementById('filterWeapon').value = '';
    document.getElementById('filterDistance').value = '';
    document.getElementById('filterMode').value = '';
    document.getElementById('filterType').value = '';
    document.getElementById('filterSort').value = 'date_desc';
    renderLogbookView();
  });
  document.getElementById('btnEmptyNewSession').addEventListener('click', startNewSession);

  // Statistik-Filter & Chart-Metrik
  ['statsFilterWeapon', 'statsFilterDistance', 'statsFilterMode', 'statsFilterType'].forEach(id => {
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
      closePngModal();
      closeConfirm();
      return;
    }

    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (store.activeView !== 'editor' || store.activeTab !== 'hits') return;

    if (e.key === 'Backspace') { e.preventDefault(); handleBackspace(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); stepForward(); selectSlot(store.activeRound, store.activeShot, true); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepBack(); selectSlot(store.activeRound, store.activeShot, true); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); selectSlot(store.activeRound + 1, store.activeShot, true); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); selectSlot(store.activeRound - 1, store.activeShot, true); return; }

    const k = e.key.toUpperCase();
    if (store.state.scoringMode === 'ipsc') {
      const token = k === 'N' ? 'N/A' : k;
      if (getKeypadTokens().includes(token)) { e.preventDefault(); handleHitInput(token); }
    } else {
      // Tastatur: 0–9 direkt, T/+/* = 10, E = 11 (Elf); nur Werte bis zum Höchstwert
      const ringMax = getRingMax(store.state);
      let token = null;
      if (k === 'X') token = 'X';
      else if (/^[0-9]$/.test(k)) token = k;
      else if (k === 'T' || e.key === '+' || e.key === '*') token = '10';
      else if (k === 'E') token = '11';
      if (token && (token === 'X' || Number(token) <= ringMax)) { e.preventDefault(); handleHitInput(token); }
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

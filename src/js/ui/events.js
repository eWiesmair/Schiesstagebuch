// Verknüpft alle Bedienelemente mit ihren Aktionen.
import { createNewEditorState, getTargetPlan, getTodayIso, normalizeRows } from '../core/model.js';
import { getRingMax, getRoundsCount, getShotsPerRound } from '../core/scoring.js';
import { store } from '../store.js';
import { selectAmmoById } from './ammo.js';
import { closeAmmoForm } from './master/ammo.js';
import {
  exportJsonBackup, exportSharedMasterData, importJsonBackup, loadMasterTemplate, refreshAfterMasterImport, renderShareSelection
} from './backup.js';
import { bindImportUndoEvents, setImportUndoRefresh } from './importUndo.js';
import { bindBallisticsEvents } from './ballistics.js';
import { closeTopOverlay } from './backButton.js';
import { bindCollapsibleSections } from './collapsible.js';
import { settingsBackTarget } from './settingsNav.js';
import { closeConfirm, closeZoomModal, deleteWithUndo, openZoomModal, showToast } from './dialogs.js';
import { applyFormat, applyIpscFormat, renderDisciplineUI, setWithFormat, updateCompetitionField } from './discipline.js';
import { byId, CURRENT_OPTION } from './dom.js';
import { bindSensorEvents } from './sensor.js';
import { markDirty, saveDraftToLocal } from './draft.js';
import { renderAllEditorUI, renderSetupUI, renderTabsUI, selectRangeById, selectScoringProfileById, selectWeaponById, selectWeaponCaliber, switchView } from './editor.js';
import {
  closePngModal, downloadPlotPng, downloadPng, downloadReport, downloadZoom, enableRepeatDownloads, openPlotView, openPngModal, openReportView
} from './export.js';
import { getKeypadTokens, handleBackspace, setIpscTime, stepIpscPenalty, handleClearSlot, handleHitInput, handleNextRound, selectSlot, stepBack, stepForward } from './hits.js';
import { FILTER_IDS, renderLogbookView, resetLogbookPaging, showMoreLogbookEntries, toggleFilterPanel } from './logbook.js';
import { gotoMaster } from './master.js';
import { closeComboForm, openComboForm } from './master/combos.js';
import { closeOpticForm } from './master/optics.js';
import { closeClubForm, closeShooterForm } from './master/people.js';
import { closeProfileForm } from './master/profiles.js';
import { closeRangeForm } from './master/ranges.js';
import { closeTargetForm } from './master/targets.js';
import { closeWeaponForm } from './master/weapons.js';
import { closeAuthorityForm } from './proof.js';
import { canvas, renderCanvas } from './preview.js';
import { confirmDeleteSession, openCaptureFromHome, returnFromEditorToEntry, saveCurrentSession, startNewSession } from './sessions.js';
import { bindSetupCards, openAllSetupCards } from './setupCards.js';
import { confirmEmptyTrash, moveSessionsToTrash, restoreSessionsFromTrash } from './trash.js';
import { isShotPlotOpen } from './shotPlot.js';
import { renderStatsView } from './statsView.js';

export function bindEvents() {
  // Navigation: Logo links oben -> Home-Screen, von dort in die Bereiche
  [
    ['btnHeaderHome', 'home'], ['homeTileLogbook', 'logbook'], ['homeRowLogbook', 'logbook'],
    ['homeTileMaster', 'master'], ['homeTileStats', 'stats'], ['homeTileProof', 'proof'],
    ['homeTileBackup', 'backup'], ['homeTrendLink', 'stats'], ['homeRecentAll', 'logbook']
  ].forEach(([id, view]) => byId(id).addEventListener('click', () => switchView(view)));
  byId('homeTileEditor').addEventListener('click', openCaptureFromHome);
  // Ballistik: ohne Kombination direkt zu Stammdaten → Kombinationen
  byId('homeTileBallistics').addEventListener('click', () => {
    if (store.customCombos.length) switchView('ballistics');
    else gotoMaster('combos');
  });
  bindBallisticsEvents((comboId) => {
    gotoMaster('combos');
    openComboForm(comboId || null);
  }, () => switchView('backup:features', { openSection: 'backupFeatures' }));
  byId('homeAboutLink').addEventListener('click', () => {
    switchView('backup:about');
  });
  byId('btnHeaderNewSession').addEventListener('click', startNewSession);
  byId('btnLogbookNewSession').addEventListener('click', startNewSession);

  byId('btnEditorBack').addEventListener('click', returnFromEditorToEntry);
  byId('btnSaveSession').addEventListener('click', () => saveCurrentSession(false));
  byId('btnSaveAsCopy').addEventListener('click', () => saveCurrentSession(true));
  byId('btnDeleteCurrentSession').addEventListener('click', () => {
    if (store.state.id) confirmDeleteSession(store.state.id);
  });

  // Editor-Tabs
  byId('tabBtnHits').addEventListener('click', () => { store.activeTab = 'hits'; renderTabsUI(); });
  byId('tabBtnSetup').addEventListener('click', () => { store.activeTab = 'setup'; renderTabsUI(); });
  // Setup-Karten auf-/zuklappen (Zustand bleibt beim Wechsel Treffer ↔ Setup)
  bindSetupCards();

  // Vollbild & Export
  canvas.addEventListener('click', openZoomModal);
  byId('btnOpenZoom').addEventListener('click', openZoomModal);
  byId('btnCloseZoom').addEventListener('click', closeZoomModal);
  byId('zoomModal').addEventListener('click', (e) => { if (e.target.id === 'zoomModal') closeZoomModal(); });
  byId('btnZoomDownload').addEventListener('click', downloadZoom);
  enableRepeatDownloads();
  // PNG erstellen (Ergebnis-Grafik / Bewerbsbericht – speichern oder ansehen)
  byId('btnCreatePng').addEventListener('click', openPngModal);
  byId('btnPngClose').addEventListener('click', closePngModal);
  byId('pngModal').addEventListener('click', (e) => { if (e.target.id === 'pngModal') closePngModal(); });
  byId('btnPngDownload').addEventListener('click', downloadPng);
  byId('btnReportDownload').addEventListener('click', downloadReport);
  byId('btnPngView').addEventListener('click', () => { closePngModal(); openZoomModal(); });
  byId('btnReportView').addEventListener('click', openReportView);
  byId('btnPlotPngDownload').addEventListener('click', downloadPlotPng);
  byId('btnPlotPngView').addEventListener('click', openPlotView);

  // Confirm Modal
  byId('btnConfirmCancel').addEventListener('click', () => {
    const cb = store.confirmCancelCallback;
    closeConfirm();
    if (typeof cb === 'function') cb();
  });
  byId('btnConfirmOk').addEventListener('click', () => {
    const cb = store.confirmCallback;
    closeConfirm();
    if (typeof cb === 'function') cb();
  });

  // Keypad
  byId('btnKeyBackspace').addEventListener('click', handleBackspace);
  byId('btnKeyClearSlot').addEventListener('click', handleClearSlot);
  byId('btnKeyNextRound').addEventListener('click', handleNextRound);

  byId('btnClearAll').addEventListener('click', () => {
    const st = store.state;
    const mode = st.scoringMode;
    const isIpscMode = mode === 'ipsc';
    const before = JSON.parse(JSON.stringify({ rounds: st.rounds, ipscTime: st.ipscTime, ipscNoShoots: st.ipscNoShoots, ipscProcedurals: st.ipscProcedurals }));
    deleteWithUndo({
      title: 'Alle Treffer leeren?',
      message: isIpscMode
        ? 'Alle Treffer sowie Zeit, No-Shoots und Verfahrensfehler dieser Aktivität zurücksetzen?'
        : 'Alle eingetragenen Treffer dieser Aktivität leeren?',
      okLabel: 'Treffer leeren',
      done: 'Treffer geleert',
      undone: 'Treffer wiederhergestellt',
      remove: () => {
        st.rounds = normalizeRows([], getTargetPlan(st));
        if (isIpscMode) Object.assign(st, { ipscTime: '', ipscNoShoots: 0, ipscProcedurals: 0 });
        store.activeRound = 0; store.activeShot = 0;
        markDirty(); renderAllEditorUI();
      },
      // nur, solange dieselbe Aktivität mit gleichem Ablauf offen ist
      undo: () => {
        if (store.state !== st || st.scoringMode !== mode) return false;
        Object.assign(st, isIpscMode ? before : { rounds: before.rounds });
        st.rounds = normalizeRows(st.rounds, getTargetPlan(st));
        markDirty(); renderAllEditorUI();
        return true;
      }
    });
  });

  // IPSC: Zeit & Strafen
  byId('inputIpscTime').addEventListener('input', (e) => setIpscTime(e.target.value));
  byId('inputIpscTime').addEventListener('change', () => renderAllEditorUI());
  document.querySelectorAll('.ipsc-step-btn').forEach(btn => {
    btn.addEventListener('click', () => stepIpscPenalty(btn.dataset.field, Number(btn.dataset.delta)));
  });

  // Setup: Ablauf (die Buttons der Art legt discipline.js samt Klick-Handler an)
  byId('inputRoundsCount').addEventListener('change', (e) => {
    applyFormat(e.target.value, getShotsPerRound(store.state));
  });
  byId('inputShotsPerRound').addEventListener('change', (e) => {
    applyFormat(getRoundsCount(store.state), e.target.value);
  });
  byId('inputWithFormat').addEventListener('change', (e) => setWithFormat(e.target.checked));
  bindSensorEvents();
  [['inputPaperTargets', 'paperTargets'], ['inputHitsPerPaper', 'hitsPerPaper'], ['inputSteelTargets', 'steelTargets']].forEach(([id, key]) => {
    byId(id).addEventListener('change', (e) => applyIpscFormat({ [key]: e.target.value }));
  });
  [
    ['inputCompetitionName', 'competitionName'],
    ['inputPlacement', 'placement'],
    ['inputParticipants', 'participants'],
    ['inputAwardResult', 'awardResult'],
    ['inputAwardMax', 'awardMax'],
    ['inputManualHitFactor', 'manualHitFactor'],
    ['inputShotCount', 'shotCount'],
    ['inputCompetitionReport', 'competitionReport']
  ].forEach(([id, field]) => {
    byId(id).addEventListener('input', (e) => updateCompetitionField(field, e.target.value));
  });
  // bereinigten Wert anzeigen
  ['inputAwardResult', 'inputAwardMax', 'inputManualHitFactor'].forEach(id => byId(id).addEventListener('change', () => renderDisciplineUI()));

  // Setup: Waffe & Wertungsmodus (aus den Stammdaten)
  byId('selectWeapon').addEventListener('change', (e) => {
    if (e.target.value === CURRENT_OPTION) return;
    selectWeaponById(e.target.value);
  });
  byId('weaponCaliberChips').addEventListener('click', (e) => {
    const btn = e.target.closest('.weapon-caliber-chip');
    if (btn) selectWeaponCaliber(btn.dataset.caliber);
  });
  byId('selectScoringProfile').addEventListener('change', (e) => selectScoringProfileById(e.target.value));

  byId('inputDistance').addEventListener('input', (e) => {
    store.state.distance = e.target.value;
    markDirty(); renderCanvas(); renderSetupUI();
  });
  // Distanz-Schnellauswahl (Chips werden je nach Schießstand neu aufgebaut)
  byId('distChips').addEventListener('click', (e) => {
    const btn = e.target.closest('.dist-chip');
    if (!btn) return;
    store.state.distance = btn.dataset.dist;
    byId('inputDistance').value = store.state.distance;
    markDirty(); renderAllEditorUI();
  });

  // Schießstand (aus den Stammdaten)
  byId('selectRange').addEventListener('change', (e) => {
    if (e.target.value === CURRENT_OPTION) return;
    selectRangeById(e.target.value);
  });

  byId('inputDate').addEventListener('change', (e) => {
    store.state.date = e.target.value; markDirty(); renderAllEditorUI();
  });
  byId('btnDateToday').addEventListener('click', () => {
    store.state.date = getTodayIso();
    byId('inputDate').value = store.state.date;
    markDirty(); renderAllEditorUI();
    showToast('Heutiges Datum gesetzt');
  });

  // Munition (Setup)
  byId('selectAmmoPreset').addEventListener('change', (e) => {
    if (e.target.value === CURRENT_OPTION) return;
    selectAmmoById(e.target.value);
  });

  // Tagebuch-Filter
  // Neue Suche/Filter/Sortierung: wieder ab der ersten Seite anzeigen
  ['filterSearch', ...FILTER_IDS, 'filterSort'].forEach(id => {
    const ev = id === 'filterSearch' ? 'input' : 'change';
    byId(id).addEventListener(ev, () => { resetLogbookPaging(); renderLogbookView(); });
  });
  byId('btnLogbookMore').addEventListener('click', showMoreLogbookEntries);
  byId('btnToggleFilters').addEventListener('click', toggleFilterPanel);
  byId('btnResetFilters').addEventListener('click', () => {
    ['filterSearch', ...FILTER_IDS].forEach(id => { byId(id).value = ''; });
    byId('filterSort').value = 'date_desc';
    resetLogbookPaging();
    renderLogbookView();
  });
  byId('btnEmptyNewSession').addEventListener('click', startNewSession);

  // Statistik-Filter & Chart-Metrik
  ['statsFilterWeapon', 'statsFilterDistance', 'statsFilterMode', 'statsFilterType'].forEach(id => {
    byId(id).addEventListener('change', renderStatsView);
  });
  document.querySelectorAll('.chart-metric-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      store.chartMetric = btn.dataset.metric;
      renderStatsView();
    });
  });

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
  // Startseite, neue App ohne Wertungsmodi: Vorlage laden oder zu den Wertungsmodi
  byId('btnHomeLoadTemplate').addEventListener('click', loadMasterTemplate);
  byId('btnHomeCreateProfile').addEventListener('click', () => gotoMaster('profiles'));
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

  // Tastatursteuerung
  // Escape: oberstes offenes Fenster schließen (gleiche Reihenfolge wie die Zurück-Taste, ui/backButton.js);
  // ist keines offen, die offenen Formulare der aktuellen Ansicht
  const VIEW_FORMS = {
    master: [['weaponForm', closeWeaponForm], ['ammoForm', closeAmmoForm], ['opticForm', closeOpticForm], ['comboForm', closeComboForm],
      ['rangeForm', closeRangeForm], ['targetForm', closeTargetForm], ['profileForm', closeProfileForm], ['shooterForm', closeShooterForm],
      ['clubForm', closeClubForm]],
    proof: [['authorityForm', closeAuthorityForm]]
  };
  const closeOpenForms = () => (VIEW_FORMS[store.activeView] || []).forEach(([id, close]) => {
    if (!byId(id).classList.contains('hidden')) close();
  });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      if (store.activeView === 'editor') {
        e.preventDefault();
        saveCurrentSession(false);
      }
      return;
    }

    if (e.key === 'Escape') {
      if (!closeTopOverlay()) closeOpenForms();
      return;
    }

    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (store.activeView !== 'editor' || store.activeTab !== 'hits') return;
    if (isShotPlotOpen()) return; // Trefferbild offen: Tasten nicht ins Raster tippen

    if (e.key === 'Backspace') { e.preventDefault(); handleBackspace(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); stepForward(); selectSlot(store.activeRound, store.activeShot, true); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepBack(); selectSlot(store.activeRound, store.activeShot, true); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); selectSlot(store.activeRound + 1, store.activeShot, true); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); selectSlot(store.activeRound - 1, store.activeShot, true); return; }

    const k = e.key.toUpperCase();
    if (store.state.scoringMode === 'plates') {
      // Fallscheiben: S/T/1 = getroffen, M/F/0 = Fehler
      const token = { S: 'S', T: 'S', 1: 'S', M: 'M', F: 'M', 0: 'M' }[k];
      if (token) { e.preventDefault(); handleHitInput(token); }
    } else if (store.state.scoringMode === 'ipsc') {
      const token = k === 'N' ? 'N/A' : k;
      if (getKeypadTokens().includes(token)) { e.preventDefault(); handleHitInput(token); }
    } else {
      // Tastatur: 0–9 direkt, T/+/* = 10, E = 11 (Elf); nur Werte bis zum Höchstwert; N = nicht gewertet
      const ringMax = getRingMax(store.state);
      let token = null;
      if (k === 'N') { e.preventDefault(); handleHitInput('N/A'); return; }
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

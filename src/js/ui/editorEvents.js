// Bedienelemente des Editors: Speichern/Zurück, Tabs, Tastenfeld, Setup-Felder, Tastatur, Warnung beim Schließen.
import { clearRows, getTargetPlan, getTodayIso, normalizeRows } from '../core/model.js';
import { getRoundsCount, getShotsPerRound, isGroup } from '../core/scoring.js';
import { usesStages } from '../core/stages.js';
import { store } from '../store.js';
import { bindFeelingEvents } from './feeling.js';
import { selectAmmoById } from './ammo.js';
import { deleteWithUndo } from './dialogs.js';
import { applyFormat, renderDisciplineUI, setWithFormat, updateCompetitionField } from './discipline.js';
import { byId, CURRENT_OPTION } from './dom.js';
import { bindSensorEvents } from './sensor.js';
import { markDirty, onDirtyChange } from './draft.js';
import { commitEditorChange } from './editorChange.js';
import { renderAllEditorUI, renderSessionStatusUI, renderTabsUI } from './editor.js';
import { renderSetupUI, selectRangeById, selectScoringProfileById, selectWeaponById, selectWeaponCaliber, setStanceField } from './editorSetup.js';
import { keyToken, handleBackspace, handleClearSlot, handleHitInput, handleNextRound, selectSlot, stepBack, stepForward } from './hits.js';
import { renderCanvas } from './preview.js';
import { confirmDeleteSession, returnFromEditorToEntry, saveCurrentSession } from './editorSession.js';
import { handleRemoveRound } from './roundEdit.js';
import { bindSetupCards } from './setupCards.js';
import { isShotPlotOpen } from './shotPlot.js';
import { bindStageEvents, clearStage } from './stageEdit.js';
import { showsHitGrid } from './stages.js';
import { registerView } from './router.js';

export function bindEditorEvents() {
  // Erfassen zeichnet sich bei jeder Änderung selbst; über refreshView nur, wenn der Eintrag von außen ersetzt wurde
  registerView('editor', { render: renderAllEditorUI, open: () => {} });
  onDirtyChange(renderSessionStatusUI); // Status-Pille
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

  // Keypad
  byId('btnKeyBackspace').addEventListener('click', handleBackspace);
  byId('btnKeyClearSlot').addEventListener('click', handleClearSlot);
  byId('btnKeyNextRound').addEventListener('click', handleNextRound);
  byId('btnRemoveRound').addEventListener('click', handleRemoveRound);

  byId('btnClearAll').addEventListener('click', () => {
    const st = store.state;
    const mode = st.scoringMode;
    if (usesStages(st)) { clearStage(); return; }
    const before = st.rounds;
    const plots = st.shotPlots;
    deleteWithUndo({
      title: 'Alle Treffer leeren?',
      message: 'Alle eingetragenen Treffer dieses Eintrags entfernen?',
      okLabel: 'Treffer leeren',
      done: 'Treffer geleert',
      undone: 'Treffer wiederhergestellt',
      remove: () => {
        st.rounds = clearRows(before);
        st.shotPlots = [];
        store.activeRound = 0; store.activeShot = 0;
        commitEditorChange();
      },
      // nur, solange derselbe Eintrag mit gleichem Ablauf offen ist
      undo: () => {
        if (store.state !== st || st.scoringMode !== mode) return false;
        st.rounds = normalizeRows(before, getTargetPlan(st));
        st.shotPlots = plots;
        commitEditorChange();
        return true;
      }
    });
  });

  bindStageEvents();

  // Setup: Ablauf (die Buttons der Art legt discipline.js samt Klick-Handler an)
  byId('inputRoundsCount').addEventListener('change', (e) => {
    applyFormat(e.target.value, getShotsPerRound(store.state));
  });
  byId('inputShotsPerRound').addEventListener('change', (e) => {
    applyFormat(getRoundsCount(store.state), e.target.value);
  });
  byId('inputWithFormat').addEventListener('change', (e) => setWithFormat(e.target.checked));
  bindSensorEvents();
  bindFeelingEvents();
  [
    ['inputCompetitionName', 'competitionName'],
    ['inputPlacement', 'placement'],
    ['inputParticipants', 'participants'],
    ['inputAwardResult', 'awardResult'],
    ['inputAwardMax', 'awardMax'],
    ['inputManualHitFactor', 'manualHitFactor'],
    ['inputMatchPercent', 'matchPercent'],
    ['inputStagePlacement', 'placement'],
    ['inputStageParticipants', 'participants'],
    ['inputStageMatchPercent', 'matchPercent'],
    ['inputShotCount', 'shotCount'],
    ['inputCompetitionReport', 'competitionReport']
  ].forEach(([id, field]) => {
    byId(id).addEventListener('input', (e) => updateCompetitionField(field, e.target.value));
  });
  // bereinigten Wert anzeigen
  ['inputAwardResult', 'inputAwardMax', 'inputManualHitFactor', 'inputMatchPercent', 'inputStagePlacement', 'inputStageParticipants', 'inputStageMatchPercent',
    'inputPlacement', 'inputParticipants'].forEach(id => byId(id).addEventListener('change', () => renderDisciplineUI()));

  // Setup: Waffe & Wertungsmodus (aus den Stammdaten)
  byId('selectWeapon').addEventListener('change', (e) => {
    if (e.target.value === CURRENT_OPTION) return;
    selectWeaponById(e.target.value);
  });
  byId('weaponCaliberChips').addEventListener('click', (e) => {
    const btn = e.target.closest('.weapon-caliber-chip');
    if (btn) selectWeaponCaliber(btn.dataset.caliber);
  });
  // Karte „Anschlag & Auflage“ (Langwaffen)
  [['selectPosition', 'position'], ['selectSupportFront', 'supportFront'], ['selectSupportRear', 'supportRear']]
    .forEach(([id, field]) => byId(id).addEventListener('change', (e) => setStanceField(field, e.target.value)));
  byId('inputMovingTarget').addEventListener('change', (e) => setStanceField('movingTarget', e.target.checked));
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
    commitEditorChange();
  });

  // Schießstand (aus den Stammdaten)
  byId('selectRange').addEventListener('change', (e) => {
    if (e.target.value === CURRENT_OPTION) return;
    selectRangeById(e.target.value);
  });

  byId('inputDate').addEventListener('change', (e) => {
    store.state.date = e.target.value; commitEditorChange();
  });
  byId('btnDateToday').addEventListener('click', () => {
    store.state.date = getTodayIso();
    byId('inputDate').value = store.state.date;
    commitEditorChange('Heutiges Datum gesetzt');
  });

  // Munition (Setup)
  byId('selectAmmoPreset').addEventListener('change', (e) => {
    if (e.target.value === CURRENT_OPTION) return;
    selectAmmoById(e.target.value);
  });

  // Tastatur: Strg+S speichert; im Treffer-Tab Ziffern/Pfeile ins Raster
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      if (store.activeView === 'editor') {
        e.preventDefault();
        saveCurrentSession(false);
      }
      return;
    }

    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (store.activeView !== 'editor' || store.activeTab !== 'hits') return;
    if (!showsHitGrid()) return; // IPSC: Liste der Stages oder Stage ohne Ziele
    if (isShotPlotOpen()) return; // Trefferbild offen: Tasten nicht ins Raster tippen

    if (isGroup(store.state) && !['ArrowDown', 'ArrowUp'].includes(e.key)) return; // Streuung: Treffer nur auf der Scheibe
    if (e.key === 'Backspace') { e.preventDefault(); handleBackspace(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); stepForward(); selectSlot(store.activeRound, store.activeShot, true); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepBack(); selectSlot(store.activeRound, store.activeShot, true); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); selectSlot(store.activeRound + 1, store.activeShot, true); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); selectSlot(store.activeRound - 1, store.activeShot, true); return; }

    // Tasten je Wertungsart (core/scoring.js tokenForKey): nur was das Tastenfeld gerade anbietet
    const token = keyToken(e.key);
    if (token) { e.preventDefault(); handleHitInput(token); }
  });


  // Warnung bei Browser-Tab schließen mit ungespeicherten Daten
  window.addEventListener('beforeunload', (e) => {
    if (store.isDirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

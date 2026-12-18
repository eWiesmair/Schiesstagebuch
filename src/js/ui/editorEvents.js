// Bedienelemente des Editors: Speichern/Zurück, Tabs, Tastenfeld, Setup-Felder, Tastatur, Warnung beim Schließen.
import { getTargetPlan, getTodayIso, normalizeRows } from '../core/model.js';
import { getRingMax, getRoundsCount, getShotsPerRound } from '../core/scoring.js';
import { store } from '../store.js';
import { selectAmmoById } from './ammo.js';
import { deleteWithUndo, showToast } from './dialogs.js';
import { applyFormat, applyIpscFormat, renderDisciplineUI, setWithFormat, updateCompetitionField } from './discipline.js';
import { byId, CURRENT_OPTION } from './dom.js';
import { bindSensorEvents } from './sensor.js';
import { markDirty } from './draft.js';
import { renderAllEditorUI, renderSetupUI, renderTabsUI, selectRangeById, selectScoringProfileById, selectWeaponById, selectWeaponCaliber } from './editor.js';
import { getKeypadTokens, handleBackspace, setIpscTime, stepIpscPenalty, handleClearSlot, handleHitInput, handleNextRound, selectSlot, stepBack, stepForward } from './hits.js';
import { renderCanvas } from './preview.js';
import { confirmDeleteSession, returnFromEditorToEntry, saveCurrentSession } from './sessions.js';
import { bindSetupCards } from './setupCards.js';
import { isShotPlotOpen } from './shotPlot.js';

export function bindEditorEvents() {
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

  byId('btnClearAll').addEventListener('click', () => {
    const st = store.state;
    const mode = st.scoringMode;
    const isIpscMode = mode === 'ipsc';
    const before = JSON.parse(JSON.stringify({ rounds: st.rounds, ipscTime: st.ipscTime, ipscNoShoots: st.ipscNoShoots, ipscProcedurals: st.ipscProcedurals }));
    deleteWithUndo({
      title: 'Alle Treffer leeren?',
      message: isIpscMode
        ? 'Alle Treffer sowie Zeit, No-Shoots und Verfahrensfehler dieses Eintrags zurücksetzen?'
        : 'Alle eingetragenen Treffer dieses Eintrags leeren?',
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

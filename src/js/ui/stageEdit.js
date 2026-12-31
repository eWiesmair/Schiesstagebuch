// Reiter „Stages“/„Durchgänge“ bedienen: öffnen, blättern, hinzufügen, wiederholen, leeren, entfernen, Felder und Ziele ändern
// (gezeichnet wird in ui/stages.js, Treffer in ui/hits.js).
import { MAX_IPSC_PENALTY_COUNT, MAX_STAGES } from '../core/constants.js';
import { plural } from '../core/format.js';
import { changeStageTargets, copyStageSetup, hasTargets, normalizeDuration, normalizeStage, stageHasData, stageLabel, stageWords, usesStages } from '../core/stages.js';
import { store } from '../store.js';
import { getActiveStage } from './activeStage.js';
import { isSectionOpen, setSectionOpen } from './collapsible.js';
import { deleteWithUndo } from './dialogs.js';
import { byId } from './dom.js';
import { markDirty } from './draft.js';
import { commitEditorChange, confirmHitLoss } from './editorChange.js';
import { renderFeelingCard } from './feeling.js';
import { renderRoundsUI } from './hits.js';
import { renderCanvas } from './preview.js';
import { renderStageDetail, renderStageInfo, renderStagesUI, STAGE_FIELDS } from './stages.js';

/* ------------------------------ Öffnen, wechseln ------------------------------ */

function resetSlot() {
  store.activeRound = 0;
  store.activeShot = 0;
}

/** Stage öffnen; der Bereich „Ziele und Treffer“ ist offen, wenn es schon Ziele oder Strafen gibt */
export function openStage(index) {
  const stage = store.state.stages[index];
  if (!stage) return;
  store.activeStage = index;
  resetSlot();
  setSectionOpen('stageTargets', hasTargets(stage) || stage.noShoots > 0 || stage.procedurals > 0);
  redraw();
  byId('editorTabs').scrollIntoView({ block: 'nearest' });
}

/** Zurück zur Liste; false = es war keine Stage offen (Zurück-Taste, ui/backButton.js) */
export function closeStage() {
  if (store.activeTab !== 'hits' || !getActiveStage()) return false;
  store.activeStage = null;
  redraw();
  return true;
}

// Nur die Anzeige wechselt, der Eintrag bleibt unverändert
function redraw() {
  renderRoundsUI();
  renderFeelingCard();
}

/* ------------------------------ Ändern ------------------------------ */

function addStage(stage) {
  const { stages } = store.state;
  if (stages.length >= MAX_STAGES) return;
  stages.push(stage);
  markDirty();
  renderCanvas();
  openStage(stages.length - 1);
}

// Eingabe übernehmen, ohne das Feld umzuschreiben; bereinigt wird beim Verlassen (change)
function updateStage(field, value) {
  const stage = getActiveStage();
  if (!stage) return;
  stage[field] = value;
  markDirty();
  renderCanvas();
  renderStageInfo();
}

// Dauer des ganzen Eintrags; ohne gültige Angabe fehlt das Feld
function updateDuration(value) {
  const minutes = normalizeDuration(value);
  if (minutes === null) delete store.state.duration;
  else store.state.duration = minutes;
  markDirty();
}

// Schießhand; „Keine Angabe“ entfernt das Feld
function updateHand(value) {
  const stage = getActiveStage();
  if (!stage) return;
  if (value) stage.hand = value;
  else delete stage.hand;
  markDirty();
  renderCanvas();
}

function stepPenalty(field, delta) {
  const stage = getActiveStage();
  if (!stage) return;
  updateStage(field, Math.max(0, Math.min(MAX_IPSC_PENALTY_COUNT, (Number(stage[field]) || 0) + delta)));
  renderStageDetail(stage);
}

function changeTargets(changes) {
  const index = store.activeStage;
  const st = store.state;
  const { stage, lost } = changeStageTargets(getActiveStage(), changes);
  confirmHitLoss({
    lost,
    title: 'Ziele verringern?',
    message: `${plural(lost, 'eingetragener Treffer passt', 'eingetragene Treffer passen')} nicht mehr in den neuen Ablauf und ${lost === 1 ? 'wird' : 'werden'} entfernt.`,
    revert: renderStagesUI
  }, () => {
    if (store.state !== st || !st.stages[index]) return;
    st.stages[index] = stage;
    store.activeRound = Math.max(0, Math.min(store.activeRound, stage.rounds.length - 1));
    store.activeShot = Math.max(0, Math.min(store.activeShot, (stage.rounds[store.activeRound] || []).length - 1));
    commitEditorChange();
  });
}

// Änderung an der Liste mit „Rückgängig“; nur, solange derselbe Eintrag offen ist
function changeWithUndo(options, change) {
  const st = store.state;
  const before = JSON.stringify(st.stages);
  deleteWithUndo({
    ...options,
    remove: () => { change(st); resetSlot(); commitEditorChange(); },
    undo: () => {
      if (store.state !== st || !usesStages(st)) return false;
      st.stages = JSON.parse(before);
      commitEditorChange();
      return true;
    }
  });
}

function removeStage() {
  const index = store.activeStage;
  const label = stageLabel(store.state, getActiveStage(), index);
  const filled = stageHasData(getActiveStage());
  changeWithUndo({
    ...(filled ? { title: `${stageWords(store.state).one} entfernen?`, message: `„${label}“ mit allen Werten entfernen?`, okLabel: 'Entfernen' } : {}),
    done: `„${label}“ entfernt`, undone: `„${label}“ wiederhergestellt`
  }, (st) => {
    st.stages.splice(index, 1);
    if (!st.stages.length) st.stages.push(normalizeStage()); // ein Eintrag hat immer mindestens eine
    store.activeStage = null;
  });
}

/** „Stage leeren“ (Schnell-Leiste): Schuss, Zeit, Treffer, Strafen und Hit Factor; Name, Ziele und Schießhand bleiben */
export function clearStage() {
  const index = store.activeStage;
  const label = stageLabel(store.state, getActiveStage(), index);
  changeWithUndo({
    title: `${stageWords(store.state).one} leeren?`, message: 'Schuss, Zeit, Treffer, Strafen und Hit Factor zurücksetzen? Name, Ziele und Schießhand bleiben erhalten.', okLabel: 'Leeren',
    done: `„${label}“ geleert`, undone: `„${label}“ wiederhergestellt`
  }, (st) => { st.stages[index] = copyStageSetup(st.stages[index]); });
}

export function bindStageEvents() {
  byId('stageRows').addEventListener('click', (e) => {
    const row = e.target.closest('[data-stage]');
    if (row) openStage(Number(row.dataset.stage));
  });
  byId('btnStageAdd').addEventListener('click', () => addStage(normalizeStage()));
  byId('btnStageRepeat').addEventListener('click', () => addStage(copyStageSetup(store.state.stages[store.state.stages.length - 1])));
  byId('inputDuration').addEventListener('input', (e) => updateDuration(e.target.value));
  byId('inputDuration').addEventListener('change', (e) => { e.target.value = store.state.duration === undefined ? '' : String(store.state.duration); }); // bereinigt anzeigen
  byId('btnStageBack').addEventListener('click', closeStage);
  byId('btnStagePrev').addEventListener('click', () => openStage(store.activeStage - 1));
  byId('btnStageNext').addEventListener('click', () => openStage(store.activeStage + 1));
  byId('btnStageRemove').addEventListener('click', removeStage);
  byId('stageTargets').querySelector('.collapse-toggle').addEventListener('click', () => {
    setSectionOpen('stageTargets', !isSectionOpen('stageTargets'));
    redraw();
  });
  STAGE_FIELDS.forEach(({ id, key, clean, show }) => {
    byId(id).addEventListener('input', (e) => updateStage(key, clean(e.target.value)));
    byId(id).addEventListener('change', (e) => { if (getActiveStage()) e.target.value = show(getActiveStage()[key]); }); // bereinigt anzeigen
  });
  byId('selectStageHand').addEventListener('change', (e) => updateHand(e.target.value));
  [['inputPaperTargets', 'paperTargets'], ['inputHitsPerPaper', 'hitsPerPaper'], ['inputSteelTargets', 'steelTargets']].forEach(([id, key]) => {
    byId(id).addEventListener('change', (e) => changeTargets({ [key]: e.target.value }));
  });
  document.querySelectorAll('.stage-step-btn').forEach(btn => {
    btn.addEventListener('click', () => stepPenalty(btn.dataset.field, Number(btn.dataset.delta)));
  });
}

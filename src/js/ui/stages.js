// Reiter „Stages“ (Bewerb) bzw. „Durchgänge“ (Training) im IPSC-Eintrag zeichnen: Liste mit Summen und die geöffnete Stage mit Schuss,
// Zeit, Hit Factor von Hand sowie – aufklappbar und freiwillig – Zielen, Strafen und Treffern (Raster, Tastenfeld: ui/hits.js;
// Bedienung: ui/stageEdit.js).
import { MAX_STAGES } from '../core/constants.js';
import { formatCount, formatHitFactor, formatPlain, formatSeconds } from '../core/format.js';
import { normalizeAwardResult, normalizeIpscTime, normalizeShotCount } from '../core/rounds.js';
import { describeTargets } from '../core/scoring.js';
import { getPlannedShots, HANDS, handLabel, hasTargets, stageWords, usesStages } from '../core/stages.js';
import { computeStageStatistics, computeStatistics } from '../core/stats.js';
import { store } from '../store.js';
import { getActiveStage } from './activeStage.js';
import { isSectionOpen, setSectionSummary } from './collapsible.js';
import { byId } from './dom.js';
import { buildStageHead, buildStageRow } from './stageRows.js';

// Eingabefelder einer Stage: Feld, bereinigen, anzeigen
export const STAGE_FIELDS = [
  { id: 'inputStageName', key: 'name', clean: (v) => v, show: (v) => v },
  { id: 'inputStageShots', key: 'shots', clean: normalizeShotCount, show: String },
  { id: 'inputStageTime', key: 'time', clean: normalizeIpscTime, show: (v) => (v === '' ? '' : formatSeconds(v)) },
  { id: 'inputStageHitFactor', key: 'hitFactor', clean: (v) => normalizeAwardResult(v, { hitFactor: true }), show: formatPlain }
];

/** Raster und Tastenfeld zeigen? Ohne IPSC immer, sonst nur in einer Stage mit Zielen und offenem Bereich */
export function showsHitGrid() {
  if (!usesStages(store.state)) return true;
  const stage = getActiveStage();
  return Boolean(stage) && hasTargets(stage) && isSectionOpen('stageTargets');
}

/** Reiter zeichnen: Liste oder geöffnete Stage; bei anderen Wertungen beides ausgeblendet */
export function renderStagesUI() {
  const st = store.state;
  const on = usesStages(st);
  if (!on || !getActiveStage()) store.activeStage = null;
  const stage = getActiveStage();
  byId('stageListPanel').classList.toggle('hidden', !on || Boolean(stage));
  byId('stageDetailPanel').classList.toggle('hidden', !stage);
  byId('btnStageRemove').classList.toggle('hidden', !stage);
  byId('hitsBlock').classList.toggle('hidden', !showsHitGrid());
  byId('btnClearAll').classList.toggle('hidden', on && !stage);
  byId('btnClearAll').textContent = on ? `${stageWords(st).one} leeren` : 'Treffer leeren';
  byId('tabHitsLabel').textContent = on ? stageWords(st).many : 'Treffer';
  if (stage) renderStageDetail(stage);
  else if (on) renderStageList();
}

function renderStageList() {
  const st = store.state;
  const words = stageWords(st);
  const stats = computeStatistics(st);
  const scored = stats.stages.some(s => s.scored);
  byId('stageTotals').replaceChildren(...[
    [String(st.stages.length), st.stages.length === 1 ? words.one : words.many],
    [formatCount(stats.totalShots), 'Schuss'],
    [formatSeconds(stats.time), 'Sekunden'],
    [scored ? formatCount(stats.totalScore) : '–', 'Punkte'],
    ...(stats.hitFactor === null ? [] : [[formatHitFactor(stats.hitFactor), `Hit Factor${stats.hitFactorManual ? ' (manuell)' : ''}`]])
  ].map(([value, label], i) => {
    const box = document.createElement('div');
    box.className = `min-w-0 ${i === 4 ? 'col-span-4 mt-1 flex items-baseline justify-center gap-2 border-t border-white/10 pt-2' : ''}`;
    box.innerHTML = '<div class="font-condensed font-bold"></div><div class="truncate text-[11px] text-slate-400"></div>';
    box.firstElementChild.textContent = value;
    box.firstElementChild.classList.add(...(i > 2 ? ['text-gold-300'] : ['text-white']), i === 4 ? 'text-lg' : 'text-xl');
    box.lastElementChild.textContent = label;
    return box;
  }));
  byId('stageRows').replaceChildren(buildStageHead(st), ...st.stages.map((stage, i) => {
    const row = buildStageRow(st, i, stats.stages[i]);
    row.id = `uiStageRow_${i}`;
    row.dataset.stage = String(i);
    row.classList.add('rounded-xl', 'border', 'border-white/10', 'bg-tactical-900', 'hover:bg-tactical-850', 'transition', 'touch-manipulation');
    return row;
  }));
  const full = st.stages.length >= MAX_STAGES;
  byId('btnStageAdd').textContent = `+ ${words.one}`;
  byId('btnStageAdd').disabled = full;
  byId('btnStageRepeat').disabled = full;
  byId('stageResult').classList.toggle('hidden', st.sessionType !== 'competition');
  setValue('inputDuration', st.duration === undefined ? '' : String(st.duration));
}

function setValue(id, value) {
  const el = byId(id);
  if (document.activeElement !== el) el.value = value;
}

export function renderStageDetail(stage) {
  const st = store.state;
  byId('stageTitle').textContent = `${stageWords(st).one} ${store.activeStage + 1} von ${st.stages.length}`;
  byId('btnStagePrev').disabled = store.activeStage === 0;
  byId('btnStageNext').disabled = store.activeStage === st.stages.length - 1;
  byId('btnStageRemove').textContent = `${stageWords(st).one} entfernen`;
  STAGE_FIELDS.forEach(({ id, key, show }) => setValue(id, show(stage[key])));
  const hand = byId('selectStageHand');
  if (!hand.options.length) hand.append(new Option('Keine Angabe', ''), ...HANDS.map(h => new Option(h.label, h.id)));
  hand.value = handLabel(stage) ? stage.hand : '';
  setValue('inputPaperTargets', String(stage.paperTargets));
  setValue('inputHitsPerPaper', String(stage.hitsPerPaper));
  setValue('inputSteelTargets', String(stage.steelTargets));
  document.querySelectorAll('[data-value-for]').forEach(el => { el.textContent = String(stage[el.dataset.valueFor] || 0); });
  setSectionSummary('stageTargets', describeTargets(stage));
  renderStageInfo();
}

// Unter Schuss und Zeit: Schüsse laut Zielen, Punkte (Strafen) und Hit Factor
export function renderStageInfo() {
  const stage = getActiveStage();
  if (!stage) return;
  const st = computeStageStatistics(store.state, stage);
  const planned = getPlannedShots(stage);
  const auto = st.time && st.scored ? st.totalScore / st.time : null;
  byId('inputStageShots').placeholder = hasTargets(stage) ? String(planned) : 'z. B. 24';
  byId('inputStageHitFactor').placeholder = auto === null ? 'aus der Ergebnisliste' : formatHitFactor(auto);
  const penalties = [st.misses ? `${st.misses} M` : '', st.noShoots ? `${st.noShoots} NS` : '', st.procedurals ? `${st.procedurals} VF` : ''].filter(Boolean).join(', ');
  byId('stageInfo').textContent = [
    hasTargets(stage) ? describePlanned(stage, planned) : '',
    st.scored ? `${st.totalScore} Punkte${penalties ? ` (${st.hitPoints} − ${st.penalties}: ${penalties})` : ''}` : '',
    st.hitFactor !== null ? `Hit Factor ${formatHitFactor(st.hitFactor)}${st.hitFactorManual ? ' (manuell)' : ''}` : (st.scored ? 'Für den Hit Factor fehlt die Zeit' : '')
  ].filter(Boolean).join(' · ') || 'Schuss und Zeit sind ausreichend.';
}

function describePlanned(stage, planned) {
  if (stage.shots === '') return `${planned} Schuss laut Zielen, wird automatisch übernommen`;
  const extra = stage.shots - planned;
  return `${planned} laut Zielen${extra > 0 ? `, ${extra} mehr geschossen` : extra < 0 ? `, ${-extra} weniger geschossen` : ''}`;
}

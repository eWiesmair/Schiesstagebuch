// Ansicht eines gespeicherten Eintrags: schreibgeschützt, ohne Tastenfeld.
// Nutzt einen eigenen Zustand (store.viewState) – der Entwurf im Erfassen-Modus bleibt unberührt.
import { renderCanvasTo } from '../core/canvas.js';
import { getReportTitle, hasCompetitionReport } from '../core/competition.js';
import { describeEntryDetails } from '../core/entry.js';
import { formatShortDate } from '../core/format.js';
import { cloneSessionToEditor, countHits, getSlotColumns, getTargetPlan } from '../core/model.js';
import { getRingMax, isGroup } from '../core/scoring.js';
import { isShootingSession } from '../core/sessionType.js';
import {
  computeGroupStats, countMisses, describeGroupAngles, describeOffset, getGroupAngles, getPlotCaliberMm, getPlotFace, getViewRadius, missText,
  normalizeShotPlots
} from '../core/shotPlot.js';
import { getStages, stageView, stageWords, usesStages } from '../core/stages.js';
import { computeStatistics } from '../core/stats.js';
import { store } from '../store.js';
import { addLine, byId } from './dom.js';
import { feelingFace } from './feelingFace.js';
import { renderTabsUI } from './editor.js';
import { registerView, switchView } from './router.js';
import { renderTargetSvg } from './targetSvg.js';
import { renderLaserView } from './laserView.js';
import { buildRoundRow, buildSpreadRow } from './roundsGrid.js';
import { buildStageHead, buildStageRow } from './stageRows.js';
import { bindEntryDopeEvents, entryCheckMark, renderEntryDope, setEntryCheckListener } from './entryDope.js';
import { bindMantisShotsEvents, renderMantisShotsView } from './mantisShotsView.js';
import { confirmDeleteSession, duplicateSessionAsTemplate, loadSessionIntoEditor } from './editorSession.js';

export const entryCanvas = byId('entryCanvas');

// from: Ansicht, zu der „Zurück“ führt ('logbook', 'home', 'stats:detail'); ohne Angabe bleibt das bisherige Ziel
export function openEntryView(id, from) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  if (from) store.entryBackView = from;
  const backLabel = { home: 'Zurück zur Startseite', 'stats:detail': 'Zurück zur Analyse', appointments: 'Zurück zu den Terminen' }[store.entryBackView] || 'Zurück zum Tagebuch';
  byId('btnEntryBack').title = backLabel;
  byId('btnEntryBack').setAttribute('aria-label', backLabel);
  store.viewEntryId = id;
  store.viewState = cloneSessionToEditor(found);
  switchView('entry');
}

export function renderEntryCanvas() {
  if (store.viewState) renderCanvasTo(entryCanvas.getContext('2d'), store.viewState);
}

function renderDetails(state) {
  const dl = byId('entryDetails');
  dl.innerHTML = '';
  describeEntryDetails(state, store.scoringProfiles).forEach(({ label, value, feeling }) => {
    const dt = document.createElement('dt');
    dt.className = 'text-slate-400';
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.className = 'font-semibold text-white break-words min-w-0';
    dd.textContent = value;
    if (feeling) {
      dd.className = 'flex items-center gap-1.5 font-semibold text-gold-300';
      dd.insertAdjacentHTML('afterbegin', feelingFace(feeling, 20));
    }
    dl.append(dt, dd);
  });
  const hasReport = hasCompetitionReport(state);
  byId('entryReportCard').classList.toggle('hidden', !hasReport);
  byId('entryReportTitle').textContent = getReportTitle(state);
  byId('entryReportText').textContent = hasReport ? state.competitionReport.trim() : '';
}

// Treffer je Runde/Ziel – nur lesen; Runden/Ziele ganz ohne Eintrag bleiben weg (in der Ansicht nur Ballast).
// view: Eintrag bzw. eine Stage (stageView). Liefert { shown, hidden } (Anzahl Zeilen).
function appendRounds(wrap, view) {
  const { rounds } = view;
  const plan = getTargetPlan(view);
  const { roundStats } = computeStatistics(view);
  const ringMax = getRingMax(view);
  const cols = getSlotColumns(rounds);
  const shown = rounds.map((row, r) => r).filter(r => rounds[r].some(Boolean));
  shown.forEach(r => {
    wrap.appendChild(isGroup(view) ? buildSpreadRow({ state: view, index: r, tokens: rounds[r], rowStats: roundStats[r] }) : buildRoundRow({ index: r, tokens: rounds[r], rowStats: roundStats[r], target: plan[r], mode: view.scoringMode, ringMax, cols }));
  });
  return { shown: shown.length, hidden: rounds.length - shown.length };
}

function renderRounds(state) {
  const wrap = byId('entryRounds');
  wrap.innerHTML = '';
  byId('entryRoundsTitle').textContent = usesStages(state) ? stageWords(state).many : 'Treffer';
  if (usesStages(state)) { renderStages(wrap, state); return; }
  const { shown, hidden } = appendRounds(wrap, state);
  if (!shown) addLine(wrap, 'Keine Treffer eingetragen.', 'px-1 text-xs text-slate-400');
  byId('entryRoundsSummary').textContent = [
    `${computeStatistics(state).totalShots} ${state.scoringMode === 'plates' ? 'Scheiben gewertet' : isGroup(state) ? 'Schuss' : 'Schuss gewertet'}`,
    hidden && shown ? `${hidden} leere Runden ausgeblendet` : ''
  ].filter(Boolean).join(' • ');
}

// IPSC: eine Zeile je Stage; mit Treffern oder Strafen aufklappbar (eine einzelne ist gleich offen)
function renderStages(wrap, state) {
  const stages = getStages(state);
  const { stages: stats, totalShots } = computeStatistics(state);
  wrap.appendChild(buildStageHead(state));
  stages.forEach((stage, i) => {
    const box = document.createElement('div');
    box.className = 'rounded-xl border border-white/10 bg-tactical-900';
    if (!stats[i].scored) {
      box.appendChild(buildStageRow(state, i, stats[i], 'div'));
      wrap.appendChild(box);
      return;
    }
    const row = buildStageRow(state, i, stats[i]);
    const body = document.createElement('div');
    body.className = 'space-y-1.5 px-2 pb-2';
    const s = stats[i];
    addLine(body, `Treffer ${s.hitPoints} − Strafen ${s.penalties} (${s.misses} M • ${s.noShoots} NS • ${s.procedurals} VF) = ${s.totalScore} Punkte`, 'px-1 text-[11px] text-slate-400');
    appendRounds(body, stageView(state, stage));
    const setOpen = (open) => { row.setAttribute('aria-expanded', String(open)); body.classList.toggle('hidden', !open); };
    setOpen(stages.length === 1);
    row.addEventListener('click', () => setOpen(row.getAttribute('aria-expanded') !== 'true'));
    box.append(row, body);
    wrap.appendChild(box);
  });
  byId('entryRoundsSummary').textContent = [`${totalShots} Schuss`, stages.length > 1 && stats.some(s => s.scored) ? 'antippen für Treffer' : ''].filter(Boolean).join(' • ');
}

// Trefferbild: alle Treffer mit Lage, mittlerer Treffpunkt und Streuung
function renderPlot(state) {
  const face = getPlotFace(state);
  const plots = face ? normalizeShotPlots(state.shotPlots, state.rounds) : [];
  byId('entryPlot').classList.toggle('hidden', !plots.length);
  if (!plots.length) return;
  const g = computeGroupStats(plots);
  // Kontrolle nach dem Drehen (ui/entryDope.js): Sollpunkt im Bild, die Visierkorrektur zur Mitte entfällt dann
  const aim = entryCheckMark();
  byId('entryPlotSvg').innerHTML = renderTargetSvg(face, {
    R: getViewRadius(face, aim ? [...plots, aim] : plots),
    aim,
    aimLabel: aim ? aim.label : null,
    shots: plots.map(p => ({ x: p.x, y: p.y, kind: 'active' })),
    caliberMm: getPlotCaliberMm(state),
    mean: g.count >= 2 ? { x: g.meanX, y: g.meanY } : null,
    className: 'w-full h-full block'
  });
  const misses = countMisses(state.rounds, plots);
  const missing = countHits(state.rounds) - plots.length - misses;
  byId('btnEntryPlotPng').classList.toggle('hidden', isGroup(state)); // die Ergebnisgrafik zeigt das Trefferbild schon
  byId('entryPlotStats').textContent = [
    `${g.count} Treffer`,
    missText(misses),
    g.count >= 2 ? `Treffpunkt ${describeOffset(g.meanX, g.meanY)}` : '',
    g.count >= 2 ? `${isGroup(state) && new Set(plots.map(p => p.r)).size > 1 ? 'Streukreis aller Runden zusammen' : 'Streuung'} ${Math.round(g.spread)} mm` : '',
    missing > 0 ? `${missing} ohne Lage` : ''
  ].filter(Boolean).join(' · ');
  const groupAngles = getGroupAngles(state, g);
  const angles = describeGroupAngles(aim && groupAngles ? { ...groupAngles, correction: null } : groupAngles);
  byId('entryPlotAngles').textContent = angles.join(' · ');
  byId('entryPlotAngles').classList.toggle('hidden', !angles.length);
}

export function renderEntryView() {
  const state = store.viewState;
  if (!state || !store.sessions.some(s => s.id === store.viewEntryId)) {
    switchView('logbook');
    return;
  }
  byId('entryStatusText').textContent = formatShortDate(state.date);
  renderEntryCanvas();
  renderDetails(state);
  // DryFire, Weiterbildung, Siegerehrung: keine Treffer
  const shooting = isShootingSession(state);
  byId('entryRoundsSection').classList.toggle('hidden', !shooting);
  if (shooting) renderRounds(state);
  renderEntryDope();
  renderPlot(state);
  renderLaserView(state);
  renderMantisShotsView(state);
}

export function bindEntryEvents() {
  registerView('entry', { render: renderEntryView });
  setEntryCheckListener(() => { if (store.viewState) renderPlot(store.viewState); });
  byId('btnEntryBack').addEventListener('click', () => switchView(store.entryBackView || 'logbook'));
  bindMantisShotsEvents();
  bindEntryDopeEvents();
  byId('btnEntryEdit').addEventListener('click', () => {
    store.activeTab = 'hits';
    renderTabsUI();
    loadSessionIntoEditor(store.viewEntryId, { fromEntry: true });
  });
  byId('btnEntryTemplate').addEventListener('click', () => duplicateSessionAsTemplate(store.viewEntryId));
  byId('btnEntryDelete').addEventListener('click', () => confirmDeleteSession(store.viewEntryId));
}

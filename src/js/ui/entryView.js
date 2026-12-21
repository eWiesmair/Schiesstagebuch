// Ansicht eines gespeicherten Eintrags: schreibgeschützt, ohne Tastenfeld.
// Nutzt einen eigenen Zustand (store.viewState) – der Entwurf im Erfassen-Modus bleibt unberührt.
import { renderCanvasTo } from '../core/canvas.js';
import { getReportTitle, hasCompetitionReport } from '../core/competition.js';
import { describeEntryDetails } from '../core/entry.js';
import { formatShortDate } from '../core/format.js';
import { cloneSessionToEditor, countHits, getSlotColumns, getTargetPlan } from '../core/model.js';
import { getRingMax } from '../core/scoring.js';
import { isShootingSession } from '../core/sessionType.js';
import {
  computeGroupStats, describeGroupAngles, describeOffset, getGroupAngles, getPlotCaliberMm, getPlotFace, getViewRadius, normalizeShotPlots
} from '../core/shotPlot.js';
import { computeStatistics, getCurrentRounds } from '../core/stats.js';
import { store } from '../store.js';
import { byId } from './dom.js';
import { renderTabsUI } from './editor.js';
import { registerView, switchView } from './router.js';
import { openPlotView, openPngModal, openZoomModal } from './export.js';
import { renderTargetSvg } from './targetSvg.js';
import { renderLaserView } from './laserView.js';
import { buildRoundRow } from './roundsGrid.js';
import { bindEntryDopeEvents, renderEntryDope } from './entryDope.js';
import { bindMantisShotsEvents, renderMantisShotsView } from './mantisShotsView.js';
import { confirmDeleteSession, duplicateSessionAsTemplate, loadSessionIntoEditor } from './editorSession.js';

export const entryCanvas = byId('entryCanvas');

// from: Ansicht, zu der „Zurück“ führt ('logbook', 'home'); ohne Angabe bleibt das bisherige Ziel
export function openEntryView(id, from) {
  const found = store.sessions.find(s => s.id === id);
  if (!found) return;
  if (from) store.entryBackView = from;
  const backLabel = store.entryBackView === 'home' ? 'Zurück zur Startseite' : 'Zurück zum Tagebuch';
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
  describeEntryDetails(state, store.scoringProfiles).forEach(({ label, value }) => {
    const dt = document.createElement('dt');
    dt.className = 'text-slate-400';
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.className = 'font-semibold text-white break-words min-w-0';
    dd.textContent = value;
    dl.append(dt, dd);
  });
  const hasReport = hasCompetitionReport(state);
  byId('entryReportCard').classList.toggle('hidden', !hasReport);
  byId('entryReportTitle').textContent = getReportTitle(state);
  byId('entryReportText').textContent = hasReport ? state.competitionReport.trim() : '';
}

// Treffer je Runde/Ziel – nur lesen
function renderRounds(state) {
  const wrap = byId('entryRounds');
  wrap.innerHTML = '';
  const rounds = getCurrentRounds(state);
  const plan = getTargetPlan(state);
  const stats = computeStatistics(state);
  const ringMax = getRingMax(state);
  const cols = getSlotColumns(rounds);

  // Runden/Ziele ganz ohne Eintrag ausblenden (in der Ansicht nur Ballast)
  const shown = rounds.map((row, r) => r).filter(r => rounds[r].some(Boolean));
  shown.forEach(r => {
    wrap.appendChild(buildRoundRow({ index: r, tokens: rounds[r], rowStats: stats.roundStats[r], target: plan[r], mode: state.scoringMode, ringMax, cols }));
  });
  const unit = state.scoringMode === 'ipsc' ? 'Ziele' : 'Runden';
  const slotName = { ipsc: 'Treffer', plates: 'Scheiben' }[state.scoringMode] || 'Schuss';
  const hidden = rounds.length - shown.length;
  if (!shown.length) {
    const p = document.createElement('p');
    p.className = 'px-1 text-xs text-slate-400';
    p.textContent = 'Keine Treffer eingetragen.';
    wrap.appendChild(p);
  }
  byId('entryRoundsSummary').textContent = [
    `${stats.totalShots} ${slotName} gewertet`,
    hidden && shown.length ? `${hidden} leere ${unit} ausgeblendet` : ''
  ].filter(Boolean).join(' • ');
}

// Trefferbild: alle Treffer mit Lage, mittlerer Treffpunkt und Streuung
function renderPlot(state) {
  const face = getPlotFace(state);
  const plots = face ? normalizeShotPlots(state.shotPlots, state.rounds) : [];
  byId('entryPlot').classList.toggle('hidden', !plots.length);
  if (!plots.length) return;
  const g = computeGroupStats(plots);
  byId('entryPlotSvg').innerHTML = renderTargetSvg(face, {
    R: getViewRadius(face, plots),
    shots: plots.map(p => ({ x: p.x, y: p.y, kind: 'active' })),
    caliberMm: getPlotCaliberMm(state),
    mean: g.count >= 2 ? { x: g.meanX, y: g.meanY } : null,
    className: 'w-full h-full block'
  });
  const missing = countHits(state.rounds) - plots.length;
  byId('entryPlotStats').textContent = [
    `${g.count} Treffer`,
    g.count >= 2 ? `Treffpunkt ${describeOffset(g.meanX, g.meanY)}` : '',
    g.count >= 2 ? `Streuung ${Math.round(g.spread)} mm` : '',
    missing > 0 ? `${missing} ohne Lage` : ''
  ].filter(Boolean).join(' · ');
  const angles = describeGroupAngles(getGroupAngles(state, g));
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
  renderPlot(state);
  renderEntryDope();
  renderLaserView(state);
  renderMantisShotsView(state);
}

export function bindEntryEvents() {
  registerView('entry', { render: renderEntryView });
  byId('btnEntryBack').addEventListener('click', () => switchView(store.entryBackView || 'logbook'));
  bindMantisShotsEvents();
  bindEntryDopeEvents();
  byId('btnEntryEdit').addEventListener('click', () => {
    store.activeTab = 'hits';
    renderTabsUI();
    loadSessionIntoEditor(store.viewEntryId, { fromEntry: true });
  });
  byId('btnEntryPng').addEventListener('click', openPngModal);
  byId('btnEntryPlotPng').addEventListener('click', openPlotView);
  byId('btnEntryTemplate').addEventListener('click', () => duplicateSessionAsTemplate(store.viewEntryId));
  byId('btnEntryDelete').addEventListener('click', () => confirmDeleteSession(store.viewEntryId));
  entryCanvas.addEventListener('click', openZoomModal);
}

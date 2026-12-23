// Treffer-Raster, Tastenfeld und Treffer-Eingabe.
import { IPSC_NOT_SCORED, IPSC_POINTS, IPSC_TILE_STYLES, MAX_IPSC_PENALTY_COUNT } from '../core/constants.js';
import { formatHitFactor, formatSeconds } from '../core/format.js';
import { getSlotColumns, getTargetPlan, normalizeIpscTime } from '../core/model.js';
import { getKeypadTokens as keypadTokensFor, getRingMax, getRowLabel, getTileStyle, isPlates, tokenForKey } from '../core/scoring.js';
import { isShootingSession } from '../core/sessionType.js';
import { getPlotFace } from '../core/shotPlot.js';
import { computeStatistics, getCurrentRounds } from '../core/stats.js';
import { store } from '../store.js';
import { byId } from './dom.js';
import { markDirty } from './draft.js';
import { renderCanvas } from './preview.js';
import { applyTileStyle, buildRoundRow } from './roundsGrid.js';

const rowLength = (r) => (getCurrentRounds(store.state)[r] || []).length;
const activeRowKind = () => (getTargetPlan(store.state)[store.activeRound] || { kind: 'round' }).kind;

export function renderRoundsUI() {
  const container = byId('roundsList');
  const rounds = getCurrentRounds(store.state);
  const plan = getTargetPlan(store.state);
  const stats = computeStatistics(store.state);
  const ringMax = getRingMax(store.state);
  const cols = getSlotColumns(rounds);
  container.innerHTML = '';
  rounds.forEach((tokens, r) => {
    const row = buildRoundRow({
      index: r, tokens, rowStats: stats.roundStats[r], target: plan[r], mode: store.state.scoringMode, ringMax, cols,
      onSelect: selectSlot, current: r === store.activeRound, selectedShot: store.activeShot
    });
    row.id = `uiRoundRow_${r}`;
    container.appendChild(row);
  });

  const current = plan[store.activeRound] || { kind: 'round', index: store.activeRound + 1 };
  const isIpscMode = store.state.scoringMode === 'ipsc';
  const slotName = isIpscMode ? 'Treffer' : (isPlates(store.state) ? 'Scheibe' : 'Schuss');
  byId('activeSlotLabel').textContent =
    `${getRowLabel(current).long} • ${slotName} ${store.activeShot + 1} / ${rowLength(store.activeRound)}`;
  byId('btnKeyNextRoundLabel').textContent = isIpscMode ? 'Nächstes Ziel' : 'Nächste Runde';
  renderKeypadUI();
  renderIpscScoreCard(stats);
  renderShotPlotButton();
}

// IPSC: Zeit, No-Shoots, Verfahrensfehler und das Ergebnis nach Strafen (stats: schon berechnete Kennzahlen)
export function renderIpscScoreCard(stats = null) {
  const isIpscMode = store.state.scoringMode === 'ipsc';
  byId('ipscScoreCard').classList.toggle('hidden', !isIpscMode);
  if (!isIpscMode) return;
  const timeEl = byId('inputIpscTime');
  if (document.activeElement !== timeEl) timeEl.value = store.state.ipscTime === '' ? '' : formatSeconds(store.state.ipscTime);
  document.querySelectorAll('[data-value-for]').forEach(el => { el.textContent = String(store.state[el.dataset.valueFor] || 0); });

  const st = stats || computeStatistics(store.state);
  const parts = [`${st.misses} M`, `${st.noShoots} NS`, `${st.procedurals} VF`].join(' • ');
  const hfNote = st.hitFactorManual ? ' <span class="text-slate-500">(von Hand, im Setup)</span>'
    : (st.time ? '' : ' <span class="text-slate-500">(Zeit eintragen)</span>');
  byId('ipscScoreSummary').innerHTML =
    `Treffer ${st.hitPoints} − Strafen ${st.penalties} <span class="text-slate-500">(${parts})</span> = <strong class="text-gold-300">${st.totalScore} Pkt.</strong>` +
    ` • Hit Factor <strong class="text-gold-300">${formatHitFactor(st.hitFactor)}</strong>${hfNote}`;
}

export function setIpscTime(raw) {
  store.state.ipscTime = normalizeIpscTime(raw);
  markDirty();
  renderCanvas();
  renderIpscScoreCard();
}

export function stepIpscPenalty(field, delta) {
  store.state[field] = Math.max(0, Math.min(MAX_IPSC_PENALTY_COUNT, (Number(store.state[field]) || 0) + delta));
  markDirty();
  renderCanvas();
  renderIpscScoreCard();
}

// Tasten der aktiven Zeile (core/scoring.js)
const getKeypadTokens = () => keypadTokensFor(store.state, activeRowKind());

// Treffer zur gedrückten Taste in der aktiven Zeile (core/scoring.js tokenForKey), sonst null
export const keyToken = (key) => tokenForKey(key, store.state, activeRowKind());

export function renderKeypadUI() {
  const grid = byId('keypadGrid');
  grid.innerHTML = '';

  const plates = isPlates(store.state);
  if (store.state.scoringMode === 'ipsc' || plates) {
    const pts = IPSC_POINTS[store.state.ipscFactor] || IPSC_POINTS.minor;
    const twoKeys = plates || activeRowKind() === 'steel';
    const subs = plates
      ? { S: 'getroffen • fällt', M: 'Fehler' }
      : { A: `${pts.A} Pkt.`, C: `${pts.C} Pkt.`, D: `${pts.D} Pkt.`, M: 'Fehler −10', S: `fällt • ${pts.S} Pkt.`, [IPSC_NOT_SCORED]: 'nicht gewertet' };
    grid.className = `grid ${twoKeys ? 'grid-cols-2' : 'grid-cols-5'} gap-1.5 sm:gap-2`;
    grid.style.gridTemplateColumns = '';
    getKeypadTokens().forEach(token => {
      const st = IPSC_TILE_STYLES[token];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'py-3 rounded-xl font-condensed flex flex-col items-center justify-center shadow-md transition active:scale-95 touch-manipulation select-none';
      applyTileStyle(btn, st, '1.5px');
      btn.innerHTML = `<span class="${token.length > 1 ? 'text-xl' : 'text-2xl'} font-bold leading-none">${token}</span><span class="text-[10px] sm:text-[11px] font-sans font-semibold opacity-80 mt-0.5 leading-tight text-center">${subs[token]}</span>`;
      btn.addEventListener('click', () => handleHitInput(token));
      grid.appendChild(btn);
    });
  } else {
    grid.className = 'grid gap-1.5 sm:gap-2';
    const ringMax = getRingMax(store.state);
    const tokens = getKeypadTokens();
    // Gleichmäßige Zeilen mit höchstens 7 Tasten (X + 10…0 + N/A: 7 + 6, X + 11…0 + N/A: 2 × 7, 11…0 + N/A: 7 + 6)
    const cols = Math.ceil(tokens.length / Math.ceil(tokens.length / 7));
    grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    tokens.forEach(token => {
      const st = getTileStyle(token, 'rings', ringMax);
      const btn = document.createElement('button');
      btn.type = 'button';
      const notScored = token === IPSC_NOT_SCORED;
      btn.className = `h-12 rounded-xl font-condensed font-bold ${notScored ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'} flex items-center justify-center shadow-md transition active:scale-95 touch-manipulation select-none`;
      if (notScored) btn.title = 'nicht gewertet';
      applyTileStyle(btn, st, '1.5px');
      btn.textContent = token;
      btn.addEventListener('click', () => handleHitInput(token));
      grid.appendChild(btn);
    });
  }
}

export function selectSlot(r, s, scrollIntoView = false) {
  const rows = getCurrentRounds(store.state).length;
  store.activeRound = Math.max(0, Math.min(rows - 1, r));
  store.activeShot = Math.max(0, Math.min(rowLength(store.activeRound) - 1, s));
  renderRoundsUI();
  if (scrollIntoView) {
    const rowEl = byId(`uiRoundRow_${store.activeRound}`);
    if (rowEl) rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

// Nächstes Feld (am Zeilenende in die nächste Zeile)
export function stepForward() {
  if (store.activeShot < rowLength(store.activeRound) - 1) store.activeShot += 1;
  else if (store.activeRound < getCurrentRounds(store.state).length - 1) { store.activeRound += 1; store.activeShot = 0; }
}

export function stepBack() {
  if (store.activeShot > 0) store.activeShot -= 1;
  else if (store.activeRound > 0) { store.activeRound -= 1; store.activeShot = rowLength(store.activeRound) - 1; }
}

export function handleHitInput(token) {
  if (!getKeypadTokens().includes(token)) return; // z. B. "A" auf einem Stahlziel
  const rounds = getCurrentRounds(store.state);
  rounds[store.activeRound][store.activeShot] = token;
  stepForward();
  markDirty();
  renderCanvas();
  renderRoundsUI();
  const rowEl = byId(`uiRoundRow_${store.activeRound}`);
  if (rowEl) rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Knopf „Trefferbild“ in der Wertungs-Zeile des Treffer-Tabs: nur bei passender Scheibe
function renderShotPlotButton() {
  byId('btnOpenShotPlot').classList.toggle('hidden', !getPlotFace(store.state) || !isShootingSession(store.state) || !store.state.withFormat);
}

// Geleertes Feld: Lage auf der Scheibe (Trefferbild) entfernen. Ein von Hand geänderter Wert behält seine Lage.
function dropShotPlot(r, s) {
  const plots = store.state.shotPlots;
  if (Array.isArray(plots) && plots.some(p => p.r === r && p.s === s)) {
    store.state.shotPlots = plots.filter(p => !(p.r === r && p.s === s));
  }
}

export function handleBackspace() {
  const rounds = getCurrentRounds(store.state);
  if (rounds[store.activeRound][store.activeShot] === '') stepBack();
  rounds[store.activeRound][store.activeShot] = '';
  dropShotPlot(store.activeRound, store.activeShot);
  markDirty();
  renderCanvas();
  renderRoundsUI();
}

export function handleClearSlot() {
  getCurrentRounds(store.state)[store.activeRound][store.activeShot] = '';
  dropShotPlot(store.activeRound, store.activeShot);
  markDirty();
  renderCanvas();
  renderRoundsUI();
}

export function handleNextRound() {
  const rows = getCurrentRounds(store.state).length;
  selectSlot(store.activeRound < rows - 1 ? store.activeRound + 1 : 0, 0, true);
}

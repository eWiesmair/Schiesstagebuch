// Treffer-Raster, Tastenfeld und Treffer-Eingabe – für den Eintrag bzw. bei IPSC für die geöffnete Stage (ui/activeStage.js).
// Streuung: statt Raster und Tastenfeld je Runde eine Zeile mit Streukreis; Antippen öffnet das Trefferbild (Nutzer 2027-01-02, E3 A).
import { IPSC_NOT_SCORED, IPSC_POINTS, IPSC_TILE_STYLES } from '../core/constants.js';
import { getSlotColumns, getTargetPlan } from '../core/model.js';
import { getKeypadTokens as keypadTokensFor, getRingMax, getRowLabel, getTileStyle, isGroup, isPlates, tokenForKey } from '../core/scoring.js';
import { isShootingSession } from '../core/sessionType.js';
import { getPlotFace } from '../core/shotPlot.js';
import { computeStatistics } from '../core/stats.js';
import { store } from '../store.js';
import { getHitsState } from './activeStage.js';
import { byId } from './dom.js';
import { markDirty } from './draft.js';
import { renderCanvas } from './preview.js';
import { applyTileStyle, buildRoundRow, buildSpreadRow } from './roundsGrid.js';
import { renderStagesUI, showsHitGrid } from './stages.js';

// Trefferbild einer Runde öffnen (ui/shotPlot.js meldet sich hier an, sonst entstünde ein Import-Kreis)
let openPlot = () => {};
export const setPlotOpener = (fn) => { openPlot = fn; };

const rowLength = (r) => (getHitsState().rounds[r] || []).length;
const activeRowKind = () => (getTargetPlan(getHitsState())[store.activeRound] || { kind: 'round' }).kind;

/** Reiter „Treffer“ bzw. „Stages“ zeichnen: Stages (IPSC), Raster und Tastenfeld */
export function renderRoundsUI() {
  renderStagesUI();
  renderShotPlotButton();
  const container = byId('roundsList');
  if (!showsHitGrid()) { container.innerHTML = ''; return; }
  const view = getHitsState();
  const { rounds } = view;
  const plan = getTargetPlan(view);
  const stats = computeStatistics(view);
  const ringMax = getRingMax(store.state);
  const cols = getSlotColumns(rounds);
  container.innerHTML = '';
  const group = isGroup(store.state);
  rounds.forEach((tokens, r) => {
    const row = group ? buildSpreadRow({
      state: view, index: r, tokens, rowStats: stats.roundStats[r], current: r === store.activeRound,
      onSelect: () => { selectSlot(r, 0); openPlot(); }
    }) : buildRoundRow({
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
    group ? getRowLabel(current).long : `${getRowLabel(current).long} • ${slotName} ${store.activeShot + 1} / ${rowLength(store.activeRound)}`;
  byId('btnKeyNextRoundLabel').textContent = isIpscMode ? 'Nächstes Ziel' : 'Nächste Runde';
  const removable = !isIpscMode && rounds.length > 1;
  byId('btnRemoveRound').textContent = `${getRowLabel(current).long} löschen`;
  byId('btnRemoveRound').classList.toggle('hidden', !removable);
  byId('keypadHint').classList.toggle('hidden', removable || group);
  ['keypadGrid', 'keypadActions'].forEach(id => byId(id).classList.toggle('hidden', group));
  byId('btnSpreadPlot').classList.toggle('hidden', !group);
  if (group) byId('keypadGrid').innerHTML = '';
  else renderKeypadUI();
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
  const rows = getHitsState().rounds.length;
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
  else if (store.activeRound < getHitsState().rounds.length - 1) { store.activeRound += 1; store.activeShot = 0; }
}

export function stepBack() {
  if (store.activeShot > 0) store.activeShot -= 1;
  else if (store.activeRound > 0) { store.activeRound -= 1; store.activeShot = rowLength(store.activeRound) - 1; }
}

export function handleHitInput(token) {
  if (!getKeypadTokens().includes(token)) return; // z. B. "A" auf einem Stahlziel
  const rounds = getHitsState().rounds;
  rounds[store.activeRound][store.activeShot] = token;
  stepForward();
  markDirty();
  renderCanvas();
  renderRoundsUI();
  const rowEl = byId(`uiRoundRow_${store.activeRound}`);
  if (rowEl) rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Knopf „Trefferbild“ in der Wertungs-Zeile des Treffer-Tabs: nur bei passender Scheibe; Streuung hat einen eigenen unter den Runden
function renderShotPlotButton() {
  byId('btnOpenShotPlot').classList.toggle('hidden', isGroup(store.state) || !getPlotFace(store.state) || !isShootingSession(store.state) || !store.state.withFormat);
}

// Geleertes Feld: Lage auf der Scheibe (Trefferbild) entfernen. Ein von Hand geänderter Wert behält seine Lage.
function dropShotPlot(r, s) {
  const plots = store.state.shotPlots;
  if (Array.isArray(plots) && plots.some(p => p.r === r && p.s === s)) {
    store.state.shotPlots = plots.filter(p => !(p.r === r && p.s === s));
  }
}

export function handleBackspace() {
  const rounds = getHitsState().rounds;
  if (rounds[store.activeRound][store.activeShot] === '') stepBack();
  rounds[store.activeRound][store.activeShot] = '';
  dropShotPlot(store.activeRound, store.activeShot);
  markDirty();
  renderCanvas();
  renderRoundsUI();
}

export function handleClearSlot() {
  getHitsState().rounds[store.activeRound][store.activeShot] = '';
  dropShotPlot(store.activeRound, store.activeShot);
  markDirty();
  renderCanvas();
  renderRoundsUI();
}

export function handleNextRound() {
  const rows = getHitsState().rounds.length;
  selectSlot(store.activeRound < rows - 1 ? store.activeRound + 1 : 0, 0, true);
}

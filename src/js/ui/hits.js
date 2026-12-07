// Treffer-Raster, Tastenfeld und Treffer-Eingabe.
import { IPSC_POINTS, IPSC_TILE_STYLES } from '../core/constants.js';
import { getRingMax, getRingTokens, getRoundLabel, getRoundsCount, getShotsPerRound, getTileStyle } from '../core/scoring.js';
import { computeStatistics, getCurrentRounds } from '../core/stats.js';
import { store } from '../store.js';
import { markDirty } from './draft.js';
import { renderCanvas } from './preview.js';

export function renderRoundsUI() {
  const container = document.getElementById('roundsList');
  const rounds = getCurrentRounds(store.state);
  const stats = computeStatistics(store.state);
  const shotsPerRound = getShotsPerRound(store.state);
  const ringMax = getRingMax(store.state);
  const isIpscMode = store.state.scoringMode === 'ipsc';
  // Bis 10 Schuss in einer Zeile, darüber auf zwei Zeilen verteilt
  const slotCols = shotsPerRound <= 10 ? shotsPerRound : Math.ceil(shotsPerRound / 2);
  container.innerHTML = '';

  for (let r = 0; r < rounds.length; r++) {
    const rs = stats.roundStats[r];
    const isCurrentRound = r === store.activeRound;

    const row = document.createElement('div');
    row.id = `uiRoundRow_${r}`;
    row.className = [
      'flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition',
      rs.isAboveAvg
        ? 'bg-emerald-500/[0.08] border-emerald-500/45'
        : isCurrentRound
          ? 'bg-tactical-850 border-gold-500/40'
          : 'bg-tactical-900 border-white/10'
    ].join(' ');

    const lbl = document.createElement('button');
    lbl.type = 'button';
    lbl.className = 'text-xs font-bold font-condensed tracking-wide w-8 text-left shrink-0 ' +
      (isCurrentRound ? 'text-gold-400' : 'text-slate-400');
    lbl.textContent = `${isIpscMode ? 'Z' : 'R'}${String(r + 1).padStart(2, '0')}`;
    lbl.addEventListener('click', () => selectSlot(r, 0));
    row.appendChild(lbl);

    const slotsWrap = document.createElement('div');
    slotsWrap.className = 'grid gap-1.5 flex-1';
    slotsWrap.style.gridTemplateColumns = `repeat(${slotCols}, minmax(0, 1fr))`;

    for (let s = 0; s < shotsPerRound; s++) {
      const token = rounds[r][s];
      const style = getTileStyle(token, store.state.scoringMode, ringMax);
      const isSelected = r === store.activeRound && s === store.activeShot;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = [
        'h-9 sm:h-10 rounded-lg font-condensed font-bold text-base sm:text-lg flex items-center justify-center transition active:scale-95 touch-manipulation select-none',
        isSelected ? 'ring-2 ring-gold-400 ring-offset-2 ring-offset-tactical-900 scale-[1.04] z-10' : ''
      ].join(' ');

      if (style) {
        btn.style.background = `linear-gradient(180deg, ${style.top}, ${style.bottom})`;
        btn.style.color = style.text;
        btn.style.border = `1px solid ${style.border}`;
        btn.textContent = token;
      } else {
        btn.className += ' bg-tactical-950/90 border border-dashed border-white/15 text-slate-600';
        btn.textContent = '–';
      }

      btn.addEventListener('click', () => selectSlot(r, s));
      slotsWrap.appendChild(btn);
    }
    row.appendChild(slotsWrap);

    const sumEl = document.createElement('div');
    sumEl.className = 'w-11 text-right font-condensed font-bold text-base shrink-0 ' +
      (rs.isAboveAvg ? 'text-emerald-400' : 'text-slate-300');
    sumEl.textContent = rs.count > 0 ? `${rs.isAboveAvg ? '▲' : ''}${rs.sum}` : '–';
    row.appendChild(sumEl);

    container.appendChild(row);
  }

  document.getElementById('activeSlotLabel').textContent =
    `${getRoundLabel(store.state)} ${String(store.activeRound + 1).padStart(2, '0')} / ${String(rounds.length).padStart(2, '0')} • ${isIpscMode ? 'Treffer' : 'Schuss'} ${store.activeShot + 1} / ${shotsPerRound}`;
  document.getElementById('btnKeyNextRoundLabel').textContent = isIpscMode ? 'Nächstes Ziel' : 'Nächste Runde';
}

export function renderKeypadUI() {
  const grid = document.getElementById('keypadGrid');
  grid.innerHTML = '';

  if (store.state.scoringMode === 'ipsc') {
    grid.className = 'grid grid-cols-4 gap-2';
    grid.style.gridTemplateColumns = '';
    const pts = IPSC_POINTS[store.state.ipscFactor] || IPSC_POINTS.minor;
    [
      { token: 'A', sub: `${pts.A} Pkt.` },
      { token: 'C', sub: `${pts.C} Pkt.` },
      { token: 'D', sub: `${pts.D} Pkt.` },
      { token: 'M', sub: `${pts.M} Pkt.` }
    ].forEach(k => {
      const st = IPSC_TILE_STYLES[k.token];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'py-3 rounded-xl font-condensed flex flex-col items-center justify-center shadow-md transition active:scale-95 touch-manipulation select-none';
      btn.style.background = `linear-gradient(180deg, ${st.top}, ${st.bottom})`;
      btn.style.color = st.text;
      btn.style.border = `1.5px solid ${st.border}`;
      btn.innerHTML = `<span class="text-2xl font-bold leading-none">${k.token}</span><span class="text-[11px] font-sans font-semibold opacity-80 mt-0.5">${k.sub}</span>`;
      btn.addEventListener('click', () => handleHitInput(k.token));
      grid.appendChild(btn);
    });
  } else {
    grid.className = 'grid gap-1.5 sm:gap-2';
    const ringMax = getRingMax(store.state);
    const tokens = getRingTokens(ringMax);
    // Gleichmäßige Zeilen mit höchstens 7 Tasten (0–10: 2 × 6, 0–11: 2 × 7)
    const cols = Math.ceil(tokens.length / Math.ceil(tokens.length / 7));
    grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    tokens.forEach(token => {
      const st = getTileStyle(token, 'rings', ringMax);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'h-12 rounded-xl font-condensed font-bold text-xl sm:text-2xl flex items-center justify-center shadow-md transition active:scale-95 touch-manipulation select-none';
      btn.style.background = `linear-gradient(180deg, ${st.top}, ${st.bottom})`;
      btn.style.color = st.text;
      btn.style.border = `1.5px solid ${st.border}`;
      btn.textContent = token;
      btn.addEventListener('click', () => handleHitInput(token));
      grid.appendChild(btn);
    });
  }
}

export function selectSlot(r, s, scrollIntoView = false) {
  store.activeRound = Math.max(0, Math.min(getRoundsCount(store.state) - 1, r));
  store.activeShot = Math.max(0, Math.min(getShotsPerRound(store.state) - 1, s));
  renderRoundsUI();
  if (scrollIntoView) {
    const rowEl = document.getElementById(`uiRoundRow_${store.activeRound}`);
    if (rowEl) rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

export function handleHitInput(token) {
  const rounds = getCurrentRounds(store.state);
  rounds[store.activeRound][store.activeShot] = token;
  if (store.activeShot < getShotsPerRound(store.state) - 1) {
    store.activeShot += 1;
  } else if (store.activeRound < getRoundsCount(store.state) - 1) {
    store.activeRound += 1;
    store.activeShot = 0;
  }
  markDirty();
  renderCanvas();
  renderRoundsUI();
  const rowEl = document.getElementById(`uiRoundRow_${store.activeRound}`);
  if (rowEl) rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

export function handleBackspace() {
  const rounds = getCurrentRounds(store.state);
  if (rounds[store.activeRound][store.activeShot] !== '') {
    rounds[store.activeRound][store.activeShot] = '';
  } else {
    if (store.activeShot > 0) store.activeShot -= 1;
    else if (store.activeRound > 0) { store.activeRound -= 1; store.activeShot = getShotsPerRound(store.state) - 1; }
    rounds[store.activeRound][store.activeShot] = '';
  }
  markDirty();
  renderCanvas();
  renderRoundsUI();
}

export function handleClearSlot() {
  getCurrentRounds(store.state)[store.activeRound][store.activeShot] = '';
  markDirty();
  renderCanvas();
  renderRoundsUI();
}

export function handleNextRound() {
  selectSlot(store.activeRound < getRoundsCount(store.state) - 1 ? store.activeRound + 1 : 0, 0, true);
}

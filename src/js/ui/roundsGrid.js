// Treffer-Raster: eine Zeile je Runde bzw. Ziel mit Beschriftung, Kacheln und Summe; Streuung: Punkte je Schuss und Streukreis.
// Editor (anklickbar, aktives Feld markiert) und Eintrag-Ansicht (kompakt, schreibgeschützt) nutzen denselben Baustein.
import { GROUP_HIT } from '../core/constants.js';
import { getRowLabel, getTileStyle } from '../core/scoring.js';
import { describeRoundSpread } from '../core/spread.js';

/** Kachel-Farbe aus getTileStyle auf ein Element: Verlauf, Schrift, Rand (borderWidth z. B. '1.5px' für Tasten). */
export function applyTileStyle(el, style, borderWidth = '1px') {
  el.style.background = `linear-gradient(180deg, ${style.top}, ${style.bottom})`;
  el.style.color = style.text;
  el.style.border = `${borderWidth} solid ${style.border}`;
}

// Größen je Ort: Editor groß und tippbar, Ansicht kleiner
const SIZES = {
  editor: {
    row: 'justify-between gap-2 px-2.5 py-2 transition',
    grid: 'gap-1.5',
    tile: 'h-9 sm:h-10 rounded-lg text-base sm:text-lg transition active:scale-95 touch-manipulation',
    empty: 'border-white/15',
    sum: 'w-11'
  },
  view: { row: 'gap-2 px-2.5 py-1.5', grid: 'gap-1', tile: 'h-7 rounded-md text-sm', empty: 'border-white/10', sum: 'w-10' }
};

/**
 * Eine Zeile des Rasters.
 * - index, tokens: Nummer der Zeile und ihre Treffer; rowStats: Kennzahlen der Zeile (computeStatistics().roundStats[index]).
 * - target: Eintrag aus getTargetPlan (Runde/Papier-/Stahlziel); mode, ringMax: Wertung für die Kachel-Farben; cols: Spalten.
 * - onSelect(index, shot): macht Beschriftung und Kacheln zu Schaltflächen (Editor); current/selectedShot markieren das aktive Feld.
 */
export function buildRoundRow({ index, tokens, rowStats, target, mode, ringMax, cols, onSelect = null, current = false, selectedShot = -1 }) {
  const size = SIZES[onSelect ? 'editor' : 'view'];
  const label = getRowLabel(target || { kind: 'round', index: index + 1 });
  const tag = onSelect ? 'button' : 'div';
  const make = (cls) => {
    const el = document.createElement(tag);
    if (onSelect) el.type = 'button';
    el.className = cls;
    return el;
  };

  const row = document.createElement('div');
  row.className = [
    'flex items-center rounded-xl border', size.row,
    rowStats.isAboveAvg
      ? 'bg-emerald-500/[0.08] border-emerald-500/45'
      : current ? 'bg-tactical-850 border-gold-500/40' : 'bg-tactical-900 border-white/10'
  ].join(' ');

  const lbl = make('text-xs font-bold font-condensed tracking-wide w-8 text-left shrink-0 ' +
    (current ? 'text-gold-400' : (onSelect && target && target.kind === 'steel' ? 'text-slate-300' : 'text-slate-400')));
  lbl.textContent = label.short;
  lbl.title = label.long;
  if (onSelect) lbl.addEventListener('click', () => onSelect(index, 0));
  row.appendChild(lbl);

  const slots = document.createElement('div');
  slots.className = `grid flex-1 ${size.grid}`;
  slots.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  tokens.forEach((token, s) => {
    const selected = current && s === selectedShot;
    const tile = make(`${size.tile} font-condensed font-bold flex items-center justify-center select-none` +
      (selected ? ' ring-2 ring-gold-400 ring-offset-2 ring-offset-tactical-900 scale-[1.04] z-10' : ''));
    const style = getTileStyle(token, mode, ringMax);
    if (style) {
      applyTileStyle(tile, style);
      tile.textContent = token;
    } else {
      tile.className += ` bg-tactical-950/90 border border-dashed ${size.empty} text-slate-600`;
      tile.textContent = '–';
    }
    if (onSelect) tile.addEventListener('click', () => onSelect(index, s));
    slots.appendChild(tile);
  });
  row.appendChild(slots);

  const sum = document.createElement('div');
  sum.className = `${size.sum} text-right font-condensed font-bold text-base shrink-0 ${rowStats.isAboveAvg ? 'text-emerald-400' : 'text-slate-300'}`;
  sum.textContent = rowStats.count > 0 ? `${rowStats.isAboveAvg ? '▲' : ''}${rowStats.sum}` : '–';
  row.appendChild(sum);
  return row;
}

/**
 * Zeile einer Runde mit Streuung: Beschriftung, je Schuss ein Punkt (Treffer blau, Fehlschuss rot, offen leer), rechts der Streukreis
 * in mm und darunter MOA. state: Eintrag (Distanz), rowStats: Kennzahlen der Runde. onSelect(): macht die Zeile zur Schaltfläche.
 */
export function buildSpreadRow({ state, index, tokens, rowStats, onSelect = null, current = false }) {
  const label = getRowLabel({ kind: 'round', index: index + 1 });
  const { value, note, misses } = describeRoundSpread(state, rowStats);
  const row = document.createElement(onSelect ? 'button' : 'div');
  if (onSelect) {
    row.type = 'button';
    row.title = 'Trefferbild öffnen';
    row.addEventListener('click', onSelect);
  }
  row.className = [
    'w-full flex items-center gap-3 rounded-xl border text-left',
    onSelect ? 'min-h-[52px] px-3 py-2 transition active:scale-[0.99] touch-manipulation' : 'px-2.5 py-1.5',
    rowStats.isAboveAvg ? 'bg-emerald-500/[0.08] border-emerald-500/45' : current && onSelect ? 'bg-tactical-850 border-gold-500/40' : 'bg-tactical-900 border-white/10'
  ].join(' ');
  const add = (parent, cls, text = '') => {
    const el = document.createElement('span');
    el.className = cls;
    el.textContent = text;
    parent.appendChild(el);
    return el;
  };
  add(row, `w-8 shrink-0 text-xs font-bold font-condensed tracking-wide ${current && onSelect ? 'text-gold-400' : 'text-slate-400'}`, label.short).title = label.long;
  const dots = add(row, 'flex-1 min-w-0 flex flex-wrap gap-1.5');
  const hits = rowStats.count - rowStats.misses;
  dots.setAttribute('role', 'img');
  dots.setAttribute('aria-label', [`${hits} Treffer`, misses, `${tokens.length - rowStats.count} offen`].filter(Boolean).join(', '));
  tokens.forEach(token => {
    add(dots, `w-3 h-3 rounded-full ${!token ? 'border border-dashed border-white/30' : token === GROUP_HIT ? 'bg-sky-400' : 'bg-red-500'}`);
  });
  const result = add(row, 'shrink-0 text-right leading-tight');
  add(result, `block font-condensed font-bold text-lg ${rowStats.spread === null ? 'text-slate-500' : rowStats.isAboveAvg ? 'text-emerald-400' : 'text-gold-300'}`, value);
  if (note || misses) add(result, 'block text-[11px] text-slate-400', [note, misses].filter(Boolean).join(' · '));
  if (onSelect) add(row, 'shrink-0 text-lg text-slate-500', '›').setAttribute('aria-hidden', 'true');
  return row;
}

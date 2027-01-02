// Ergebnisgrafik der Streuung (Nutzer 2027-01-02, E7 A): ein Kasten, links die Rasterscheibe mit allen Treffern (Farbe je Runde) und
// dem mittleren Treffpunkt, rechts jede Runde mit ihrem Streukreis.
import { getRowLabel } from '../scoring.js';
import { computeGroupStats, describeOffset, getPlotCaliberMm, getPlotFace, getViewRadius, missText, normalizeShotPlots } from '../shotPlot.js';
import { describeRoundSpread } from '../spread.js';
import { ROUND_COLORS, drawTargetFace } from './plot.js';
import { circlePath } from './shapes.js';
import { COLOR, PAGE, SANS, drawPanel, font } from './style.js';
import { fitText, measureWith } from './text.js';

const BOX = { x: PAGE.x, y: PAGE.boxY, w: PAGE.w, h: PAGE.height - PAGE.boxY - PAGE.bottom };
const TARGET = { x: 90, y: 490, size: 510 };
const LIST = { x: 690, y: 500, w: 1130, h: 400 };

/** Was der Kasten zeigt (auch für Tests): { shots, mean, rows: [{ label, value, note, color }], footer } */
export function describeSpreadBox(stats, state) {
  const plots = normalizeShotPlots(state.shotPlots, state.rounds);
  const colorOf = (r) => ROUND_COLORS[r % ROUND_COLORS.length];
  const group = computeGroupStats(plots);
  const mean = group && group.count >= 2 ? { x: group.meanX, y: group.meanY } : null;
  return {
    shots: plots.map(p => ({ x: p.x, y: p.y, color: colorOf(p.r) })),
    mean,
    rows: stats.roundStats.map((rs, r) => {
      const { value, note, misses } = describeRoundSpread(state, rs);
      return { label: getRowLabel({ kind: 'round', index: r + 1 }).long.toUpperCase(), value, note: [note, misses].filter(Boolean).join(' · '), color: colorOf(r) };
    }),
    footer: [mean ? `✚ Treffpunkt ${describeOffset(mean.x, mean.y)}` : '', missText(stats.misses)].filter(Boolean).join('  ·  ')
  };
}

// Runden als Liste, ab 5 in zwei, ab 11 in drei Spalten; Schrift nach Zeilenhöhe
function drawRows(c, rows) {
  const cols = rows.length > 10 ? 3 : rows.length > 4 ? 2 : 1;
  const perCol = Math.ceil(rows.length / cols);
  const rowH = Math.min(125, LIST.h / perCol);
  const k = Math.min(1, rowH / 100, cols === 1 ? 1 : cols === 2 ? 0.72 : 0.54);
  const colW = LIST.w / cols;
  const top = LIST.y + (LIST.h - rowH * perCol) / 2;
  c.textBaseline = 'middle';
  rows.forEach((row, i) => {
    const x = LIST.x + Math.floor(i / perCol) * colW;
    const y = top + (i % perCol + 0.5) * rowH;
    c.fillStyle = row.color;
    circlePath(c, x + 30 * k, y, 15 * k);
    c.fill();
    c.textAlign = 'left';
    c.font = font(700, 48 * k);
    c.fillStyle = COLOR.white;
    c.fillText(row.label, x + 70 * k, y);
    c.textAlign = 'right';
    c.font = font(700, 72 * k);
    c.fillStyle = row.value === '–' ? COLOR.muted : COLOR.score;
    c.fillText(row.value, x + 560 * k, y);
    c.textAlign = 'left';
    const noteFont = font(600, 42 * k);
    const note = fitText(row.note, colW - 620 * k, measureWith(c, noteFont));
    c.font = noteFont;
    c.fillStyle = COLOR.muted;
    c.fillText(note, x + 610 * k, y);
  });
}

export function drawSpreadBox(c, stats, state) {
  drawPanel(c, { ...BOX, label: 'TREFFERBILD', tabWidth: 420 });
  const face = getPlotFace(state);
  const box = describeSpreadBox(stats, state);
  drawTargetFace(c, TARGET, face, { R: getViewRadius(face, box.shots), shots: box.shots, caliberMm: getPlotCaliberMm(state), mean: box.mean });
  c.save();
  drawRows(c, box.rows);
  c.font = font(400, 30, SANS);
  c.fillStyle = COLOR.text;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillText(box.footer, LIST.x + 15, 970);
  c.restore();
}

// Stages bzw. Durchgänge eines IPSC-Eintrags: eine Zeile je Stage mit Schuss, Zeit, Punkten und Hit Factor (Nutzer 2026-12-28, E3).
import { formatHitFactor, formatSeconds } from '../format.js';
import { getStages, handLabel, stageLabel, stageWords } from '../stages.js';
import { GRID_AREA } from './grid.js';
import { fitText, measureWith } from './text.js';
import { roundedRectPath } from './shapes.js';
import { COLOR, font } from './style.js';

const HEAD_H = 38; // Spaltenköpfe
const ROW_MAX = 96; // höchste Zeile (wie eine Runde im Treffer-Raster)
const ROW_GAP = 0.14; // Abstand als Anteil der Zeilenhöhe
const COL_GAP = 36;
// Rechte Kante der Werte als Anteil der Breite; davor steht der Name
const EDGES = [0.53, 0.68, 0.81, 0.975];
const EDGES_NARROW = [0.52, 0.66, 0.785, 0.975]; // drei Spalten: mehr Platz für den Hit Factor
const NAME_END = 0.43;

/** Aufteilung für n Zeilen: bis 8 eine Spalte, bis 16 zwei, bis 30 drei. size = Schriftgröße, auch nach der Breite begrenzt, sonst überlappen die Werte. */
export function computeStageLayout(n) {
  const cols = n <= 8 ? 1 : n <= 16 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const rowH = Math.min(ROW_MAX, (GRID_AREA.h - HEAD_H) / (rows + (rows - 1) * ROW_GAP));
  const rowGap = rowH * ROW_GAP;
  const colW = (GRID_AREA.w - (cols - 1) * COL_GAP) / cols;
  const height = HEAD_H + rows * rowH + (rows - 1) * rowGap;
  const size = Math.min(44, rowH * 0.56, colW * 0.055);
  return { cols, rows, rowH, rowGap, colW, size, edges: cols > 2 ? EDGES_NARROW : EDGES, startX: GRID_AREA.x, startY: GRID_AREA.y + (GRID_AREA.h - height) / 2 };
}

/** Zeilen der Tabelle: [{ label, hand, handShort (Schießhand, '' ohne Angabe), values: [Schuss, Zeit, Punkte, Hit Factor] }]; „–“ = nicht eingetragen */
export function getStageRows(stats, state) {
  const stages = getStages(state);
  return stages.map((stage, i) => {
    const st = stats.stages[i];
    return {
      label: stage.name && stages.length > 1 ? `${i + 1} · ${stage.name}` : stageLabel(state, stage, i),
      hand: handLabel(stage), handShort: handLabel(stage, { short: true }),
      values: [st.shotsKnown ? String(st.totalShots) : '–', formatSeconds(st.time), st.scored ? String(st.totalScore) : '–', formatHitFactor(st.hitFactor)]
    };
  });
}

function drawStageRow(c, L, x, y, row) {
  const { rowH: h, colW: w, size } = L;
  c.save();
  roundedRectPath(c, x, y, w, h, h * 0.18);
  const bg = c.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, 'rgba(28, 32, 39, 0.78)');
  bg.addColorStop(1, 'rgba(18, 21, 26, 0.86)');
  c.fillStyle = bg;
  c.fill();
  c.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  c.lineWidth = 1.8;
  c.stroke();

  const midY = y + h / 2 + 2;
  const nameFont = font(500, size);
  const pad = Math.min(24, h * 0.4);
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillStyle = '#F3F4F6';
  // Schießhand direkt hinter dem Namen, bei drei Spalten als Kürzel
  const hand = (L.cols > 2 ? row.handShort : row.hand).toUpperCase();
  const handFont = font(600, size * 0.68);
  const handW = hand ? measureWith(c, handFont)(hand) + size * 0.5 : 0;
  const label = fitText(row.label.toUpperCase(), w * NAME_END - pad - handW, measureWith(c, nameFont));
  c.font = nameFont;
  c.fillText(label, x + pad, midY);
  if (hand) {
    const handX = x + pad + c.measureText(label).width + size * 0.5;
    c.font = handFont;
    c.fillStyle = COLOR.meta;
    c.fillText(hand, handX, midY + size * 0.06);
  }
  c.textAlign = 'right';
  c.font = font(700, size);
  row.values.forEach((value, i) => {
    c.fillStyle = value === '–' ? COLOR.muted : i === 3 ? COLOR.highlight : '#DFE2E6';
    c.fillText(value, x + w * L.edges[i], midY);
  });
  c.restore();
}

export function drawStageTable(c, stats, state) {
  const rows = getStageRows(stats, state);
  const L = computeStageLayout(rows.length);
  const heads = [stageWords(state).one.toUpperCase(), 'SCHUSS', 'ZEIT', 'PUNKTE', L.cols > 1 ? 'HF' : 'HIT FACTOR'];
  for (let col = 0; col < L.cols; col++) {
    const x = L.startX + col * (L.colW + COL_GAP);
    c.save();
    c.font = font(600, L.cols > 2 ? 21 : 26);
    c.fillStyle = COLOR.labelGrey;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillText(heads[0], x + 18, L.startY + HEAD_H / 2 - 4);
    c.textAlign = 'right';
    L.edges.forEach((edge, i) => c.fillText(heads[i + 1], x + L.colW * edge, L.startY + HEAD_H / 2 - 4));
    c.restore();
  }
  rows.forEach((row, i) => drawStageRow(c, L,
    L.startX + Math.floor(i / L.rows) * (L.colW + COL_GAP), L.startY + HEAD_H + (i % L.rows) * (L.rowH + L.rowGap), row));
}

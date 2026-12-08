// Treffer-Kacheln und Raster aller Runden.
import { getTargetPlan } from '../model.js';
import { getRingMax, getRowLabel, getScoreUnit, getTileStyle } from '../scoring.js';
import { getCurrentRounds, getDisplayRow } from '../stats.js';
import { roundedRectPath } from './shapes.js';

export function drawHitTile(c, x, y, w, h, token, mode, ringMax) {
  const k = Math.min(w / 70, h / 68); // Skalierung gegenüber der Standardgröße 70 × 68
  const radius = 14 * k;
  const style = getTileStyle(token, mode, ringMax);

  c.save();
  if (!style) {
    roundedRectPath(c, x, y, w, h, radius);
    c.fillStyle = 'rgba(255, 255, 255, 0.03)';
    c.fill();
    c.setLineDash([5, 5]);
    c.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    c.lineWidth = 1.6;
    c.stroke();
    c.setLineDash([]);

    c.font = `600 ${36 * k}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    c.fillStyle = 'rgba(255, 255, 255, 0.22)';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('–', x + w / 2, y + h / 2 + 1);
    c.restore();
    return;
  }

  c.shadowColor = 'rgba(0, 0, 0, 0.45)';
  c.shadowBlur = 8;
  c.shadowOffsetY = 3;

  roundedRectPath(c, x, y, w, h, radius);
  const grad = c.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, style.top);
  grad.addColorStop(1, style.bottom);
  c.fillStyle = grad;
  c.fill();

  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;

  c.save();
  roundedRectPath(c, x + 1, y + 1, w - 2, h - 2, radius - 1);
  c.clip();
  const gloss = c.createLinearGradient(0, y, 0, y + h * 0.48);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = gloss;
  c.fillRect(x, y, w, h * 0.48);
  c.restore();

  roundedRectPath(c, x + 0.5, y + 0.5, w - 1, h - 1, radius);
  c.strokeStyle = style.border;
  c.lineWidth = 2;
  c.stroke();

  let fontSize = 46 * k;
  c.font = `700 ${fontSize}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  while (c.measureText(token).width > w * 0.78 && fontSize > 12) {
    fontSize -= 2;
    c.font = `700 ${fontSize}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  }
  c.fillStyle = style.text;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(token, x + w / 2, y + h / 2 + 2);
  c.restore();
}

// Raster-Layout für beliebig viele Runden × Schuss. Bei 10 × 5 ergibt sich exakt das
// ursprüngliche Layout (2 Spalten à 5 Runden, Zeilenhöhe 98 px, Kacheln 70 × 68 px).
const GRID_AREA = { x: 50, y: 478, w: 1820, h: 554 };
// Bei wenigen Runden dürfen Zeilen und Kacheln bis zu 30 % größer werden
const GRID_MAX_SCALE = 1.3;
const GRID_BASE = { rowH: 98, rowGap: 16, colGap: 36, labelW: 230, rightW: 264, tileW: 70, tileH: 68, tileGap: 12 };

export function computeGridLayout(roundsCount, shotsPerRound) {
  const B = GRID_BASE;
  let best = null;
  for (let cols = 1; cols <= Math.min(4, roundsCount); cols++) {
    const rows = Math.ceil(roundsCount / cols);
    const rowH = Math.min(B.rowH * GRID_MAX_SCALE, GRID_AREA.h / (rows + (rows - 1) * B.rowGap / B.rowH));
    const scale = rowH / B.rowH;
    const maxColW = (GRID_AREA.w - (cols - 1) * B.colGap) / cols;
    const tileGap = B.tileGap * scale;
    const tileArea = maxColW - (B.labelW + B.rightW) * scale;
    const fitW = (tileArea - (shotsPerRound - 1) * tileGap) / shotsPerRound;
    const tileW = Math.min(B.tileW * scale, fitW);
    const tileH = Math.min(B.tileH * scale, tileW);
    if (tileW <= 0) continue;
    const candidate = { cols, rows, scale, rowH, maxColW, tileGap, tileW, tileH };
    const better = !best ||
      tileW > best.tileW + 0.5 ||
      (Math.abs(tileW - best.tileW) <= 0.5 && Math.abs(rows - 5) < Math.abs(best.rows - 5));
    if (better) best = candidate;
  }

  const { cols, rows, scale, rowH, tileGap, tileW, tileH } = best;
  const tilesW = shotsPerRound * tileW + (shotsPerRound - 1) * tileGap;
  const colW = Math.min(best.maxColW, (B.labelW + B.rightW) * scale + tilesW);
  const rowGap = B.rowGap * scale;
  const gridW = cols * colW + (cols - 1) * B.colGap;
  const gridH = rows * rowH + (rows - 1) * rowGap;
  return {
    cols, rows, scale, rowH, rowGap, colW, colGap: B.colGap, tileW, tileH, tileGap, tilesW,
    startX: GRID_AREA.x + (GRID_AREA.w - gridW) / 2,
    startY: GRID_AREA.y + (GRID_AREA.h - gridH) / 2
  };
}

export function drawRoundsGrid(c, stats, targetState) {
  const rounds = getCurrentRounds(targetState);
  const plan = getTargetPlan(targetState);
  const unitLabel = getScoreUnit(targetState).canvasShort;
  const ringMax = getRingMax(targetState);
  const maxSlots = rounds.reduce((m, row) => Math.max(m, row.length), 0);
  if (!rounds.length || !maxSlots) return;

  const L = computeGridLayout(rounds.length, maxSlots);
  const k = L.scale;
  const font = (weight, size) => `${weight} ${size * k}px "Barlow Condensed", "Arial Narrow", sans-serif`;

  for (let i = 0; i < rounds.length; i++) {
    const col = Math.floor(i / L.rows);
    const rowIdx = i % L.rows;
    const rx = L.startX + col * (L.colW + L.colGap);
    const ry = L.startY + rowIdx * (L.rowH + L.rowGap);
    const rowW = L.colW, rowH = L.rowH;
    const rs = stats.roundStats[i];
    const above = rs.isAboveAvg;
    const displayRow = getDisplayRow(rounds[i], targetState);

    c.save();
    c.shadowColor = above ? 'rgba(56, 184, 106, 0.22)' : 'rgba(0, 0, 0, 0.40)';
    c.shadowBlur = (above ? 20 : 14) * k;
    c.shadowOffsetY = 5 * k;

    roundedRectPath(c, rx, ry, rowW, rowH, 18 * k);
    const bgGrad = c.createLinearGradient(0, ry, 0, ry + rowH);
    if (above) {
      bgGrad.addColorStop(0, 'rgba(28, 49, 36, 0.82)');
      bgGrad.addColorStop(1, 'rgba(17, 29, 22, 0.88)');
    } else {
      bgGrad.addColorStop(0, 'rgba(28, 32, 39, 0.78)');
      bgGrad.addColorStop(1, 'rgba(18, 21, 26, 0.86)');
    }
    c.fillStyle = bgGrad;
    c.fill();

    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;

    if (above) {
      c.fillStyle = 'rgba(56, 184, 106, 0.08)';
      c.fill();
    }

    c.strokeStyle = above ? '#38B86A' : 'rgba(255, 255, 255, 0.18)';
    c.lineWidth = above ? 2.5 : 1.8;
    c.stroke();

    const centerY = ry + rowH / 2;
    const roundLabel = getRowLabel(plan[i] || { kind: 'round', index: i + 1 }).long.toUpperCase();
    c.font = font(500, 41);
    c.fillStyle = '#F3F4F6';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(roundLabel, rx + 24 * k, centerY + 2 * k);

    // Kacheln im Bereich zwischen Beschriftung und Summe (kürzere Zeilen, z. B. Stahl, linksbündig)
    const tileAreaW = rowW - (GRID_BASE.labelW + GRID_BASE.rightW) * k;
    const tileStartX = rx + GRID_BASE.labelW * k + (tileAreaW - L.tilesW) / 2;
    const tileY = ry + (rowH - L.tileH) / 2;

    for (let s = 0; s < rounds[i].length; s++) {
      const tx = tileStartX + s * (L.tileW + L.tileGap);
      drawHitTile(c, tx, tileY, L.tileW, L.tileH, displayRow[s], targetState.scoringMode, ringMax);
    }

    const rightX = rx + rowW;
    const iconX = rightX - 236 * k;
    if (above) {
      c.fillStyle = '#38B86A';
      c.beginPath();
      c.moveTo(iconX + 15 * k, centerY - 12 * k);
      c.lineTo(iconX + 30 * k, centerY + 11 * k);
      c.lineTo(iconX, centerY + 11 * k);
      c.closePath();
      c.fill();
    } else {
      c.strokeStyle = '#9EA4AC';
      c.lineWidth = 4.2 * k;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(iconX + 2 * k, centerY); c.lineTo(iconX + 24 * k, centerY);
      c.stroke();
      c.beginPath();
      c.moveTo(iconX + 16 * k, centerY - 9 * k); c.lineTo(iconX + 27 * k, centerY); c.lineTo(iconX + 16 * k, centerY + 9 * k);
      c.stroke();
    }

    const sumText = rs.count > 0 ? String(rs.sum) : '–';
    c.textBaseline = 'middle';
    c.textAlign = 'right';
    c.font = font(700, 45);
    c.fillStyle = above ? '#38B86A' : '#C8CCD2';
    c.fillText(sumText, rightX - 138 * k, centerY + 2 * k);

    c.textAlign = 'left';
    c.font = font(500, 39);
    c.fillStyle = above ? '#38B86A' : '#DFE2E6';
    c.fillText(unitLabel, rightX - 128 * k, centerY + 2 * k);

    c.restore();
  }
}

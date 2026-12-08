// Zeichnet die Ergebnisgrafik (1920 × 1080) auf einen Canvas-Kontext.
// Die Bausteine liegen in canvas/: shapes, icons, header, grid, report.
import { drawRoundsGrid } from './canvas/grid.js';
import { drawHeader, drawSummaryBox } from './canvas/header.js';
import { drawTargetWatermark } from './canvas/icons.js';
import { drawBackground } from './canvas/shapes.js';
import { computeStatistics } from './stats.js';

export { computeGridLayout } from './canvas/grid.js';
export { layoutCompetitionReport, renderCompetitionReportTo } from './canvas/report.js';

export function renderCanvasTo(targetCtx, targetState) {
  const W = 1920, H = 1080;
  const stats = computeStatistics(targetState);
  targetCtx.clearRect(0, 0, W, H);
  drawBackground(targetCtx, W, H);
  drawTargetWatermark(targetCtx, targetState);
  drawHeader(targetCtx, targetState);
  drawSummaryBox(targetCtx, stats, targetState);
  drawRoundsGrid(targetCtx, stats, targetState);
  return stats;
}

// Zeichnet die Ergebnisgrafik (1920 × 1080) auf einen Canvas-Kontext.
// Die Bausteine liegen in canvas/: shapes, style (Maße, Schriften, Farben, Kasten mit Reiter), text (Umbruch, Kürzen),
// weaponIcon, targetIcons, header, frame (Hintergrund und Kopf), summary (Kennzahlen), textBox, grid, report, plot, activity.
import { renderActivityCardTo } from './canvas/activity.js';
import { drawFrame } from './canvas/frame.js';
import { drawRoundsGrid } from './canvas/grid.js';
import { drawSummaryBox } from './canvas/summary.js';
import { isShootingSession } from './sessionType.js';
import { computeStatistics } from './stats.js';

export { layoutCompetitionReport, renderCompetitionReportTo } from './canvas/report.js';
export { PLOT_PNG, hasShotPlotImage, renderShotPlotTo } from './canvas/plot.js';

export function renderCanvasTo(targetCtx, targetState) {
  // DryFire, Weiterbildung, Siegerehrung: Eckdaten statt Trefferbild
  if (!isShootingSession(targetState)) return renderActivityCardTo(targetCtx, targetState);
  const stats = computeStatistics(targetState);
  drawFrame(targetCtx, targetState);
  drawSummaryBox(targetCtx, stats, targetState);
  drawRoundsGrid(targetCtx, stats, targetState);
  return stats;
}

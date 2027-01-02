// Zeichnet die Ergebnisgrafik (1920 × 1080) auf einen Canvas-Kontext.
// Die Bausteine liegen in canvas/: shapes, style (Maße, Schriften, Farben, Kasten mit Reiter), text (Umbruch, Kürzen),
// weaponIcon, targetIcons, header, frame (Hintergrund und Kopf), summary (Kennzahlen), textBox, grid, spread (Streuung), stageTable (IPSC-Stages),
// report, plot, activity.
import { renderActivityCardTo } from './canvas/activity.js';
import { drawFrame } from './canvas/frame.js';
import { drawRoundsGrid } from './canvas/grid.js';
import { drawSpreadBox } from './canvas/spread.js';
import { drawStageTable } from './canvas/stageTable.js';
import { drawSummaryBox } from './canvas/summary.js';
import { isGroup } from './scoring.js';
import { isShootingSession } from './sessionType.js';
import { getStages, hasTargets, stageView, usesStages } from './stages.js';
import { computeStatistics } from './stats.js';

export { layoutCompetitionReport, renderCompetitionReportTo } from './canvas/report.js';
export { PLOT_PNG, hasShotPlotImage, renderShotPlotTo } from './canvas/plot.js';

export function renderCanvasTo(targetCtx, targetState) {
  // DryFire, Weiterbildung, Siegerehrung: Eckdaten statt Trefferbild
  if (!isShootingSession(targetState)) return renderActivityCardTo(targetCtx, targetState);
  const stats = computeStatistics(targetState);
  drawFrame(targetCtx, targetState);
  drawSummaryBox(targetCtx, stats, targetState);
  if (isGroup(targetState)) drawSpreadBox(targetCtx, stats, targetState);
  else if (!usesStages(targetState)) drawRoundsGrid(targetCtx, stats, targetState);
  else {
    // Eine Stage mit Zielen: Treffer je Ziel wie bei den anderen Wertungen, sonst eine Zeile je Stage
    const stages = getStages(targetState);
    if (stages.length === 1 && hasTargets(stages[0])) drawRoundsGrid(targetCtx, stats, stageView(targetState, stages[0]));
    else drawStageTable(targetCtx, stats, targetState);
  }
  return stats;
}

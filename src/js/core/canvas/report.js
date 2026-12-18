// Zusatz-Export "Bewerbsbericht".
import { formatPlacement, getCompetitionName, wrapText } from '../competition.js';
import { formatHitFactor } from '../format.js';
import { describeFormatLong, describeScoring } from '../scoring.js';
import { computeStatistics } from '../stats.js';
import { drawHeader, drawSummaryBox } from './header.js';
import { drawTargetWatermark } from './icons.js';
import { drawBackground } from './shapes.js';
import { COLOR, FONT, drawPanel } from './style.js';

/* ---------------------------------------------------------------------------
 * Zusatz-Export "Bewerbsbericht": gleiche Optik, Kopf + Kennzahlen + Berichtstext.
 * Breite 1920 px, Höhe mindestens 1080 px – wächst mit der Länge des Berichts.
 * ------------------------------------------------------------------------- */
const REPORT = {
  boxX: 50, boxY: 432, boxW: 1820, pad: 56,
  titleFont: FONT.title, titleLine: 70,
  metaFont: FONT.meta, metaLine: 44,
  bodyFont: FONT.body, bodyLine: 52,
  bottomMargin: 50
};

export function layoutCompetitionReport(c, targetState) {
  const innerW = REPORT.boxW - REPORT.pad * 2;
  const measureWith = (font) => (t) => { c.font = font; return c.measureText(t).width; };

  const title = (getCompetitionName(targetState) || 'BEWERB').toUpperCase();
  const titleLines = wrapText(title, innerW, measureWith(REPORT.titleFont)).slice(0, 3);

  const reportStats = computeStatistics(targetState);
  const meta = [
    formatPlacement(targetState),
    reportStats.hitFactor !== null ? `Hit Factor ${formatHitFactor(reportStats.hitFactor)}` : '',
    describeFormatLong(targetState),
    describeScoring(targetState),
    targetState.ammo, targetState.location
  ].map(v => String(v || '').trim()).filter(Boolean).join('  •  ');
  const metaLines = wrapText(meta, innerW, measureWith(REPORT.metaFont)).slice(0, 2);

  const bodyLines = wrapText(targetState.competitionReport, innerW, measureWith(REPORT.bodyFont));

  const titleTop = REPORT.boxY + 78;
  const metaTop = titleTop + titleLines.length * REPORT.titleLine + 6;
  const dividerY = metaTop + metaLines.length * REPORT.metaLine + 18;
  const bodyTop = dividerY + 56;
  const boxH = (bodyTop - REPORT.boxY) + Math.max(1, bodyLines.length) * REPORT.bodyLine + REPORT.pad - 20;
  const height = Math.max(1080, Math.ceil(REPORT.boxY + boxH + REPORT.bottomMargin));
  return { width: 1920, height, titleLines, metaLines, bodyLines, titleTop, metaTop, dividerY, bodyTop, boxH };
}

export function renderCompetitionReportTo(c, targetState, layout = layoutCompetitionReport(c, targetState)) {
  const { width: W, height: H } = layout;
  const stats = computeStatistics(targetState);
  c.clearRect(0, 0, W, H);
  drawBackground(c, W, H);
  drawTargetWatermark(c, targetState);
  drawHeader(c, targetState);
  drawSummaryBox(c, stats, targetState);

  const { boxX: x, boxY: y, boxW: w, pad } = REPORT;
  const h = layout.boxH;
  drawPanel(c, { x, y, w, h, label: 'BEWERBSBERICHT' });
  c.save();
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.font = REPORT.titleFont;
  c.fillStyle = COLOR.title;
  layout.titleLines.forEach((line, i) => c.fillText(line, x + pad, layout.titleTop + (i + 1) * REPORT.titleLine - 14));

  c.font = REPORT.metaFont;
  c.fillStyle = COLOR.meta;
  layout.metaLines.forEach((line, i) => c.fillText(line, x + pad, layout.metaTop + (i + 1) * REPORT.metaLine - 10));

  c.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x + pad, layout.dividerY);
  c.lineTo(x + w - pad, layout.dividerY);
  c.stroke();

  c.font = REPORT.bodyFont;
  c.fillStyle = COLOR.text;
  if (layout.bodyLines.length) {
    layout.bodyLines.forEach((line, i) => c.fillText(line, x + pad, layout.bodyTop + i * REPORT.bodyLine));
  } else {
    c.fillStyle = COLOR.muted;
    c.fillText('Kein Bericht eingetragen.', x + pad, layout.bodyTop);
  }
  c.restore();
  return stats;
}

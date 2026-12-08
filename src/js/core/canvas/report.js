// Zusatz-Export "Bewerbsbericht".
import { formatPlacement, getCompetitionName, wrapText } from '../competition.js';
import { formatHitFactor } from '../format.js';
import { describeFormatLong, describeScoring } from '../scoring.js';
import { computeStatistics } from '../stats.js';
import { drawHeader, drawSummaryBox } from './header.js';
import { drawTargetWatermark } from './icons.js';
import { drawBackground, roundedRectPath } from './shapes.js';

/* ---------------------------------------------------------------------------
 * Zusatz-Export "Bewerbsbericht": gleiche Optik, Kopf + Kennzahlen + Berichtstext.
 * Breite 1920 px, Höhe mindestens 1080 px – wächst mit der Länge des Berichts.
 * ------------------------------------------------------------------------- */
const REPORT = {
  boxX: 50, boxY: 432, boxW: 1820, pad: 56,
  titleFont: '700 64px "Barlow Condensed", "Arial Narrow", sans-serif', titleLine: 70,
  metaFont: '500 34px "Barlow Condensed", "Arial Narrow", sans-serif', metaLine: 44,
  bodyFont: '400 34px Inter, "Segoe UI", sans-serif', bodyLine: 52,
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
  c.save();
  c.shadowColor = 'rgba(0, 0, 0, 0.55)';
  c.shadowBlur = 28;
  c.shadowOffsetY = 12;
  roundedRectPath(c, x, y, w, h, 22);
  const boxGrad = c.createLinearGradient(0, y, 0, y + h);
  boxGrad.addColorStop(0, 'rgba(46, 51, 60, 0.78)');
  boxGrad.addColorStop(1, 'rgba(22, 25, 30, 0.88)');
  c.fillStyle = boxGrad;
  c.fill();
  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  c.lineWidth = 2;
  c.stroke();

  // Reiter "BEWERBSBERICHT" wie bei der Gesamtstatistik
  const tabTopW = 460, tabBotW = 396, tabH = 44, midX = x + w / 2;
  c.save();
  roundedRectPath(c, x + 1, y + 1, w - 2, h - 2, 21);
  c.clip();
  c.beginPath();
  c.moveTo(midX - tabTopW / 2, y);
  c.lineTo(midX + tabTopW / 2, y);
  c.lineTo(midX + tabBotW / 2, y + tabH);
  c.lineTo(midX - tabBotW / 2, y + tabH);
  c.closePath();
  const tabGrad = c.createLinearGradient(0, y, 0, y + tabH);
  tabGrad.addColorStop(0, 'rgba(92, 99, 110, 0.78)');
  tabGrad.addColorStop(1, 'rgba(62, 67, 76, 0.72)');
  c.fillStyle = tabGrad;
  c.fill();
  c.restore();
  c.font = '700 32px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = '#FFFFFF';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('BEWERBSBERICHT', midX, y + 24);

  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.font = REPORT.titleFont;
  c.fillStyle = '#E2B862';
  layout.titleLines.forEach((line, i) => c.fillText(line, x + pad, layout.titleTop + (i + 1) * REPORT.titleLine - 14));

  c.font = REPORT.metaFont;
  c.fillStyle = '#B89B72';
  layout.metaLines.forEach((line, i) => c.fillText(line, x + pad, layout.metaTop + (i + 1) * REPORT.metaLine - 10));

  c.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x + pad, layout.dividerY);
  c.lineTo(x + w - pad, layout.dividerY);
  c.stroke();

  c.font = REPORT.bodyFont;
  c.fillStyle = '#E3E7EC';
  if (layout.bodyLines.length) {
    layout.bodyLines.forEach((line, i) => c.fillText(line, x + pad, layout.bodyTop + i * REPORT.bodyLine));
  } else {
    c.fillStyle = '#8E9299';
    c.fillText('Kein Bericht eingetragen.', x + pad, layout.bodyTop);
  }
  c.restore();
  return stats;
}

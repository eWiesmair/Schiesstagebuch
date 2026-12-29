// Zusatz-Export "Bewerbsbericht": gleiche Optik, Kopf + Kennzahlen + Berichtstext.
// Breite 1920 px, Höhe mindestens 1080 px – wächst mit der Länge des Berichts.
import { formatMatchPercent, formatPlacement, getCompetitionName } from '../competition.js';
import { formatHitFactor } from '../format.js';
import { describeFormatLong, describeScoring } from '../scoring.js';
import { computeStatistics } from '../stats.js';
import { drawFrame } from './frame.js';
import { COLOR, FONT, PAGE } from './style.js';
import { drawSummaryBox } from './summary.js';
import { measureWith, wrapText } from './text.js';
import { TEXT, drawBodyLines, drawTextBox, joinMeta, layoutTextBox, textBoxHeight } from './textBox.js';

export function layoutCompetitionReport(c, state) {
  const { hitFactor } = computeStatistics(state);
  const box = layoutTextBox(c, {
    boxY: PAGE.boxY,
    title: (getCompetitionName(state) || 'BEWERB').toUpperCase(),
    titleMax: 3,
    meta: joinMeta([
      formatPlacement(state),
      formatMatchPercent(state),
      hitFactor !== null ? `Hit Factor ${formatHitFactor(hitFactor)}` : '',
      describeFormatLong(state),
      describeScoring(state),
      state.ammo,
      state.location
    ])
  });
  const bodyLines = wrapText(state.competitionReport, TEXT.width, measureWith(c, FONT.body));
  const boxH = textBoxHeight(box, bodyLines.length);
  const height = Math.max(PAGE.height, Math.ceil(box.boxY + boxH + PAGE.bottom));
  return { ...box, width: PAGE.width, height, bodyLines, boxH };
}

export function renderCompetitionReportTo(c, state, layout = layoutCompetitionReport(c, state)) {
  const stats = computeStatistics(state);
  drawFrame(c, state, layout);
  drawSummaryBox(c, stats, state);
  drawTextBox(c, layout, layout.boxH, 'BEWERBSBERICHT', () => {
    if (layout.bodyLines.length) drawBodyLines(c, layout.bodyLines, layout.bodyTop);
    else drawBodyLines(c, ['Kein Bericht eingetragen.'], layout.bodyTop, COLOR.muted);
  });
  return stats;
}

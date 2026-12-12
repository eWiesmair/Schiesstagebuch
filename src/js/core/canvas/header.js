// Kopfbereich (Titel, Datum, Waffe, Training/Bewerb) und Kennzahlen-Box.
import { fitText, getCompetitionName, getPlacementColor, getPlacementParts } from '../competition.js';
import { formatSensorScore, getSensorName, hasSensor, summarizeSensor } from '../sensor.js';
import { SESSION_TYPES } from '../constants.js';
import { formatGermanDate, formatGermanDecimal, formatHitFactor, formatSeconds } from '../format.js';
import { getWeaponLabel } from '../model.js';
import { getScoreUnit, getSessionType, getXLabel } from '../scoring.js';
import { getSessionTypeConfig } from '../sessionType.js';
import { drawTargetIcon, drawWeaponIcon } from './icons.js';
import { roundedRectPath } from './shapes.js';

export function drawHeader(c, targetState) {
  const leftX = 60;
  const rightX = 1860;

  const type = getSessionTypeConfig(targetState);
  const targetRadius = 32;
  const targetCx = rightX - targetRadius - 4;
  const targetCy = 78;
  drawTargetIcon(c, targetCx, targetCy, targetRadius, targetState.targetType, targetState.targetFace);

  const weaponRightX = targetCx - targetRadius - 24;
  if (type.weapon) drawWeaponIcon(c, weaponRightX, 46, targetState.weaponIcon);

  c.save();
  c.font = '700 42px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = '#FFFFFF';
  c.textAlign = 'right';
  c.textBaseline = 'alphabetic';
  c.fillText(formatGermanDate(targetState.date), rightX - 2, 160);
  c.restore();

  // Titel: Waffe; Weiterbildung (ohne Waffe): Titel der Weiterbildung (steht dann nicht neben dem Badge)
  const competitionName = getCompetitionName(targetState);
  const nameAsTitle = !type.weapon;
  c.save();
  const weaponTitle = nameAsTitle
    ? (competitionName || type.label).toUpperCase()
    : `WAFFE: ${getWeaponLabel(targetState).toUpperCase() || '–'}`;
  const maxTitleWidth = 1410;
  let titleFontSize = 80;
  c.font = `700 ${titleFontSize}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  while (c.measureText(weaponTitle).width > maxTitleWidth && titleFontSize > 44) {
    titleFontSize -= 2;
    c.font = `700 ${titleFontSize}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  }
  c.fillStyle = '#FFFFFF';
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillText(weaponTitle, leftX, 110);

  // Distanz bei Ringen/Punkten und Fallscheiben, auch ohne Ablauf (bei IPSC und ohne Schussdaten ohne Bedeutung);
  // Siegerehrung nur, wenn eingetragen
  let distWidth = 0;
  const distance = String(targetState.distance || '').trim();
  if (type.distance && targetState.scoringMode !== 'ipsc' && (type.live || distance)) {
    const distText = `DISTANZ: ${distance || '–'}`;
    c.font = '500 44px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#B89B72';
    c.fillText(distText, leftX, 162);
    distWidth = c.measureText(distText).width + 26;
  }
  c.restore();

  const badgeX = leftX + distWidth;
  const badgeW = drawSessionTypeBadge(c, badgeX, 126, targetState);

  // Name des Bewerbs (Cups, der Übung) neben dem Badge (bis vor das Datum, notfalls gekürzt)
  if (competitionName && !nameAsTitle) {
    c.save();
    c.font = '600 40px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#E2B862';
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    const nameX = badgeX + badgeW + 20;
    const text = fitText(competitionName.toUpperCase(), 1580 - nameX, t => c.measureText(t).width);
    c.fillText(text, nameX, 161);
    c.restore();
  }
}

// "TRAINING", "DRYFIRE", "WEITERBILDUNG" (dezent) bzw. "BEWERB", "SIEGEREHRUNG" (gold) neben der Distanz
export function drawSessionTypeBadge(c, x, y, targetState) {
  const type = getSessionType(targetState);
  const isCompetition = SESSION_TYPES[type].placement;
  const label = SESSION_TYPES[type].canvasLabel;
  const h = 42, padX = 18;

  c.save();
  c.font = '700 30px "Barlow Condensed", "Arial Narrow", sans-serif';
  const w = c.measureText(label).width + padX * 2;
  roundedRectPath(c, x, y, w, h, 10);
  if (isCompetition) {
    const grad = c.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, '#E8C277');
    grad.addColorStop(1, '#B5893C');
    c.fillStyle = grad;
    c.fill();
    c.strokeStyle = '#F0CA7A';
  } else {
    c.fillStyle = 'rgba(255, 255, 255, 0.06)';
    c.fill();
    c.strokeStyle = 'rgba(184, 155, 114, 0.55)';
  }
  c.lineWidth = 2;
  c.stroke();

  c.fillStyle = isCompetition ? '#141414' : '#D8B46E';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, x + w / 2, y + h / 2 + 1);
  c.restore();
  return w;
}

export function drawSummaryBox(c, stats, targetState) {
  const x = 50, y = 192, w = 1820, h = 204, r = 22;

  c.save();
  c.shadowColor = 'rgba(0, 0, 0, 0.55)';
  c.shadowBlur = 28;
  c.shadowOffsetY = 12;

  roundedRectPath(c, x, y, w, h, r);
  const boxGrad = c.createLinearGradient(0, y, 0, y + h);
  boxGrad.addColorStop(0, 'rgba(46, 51, 60, 0.78)');
  boxGrad.addColorStop(1, 'rgba(22, 25, 30, 0.88)');
  c.fillStyle = boxGrad;
  c.fill();

  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
  c.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  c.lineWidth = 2;
  c.stroke();

  c.save();
  roundedRectPath(c, x + 1, y + 1, w - 2, h - 2, r - 1);
  c.clip();
  const topHighlight = c.createLinearGradient(0, y, 0, y + 32);
  topHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  topHighlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.fillStyle = topHighlight;
  c.fillRect(x, y, w, 32);

  const tabTopW = 460, tabBotW = 396, tabH = 44, midX = x + w / 2;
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
  c.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  c.lineWidth = 1.5;
  c.stroke();
  c.restore();

  c.font = '700 32px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = '#FFFFFF';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('GESAMTSTATISTIK', x + w / 2, y + 24);

  const placement = getPlacementParts(targetState);
  // Training mit MantisX-Daten: Ø Score als zusätzliche Spalte (hinter der Platzierung)
  const sensorScore = hasSensor(targetState) ? summarizeSensor(targetState).avgScore : null;
  const columns = 4 + (placement ? 1 : 0) + (sensorScore !== null ? 1 : 0);
  const colW = w / columns, valY = y + 122, lblY = y + 168;
  const isIpsc = targetState.scoringMode === 'ipsc';
  const unit = getScoreUnit(targetState);

  const c1X = x + colW * 0.5;
  const scoreStr = String(stats.totalScore);
  const maxStr = ` / ${stats.maxTotal}`;

  c.textBaseline = 'alphabetic';
  c.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif';
  const scoreW = c.measureText(scoreStr).width;
  c.font = '500 54px "Barlow Condensed", "Arial Narrow", sans-serif';
  const maxW = c.measureText(maxStr).width;
  const combinedStartX = c1X - (scoreW + maxW) / 2;

  c.textAlign = 'left';
  c.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = '#D8B46E';
  c.fillText(scoreStr, combinedStartX, valY);

  c.font = '500 54px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = '#8E9299';
  c.fillText(maxStr, combinedStartX + scoreW, valY);

  c.textAlign = 'center';
  c.font = '600 32px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = '#C29B63';
  const showXSuffix = !isIpsc && targetState.showXCount && stats.xCount > 0;
  const col1Label = showXSuffix ? `${unit.canvasTotal}  •  ${stats.xCount}× ${getXLabel(targetState).short.toUpperCase()}` : unit.canvasTotal;
  c.fillText(col1Label, c1X, lblY);

  if (isIpsc) {
    // IPSC: Strafen, Zeit und Hit Factor statt Schuss-Anzahl und Durchschnitten
    const penaltyParts = [
      stats.misses ? `${stats.misses} M` : '', stats.noShoots ? `${stats.noShoots} NS` : '', stats.procedurals ? `${stats.procedurals} VF` : ''
    ].filter(Boolean).join(' • ');
    drawSummaryColumn(c, x + colW * 1.5, valY, lblY, {
      value: stats.penalties ? `−${stats.penalties}` : '0',
      valueColor: stats.penalties ? '#E8836F' : '#FFFFFF',
      label: penaltyParts ? `STRAFEN  •  ${penaltyParts}` : 'STRAFEN'
    });
    drawSummaryColumn(c, x + colW * 2.5, valY, lblY, {
      value: stats.time ? formatSeconds(stats.time) : '–', suffix: stats.time ? ' s' : '', label: 'ZEIT'
    });
    drawSummaryColumn(c, x + colW * 3.5, valY, lblY, {
      value: formatHitFactor(stats.hitFactor), valueColor: stats.hitFactor ? '#F0CA7A' : '#FFFFFF', label: 'HIT FACTOR', labelColor: '#C29B63'
    });
  } else if (targetState.scoringMode === 'plates') {
    // Fallscheiben: Scheiben, Fehler und Trefferquote
    drawSummaryColumn(c, x + colW * 1.5, valY, lblY, { value: String(stats.totalShots), label: 'SCHEIBEN GESAMT' });
    drawSummaryColumn(c, x + colW * 2.5, valY, lblY, {
      value: String(stats.misses), valueColor: stats.misses ? '#E8836F' : '#FFFFFF', label: 'FEHLER'
    });
    drawSummaryColumn(c, x + colW * 3.5, valY, lblY, {
      value: stats.totalShots ? String(Math.round(stats.performancePct)) : '–', suffix: stats.totalShots ? ' %' : '',
      valueColor: stats.totalShots ? '#F0CA7A' : '#FFFFFF', label: 'TREFFERQUOTE', labelColor: '#C29B63'
    });
  } else {
    const c2X = x + colW * 1.5;
    c.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#FFFFFF';
    c.fillText(String(stats.totalShots), c2X, valY);
    c.font = '600 32px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#9A9FA6';
    c.fillText('SCHÜSSE GESAMT', c2X, lblY);

    const c3X = x + colW * 2.5;
    c.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#FFFFFF';
    c.fillText(formatGermanDecimal(stats.avgPerSeriesExact), c3X, valY);
    c.font = '600 32px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#9A9FA6';
    c.fillText(`Ø ${unit.canvasLong} / SERIE`, c3X, lblY);

    const c4X = x + colW * 3.5;
    c.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#FFFFFF';
    c.fillText(formatGermanDecimal(stats.avgPerShotExact), c4X, valY);
    c.font = '600 32px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#9A9FA6';
    c.fillText(`Ø ${unit.canvasLong} / SCHUSS`, c4X, lblY);
  }

  // 5. Spalte: Platzierung (nur Bewerb mit eingetragenem Platz)
  if (placement) {
    const c5X = x + colW * 4.5;
    c.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif';
    const rankW = c.measureText(placement.rank).width;
    c.font = '500 54px "Barlow Condensed", "Arial Narrow", sans-serif';
    const ofW = c.measureText(placement.of).width;
    const startX = c5X - (rankW + ofW) / 2;
    c.textAlign = 'left';
    c.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = getPlacementColor(placement.rankNumber);
    c.fillText(placement.rank, startX, valY);
    c.font = '500 54px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#8E9299';
    c.fillText(placement.of, startX + rankW, valY);
    c.textAlign = 'center';
    c.font = '600 32px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#C29B63';
    c.fillText('PLATZIERUNG', c5X, lblY);
  }

  if (sensorScore !== null) {
    drawSummaryColumn(c, x + colW * (columns - 0.5), valY, lblY, {
      value: formatSensorScore(sensorScore), valueColor: '#F0CA7A',
      label: `${getSensorName(targetState).toUpperCase()} Ø SCORE`, labelColor: '#C29B63'
    });
  }

  c.restore();
}

// Eine Spalte der Statistikbox: großer Wert (+ kleiner Zusatz) und Beschriftung, zentriert
function drawSummaryColumn(c, cx, valY, lblY, { value, suffix = '', valueColor = '#FFFFFF', label, labelColor = '#9A9FA6' }) {
  c.save();
  c.textBaseline = 'alphabetic';
  c.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif';
  const vw = c.measureText(value).width;
  c.font = '500 54px "Barlow Condensed", "Arial Narrow", sans-serif';
  const sw = suffix ? c.measureText(suffix).width : 0;
  const startX = cx - (vw + sw) / 2;
  c.textAlign = 'left';
  c.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = valueColor;
  c.fillText(value, startX, valY);
  if (suffix) {
    c.font = '500 54px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#8E9299';
    c.fillText(suffix, startX + vw, valY);
  }
  c.textAlign = 'center';
  c.font = '600 32px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = labelColor;
  c.fillText(label, cx, lblY);
  c.restore();
}

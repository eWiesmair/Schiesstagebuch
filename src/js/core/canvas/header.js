// Kopfbereich (Titel, Datum, Waffe, Training/Bewerb) und Kennzahlen-Box.
import { getCompetitionName, getPlacementColor, getPlacementParts } from '../competition.js';
import { formatSensorScore, getSensorName, hasSensor, summarizeSensor } from '../sensor.js';
import { SESSION_TYPES } from '../constants.js';
import { formatGermanDate, formatGermanDecimal, formatHitFactor, formatSeconds } from '../format.js';
import { getWeaponLabel } from '../model.js';
import { getScoreUnit, getXLabel } from '../scoring.js';
import { getSessionType, getSessionTypeConfig } from '../sessionType.js';
import { roundedRectPath } from './shapes.js';
import { COLOR, drawPanel, drawValue, font } from './style.js';
import { drawTargetIcon } from './targetIcons.js';
import { fitText, measureWith } from './text.js';
import { drawWeaponIcon } from './weaponIcon.js';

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
  c.font = font(700, 42);
  c.fillStyle = COLOR.white;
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
  c.font = font(700, titleFontSize);
  while (c.measureText(weaponTitle).width > maxTitleWidth && titleFontSize > 44) {
    titleFontSize -= 2;
    c.font = font(700, titleFontSize);
  }
  c.fillStyle = COLOR.white;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillText(weaponTitle, leftX, 110);

  // Distanz bei Ringen/Punkten und Fallscheiben, auch ohne Ablauf (bei IPSC und ohne Schussdaten ohne Bedeutung);
  // Siegerehrung nur, wenn eingetragen
  let distWidth = 0;
  const distance = String(targetState.distance || '').trim();
  if (type.distance && targetState.scoringMode !== 'ipsc' && (type.live || distance)) {
    const distText = `DISTANZ: ${distance || '–'}`;
    c.font = font(500, 44);
    c.fillStyle = COLOR.meta;
    c.fillText(distText, leftX, 162);
    distWidth = c.measureText(distText).width + 26;
  }
  c.restore();

  const badgeX = leftX + distWidth;
  const badgeW = drawSessionTypeBadge(c, badgeX, 126, targetState);

  // Name des Bewerbs (Cups, der Übung) neben dem Badge (bis vor das Datum, notfalls gekürzt)
  if (competitionName && !nameAsTitle) {
    c.save();
    const nameFont = font(600, 40);
    c.font = nameFont;
    c.fillStyle = COLOR.title;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    const nameX = badgeX + badgeW + 20;
    const text = fitText(competitionName.toUpperCase(), 1580 - nameX, measureWith(c, nameFont));
    c.fillText(text, nameX, 161);
    c.restore();
  }
}

// "TRAINING", "DRYFIRE", "WEITERBILDUNG" (dezent) bzw. "BEWERB", "SIEGEREHRUNG" (gold) neben der Distanz
function drawSessionTypeBadge(c, x, y, targetState) {
  const type = getSessionType(targetState);
  const isCompetition = SESSION_TYPES[type].placement;
  const label = SESSION_TYPES[type].canvasLabel;
  const h = 42, padX = 18;

  c.save();
  c.font = font(700, 30);
  const w = c.measureText(label).width + padX * 2;
  roundedRectPath(c, x, y, w, h, 10);
  if (isCompetition) {
    const grad = c.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, '#E8C277');
    grad.addColorStop(1, '#B5893C');
    c.fillStyle = grad;
    c.fill();
    c.strokeStyle = COLOR.highlight;
  } else {
    c.fillStyle = 'rgba(255, 255, 255, 0.06)';
    c.fill();
    c.strokeStyle = 'rgba(184, 155, 114, 0.55)';
  }
  c.lineWidth = 2;
  c.stroke();

  c.fillStyle = isCompetition ? '#141414' : COLOR.score;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(label, x + w / 2, y + h / 2 + 1);
  c.restore();
  return w;
}

export function drawSummaryBox(c, stats, targetState) {
  const x = 50, y = 192, w = 1820, h = 204;
  drawPanel(c, { x, y, w, h, label: 'GESAMTSTATISTIK' });

  const placement = getPlacementParts(targetState);
  // Training mit MantisX-Daten: Ø Score als zusätzliche Spalte (hinter der Platzierung)
  const sensorScore = hasSensor(targetState) ? summarizeSensor(targetState).avgScore : null;
  const columns = 4 + (placement ? 1 : 0) + (sensorScore !== null ? 1 : 0);
  const colW = w / columns, valY = y + 122, lblY = y + 168;
  const isIpsc = targetState.scoringMode === 'ipsc';
  const unit = getScoreUnit(targetState);

  drawValue(c, x + colW * 0.5, valY, lblY, {
    value: String(stats.totalScore), suffix: ` / ${stats.maxTotal}`, color: COLOR.score,
    label: !isIpsc && targetState.showXCount && stats.xCount > 0
      ? `${unit.canvasTotal}  •  ${stats.xCount}× ${getXLabel(targetState).short.toUpperCase()}`
      : unit.canvasTotal
  });

  if (isIpsc) {
    // IPSC: Strafen, Zeit und Hit Factor statt Schuss-Anzahl und Durchschnitten
    const penaltyParts = [
      stats.misses ? `${stats.misses} M` : '', stats.noShoots ? `${stats.noShoots} NS` : '', stats.procedurals ? `${stats.procedurals} VF` : ''
    ].filter(Boolean).join(' • ');
    drawColumn(c, x + colW * 1.5, valY, lblY, {
      value: stats.penalties ? `−${stats.penalties}` : '0',
      color: stats.penalties ? COLOR.penalty : COLOR.white,
      label: penaltyParts ? `STRAFEN  •  ${penaltyParts}` : 'STRAFEN'
    });
    drawColumn(c, x + colW * 2.5, valY, lblY, {
      value: stats.time ? formatSeconds(stats.time) : '–', suffix: stats.time ? ' s' : '', label: 'ZEIT'
    });
    drawValue(c, x + colW * 3.5, valY, lblY, {
      value: formatHitFactor(stats.hitFactor), color: stats.hitFactor ? COLOR.highlight : COLOR.white, label: 'HIT FACTOR'
    });
  } else if (targetState.scoringMode === 'plates') {
    // Fallscheiben: Scheiben, Fehler und Trefferquote
    drawColumn(c, x + colW * 1.5, valY, lblY, { value: String(stats.totalShots), label: 'SCHEIBEN GESAMT' });
    drawColumn(c, x + colW * 2.5, valY, lblY, {
      value: String(stats.misses), color: stats.misses ? COLOR.penalty : COLOR.white, label: 'FEHLER'
    });
    drawValue(c, x + colW * 3.5, valY, lblY, {
      value: stats.totalShots ? String(Math.round(stats.performancePct)) : '–', suffix: stats.totalShots ? ' %' : '',
      color: stats.totalShots ? COLOR.highlight : COLOR.white, label: 'TREFFERQUOTE'
    });
  } else {
    drawColumn(c, x + colW * 1.5, valY, lblY, { value: String(stats.totalShots), label: 'SCHÜSSE GESAMT' });
    drawColumn(c, x + colW * 2.5, valY, lblY, { value: formatGermanDecimal(stats.avgPerSeriesExact), label: `Ø ${unit.canvasLong} / SERIE` });
    drawColumn(c, x + colW * 3.5, valY, lblY, { value: formatGermanDecimal(stats.avgPerShotExact), label: `Ø ${unit.canvasLong} / SCHUSS` });
  }

  // 5. Spalte: Platzierung (nur Bewerb mit eingetragenem Platz)
  if (placement) {
    drawValue(c, x + colW * 4.5, valY, lblY, {
      value: placement.rank, suffix: placement.of, color: getPlacementColor(placement.rankNumber), label: 'PLATZIERUNG'
    });
  }

  if (sensorScore !== null) {
    drawValue(c, x + colW * (columns - 0.5), valY, lblY, {
      value: formatSensorScore(sensorScore), color: COLOR.highlight,
      label: `${getSensorName(targetState).toUpperCase()} Ø SCORE`
    });
  }
}

// Spalte mit grauer Beschriftung (Zähl- und Durchschnittswerte)
const drawColumn = (c, cx, valY, lblY, opts) => drawValue(c, cx, valY, lblY, { labelColor: COLOR.labelGrey, ...opts });

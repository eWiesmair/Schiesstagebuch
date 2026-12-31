// Kopfbereich: Titel, Datum, Waffe, Scheibe, Distanz, Anschlag und Art des Eintrags.
import { getCompetitionName } from '../competition.js';
import { SESSION_TYPES } from '../constants.js';
import { formatGermanDate } from '../format.js';
import { getWeaponLabel } from '../model.js';
import { describeStance } from '../position.js';
import { getSessionType, getSessionTypeConfig } from '../sessionType.js';
import { getStages, handLabel, hasTargets, usesStages } from '../stages.js';
import { roundedRectPath } from './shapes.js';
import { COLOR, font } from './style.js';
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
  // Siegerehrung nur, wenn eingetragen; Langwaffen mit Anschlag dahinter
  let distWidth = 0;
  const distText = describeDistance(targetState, type);
  if (distText) {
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

// „DISTANZ: 100m · Liegend · Zweibein“; ohne Distanz (z. B. DryFire) „ANSCHLAG: Liegend · Zweibein“; IPSC mit einer Stage „SCHIESSHAND: Weak Hand“ ('' = keine Zeile)
function describeDistance(state, type) {
  const distance = String(state.distance || '').trim();
  const stance = describeStance(state);
  const shown = type.distance && state.scoringMode !== 'ipsc' && (distance || (type.live && !stance));
  if (shown) return `DISTANZ: ${[distance || '–', stance].filter(Boolean).join(' · ')}`;
  if (usesStages(state)) { // eine Stage mit Zielen: Raster statt Tabelle, die Schießhand steht hier
    const [stage, ...more] = getStages(state);
    return !more.length && hasTargets(stage) && handLabel(stage) ? `SCHIESSHAND: ${handLabel(stage)}` : '';
  }
  return stance ? `ANSCHLAG: ${stance}` : '';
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

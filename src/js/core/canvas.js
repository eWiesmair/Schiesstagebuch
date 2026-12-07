// Zeichnet die Ergebnisgrafik (1920 × 1080) auf einen Canvas-Kontext.
import { IPSC_TILE_STYLES, RING_TILE_STYLES, ROUNDS_COUNT, SHOTS_PER_ROUND } from './constants.js';
import { formatGermanDate, formatGermanDecimal } from './format.js';
import { computeStatistics, getCurrentRounds, getDisplayRow } from './stats.js';

export function getTileStyle(token, mode) {
  if (!token) return null;
  return mode === 'ipsc' ? (IPSC_TILE_STYLES[token] || null) : (RING_TILE_STYLES[token] || null);
}

export function roundedRectPath(c, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + radius, y);
  c.arcTo(x + w, y, x + w, y + h, radius);
  c.arcTo(x + w, y + h, x, y + h, radius);
  c.arcTo(x, y + h, x, y, radius);
  c.arcTo(x, y, x + w, y, radius);
  c.closePath();
}

export function drawBackground(c, W, H) {
  const bgGrad = c.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#12151a');
  bgGrad.addColorStop(0.48, '#1c2028');
  bgGrad.addColorStop(1, '#12151a');
  c.fillStyle = bgGrad;
  c.fillRect(0, 0, W, H);

  const bokehCircles = [
    { x: 1110, y: 118, r: 175, color: 'rgba(198, 132, 54, 0.11)' },
    { x: 1330, y: 265, r: 245, color: 'rgba(92, 128, 175, 0.085)' },
    { x: 755,  y: 215, r: 220, color: 'rgba(182, 118, 46, 0.075)' },
    { x: 340,  y: 780, r: 310, color: 'rgba(72, 98, 134, 0.075)' },
    { x: 1515, y: 845, r: 285, color: 'rgba(166, 110, 46, 0.065)' },
    { x: 960,  y: 540, r: 370, color: 'rgba(110, 142, 184, 0.05)' },
    { x: 1205, y: 74,  r: 44,  color: 'rgba(218, 152, 68, 0.13)' },
    { x: 1168, y: 170, r: 34,  color: 'rgba(218, 152, 68, 0.11)' },
    { x: 1392, y: 138, r: 56,  color: 'rgba(108, 150, 202, 0.10)' }
  ];

  for (const b of bokehCircles) {
    const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.color);
    g.addColorStop(0.55, b.color.replace(/[\d.]+\)$/, '0.03)'));
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    c.fill();
  }

  const vig = c.createRadialGradient(W * 0.5, H * 0.45, W * 0.25, W * 0.5, H * 0.5, W * 0.72);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);
}

export function drawTargetWatermark(c, targetState) {
  c.save();
  const cx = 1715;
  const cy = 128;

  if (targetState.targetType === 'target') {
    c.globalAlpha = 0.22;
    const outerR = 305;
    const discGrad = c.createRadialGradient(cx, cy, 40, cx, cy, outerR);
    discGrad.addColorStop(0, '#6B727D');
    discGrad.addColorStop(1, '#3A3F47');
    c.fillStyle = discGrad;
    c.beginPath();
    c.arc(cx, cy, outerR, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#0D0F12';
    c.beginPath();
    c.arc(cx, cy, 145, 0, Math.PI * 2);
    c.fill();

    const radii = [295, 252, 210, 168, 130, 96, 64, 34];
    radii.forEach((r, idx) => {
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.strokeStyle = idx >= 4 ? 'rgba(220, 225, 232, 0.35)' : 'rgba(15, 17, 20, 0.65)';
      c.lineWidth = idx === 3 ? 2.5 : 1.8;
      c.stroke();
    });

    c.font = '600 22px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = 'rgba(10, 12, 15, 0.78)';
    c.fillText('5', cx - 231, cy + 12);
    c.fillText('6', cx - 189, cy + 12);
    c.fillText('7', cx - 150, cy + 12);
    c.fillText('7', cx + 188, cy + 12);
    c.fillText('6', cx, cy + 280);
    c.fillText('7', cx, cy - 150);

  } else if (targetState.targetType === 'wild') {
    c.globalAlpha = 0.17;
    c.translate(cx - 210, cy - 115);
    c.scale(2.55, 2.55);

    c.fillStyle = '#9EA6B2';
    c.beginPath();
    c.moveTo(46, 22); c.lineTo(39, 6); c.lineTo(44, 15); c.lineTo(50, 7);
    c.lineTo(49, 21); c.lineTo(56, 10); c.lineTo(54, 24); c.lineTo(32, 34);
    c.lineTo(24, 41); c.lineTo(28, 46); c.lineTo(40, 46); c.lineTo(49, 64);
    c.lineTo(46, 86); c.lineTo(55, 118); c.lineTo(62, 118); c.lineTo(60, 92);
    c.lineTo(69, 92); c.lineTo(74, 118); c.lineTo(81, 118); c.lineTo(79, 90);
    c.lineTo(126, 90); c.lineTo(132, 118); c.lineTo(139, 118); c.lineTo(139, 86);
    c.lineTo(150, 118); c.lineTo(157, 118); c.lineTo(154, 72);
    c.quadraticCurveTo(154, 52, 134, 50);
    c.lineTo(74, 50); c.lineTo(58, 28);
    c.closePath();
    c.fill();

    const kx = 86;
    const ky = 70;
    [26, 19, 12, 6].forEach((r, i) => {
      c.beginPath();
      c.arc(kx, ky, r, 0, Math.PI * 2);
      c.strokeStyle = i === 3 ? 'rgba(255,255,255,0.65)' : 'rgba(18,20,24,0.75)';
      c.lineWidth = 1.1;
      c.stroke();
    });

  } else if (targetState.targetType === 'ipsc') {
    c.globalAlpha = 0.18;
    c.translate(cx - 175, cy - 115);
    c.scale(1.15, 1.15);

    c.fillStyle = '#8C8272';
    c.beginPath();
    c.moveTo(105, 0); c.lineTo(205, 0); c.lineTo(205, 58); c.lineTo(310, 118);
    c.lineTo(310, 295); c.lineTo(235, 380); c.lineTo(75, 380); c.lineTo(0, 295);
    c.lineTo(0, 118); c.lineTo(105, 58);
    c.closePath();
    c.fill();

    c.strokeStyle = 'rgba(240, 244, 250, 0.55)';
    c.lineWidth = 2;
    c.stroke();

    c.setLineDash([7, 6]);
    c.strokeStyle = 'rgba(15, 17, 20, 0.85)';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(122, 16); c.lineTo(188, 16); c.lineTo(188, 66); c.lineTo(255, 115);
    c.lineTo(255, 272); c.lineTo(205, 326); c.lineTo(105, 326); c.lineTo(55, 272);
    c.lineTo(55, 115); c.lineTo(122, 66);
    c.closePath();
    c.stroke();

    c.strokeRect(112, 128, 86, 148);
    c.strokeRect(134, 24, 42, 28);
    c.setLineDash([]);

    c.fillStyle = 'rgba(15, 17, 20, 0.7)';
    c.font = '700 32px "Barlow Condensed", sans-serif';
    c.textAlign = 'center';
    c.fillText('A', 155, 210);
    c.fillText('C', 225, 210);
    c.fillText('D', 280, 210);
  }

  c.restore();
}

export function drawWeaponIcon(c, rightX, topY, weaponIcon) {
  c.save();
  const goldGrad = c.createLinearGradient(0, topY, 0, topY + 66);
  goldGrad.addColorStop(0, '#D2B589');
  goldGrad.addColorStop(1, '#AE8D60');
  c.fillStyle = goldGrad;

  if (weaponIcon === 'pistol') {
    const w = 104;
    c.translate(rightX - w, topY + 3);
    c.scale(0.95, 0.95);

    c.beginPath();
    c.moveTo(4, 5); c.lineTo(9, 5); c.lineTo(10, 2); c.lineTo(14, 2); c.lineTo(15, 5);
    c.lineTo(84, 5); c.lineTo(86, 2); c.lineTo(92, 2); c.lineTo(94, 6); c.lineTo(100, 10);
    c.lineTo(99, 15); c.lineTo(105, 19); c.lineTo(100, 24); c.lineTo(94, 26); c.lineTo(104, 62);
    c.quadraticCurveTo(105, 67, 99, 67);
    c.lineTo(79, 67);
    c.quadraticCurveTo(75, 67, 74, 63);
    c.lineTo(66, 36); c.lineTo(62, 35); c.lineTo(59, 41);
    c.quadraticCurveTo(57, 45, 51, 45);
    c.lineTo(39, 45);
    c.quadraticCurveTo(34, 45, 33, 40);
    c.lineTo(32, 30); c.lineTo(8, 30); c.lineTo(4, 26);
    c.closePath();
    c.fill();

    c.fillStyle = '#15181E';
    c.beginPath();
    c.moveTo(39, 29); c.lineTo(58, 29); c.lineTo(55, 39); c.lineTo(40, 39);
    c.closePath();
    c.fill();

    c.strokeStyle = '#C2A478';
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(52, 29); c.quadraticCurveTo(49, 34, 52, 38);
    c.stroke();

    c.strokeStyle = 'rgba(20, 22, 26, 0.45)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(6, 18); c.lineTo(95, 18);
    c.stroke();

  } else if (weaponIcon === 'ar') {
    const w = 156;
    c.translate(rightX - w, topY + 4);
    c.scale(0.92, 0.92);

    c.beginPath();
    c.moveTo(0, 21); c.lineTo(14, 21); c.lineTo(14, 23); c.lineTo(26, 23); c.lineTo(26, 18);
    c.lineTo(80, 18); c.lineTo(84, 18); c.lineTo(84, 11); c.lineTo(106, 11); c.lineTo(106, 18);
    c.lineTo(126, 18); c.lineTo(128, 21); c.lineTo(166, 21); c.lineTo(166, 48); c.lineTo(156, 48);
    c.lineTo(140, 35); c.lineTo(120, 35); c.lineTo(126, 56); c.lineTo(114, 58); c.lineTo(106, 39);
    c.lineTo(94, 39); c.lineTo(91, 44); c.lineTo(84, 44); c.lineTo(80, 66); c.lineTo(68, 65);
    c.lineTo(72, 36); c.lineTo(26, 33); c.lineTo(26, 29); c.lineTo(14, 29); c.lineTo(14, 31);
    c.lineTo(0, 31);
    c.closePath();
    c.fill();

    c.fillStyle = '#16191F';
    for (let i = 0; i < 4; i++) c.fillRect(32 + i * 11, 23, 7, 3.5);

  } else if (weaponIcon === 'precision') {
    const w = 166;
    c.translate(rightX - w, topY + 2);
    c.scale(0.92, 0.92);

    c.beginPath();
    c.moveTo(0, 24); c.lineTo(13, 24); c.lineTo(13, 26); c.lineTo(54, 26); c.lineTo(58, 23);
    c.lineTo(128, 23); c.lineTo(134, 20); c.lineTo(164, 20); c.lineTo(168, 24); c.lineTo(178, 24);
    c.lineTo(178, 52); c.lineTo(166, 52); c.lineTo(162, 42); c.lineTo(138, 42); c.lineTo(132, 38);
    c.lineTo(134, 58); c.lineTo(122, 58); c.lineTo(118, 41); c.lineTo(106, 41); c.lineTo(104, 53);
    c.lineTo(90, 53); c.lineTo(90, 39); c.lineTo(44, 37); c.lineTo(34, 54); c.lineTo(28, 54);
    c.lineTo(37, 37); c.lineTo(13, 33); c.lineTo(13, 35); c.lineTo(0, 35);
    c.closePath();
    c.fill();

    c.beginPath();
    c.moveTo(58, 7); c.lineTo(74, 7); c.lineTo(80, 10); c.lineTo(95, 10); c.lineTo(95, 6);
    c.lineTo(102, 6); c.lineTo(102, 10); c.lineTo(114, 10); c.lineTo(120, 8); c.lineTo(132, 8);
    c.lineTo(132, 17); c.lineTo(120, 17); c.lineTo(114, 15); c.lineTo(80, 15); c.lineTo(74, 18);
    c.lineTo(58, 18);
    c.closePath();
    c.fill();

    c.fillRect(82, 15, 5, 8);
    c.fillRect(108, 15, 5, 8);

    c.fillStyle = '#15181E';
    c.fillRect(142, 30, 20, 8);
  }

  c.restore();
}

export function drawTargetIcon(c, cx, cy, r, targetType) {
  c.save();

  if (targetType === 'target') {
    c.fillStyle = '#C2A478';
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();

    c.strokeStyle = 'rgba(42, 38, 35, 0.65)';
    c.lineWidth = 1.4;
    [0.88, 0.74, 0.60].forEach(f => {
      c.beginPath(); c.arc(cx, cy, r * f, 0, Math.PI * 2); c.stroke();
    });

    c.fillStyle = '#2B2825';
    c.beginPath(); c.arc(cx, cy, r * 0.50, 0, Math.PI * 2); c.fill();

    c.strokeStyle = 'rgba(194, 164, 120, 0.72)';
    c.lineWidth = 1.2;
    [0.36, 0.22].forEach(f => {
      c.beginPath(); c.arc(cx, cy, r * f, 0, Math.PI * 2); c.stroke();
    });

    c.fillStyle = '#E0CFAF';
    c.beginPath(); c.arc(cx, cy, r * 0.08, 0, Math.PI * 2); c.fill();

  } else if (targetType === 'wild') {
    c.fillStyle = '#2B2825';
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#C2A478'; c.lineWidth = 3; c.stroke();

    c.save();
    c.translate(cx - r * 0.72, cy - r * 0.72);
    const s = (r * 1.44) / 64;
    c.scale(s, s);
    c.fillStyle = '#C2A478';
    c.beginPath();
    c.moveTo(21, 20); c.lineTo(17, 10); c.lineTo(22, 16); c.lineTo(26, 9); c.lineTo(26, 19);
    c.lineTo(14, 26); c.lineTo(14, 30); c.lineTo(21, 31); c.lineTo(25, 38); c.lineTo(24, 55);
    c.lineTo(29, 55); c.lineTo(30, 44); c.lineTo(42, 44); c.lineTo(44, 55); c.lineTo(49, 55);
    c.lineTo(49, 36); c.quadraticCurveTo(49, 28, 41, 28); c.lineTo(29, 28);
    c.closePath();
    c.fill();

    c.strokeStyle = '#2B2825'; c.lineWidth = 1.6;
    c.beginPath(); c.arc(34, 35, 4.5, 0, Math.PI * 2); c.stroke();
    c.restore();

  } else if (targetType === 'ipsc') {
    c.save();
    c.translate(cx - r * 0.88, cy - r * 0.98);
    const w = r * 1.76;
    const h = r * 1.96;

    c.fillStyle = '#C2A478';
    c.strokeStyle = '#2B2825';
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(w * 0.34, 0); c.lineTo(w * 0.66, 0); c.lineTo(w * 0.66, h * 0.16);
    c.lineTo(w, h * 0.32); c.lineTo(w, h * 0.78); c.lineTo(w * 0.75, h);
    c.lineTo(w * 0.25, h); c.lineTo(0, h * 0.78); c.lineTo(0, h * 0.32);
    c.lineTo(w * 0.34, h * 0.16);
    c.closePath();
    c.fill(); c.stroke();

    c.strokeStyle = 'rgba(43, 40, 37, 0.75)';
    c.lineWidth = 1.8;
    c.setLineDash([4, 3]);
    c.strokeRect(w * 0.34, h * 0.34, w * 0.32, h * 0.40);
    c.setLineDash([]);
    c.restore();
  }

  c.restore();
}

export function drawHeader(c, targetState) {
  const leftX = 60;
  const rightX = 1860;

  const targetRadius = 32;
  const targetCx = rightX - targetRadius - 4;
  const targetCy = 78;
  drawTargetIcon(c, targetCx, targetCy, targetRadius, targetState.targetType);

  const weaponRightX = targetCx - targetRadius - 24;
  drawWeaponIcon(c, weaponRightX, 46, targetState.weaponIcon);

  c.save();
  c.font = '700 42px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = '#FFFFFF';
  c.textAlign = 'right';
  c.textBaseline = 'alphabetic';
  c.fillText(formatGermanDate(targetState.date), rightX - 2, 160);
  c.restore();

  c.save();
  const weaponTitle = `WAFFE: ${(targetState.weaponName || 'UNBENANNT').trim().toUpperCase()}`;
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

  const distText = `DISTANZ: ${(targetState.distance || '–').trim()}`;
  c.font = '500 44px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = '#B89B72';
  c.fillText(distText, leftX, 162);
  c.restore();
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

  const colW = w / 4, valY = y + 122, lblY = y + 168;
  const isIpsc = targetState.scoringMode === 'ipsc';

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
  const col1Label = isIpsc ? 'GESAMTPUNKTE' : (showXSuffix ? `GESAMTRINGE  •  ${stats.xCount}× X` : 'GESAMTRINGE');
  c.fillText(col1Label, c1X, lblY);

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
  c.fillText(isIpsc ? 'Ø PUNKTE / SERIE' : 'Ø RINGE / SERIE', c3X, lblY);

  const c4X = x + colW * 3.5;
  c.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = '#FFFFFF';
  c.fillText(formatGermanDecimal(stats.avgPerShotExact), c4X, valY);
  c.font = '600 32px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = '#9A9FA6';
  c.fillText(isIpsc ? 'Ø PUNKTE / SCHUSS' : 'Ø RINGE / SCHUSS', c4X, lblY);

  c.restore();
}

export function drawHitTile(c, x, y, w, h, token, mode) {
  const radius = 14;
  const style = getTileStyle(token, mode);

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

    c.font = '600 36px "Barlow Condensed", "Arial Narrow", sans-serif';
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

  c.font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif';
  c.fillStyle = style.text;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(token, x + w / 2, y + h / 2 + 2);
  c.restore();
}

export function drawRoundsGrid(c, stats, targetState) {
  const rounds = getCurrentRounds(targetState);
  const isIpsc = targetState.scoringMode === 'ipsc';
  const unitLabel = isIpsc ? 'PKT' : 'RINGE';

  const colXs = [50, 978];
  const rowW = 892, rowH = 98, rowGap = 16, startY = 478;

  for (let i = 0; i < ROUNDS_COUNT; i++) {
    const col = i < 5 ? 0 : 1;
    const rowIdx = i % 5;
    const rx = colXs[col];
    const ry = startY + rowIdx * (rowH + rowGap);
    const rs = stats.roundStats[i];
    const above = rs.isAboveAvg;
    const displayRow = getDisplayRow(rounds[i], targetState);

    c.save();
    c.shadowColor = above ? 'rgba(56, 184, 106, 0.22)' : 'rgba(0, 0, 0, 0.40)';
    c.shadowBlur = above ? 20 : 14;
    c.shadowOffsetY = 5;

    roundedRectPath(c, rx, ry, rowW, rowH, 18);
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
    const roundLabel = `RUNDE ${String(i + 1).padStart(2, '0')}`;
    c.font = '500 41px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = '#F3F4F6';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(roundLabel, rx + 24, centerY + 2);

    const tileStartX = rx + 230, tileW = 70, tileH = 68, tileGap = 12;
    const tileY = ry + (rowH - tileH) / 2;

    for (let s = 0; s < SHOTS_PER_ROUND; s++) {
      const tx = tileStartX + s * (tileW + tileGap);
      drawHitTile(c, tx, tileY, tileW, tileH, displayRow[s], targetState.scoringMode);
    }

    const iconX = rx + 656;
    if (above) {
      c.fillStyle = '#38B86A';
      c.beginPath();
      c.moveTo(iconX + 15, centerY - 12);
      c.lineTo(iconX + 30, centerY + 11);
      c.lineTo(iconX, centerY + 11);
      c.closePath();
      c.fill();
    } else {
      c.strokeStyle = '#9EA4AC';
      c.lineWidth = 4.2;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(iconX + 2, centerY); c.lineTo(iconX + 24, centerY);
      c.stroke();
      c.beginPath();
      c.moveTo(iconX + 16, centerY - 9); c.lineTo(iconX + 27, centerY); c.lineTo(iconX + 16, centerY + 9);
      c.stroke();
    }

    const sumText = rs.count > 0 ? String(rs.sum) : '–';
    c.textBaseline = 'middle';
    c.textAlign = 'right';
    c.font = '700 45px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = above ? '#38B86A' : '#C8CCD2';
    c.fillText(sumText, rx + 754, centerY + 2);

    c.textAlign = 'left';
    c.font = '500 39px "Barlow Condensed", "Arial Narrow", sans-serif';
    c.fillStyle = above ? '#38B86A' : '#DFE2E6';
    c.fillText(unitLabel, rx + 764, centerY + 2);

    c.restore();
  }
}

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

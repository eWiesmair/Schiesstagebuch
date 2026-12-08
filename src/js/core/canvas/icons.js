// Zielscheiben-Wasserzeichen, Waffen- und Zielscheiben-Icons.

// Wasserzeichen der Scheibenarten mit gleichmäßigen Ringen (Präzision: eigene Zeichnung unten).
// ten = Radius des 10ers, step = Ringbreite, black = Radius des Spiegels, inner = Innenzehner bzw. Mitte.
const WATERMARK_FACES = {
  // großer 10er (Radius 1,25 Ringbreiten), Spiegel bis zum 5er
  duel: { ten: 37, step: 29, rings: 10, black: 182, inner: 18, innerFill: false },
  // Luftpistole: kleiner Spiegel (10er, 11er) mit weißer Mitte
  lp: { ten: 70, step: 26, rings: 10, black: 70, eleven: 48, inner: 25, innerFill: true }
};

function drawRingFaceWatermark(c, cx, cy, spec) {
  c.globalAlpha = 0.22;
  const radii = [];
  for (let i = 0; i < spec.rings; i++) radii.push(spec.ten + i * spec.step); // 10er … 1er
  const outerR = radii[radii.length - 1];
  const discGrad = c.createRadialGradient(cx, cy, 40, cx, cy, outerR);
  discGrad.addColorStop(0, '#6B727D');
  discGrad.addColorStop(1, '#3A3F47');
  c.fillStyle = discGrad;
  c.beginPath(); c.arc(cx, cy, outerR, 0, Math.PI * 2); c.fill();

  c.fillStyle = '#0D0F12';
  c.beginPath(); c.arc(cx, cy, spec.black, 0, Math.PI * 2); c.fill();

  const inner = spec.eleven ? [spec.eleven] : [];
  [...radii, ...inner, spec.inner].forEach(r => {
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.strokeStyle = r <= spec.black ? 'rgba(220, 225, 232, 0.35)' : 'rgba(15, 17, 20, 0.65)';
    c.lineWidth = 1.8;
    c.stroke();
  });
  if (spec.innerFill) {
    c.fillStyle = 'rgba(220, 225, 232, 0.55)';
    c.beginPath(); c.arc(cx, cy, spec.inner, 0, Math.PI * 2); c.fill();
  }
}

export function drawTargetWatermark(c, targetState) {
  c.save();
  const cx = 1715;
  const cy = 128;

  const face = targetState.targetType === 'target' ? (targetState.targetFace || 'precision') : '';
  if (face === 'duel' || face === 'lp') {
    drawRingFaceWatermark(c, cx, cy, WATERMARK_FACES[face]);
  } else if (targetState.targetType === 'target') {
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

  } else if (targetState.targetType === 'plate') {
    drawPlateShape(c, cx, cy - 20, 120, {
      alpha: 0.18, fill: '#8C8272', stroke: 'rgba(240, 244, 250, 0.55)', lineWidth: 3, ring: 'rgba(15, 17, 20, 0.6)'
    });
  }

  c.restore();
}

// Fallscheibe: runde Stahlplatte auf Steher mit Fuß; r = Radius der Platte
function drawPlateShape(c, cx, cy, r, { alpha = 1, fill, stroke, lineWidth, ring }) {
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = fill;
  c.strokeStyle = stroke;
  c.lineWidth = lineWidth;
  c.lineJoin = 'round';
  const stemW = r * 0.24, stemTop = cy + r * 0.9, stemBottom = cy + r * 1.75;
  const baseW = r * 1.3, baseH = r * 0.2;
  c.beginPath();
  c.rect(cx - stemW / 2, stemTop, stemW, stemBottom - stemTop);
  c.rect(cx - baseW / 2, stemBottom, baseW, baseH);
  c.fill(); c.stroke();
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill(); c.stroke();
  c.strokeStyle = ring;
  c.lineWidth = lineWidth * 0.8;
  c.beginPath(); c.arc(cx, cy, r * 0.62, 0, Math.PI * 2); c.stroke();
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

// Zielscheibe je Art: Spiegel (schwarz), Ringe und Mitte als Anteil des Radius
const ICON_FACES = {
  duel: { outer: [0.90, 0.80], black: 0.70, inner: [0.52, 0.34], dot: 0.14, dotFill: false },
  lp: { outer: [0.88, 0.76, 0.64, 0.52, 0.42], black: 0.32, inner: [0.22], dot: 0.12, dotFill: true }
};

function drawFaceIcon(c, cx, cy, r, spec) {
  c.fillStyle = '#C2A478';
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(42, 38, 35, 0.65)';
  c.lineWidth = 1.4;
  spec.outer.forEach(f => { c.beginPath(); c.arc(cx, cy, r * f, 0, Math.PI * 2); c.stroke(); });
  c.fillStyle = '#2B2825';
  c.beginPath(); c.arc(cx, cy, r * spec.black, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(194, 164, 120, 0.72)';
  c.lineWidth = 1.2;
  spec.inner.forEach(f => { c.beginPath(); c.arc(cx, cy, r * f, 0, Math.PI * 2); c.stroke(); });
  c.beginPath(); c.arc(cx, cy, r * spec.dot, 0, Math.PI * 2);
  if (spec.dotFill) {
    c.fillStyle = '#E0CFAF';
    c.fill();
  } else {
    c.stroke();
  }
}

export function drawTargetIcon(c, cx, cy, r, targetType, targetFace = 'precision') {
  c.save();

  if (targetType === 'target' && ICON_FACES[targetFace]) {
    drawFaceIcon(c, cx, cy, r, ICON_FACES[targetFace]);
  } else if (targetType === 'target') {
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
  } else if (targetType === 'plate') {
    drawPlateShape(c, cx, cy - r * 0.32, r * 0.58, { fill: '#C2A478', stroke: '#2B2825', lineWidth: 2.4, ring: 'rgba(43, 40, 37, 0.75)' });
  }

  c.restore();
}

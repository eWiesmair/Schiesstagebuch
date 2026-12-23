// Grundformen und Hintergrund der Grafik.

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

/** Kreis als Pfad (danach fill() bzw. stroke()). */
export function circlePath(c, cx, cy, r) {
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
}

/** Geschlossener Umriss aus einer Punktliste: [x, y] = Linie dorthin, [kx, ky, x, y] = Bogen über den Kontrollpunkt k. */
export function outlinePath(c, points) {
  c.beginPath();
  points.forEach((p, i) => {
    if (i === 0) c.moveTo(...p);
    else if (p.length === 4) c.quadraticCurveTo(...p);
    else c.lineTo(...p);
  });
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

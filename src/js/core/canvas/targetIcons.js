// Scheiben-Symbol im Kopf und Scheiben-Wasserzeichen im Hintergrund: Zielscheibe (Präzision, Duell, Luftpistole, Raster),
// Wild, IPSC und Fallscheibe. Je Art eine Funktion in SHAPES; Umrisse als Punktlisten für outlinePath.
import { circlePath, outlinePath } from './shapes.js';
import { font } from './style.js';

const GOLD = '#C2A478';
const DARK = '#2B2825';
const LIGHT = '#E0CFAF';

const strokeCircle = (c, cx, cy, r) => { circlePath(c, cx, cy, r); c.stroke(); };
const fillCircle = (c, cx, cy, r) => { circlePath(c, cx, cy, r); c.fill(); };

/* ------------------------------- Zielscheibe ------------------------------- */
// Symbol: Ringe auf hellem Grund, Spiegel (black), Ringe im Spiegel und Mitte (dot) als Anteil des Radius
const ICON_FACES = {
  precision: { outer: [0.88, 0.74, 0.60], black: 0.50, inner: [0.36, 0.22], dot: 0.08, dotFill: true },
  duel: { outer: [0.90, 0.80], black: 0.70, inner: [0.52, 0.34], dot: 0.14, dotFill: false },
  lp: { outer: [0.88, 0.76, 0.64, 0.52, 0.42], black: 0.32, inner: [0.22], dot: 0.12, dotFill: true }
};

// Zehn Ringe mit gleicher Breite: 10er … 1er
const evenRings = (ten, step) => Array.from({ length: 10 }, (_, i) => ten + i * step);

// Wasserzeichen: Radius der Scheibe (disc) und des Spiegels (black), alle Ringe, bold = kräftigerer Ring,
// center = helle Mitte, numbers = Ringzahlen [Text, x, y] ab Scheibenmitte
const WATERMARK_FACES = {
  precision: {
    disc: 305, black: 145, rings: [295, 252, 210, 168, 130, 96, 64, 34], bold: 168,
    numbers: [['5', -231, 12], ['6', -189, 12], ['7', -150, 12], ['7', 188, 12], ['6', 0, 280], ['7', 0, -150]]
  },
  // großer 10er (Radius 1,25 Ringbreiten), Spiegel bis zum 5er
  duel: { disc: 298, black: 182, rings: [...evenRings(37, 29), 18] },
  // Luftpistole: kleiner Spiegel (10er, 11er) mit weißer Mitte
  lp: { disc: 304, black: 70, rings: [...evenRings(70, 26), 48, 25], center: 25 }
};

const faceSpec = (faces, face) => faces[face] || faces.precision;

// Rasterscheibe: quadratisches Blatt mit Linien je Feld und Raute mit heller Mitte (Anteile des Radius)
function drawGridSheet(c, cx, cy, r, { paper, line, lineWidth, mark, center }) {
  const h = r * 0.86;
  c.fillStyle = paper;
  c.fillRect(cx - h, cy - h, 2 * h, 2 * h);
  c.strokeStyle = line;
  c.lineWidth = lineWidth;
  [-0.67, -0.33, 0, 0.33, 0.67, -1, 1].forEach(f => {
    c.beginPath();
    c.moveTo(cx + h * f, cy - h); c.lineTo(cx + h * f, cy + h);
    c.moveTo(cx - h, cy + h * f); c.lineTo(cx + h, cy + h * f);
    c.stroke();
  });
  [[0.5, mark], [0.2, center]].forEach(([f, color]) => {
    const d = h * f;
    c.fillStyle = color;
    outlinePath(c, [[cx, cy - d], [cx + d, cy], [cx, cy + d], [cx - d, cy]]);
    c.fill();
  });
}

function drawFaceIcon(c, cx, cy, r, face) {
  if (face === 'grid') {
    drawGridSheet(c, cx, cy, r, { paper: GOLD, line: 'rgba(42, 38, 35, 0.65)', lineWidth: 1.4, mark: DARK, center: LIGHT });
    return;
  }
  const spec = faceSpec(ICON_FACES, face);
  c.fillStyle = GOLD;
  fillCircle(c, cx, cy, r);
  c.strokeStyle = 'rgba(42, 38, 35, 0.65)';
  c.lineWidth = 1.4;
  spec.outer.forEach(f => strokeCircle(c, cx, cy, r * f));
  c.fillStyle = DARK;
  fillCircle(c, cx, cy, r * spec.black);
  c.strokeStyle = 'rgba(194, 164, 120, 0.72)';
  c.lineWidth = 1.2;
  spec.inner.forEach(f => strokeCircle(c, cx, cy, r * f));
  c.fillStyle = LIGHT;
  if (spec.dotFill) fillCircle(c, cx, cy, r * spec.dot);
  else strokeCircle(c, cx, cy, r * spec.dot);
}

function drawFaceWatermark(c, cx, cy, face) {
  c.globalAlpha = 0.22;
  if (face === 'grid') { // rund begrenzt wie die anderen Scheiben
    circlePath(c, cx, cy, 300);
    c.clip();
    drawGridSheet(c, cx, cy, 360, { paper: '#4A5059', line: 'rgba(15, 17, 20, 0.65)', lineWidth: 2, mark: '#0D0F12', center: 'rgba(220, 225, 232, 0.55)' });
    return;
  }
  const spec = faceSpec(WATERMARK_FACES, face);
  const disc = c.createRadialGradient(cx, cy, 40, cx, cy, spec.disc);
  disc.addColorStop(0, '#6B727D');
  disc.addColorStop(1, '#3A3F47');
  c.fillStyle = disc;
  fillCircle(c, cx, cy, spec.disc);
  c.fillStyle = '#0D0F12';
  fillCircle(c, cx, cy, spec.black);
  spec.rings.forEach(r => {
    c.strokeStyle = r <= spec.black ? 'rgba(220, 225, 232, 0.35)' : 'rgba(15, 17, 20, 0.65)';
    c.lineWidth = r === spec.bold ? 2.5 : 1.8;
    strokeCircle(c, cx, cy, r);
  });
  if (spec.center) {
    c.fillStyle = 'rgba(220, 225, 232, 0.55)';
    fillCircle(c, cx, cy, spec.center);
  }
  c.font = font(600, 22);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = 'rgba(10, 12, 15, 0.78)';
  (spec.numbers || []).forEach(([text, x, y]) => c.fillText(text, cx + x, cy + y));
}

/* ----------------------------------- Wild ---------------------------------- */
const DEER_ICON = [
  [21, 20], [17, 10], [22, 16], [26, 9], [26, 19], [14, 26], [14, 30], [21, 31], [25, 38], [24, 55], [29, 55],
  [30, 44], [42, 44], [44, 55], [49, 55], [49, 36], [49, 28, 41, 28], [29, 28]
];
const DEER_WATERMARK = [
  [46, 22], [39, 6], [44, 15], [50, 7], [49, 21], [56, 10], [54, 24], [32, 34], [24, 41], [28, 46], [40, 46],
  [49, 64], [46, 86], [55, 118], [62, 118], [60, 92], [69, 92], [74, 118], [81, 118], [79, 90], [126, 90],
  [132, 118], [139, 118], [139, 86], [150, 118], [157, 118], [154, 72], [154, 52, 134, 50], [74, 50], [58, 28]
];

function drawWildIcon(c, cx, cy, r) {
  c.fillStyle = DARK;
  fillCircle(c, cx, cy, r);
  c.strokeStyle = GOLD;
  c.lineWidth = 3;
  c.stroke();
  c.translate(cx - r * 0.72, cy - r * 0.72);
  const s = (r * 1.44) / 64;
  c.scale(s, s);
  c.fillStyle = GOLD;
  outlinePath(c, DEER_ICON);
  c.fill();
  c.strokeStyle = DARK;
  c.lineWidth = 1.6;
  strokeCircle(c, 34, 35, 4.5);
}

function drawWildWatermark(c, cx, cy) {
  c.globalAlpha = 0.17;
  c.translate(cx - 210, cy - 115);
  c.scale(2.55, 2.55);
  c.fillStyle = '#9EA6B2';
  outlinePath(c, DEER_WATERMARK);
  c.fill();
  c.lineWidth = 1.1;
  [26, 19, 12, 6].forEach(r => {
    c.strokeStyle = r === 6 ? 'rgba(255,255,255,0.65)' : 'rgba(18,20,24,0.75)';
    strokeCircle(c, 86, 70, r);
  });
}

/* ----------------------------------- IPSC ---------------------------------- */
// Umriss als Anteil von Breite und Höhe
const IPSC_ICON = [
  [0.34, 0], [0.66, 0], [0.66, 0.16], [1, 0.32], [1, 0.78], [0.75, 1], [0.25, 1], [0, 0.78], [0, 0.32],
  [0.34, 0.16]
];
const IPSC_WATERMARK = [
  [105, 0], [205, 0], [205, 58], [310, 118], [310, 295], [235, 380], [75, 380], [0, 295], [0, 118], [105, 58]
];
const IPSC_WATERMARK_INNER = [
  [122, 16], [188, 16], [188, 66], [255, 115], [255, 272], [205, 326], [105, 326], [55, 272], [55, 115],
  [122, 66]
];

function drawIpscIcon(c, cx, cy, r) {
  c.translate(cx - r * 0.88, cy - r * 0.98);
  const w = r * 1.76;
  const h = r * 1.96;
  c.fillStyle = GOLD;
  c.strokeStyle = DARK;
  c.lineWidth = 2.6;
  outlinePath(c, IPSC_ICON.map(([x, y]) => [w * x, h * y]));
  c.fill();
  c.stroke();
  c.strokeStyle = 'rgba(43, 40, 37, 0.75)';
  c.lineWidth = 1.8;
  c.setLineDash([4, 3]);
  c.strokeRect(w * 0.34, h * 0.34, w * 0.32, h * 0.40);
}

function drawIpscWatermark(c, cx, cy) {
  c.globalAlpha = 0.18;
  c.translate(cx - 175, cy - 115);
  c.scale(1.15, 1.15);
  c.fillStyle = '#8C8272';
  outlinePath(c, IPSC_WATERMARK);
  c.fill();
  c.strokeStyle = 'rgba(240, 244, 250, 0.55)';
  c.lineWidth = 2;
  c.stroke();

  c.setLineDash([7, 6]);
  c.strokeStyle = 'rgba(15, 17, 20, 0.85)';
  c.lineWidth = 2.2;
  outlinePath(c, IPSC_WATERMARK_INNER);
  c.stroke();
  c.strokeRect(112, 128, 86, 148);
  c.strokeRect(134, 24, 42, 28);

  c.fillStyle = 'rgba(15, 17, 20, 0.7)';
  c.font = font(700, 32);
  c.textAlign = 'center';
  [['A', 155], ['C', 225], ['D', 280]].forEach(([zone, x]) => c.fillText(zone, x, 210));
}

/* ------------------------------- Fallscheibe ------------------------------- */
// Runde Stahlplatte auf Steher mit Fuß; r = Radius der Platte
function drawPlate(c, cx, cy, r, { alpha = 1, fill, stroke, lineWidth, ring }) {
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
  circlePath(c, cx, cy, r);
  c.fill(); c.stroke();
  c.strokeStyle = ring;
  c.lineWidth = lineWidth * 0.8;
  strokeCircle(c, cx, cy, r * 0.62);
}

const drawPlateIcon = (c, cx, cy, r) => drawPlate(c, cx, cy - r * 0.32, r * 0.58, {
  fill: GOLD, stroke: DARK, lineWidth: 2.4, ring: 'rgba(43, 40, 37, 0.75)'
});
const drawPlateWatermark = (c, cx, cy) => drawPlate(c, cx, cy - 20, 120, {
  alpha: 0.18, fill: '#8C8272', stroke: 'rgba(240, 244, 250, 0.55)', lineWidth: 3, ring: 'rgba(15, 17, 20, 0.6)'
});

/* --------------------------------- Auswahl --------------------------------- */
const SHAPES = {
  target: { icon: drawFaceIcon, watermark: drawFaceWatermark },
  wild: { icon: drawWildIcon, watermark: drawWildWatermark },
  ipsc: { icon: drawIpscIcon, watermark: drawIpscWatermark },
  plate: { icon: drawPlateIcon, watermark: drawPlateWatermark }
};

/** Symbol um cx/cy mit Radius r; targetFace nur bei Zielscheiben (unbekannt: Präzision). */
export function drawTargetIcon(c, cx, cy, r, targetType, targetFace) {
  const shape = SHAPES[targetType];
  if (!shape) return;
  c.save();
  shape.icon(c, cx, cy, r, targetFace);
  c.restore();
}

/** Blasses Wasserzeichen oben rechts im Hintergrund. */
export function drawTargetWatermark(c, { targetType, targetFace }) {
  const shape = SHAPES[targetType];
  if (!shape) return;
  c.save();
  shape.watermark(c, 1715, 128, targetFace);
  c.restore();
}

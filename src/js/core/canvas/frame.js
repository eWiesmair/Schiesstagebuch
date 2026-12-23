// Rahmen jeder Grafik: Hintergrund, Scheiben-Wasserzeichen und Kopf.
import { drawHeader } from './header.js';
import { drawBackground } from './shapes.js';
import { PAGE } from './style.js';
import { drawTargetWatermark } from './targetIcons.js';

export function drawFrame(c, state, { width = PAGE.width, height = PAGE.height, watermark = true } = {}) {
  c.clearRect(0, 0, width, height);
  drawBackground(c, width, height);
  if (watermark) drawTargetWatermark(c, state);
  drawHeader(c, state);
}

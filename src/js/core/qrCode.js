// QR-Code als SVG-Text (Bibliothek „qrcode-generator“, beim Bauen eingebettet; keine Netzverbindung nötig).
import qrcode from 'qrcode-generator';

const QR_MARGIN = 4; // Ruhezone in Modulen (Vorgabe der Norm)

// QR-Code als Raster: { modules, isDark(Zeile, Spalte) }; Fehler, wenn der Text zu lang ist
function qrMatrix(text, errorCorrection) {
  const qr = qrcode(0, errorCorrection); // 0 = kleinste passende Version
  qr.addData(String(text), 'Byte');
  qr.make();
  return { modules: qr.getModuleCount(), isDark: (row, col) => qr.isDark(row, col) };
}

/** QR-Code samt Ruhezone in ein Quadrat (x, y, size) einer Zeichenfläche zeichnen (ganze Pixel je Modul, zentriert). */
export function drawQr(ctx, text, x, y, size, { errorCorrection = 'M' } = {}) {
  const { modules, isDark } = qrMatrix(text, errorCorrection);
  const px = Math.max(1, Math.floor(size / (modules + QR_MARGIN * 2)));
  const start = Math.floor((size - px * modules) / 2);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#000';
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      if (isDark(row, col)) ctx.fillRect(x + start + col * px, y + start + row * px, px, px);
    }
  }
}

/**
 * Text → { svg, modules }. svg ist ein eigenständiges <svg> (schwarz auf weiß, skaliert per viewBox);
 * Fehler, wenn der Text für einen QR-Code zu lang ist.
 */
export function qrSvg(text, { errorCorrection = 'M' } = {}) {
  const { modules, isDark } = qrMatrix(text, errorCorrection);
  const size = modules + QR_MARGIN * 2;
  let path = '';
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      if (isDark(row, col)) path += `M${col + QR_MARGIN} ${row + QR_MARGIN}h1v1h-1z`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR-Code"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  return { svg, modules };
}

// QR-Code als SVG-Text (Bibliothek „qrcode-generator“, beim Bauen eingebettet; keine Netzverbindung nötig).
import qrcode from 'qrcode-generator';

export const QR_MARGIN = 4; // Ruhezone in Modulen (Vorgabe der Norm)

/**
 * Text → { svg, modules }. svg ist ein eigenständiges <svg> (schwarz auf weiß, skaliert per viewBox);
 * Fehler, wenn der Text für einen QR-Code zu lang ist.
 */
export function qrSvg(text, { errorCorrection = 'M' } = {}) {
  const qr = qrcode(0, errorCorrection); // 0 = kleinste passende Version
  qr.addData(String(text), 'Byte');
  qr.make();
  const modules = qr.getModuleCount();
  const size = modules + QR_MARGIN * 2;
  let path = '';
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      if (qr.isDark(row, col)) path += `M${col + QR_MARGIN} ${row + QR_MARGIN}h1v1h-1z`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR-Code"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  return { svg, modules };
}

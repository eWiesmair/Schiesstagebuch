// Liniendiagramm der Analyse (SVG): eine Reihe, Punkte optional anklickbar; Beschriftung unter jedem Punkt, bei wenig Platz nur am Anfang und Ende.
import { escapeHtml } from '../core/format.js';

const H = 160, L = 46, R = 16, T = 16, B = 26;
const MIN_WIDTH = 280;
const MIN_STEP = 24; // Abstand der Punkte, ab dem das Diagramm breiter wird (seitlich scrollen)
const ICON = 18, ICON_ROW = 26; // Zeile für Symbole unter der Achse (nur, wenn ein Punkt eines hat)
const GOLD = '#D8B46E';

// Runde Achse um die Werte (höchstens bis max): { lo, hi, ticks } mit Schritten 1/2/5 × 10^n
function axis(values, minSpan, max) {
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < minSpan) { const mid = (hi + lo) / 2; lo = mid - minSpan / 2; hi = mid + minSpan / 2; }
  const raw = (hi - lo) / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(f => f * pow).find(s => s >= raw);
  lo = Math.max(0, Math.floor(lo / step) * step);
  hi = Math.min(max, Math.ceil(hi / step) * step);
  const ticks = [];
  for (let i = 0; lo + i * step <= hi + step / 1000; i++) ticks.push(lo + i * step);
  return { lo, hi, ticks };
}

/**
 * points: [{ value, label (Achse), title (Hinweis), id (Eintrag, anklickbar), diamond (Bewerb), icon (SVG 18 × 18 unter der Achse) }], mindestens 1.
 * width: Breite in px, bleibt fest, damit die Schrift beim Drehen nicht mitwächst (viele Punkte: breiter, der Rahmen scrollt); format: Achsenwert → Text; minSpan: kleinste Spanne der Achse; max: größter möglicher Wert; label: Beschreibung für Vorleseprogramme
 */
export function renderLineChart(points, { width, format, minSpan, max = Infinity, label }) {
  const W = Math.max(MIN_WIDTH, width, L + R + 20 + (points.length - 1) * MIN_STEP);
  const height = H + (points.some(p => p.icon) ? ICON_ROW : 0);
  const { lo, hi, ticks } = axis(points.map(p => p.value), minSpan, max);
  const x = (i) => (points.length === 1 ? (L + W - R) / 2 : L + 10 + (i * (W - L - R - 20)) / (points.length - 1));
  const y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  // Platz für alle Beschriftungen? (Schriftgröße 11: rund 6,2 je Zeichen; die äußeren sind am Rand ausgerichtet)
  const labelWidth = Math.max(...points.map(p => p.label.length)) * 6.2;
  const allLabels = points.length < 3 || x(1) - x(0) >= labelWidth * 1.5 + 8;
  const pt = (i, v) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`;

  const grid = ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" stroke="rgba(255,255,255,0.09)"/>
    <text x="${L - 7}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end" fill="#94A3B8" font-size="11">${escapeHtml(format(t))}</text>`).join('');
  const line = points.length > 1
    ? `<polyline points="${points.map((p, i) => pt(i, p.value)).join(' ')}" fill="none" stroke="${GOLD}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : '';
  const nodes = points.map((p, i) => {
    const [cx, cy] = pt(i, p.value).split(',');
    const mark = p.diamond
      ? `<rect x="${(cx - 5).toFixed(1)}" y="${(cy - 5).toFixed(1)}" width="10" height="10" transform="rotate(45 ${cx} ${cy})" fill="#FFFFFF" stroke="#13171D" stroke-width="2"/>`
      : `<circle cx="${cx}" cy="${cy}" r="5" fill="${GOLD}" stroke="#13171D" stroke-width="2"/>`;
    const end = i === 0 || i === points.length - 1;
    const anchor = points.length === 1 || !end ? 'middle' : i === 0 ? 'start' : 'end';
    return `<g class="chart-point${p.id ? ' cursor-pointer' : ''}"${p.id ? ` data-session-id="${escapeHtml(String(p.id))}"` : ''}>
      <title>${escapeHtml(p.title)}</title><circle cx="${cx}" cy="${cy}" r="12" fill="transparent"/>${mark}
      ${end || allLabels ? `<text x="${cx}" y="${height - 6}" text-anchor="${anchor}" fill="#94A3B8" font-size="11">${escapeHtml(p.label)}</text>` : ''}
      ${p.icon ? `<g transform="translate(${(cx - ICON / 2).toFixed(1)},${H - B + 7})" color="#CBD5E1">${p.icon}</g>` : ''}</g>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${height}" style="width:${W}px" class="max-w-none h-auto block select-none" font-family="Inter, sans-serif" role="img" aria-label="${escapeHtml(label)}">${grid}${line}${nodes}</svg>`;
}

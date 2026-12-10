// Trefferbild: Lage der Treffer auf der Scheibe (mm), Ringwert aus Lage und Kaliber, Gruppen-Kennzahlen.
// Koordinaten in mm ab Scheibenmitte: x nach rechts, y nach oben (positiv = hoch).
import { isRingMode } from './scoring.js';
import { getTargetGeometry } from './targets.js';

/*
 * Maße kommen aus der Scheibe der Aktivität (Stammdaten → Scheiben, siehe getTargetGeometry):
 * face = { id, top, rTop, step, rX, blackFrom, border, caliber, ringMax, innerToken } – Radien in mm.
 */

// Kaliber für die Linienberührung, wenn weder erkannt noch durch die Scheibe vorgegeben (mm)
export const DEFAULT_CALIBER_MM = 9;
export const MIN_CALIBER_MM = 4;
export const MAX_CALIBER_MM = 13;
// Größte erlaubte Entfernung von der Mitte (mm) – weiter weg ist kein Treffer auf der Scheibe mehr
export const MAX_PLOT_MM = 400;

/** Zwei Einträge bedeuten auf dieser Scheibe denselben Treffer (X und die Zahl des Innenzehners). */
export function isSamePlotValue(face, a, b) {
  if (a === b) return true;
  const inner = ['X', String(face.top + 1)];
  return inner.includes(a) && inner.includes(b);
}

/** Scheibenmaße der Aktivität oder null (nur Ringwertung mit maßstabsgetreuer Scheibe). */
export function getPlotFace(state) {
  if (!state || !isRingMode(state)) return null;
  return getTargetGeometry(state.target);
}

/** Radius des Rings n (1 … face.top) in mm. */
export function ringRadius(face, n) {
  return face.rTop + (face.top - n) * face.step;
}

/** Grenzen von innen nach außen: Innenzehn/Mitte | höchster Ring | … | 1 | daneben. */
function boundaries(face) {
  const list = face.rX > 0 ? [{ r: face.rX, inner: face.innerToken, outer: String(face.top) }] : [];
  for (let n = face.top; n >= 1; n--) list.push({ r: ringRadius(face, n), inner: String(n), outer: n === 1 ? '0' : String(n - 1) });
  return list;
}

const round1 = (v) => Math.round(v * 10) / 10;

/**
 * Ringwert eines Treffers. Berührt das Loch die Ringlinie, zählt der höhere Wert:
 * wirksamer Abstand = Abstand der Lochmitte − halber Kaliber-Durchmesser.
 * Innenzehner/Mitte: face.innerToken („X“ bzw. die Zahl bei Wertung „1–11“).
 * Ergebnis: { token: 'X' | '11' | '10' … '0', distance, effective, borderline: null | { options: [innen, außen], gap } }
 */
export function scoreShot(face, x, y, caliberMm = DEFAULT_CALIBER_MM) {
  const distance = Math.hypot(x, y);
  const effective = distance - normalizeCaliberMm(caliberMm) / 2;
  const bounds = boundaries(face);
  let token = '0';
  for (const b of bounds) {
    if (effective <= b.r) { token = b.inner; break; }
  }
  let borderline = null;
  for (const b of bounds) {
    const gap = Math.abs(effective - b.r);
    if (gap < face.border && (!borderline || gap < borderline.gap)) borderline = { options: [b.inner, b.outer], gap: round1(gap) };
  }
  return { token, distance: round1(distance), effective: round1(effective), borderline };
}

/** Kaliber in mm auf den erlaubten Bereich bringen (sonst Standard). */
export function normalizeCaliberMm(value) {
  const n = Number(String(value === null || value === undefined ? '' : value).replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_CALIBER_MM;
  return round1(Math.min(MAX_CALIBER_MM, Math.max(MIN_CALIBER_MM, n)));
}

// Zoll-Kaliber, deren Bezeichnung nicht dem Geschossdurchmesser entspricht
const INCH_CALIBERS = [
  [/^\.?(?:38|357)(?!\d)/, 9.1],
  [/^\.?32(?!\d)/, 7.9],
  [/^\.?44(?!\d)/, 10.9],
  [/^\.?45(?!\d)/, 11.5],
  [/^\.?40(?!\d)/, 10.2],
  [/^\.?380(?!\d)/, 9.0],
  [/^\.?22(?!\d)/, 5.6],
  [/^\.?25(?!\d)/, 6.4],
  [/^\.?(?:30|308|300)(?!\d)/, 7.8],
  [/^\.?223(?!\d)/, 5.7]
];

/**
 * Geschossdurchmesser aus einer Kaliber-Bezeichnung („9 mm Luger“, „9×19“, „.22 lr“, „.45 ACP“) oder null.
 */
export function parseCaliberMm(text) {
  const s = String(text || '').trim().toLowerCase().replace(',', '.');
  if (!s) return null;
  for (const [re, mm] of INCH_CALIBERS) if (re.test(s)) return mm;
  const metric = s.match(/^(\d{1,2}(?:\.\d+)?)\s*(?:mm|[x×]|\s|$)/);
  if (metric) {
    const mm = Number(metric[1]);
    if (mm >= MIN_CALIBER_MM && mm <= MAX_CALIBER_MM) return round1(mm);
  }
  const inch = s.match(/^\.(\d{2,3})/);
  if (inch) {
    const mm = Number(`0.${inch[1]}`) * 25.4;
    if (mm >= MIN_CALIBER_MM && mm <= MAX_CALIBER_MM) return round1(mm);
  }
  return null;
}

/** Kaliber der Aktivität: gespeicherter Wert, sonst aus Waffe/Munition erkannt, sonst übliches der Scheibe. */
export function getPlotCaliberMm(state) {
  if (state && state.plotCaliberMm) return normalizeCaliberMm(state.plotCaliberMm);
  const face = getPlotFace(state);
  return parseCaliberMm(state && state.weaponCaliber) || parseCaliberMm(state && state.ammo) || (face && face.caliber) || DEFAULT_CALIBER_MM;
}

/**
 * Treffer-Lagen prüfen: [{ r, s, x, y }] – nur gültige Felder mit eingetragenem Wert, je Feld einmal,
 * Koordinaten auf 0,1 mm gerundet und auf ±MAX_PLOT_MM begrenzt.
 */
export function normalizeShotPlots(raw, rounds) {
  if (!Array.isArray(raw) || !Array.isArray(rounds)) return [];
  const seen = new Set();
  const out = [];
  raw.forEach(p => {
    if (!p || typeof p !== 'object') return;
    const r = Number(p.r);
    const s = Number(p.s);
    const x = Number(p.x);
    const y = Number(p.y);
    if (!Number.isInteger(r) || !Number.isInteger(s) || !Number.isFinite(x) || !Number.isFinite(y)) return;
    if (!rounds[r] || !rounds[r][s]) return;
    const key = `${r}:${s}`;
    if (seen.has(key)) return;
    seen.add(key);
    const clamp = (v) => round1(Math.max(-MAX_PLOT_MM, Math.min(MAX_PLOT_MM, v)));
    out.push({ r, s, x: clamp(x), y: clamp(y) });
  });
  return out.sort((a, b) => a.r - b.r || a.s - b.s);
}

/**
 * Kennzahlen einer Trefferlage: Anzahl, mittlerer Treffpunkt (mm), größter Abstand zweier Treffer
 * (Streukreis „von Mitte zu Mitte“) und mittlerer Abstand vom Treffpunkt. Ohne Treffer null.
 */
export function computeGroupStats(points) {
  const pts = (points || []).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (!pts.length) return null;
  const meanX = pts.reduce((a, p) => a + p.x, 0) / pts.length;
  const meanY = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  let spread = 0;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) spread = Math.max(spread, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  }
  const meanRadius = pts.reduce((a, p) => a + Math.hypot(p.x - meanX, p.y - meanY), 0) / pts.length;
  return { count: pts.length, meanX: round1(meanX), meanY: round1(meanY), spread: round1(spread), meanRadius: round1(meanRadius) };
}

const fmtMm = (v) => `${Math.round(Math.abs(v))} mm`;

/** „12 mm links, 20 mm tief“ bzw. „mittig“ (unter 3 mm Abweichung je Richtung). */
export function describeOffset(meanX, meanY) {
  const parts = [];
  if (Math.abs(meanX) >= 3) parts.push(`${fmtMm(meanX)} ${meanX < 0 ? 'links' : 'rechts'}`);
  if (Math.abs(meanY) >= 3) parts.push(`${fmtMm(meanY)} ${meanY < 0 ? 'tief' : 'hoch'}`);
  return parts.length ? parts.join(', ') : 'mittig';
}

/**
 * Bildausschnitt (Radius in mm), der den Spiegel und alle Treffer zeigt – auf ganze Ringe gerundet.
 */
export function getViewRadius(face, points = [], { full = false } = {}) {
  const outer = ringRadius(face, 1);
  if (full) return outer + face.step * 0.4;
  const far = (points || []).reduce((m, p) => Math.max(m, Math.hypot(p.x, p.y)), 0);
  const black = ringRadius(face, face.blackFrom);
  const need = Math.max(black + face.step, far + face.step * 0.6);
  const ringsOut = Math.ceil((need - face.rTop) / face.step);
  return Math.min(outer, face.rTop + ringsOut * face.step) + face.step * 0.4;
}

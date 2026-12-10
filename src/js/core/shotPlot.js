// Trefferbild: Lage der Treffer auf der Scheibe (mm), Ringwert aus Lage und Kaliber, Gruppen-Kennzahlen.
// Koordinaten in mm ab Scheibenmitte: x nach rechts, y nach oben (positiv = hoch).
import { getRingMax, getTargetFace, isRingMode } from './scoring.js';

/**
 * Maße der unterstützten Zielscheiben (ISSF, Radius in mm):
 * - precision: 25-m-Präzision / 50-m-Pistole – Zehn Ø 50 mm, Ringabstand 25 mm, Innenzehn Ø 25 mm, Spiegel 7–10
 * - duel: 25-m-Duell/Schnellfeuer – Zehn Ø 100 mm, Ringabstand 40 mm, Innenzehn Ø 50 mm, Spiegel 5–10
 * Die 26×26-Scheiben sind der Mittelteil (Spiegel) dieser Scheiben in Originalgröße.
 */
export const PLOT_FACES = {
  precision: { id: 'precision', r10: 25, step: 25, rX: 12.5, blackFrom: 7 },
  duel: { id: 'duel', r10: 50, step: 40, rX: 25, blackFrom: 5 }
};

// Abstand zur Ringlinie, ab dem ein Treffer als Grenzfall markiert wird (mm, nach Kaliber-Abzug)
export const BORDERLINE_MM = 2;
// Kaliber für die Linienberührung, wenn keines erkannt wird (mm)
export const DEFAULT_CALIBER_MM = 9;
export const MIN_CALIBER_MM = 4;
export const MAX_CALIBER_MM = 13;
// Größte erlaubte Entfernung von der Mitte (mm) – weiter weg ist kein Treffer auf der Scheibe mehr
export const MAX_PLOT_MM = 400;

// Höchstwert der Ringwertung mit Trefferbild: 10 bzw. 11 (Bewerbe, in denen der Innenzehner 11 zählt).
// Die Scheibe hat die Ringe 1–10; der Innenzehner ist „X“ und zählt den Höchstwert.
export const PLOT_RING_MAX = [10, 11];

/** Scheibenmaße der Aktivität oder null (nur Ringwertung 0–10/0–11 mit Präzisions- oder Duellscheibe). */
export function getPlotFace(state) {
  if (!state || !isRingMode(state) || !PLOT_RING_MAX.includes(getRingMax(state))) return null;
  const face = getTargetFace(state);
  return face && PLOT_FACES[face.id] ? PLOT_FACES[face.id] : null;
}

export function isPlotFaceId(id) {
  return Object.prototype.hasOwnProperty.call(PLOT_FACES, id);
}

/** Radius des Rings n (1–10) in mm. */
export function ringRadius(face, n) {
  return face.r10 + (10 - n) * face.step;
}

/** Grenzen von innen nach außen: Innenzehn | 10 | 9 … | 1 | daneben. */
function boundaries(face) {
  const list = [{ r: face.rX, inner: 'X', outer: '10' }];
  for (let n = 10; n >= 1; n--) list.push({ r: ringRadius(face, n), inner: n === 10 ? '10' : String(n), outer: n === 1 ? '0' : String(n - 1) });
  return list;
}

const round1 = (v) => Math.round(v * 10) / 10;

/**
 * Ringwert eines Treffers. Berührt das Loch die Ringlinie, zählt der höhere Wert:
 * wirksamer Abstand = Abstand der Lochmitte − halber Kaliber-Durchmesser.
 * Ergebnis: { token: 'X' | '10' … '0', distance, effective, borderline: null | { options: [innen, außen], gap } }
 */
export function scoreShot(face, x, y, caliberMm = DEFAULT_CALIBER_MM) {
  const distance = Math.hypot(x, y);
  const effective = distance - normalizeCaliberMm(caliberMm) / 2;
  let token = '0';
  for (const b of boundaries(face)) {
    if (effective <= b.r) { token = b.inner; break; }
  }
  let borderline = null;
  for (const b of boundaries(face)) {
    const gap = Math.abs(effective - b.r);
    if (gap < BORDERLINE_MM && (!borderline || gap < borderline.gap)) borderline = { options: [b.inner, b.outer], gap: round1(gap) };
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

/** Kaliber der Aktivität: gespeicherter Wert, sonst aus Waffe/Munition erkannt, sonst Standard. */
export function getPlotCaliberMm(state) {
  if (state && state.plotCaliberMm) return normalizeCaliberMm(state.plotCaliberMm);
  return parseCaliberMm(state && state.weaponCaliber) || parseCaliberMm(state && state.ammo) || DEFAULT_CALIBER_MM;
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
  const ringsOut = Math.ceil((need - face.r10) / face.step);
  return Math.min(outer, face.r10 + ringsOut * face.step) + face.step * 0.4;
}

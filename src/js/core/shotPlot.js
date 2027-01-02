// Trefferbild: Lage der Treffer auf der Scheibe (mm), Ringwert aus Lage und Kaliber, Gruppen-Kennzahlen.
// Koordinaten in mm ab Scheibenmitte: x nach rechts, y nach oben (positiv = hoch).
import { formatFixed, formatPlain, plural } from './format.js';
import { GROUP_HIT, GROUP_MISS } from './constants.js';
import { isGroup, isRingMode } from './scoring.js';
import { getGridGeometry, getTargetGeometry } from './targets.js';
import { parseDecimal, roundTo } from './util.js';

/*
 * Maße kommen aus der Scheibe des Eintrags (Stammdaten → Scheiben, siehe getTargetGeometry):
 * face = { id, top, rTop, step, rX, blackFrom, border, caliber, ringMax, innerToken } – Radien in mm.
 */

// Ringwert eines Fehlschusses
export const MISS_TOKEN = '0';
// Kaliber für die Linienberührung, wenn weder erkannt noch durch die Scheibe vorgegeben (mm)
export const DEFAULT_CALIBER_MM = 9;
const MIN_CALIBER_MM = 4;
const MAX_CALIBER_MM = 13;
// Größte erlaubte Entfernung von der Mitte (mm) – weiter weg ist kein Treffer auf der Scheibe mehr
export const MAX_PLOT_MM = 400;

/** Zwei Einträge bedeuten auf dieser Scheibe denselben Treffer (X und die Zahl des Innenzehners). */
export function isSamePlotValue(face, a, b) {
  if (a === b) return true;
  const inner = ['X', String(face.top + 1)];
  return inner.includes(a) && inner.includes(b);
}

/** Scheibenmaße des Eintrags oder null: Ringwertung mit Scheibe, Streuung mit Rasterscheibe (face.kind 'grid'). */
export function getPlotFace(state) {
  if (isGroup(state)) return getGridGeometry(state.target);
  if (!state || !isRingMode(state)) return null;
  return getTargetGeometry(state.target, state.innerScoring);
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

const round1 = (v) => roundTo(v, 1);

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
  const n = parseDecimal(value);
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

/** Kaliber des Eintrags: gespeicherter Wert, sonst aus Waffe/Munition erkannt, sonst übliches der Scheibe. */
export function getPlotCaliberMm(state) {
  if (state && state.plotCaliberMm) return normalizeCaliberMm(state.plotCaliberMm);
  const face = getPlotFace(state);
  return parseCaliberMm(state && state.weaponCaliber) || parseCaliberMm(state && state.ammo) || (face && face.caliber) || DEFAULT_CALIBER_MM;
}

/**
 * Treffer-Lagen prüfen: [{ r, s, x, y, ok? }] (ok: Grenzfall bestätigt) – nur gültige Felder mit eingetragenem Wert, je Feld einmal,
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
    // ok: Grenzfall bestätigt (nur true wird gespeichert, damit sich bestehende Einträge nicht ändern)
    out.push({ r, s, x: clamp(x), y: clamp(y), ...(p.ok === true ? { ok: true } : {}) });
  });
  return out.sort((a, b) => a.r - b.r || a.s - b.s);
}

/**
 * Streuung: Jeder Treffer hat eine Lage. Felder mit Lage werden „T“, Fehlschüsse (0 ohne Lage) bleiben, alles andere (z. B. ein
 * Treffer ohne Lage aus einer fremden Datei) wird leer.
 */
export function syncGroupRounds(rounds, plots) {
  const placed = new Set(plots.map(p => `${p.r}:${p.s}`));
  return rounds.map((row, r) => row.map((v, s) => (placed.has(`${r}:${s}`) ? GROUP_HIT : v === GROUP_MISS ? GROUP_MISS : '')));
}

const finitePoints = (points) => (points || []).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));

/** Mittlerer Treffpunkt (mm) und mittlerer Abstand davon, ungerundet: { count, meanX, meanY, meanRadius }. Ohne Treffer null. */
export function computeGroupCenter(points) {
  const pts = finitePoints(points);
  if (!pts.length) return null;
  const meanX = pts.reduce((a, p) => a + p.x, 0) / pts.length;
  const meanY = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  const meanRadius = pts.reduce((a, p) => a + Math.hypot(p.x - meanX, p.y - meanY), 0) / pts.length;
  return { count: pts.length, meanX, meanY, meanRadius };
}

/** Fehlschüsse: Wert 0 ohne Lage (kein Loch auf der Scheibe). Eine 0 mit Lage ist ein Loch neben den Ringen, ein leeres Feld ist offen. */
export function countMisses(rounds, plots) {
  const placed = new Set(plots.map(p => `${p.r}:${p.s}`));
  return rounds.reduce((sum, row, r) => sum + row.filter((v, s) => v === MISS_TOKEN && !placed.has(`${r}:${s}`)).length, 0);
}

/** „1 Fehlschuss“, „2 Fehlschüsse“, ohne Fehlschuss ''. */
export const missText = (n) => (n ? plural(n, 'Fehlschuss', 'Fehlschüsse') : '');

/**
 * Kennzahlen einer Trefferlage: Anzahl, mittlerer Treffpunkt (mm), größter Abstand zweier Treffer
 * (Streukreis „von Mitte zu Mitte“) und mittlerer Abstand vom Treffpunkt. Ohne Treffer null.
 */
export function computeGroupStats(points) {
  const center = computeGroupCenter(points);
  if (!center) return null;
  const pts = finitePoints(points);
  let spread = 0;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) spread = Math.max(spread, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  }
  return { count: center.count, meanX: round1(center.meanX), meanY: round1(center.meanY), spread: round1(spread), meanRadius: round1(center.meanRadius) };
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
  if (face && face.kind === 'grid') return gridViewRadius(face, points, full);
  const outer = ringRadius(face, 1);
  if (full) return outer + face.step * 0.4;
  const far = (points || []).reduce((m, p) => Math.max(m, Math.hypot(p.x, p.y)), 0);
  const black = ringRadius(face, face.blackFrom);
  const need = Math.max(black + face.step, far + face.step * 0.6);
  const ringsOut = Math.ceil((need - face.rTop) / face.step);
  return Math.min(outer, face.rTop + ringsOut * face.step) + face.step * 0.4;
}

// Rasterscheibe (core/targets.js getGridGeometry): quadratischer Ausschnitt auf ganze Rasterfelder, mindestens die Raute und drei
// Felder, mit Rand für die Zahlen; ganz = bis zum Rahmen
function gridViewRadius(face, points, full) {
  const edge = face.half + face.step;
  if (full) return edge + face.step * 0.2;
  const far = (points || []).reduce((m, p) => Math.max(m, Math.abs(p.x), Math.abs(p.y)), 0);
  const need = Math.max(face.diamond + face.step, far + face.step, 3 * face.step);
  return Math.min(edge + face.step * 0.2, Math.ceil(need / face.step) * face.step + face.step * 0.4);
}

/** Farben der Scheibe: Papier, Spiegel, Linien und Zahlen auf dem Papier (dark) bzw. im Spiegel (light). */
export const TARGET_COLORS = { paper: '#e9dfc7', black: '#15171b', light: '#f1ece0', dark: '#3a3a3a' };

/** Farben der Rasterscheibe: Papier und Linien bzw. Raute. */
export const GRID_COLORS = { paper: '#f6f4ef', ink: '#16181c' };

/** Linien der Rasterscheibe je Richtung (für PNG und Bildschirm): [{ i (Feld ab der Mitte), at (mm), width (mm) }] – Mitte am dicksten, dann jede fette. */
export function gridLines({ half, step, bold }) {
  const n = Math.floor(half / step + 1e-9);
  return Array.from({ length: 2 * n + 1 }, (_, k) => k - n)
    .map(i => ({ i, at: i * step, width: i === 0 ? 0.9 : bold && i % bold === 0 ? 0.6 : 0.25 }));
}

/**
 * Was von der Scheibe zu zeichnen ist (für PNG und Bildschirm), Radien in mm im Ausschnitt R:
 * black = Radius des Spiegels oder null; rings = Ringe außen → innen (inner: Innenzehner bzw. Mitte);
 * numbers = Ringzahlen (1 … vorletzter Ring) in der Ringmitte, soweit sie mit der Schriftgröße numberSize (mm) hineinpassen.
 */
export function describeTargetFace(face, { R, numberSize }) {
  const { light, dark } = TARGET_COLORS;
  const hasBlack = face.blackFrom <= face.top;
  const rings = [];
  const numbers = [];
  for (let n = 1; n <= face.top; n++) rings.push({ r: ringRadius(face, n), color: n > face.blackFrom ? light : dark });
  if (face.rX > 0) rings.push({ r: face.rX, color: hasBlack ? light : dark, inner: true });
  for (let n = 1; n < face.top; n++) {
    const r = (ringRadius(face, n) + ringRadius(face, n + 1)) / 2;
    if (r + numberSize <= R) numbers.push({ text: String(n), r, color: n >= face.blackFrom ? light : dark });
  }
  return { black: hasBlack ? ringRadius(face, face.blackFrom) : null, rings: rings.filter(ring => ring.r <= R * 1.5), numbers };
}

/* ----------------------------- Winkel (Visier) ----------------------------- */
// Treffpunkt und Streuung als Winkel: mrad = mm ÷ m (Strich-Regel), 1 MOA = 1/60° (2,91 cm auf 100 m)
export const MOA_PER_MRAD = 10.8 / Math.PI; // 3,4377…
// Visierkorrektur erst ab so vielen Treffern (aus 2 Schuss ist die Korrektur zu unsicher)
export const MIN_CORRECTION_SHOTS = 3;
// Waffenarten mit verstellbarem Visier in mrad/MOA (Pistole: Kimme/Korn – keine Visierzeile)
const SIGHT_CORRECTION_WEAPONS = ['ar', 'precision'];
const MAX_DISTANCE_M = 3000;
const METERS_PER_YARD = 0.9144;

/**
 * Distanz aus dem Freitextfeld lesen: „50m“, „50 m“, „50 Meter“, „25“ (Meter), „100 yd“/„100 Yards“.
 * Ergebnis { meters, label } (label z. B. „50 m“, „100 yd“) oder null (leer, unlesbar oder außerhalb 1–3000 m).
 */
export function parseDistance(text) {
  const m = String(text || '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(m|meter|metern|yd|yds|yard|yards)?\.?$/i);
  if (!m) return null;
  const value = parseDecimal(m[1]);
  const yards = /^y/i.test(m[2] || '');
  const meters = yards ? value * METERS_PER_YARD : value;
  if (!(meters >= 1 && meters <= MAX_DISTANCE_M)) return null;
  return { meters, label: `${formatPlain(m[1])} ${yards ? 'yd' : 'm'}` };
}

/** Zeigt der Eintrag eine Visierkorrektur? Langwaffen (AR, Präzision) und Einträge ohne Waffe. */
export function isSightCorrectionWeapon(state) {
  if (!state || (!state.weaponId && !String(state.weaponName || '').trim())) return true;
  return SIGHT_CORRECTION_WEAPONS.includes(state.weaponIcon);
}

// Eine Richtung der Korrektur: Pfeil nur, wenn auf 0,01 mrad gerundet nicht 0
function axisCorrection(mrad, pos, neg) {
  const abs = Math.abs(mrad);
  const zero = Math.round(abs * 100) === 0;
  return { arrow: zero ? '' : (mrad > 0 ? pos : neg), mrad: formatFixed(zero ? 0 : abs, 2), moa: formatFixed(zero ? 0 : abs * MOA_PER_MRAD, 1) };
}

/**
 * Visierkorrektur (wohin der Treffpunkt verlegt wird: ↑/↓, →/←) aus { count, meanX, meanY } bei der Distanz des Eintrags:
 * { distance: „50 m“, up, right } – nur mit lesbarer Distanz, ab MIN_CORRECTION_SHOTS Treffern und für Waffen laut
 * isSightCorrectionWeapon, sonst null.
 */
export function getSightCorrection(state, group) {
  const dist = parseDistance(state && state.distance);
  if (!dist || !group || group.count < MIN_CORRECTION_SHOTS || !isSightCorrectionWeapon(state)) return null;
  return { distance: dist.label, up: axisCorrection(-group.meanY / dist.meters, '↑', '↓'), right: axisCorrection(-group.meanX / dist.meters, '→', '←') };
}

/**
 * Winkel einer Trefferlage bei der Distanz des Eintrags (Gruppe aus computeGroupStats).
 * null ohne lesbare Distanz oder mit weniger als 2 Treffern. Sonst:
 * { distance: „50 m“, spread: { mrad, moa }, correction: null | { up, right } } (correction: getSightCorrection).
 */
export function getGroupAngles(state, group) {
  const dist = parseDistance(state && state.distance);
  if (!dist || !group || group.count < 2) return null;
  const spread = group.spread / dist.meters;
  const c = getSightCorrection(state, group);
  return {
    distance: dist.label, spread: { mrad: formatFixed(spread, 2), moa: formatFixed(spread * MOA_PER_MRAD, 1) },
    correction: c && { up: c.up, right: c.right }
  };
}

const axisText = (a) => `${a.arrow ? `${a.arrow} ` : ''}${a.mrad} mrad (${a.moa} MOA)`;

/** „Visier (50 m): ↑ 0,50 mrad (1,7 MOA) · → 0,36 mrad (1,2 MOA)“ */
export const describeSightCorrection = ({ distance, up, right }) => `Visier (${distance}): ${axisText(up)} · ${axisText(right)}`;

/** Textzeilen für Editor und Eintrag: [„Visier (50 m): ↑ 0,50 mrad (1,7 MOA) · → 0,36 mrad (1,2 MOA)“, „Streuung 0,52 mrad = 1,8 MOA“]. */
export function describeGroupAngles(angles) {
  if (!angles) return [];
  const lines = [];
  if (angles.correction) lines.push(describeSightCorrection({ distance: angles.distance, ...angles.correction }));
  lines.push(`Streuung ${angles.spread.mrad} mrad = ${angles.spread.moa} MOA`);
  return lines;
}

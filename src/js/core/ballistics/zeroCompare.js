// Fleck vergleichen (Nutzer 2026-12-31): dieselbe Kombination mit anderen Fleck-Entfernungen rechnen, um vor dem
// Einschießen zu sehen, welche passt. Gerechnet ohne Wind, Winkel und Erddrehung mit dem Wetter vom Fleck,
// also genau so, wie eingeschossen wird. Liefert die Lage des Geschosses zur Visierlinie in cm je Meter.
import { computeShots } from './shots.js';

/** Höchstens so viele Flecke gleichzeitig (der eigene mitgezählt). */
export const COMPARE_MAX = 3;
/** Zielgröße „±… cm“: Bereich und Startwert (Ø 10 cm). */
export const TARGET_RANGE = { min: 1, max: 15, start: 5 };
// Kurzer Fleck (KK, Luftgewehr): bis zu dieser Entfernung
const SHORT_ZERO_M = 75;
const ZERO_MIN_M = 5;
const ZERO_MAX_M = 1000;

const isShort = (zeroM) => zeroM <= SHORT_ZERO_M;

/** Gültige Fleck-Entfernung (ganze Meter) oder null. */
export function cleanZero(m) {
  const n = Math.round(Number(m));
  return Number.isFinite(n) && n >= ZERO_MIN_M && n <= ZERO_MAX_M ? n : null;
}

/**
 * Vorschlag beim Öffnen (E2 A): der eigene Fleck und zwei weitere, passend zur Kombination –
 * kurzer Fleck 25/50/75 m, sonst 50/100/200 m. Liegt der eigene nicht in der Liste, die zwei nächsten dazu.
 */
export function suggestZeros(zeroM) {
  const own = cleanZero(zeroM);
  if (own === null) return [];
  const base = isShort(own) ? [25, 50, 75] : [50, 100, 200];
  const others = base.filter(z => z !== own)
    .sort((a, b) => Math.abs(a - own) - Math.abs(b - own) || a - b)
    .slice(0, COMPARE_MAX - 1);
  return [own, ...others].sort((a, b) => a - b);
}

/** Auswahl für „+ Fleck“: übliche Entfernungen, kurzer Fleck feiner. */
export function zeroChoices(zeroM) {
  return isShort(zeroM ?? 100)
    ? [10, 15, 20, 25, 30, 35, 40, 50, 60, 75, 100]
    : [25, 50, 75, 100, 150, 200, 250, 300];
}

/**
 * Bis wohin die Kurve reicht: kurzer Fleck mindestens 200 m, sonst 300 m; weiter, wenn ein Fleck oder die
 * gewünschte Entfernung (aus dem Rechner) darüber liegt – auf 50 m aufgerundet, höchstens 1000 m.
 */
export function compareRange(ownZeroM, zeros, wantedM = 0) {
  const base = isShort(ownZeroM) ? 200 : 300;
  const need = Math.max(base, ...zeros.map(z => z * 1.5), wantedM || 0);
  return Math.min(ZERO_MAX_M, Math.ceil(need / 50) * 50);
}

/** Zeilen der Tabelle: kurz 10/25/50/75/100 und alle 50 m, sonst 25/50 und alle 50 m bzw. ab 300 m alle 100 m. */
export function compareTableRanges(ownZeroM, maxM) {
  const rows = isShort(ownZeroM) ? [10, 25, 50, 75, 100] : [25, 50, 100];
  const step = maxM > 400 ? 100 : 50;
  for (let d = Math.ceil(101 / step) * step; d <= maxM; d += step) rows.push(d);
  return rows.filter(d => d <= maxM);
}

/**
 * Kurven für die Flecke: je Fleck { zero, ok, cm: number[] } – cm[d] = Lage zur Visierlinie auf d Metern
 * (+ = darüber), cm[0] = Mündung (minus Visierhöhe); null, wo das Geschoss nicht hinkommt. setup aus buildSetup
 * (mit Abgleich); Wetter = Fleck-Wetter der Kombination, ohne Wind, Winkel und Erddrehung.
 */
export function zeroCurves(setup, zeros, maxM) {
  const ranges = Array.from({ length: maxM }, (_, i) => i + 1);
  return zeros.map(zero => {
    const result = computeShots({ ...setup, zeroRange: zero }, { ranges, weather: setup.zeroWeather });
    if (!result.ok) return { zero, ok: false, cm: [] };
    const cm = [-setup.sightHeight * 100, ...result.rows.map(r => (r ? r.dropM * 100 : null))];
    return { zero, ok: true, cm };
  });
}

/**
 * Wo das Geschoss im Ziel ±tolCm liegt: zusammenhängende Bereiche [von, bis] in Metern, dazu der höchste Punkt
 * über der Visierlinie (peak, cm) und ob der letzte Bereich bis ans Ende der Kurve reicht (open).
 */
export function hitBands(cm, tolCm) {
  const bands = [];
  let from = null;
  let last = -1;
  cm.forEach((v, d) => {
    if (v === null) return;
    last = d;
    const inside = Math.abs(v) <= tolCm + 1e-9;
    if (inside && from === null) from = d;
    if (!inside && from !== null) { bands.push([from, d - 1]); from = null; }
  });
  const open = from !== null;
  if (open) bands.push([from, last]);
  const values = cm.filter(v => v !== null);
  return { bands, open, peak: values.length ? Math.max(...values) : null };
}

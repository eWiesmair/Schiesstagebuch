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

/* ---------------------------------- GEE (Jagd) ---------------------------------- */
// GEE = günstigste Einschießentfernung (Nutzer 2026-12-31, F1 A, G1–G4 A, G5 B): größte Fleck-Entfernung, bei der das
// Geschoss höchstens 4 cm über die Visierlinie steigt. Mit dem Häkchen „Auf GEE eingeschossen“ an der Kombination wird
// sie als Fleck eingetragen; geändert wird er nur auf Wunsch („Übernehmen“), nie von selbst.

/** Höchstens so viel über der Visierlinie (G1 A: fest 4 cm, Jägerregel). */
export const GEE_RISE_CM = 4;
/** Ab diesem Unterschied zur Herstellerangabe ein Hinweis (G3 A). */
export const GEE_MAKER_HINT_M = 10;
const GEE_SCAN_M = 10;
const EPS = 1e-9;

// Höchster Punkt der Flugbahn über der Visierlinie bis zum Fleck (cm) oder null (Geschoss kommt nicht hin)
function peakTo(setup, zero) {
  const [curve] = zeroCurves(setup, [zero], zero);
  if (!curve.ok || curve.cm.some(v => v === null)) return null;
  return Math.max(...curve.cm);
}

/**
 * GEE in ganzen Metern, abgerundet (G2 A: der Scheitel liegt nie über riseCm), oder null. Der Scheitel ist für sehr nahe
 * Flecke hoch, fällt bis zu dem Fleck, der die Flugbahn im Scheitel berührt, und steigt dann wieder: gesucht ist das
 * Ende dieses Bereichs (grob in 10-m-Schritten, dann genau).
 */
export function findGee(setup, riseCm = GEE_RISE_CM) {
  let ok = null;
  for (let z = GEE_SCAN_M; z <= ZERO_MAX_M; z += GEE_SCAN_M) {
    const peak = peakTo(setup, z);
    if (peak === null) break;
    if (peak <= riseCm + EPS) { ok = z; continue; }
    if (ok === null) continue;
    let lo = ok;
    let hi = z;
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      const p = peakTo(setup, mid);
      if (p !== null && p <= riseCm + EPS) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  return ok;
}

/** Einschieß-Entfernung, wenn an der Kombination keine gewählt ist (G5: 100 m, bei GEE unter 100 m 50 m). */
export const geeCheckDefault = (geeM) => (geeM >= 100 ? 100 : 50);

/**
 * GEE mit allem, was dazu angezeigt wird, oder null: { gee, riseCm, peakCm, peakAtM, band: [von, bis] (Fleckschuss-Bereich
 * ±riseCm um die GEE), checkM (Einschieß-Entfernung), checkCm (dort so hoch über dem Haltepunkt treffen), checkClicks
 * (so viele Klicks höher als ein Fleck auf checkM, null ohne Klickwert) }. Wetter = Fleck-Wetter, ohne Wind.
 */
export function geeInfo(setup, { riseCm = GEE_RISE_CM, checkM = null } = {}) {
  const gee = findGee(setup, riseCm);
  if (gee === null) return null;
  const check = cleanZero(checkM) ?? geeCheckDefault(gee);
  const maxM = Math.min(ZERO_MAX_M, Math.max(Math.ceil(gee * 1.6), check));
  const [curve] = zeroCurves(setup, [gee], maxM);
  const { bands, peak } = hitBands(curve.cm, riseCm);
  const band = bands.find(([from, to]) => from <= gee && gee <= to) || null;
  const [row] = computeShots({ ...setup, zeroRange: gee }, { ranges: [check], weather: setup.zeroWeather }).rows || [];
  const clicks = row && row.upClicks !== null ? -row.upClicks : null;
  return {
    gee,
    riseCm,
    peakCm: peak,
    peakAtM: curve.cm.indexOf(peak),
    band,
    checkM: check,
    checkCm: curve.cm[check] ?? null,
    checkClicks: clicks === 0 ? 0 : clicks
  };
}

/**
 * GEE einer Kombination mit Häkchen „Auf GEE eingeschossen“ (mit Abgleich, wie der Rechner): null ohne Häkchen,
 * sonst { ok: false, missing } oder { ok: true, ...geeInfo, stale (eingetragener Fleck ≠ GEE), makerM (Hersteller) }.
 * buildSetup aus core/ballistics/shots.js – als Parameter, damit dieses Modul ohne Stammdaten testbar bleibt.
 */
export function comboGee(combo, refs, buildSetup, riseCm = GEE_RISE_CM) {
  if (!combo || !combo.zeroGee) return null;
  const built = buildSetup({ ...combo, zeroDistanceM: combo.zeroDistanceM ?? 100 }, refs);
  if (!built.ok) return { ok: false, missing: built.missing };
  const info = geeInfo(built.setup, { riseCm, checkM: combo.geeCheckM });
  if (!info) return { ok: false, missing: [] };
  const ammo = (refs.ammo || []).find(a => a.id === combo.ammoId);
  const makerM = ammo && ammo.ballistics && ammo.ballistics.geeM ? ammo.ballistics.geeM : null;
  return { ok: true, ...info, stale: combo.zeroDistanceM !== info.gee, makerM };
}

/** Hinweis zur Herstellerangabe (G3 A): weicht sie mindestens 10 m ab? */
export const geeMakerOff = (geeM, makerM) => makerM !== null && makerM !== undefined && Math.abs(geeM - makerM) >= GEE_MAKER_HINT_M;

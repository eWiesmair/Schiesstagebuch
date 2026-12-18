// Abgleich der Flugbahn an eigenen Messpunkten (Truing). Angepasst wird genau EIN Wert: die wirksame V0 –
// oder, wenn die V0 der Kombination gemessen ist, ein Faktor auf den BC. Auf Stand-Entfernungen (KK bis 200 m,
// AR bis 500 m) wirken V0 und BC fast gleich; zwei Werte zugleich lassen sich aus den Treffern nicht trennen.
import { computeShots, setupWith } from './shots.js';

export { applyTruing, setupWith, truingKind } from './shots.js';

// Ab so viel Abweichung vom Ausgangswert warnen (eher Visierhöhe, Fleck oder Klickwert falsch)
export const TRUING_WARN_V0 = 0.10;
export const TRUING_WARN_BC = 0.20;
// Suchbereich: V0 ± 40 %, BC-Faktor wie im gespeicherten Datensatz (0,3 … 3)
const V0_SPAN = 0.4;
const BC_MIN = 0.3;
const BC_MAX = 3;
const SCAN_STEPS = 16;
const GOLDEN = (Math.sqrt(5) - 1) / 2;

// Nötige Höhe (mrad) nach der Rechnung für einen Messpunkt; null, wenn nicht erreichbar
export function predictUpMrad(setup, point) {
  const result = computeShots(setup, {
    ranges: [point.distanceM],
    weather: { tempC: point.tempC, pressureHpa: point.pressureHpa, humidity: point.humidity },
    lookAngleDeg: point.lookAngleDeg || 0
  });
  return result.ok && result.rows[0] ? result.rows[0].upMrad : null;
}

// Messpunkte, die in den Abgleich eingehen: Haken gesetzt, nicht auf der Fleck-Entfernung
export function usablePoints(points, zeroRange) {
  return (points || []).filter(p => p.use !== false && p.distanceM !== zeroRange);
}

function sse(setup, kind, value, points) {
  const trial = setupWith(setup, kind, value);
  let sum = 0;
  for (const p of points) {
    const up = predictUpMrad(trial, p);
    if (up === null) return Infinity;
    sum += (up - p.upMrad) ** 2;
  }
  return sum;
}

// Kleinste Summe der Abweichungsquadrate: grob abtasten, dann goldener Schnitt um das beste Stück
function minimize(f, lo, hi, tol, logScale) {
  const at = (i) => (logScale ? lo * (hi / lo) ** (i / SCAN_STEPS) : lo + ((hi - lo) * i) / SCAN_STEPS);
  let best = 0;
  let bestVal = Infinity;
  const vals = [];
  for (let i = 0; i <= SCAN_STEPS; i += 1) {
    vals.push(f(at(i)));
    if (vals[i] < bestVal) { bestVal = vals[i]; best = i; }
  }
  if (!Number.isFinite(bestVal)) return null;
  let a = at(Math.max(0, best - 1));
  let b = at(Math.min(SCAN_STEPS, best + 1));
  let c = b - GOLDEN * (b - a);
  let d = a + GOLDEN * (b - a);
  let fc = f(c);
  let fd = f(d);
  while (b - a > tol) {
    if (fc < fd) { b = d; d = c; fd = fc; c = b - GOLDEN * (b - a); fc = f(c); }
    else { a = c; c = d; fc = fd; d = a + GOLDEN * (b - a); fd = f(d); }
  }
  const x = (a + b) / 2;
  return { x, atLimit: best === 0 || best === SCAN_STEPS };
}

const round = (n, digits) => Number(n.toFixed(digits));

/**
 * Abgleich vorschlagen. baseSetup = Rechen-Grundlage OHNE Abgleich, currentSetup = wie der Rechner gerade rechnet
 * (mit gespeichertem Abgleich; für „bisher“). Liefert { ok, reason } oder
 * { ok, kind, value, baseValue, deviation, warn, atLimit, used, residuals: [{ id, used, before, after }], maxRest }.
 * before/after = Rechnung minus nötige Höhe in mrad (+ = Rechnung höher als nötig).
 */
export function fitTruing(baseSetup, points, kind, currentSetup = baseSetup) {
  const used = usablePoints(points, baseSetup.zeroRange);
  if (!used.length) return { ok: false, reason: 'none' };
  const baseValue = kind === 'bc' ? 1 : baseSetup.v0Ref;
  const found = kind === 'bc'
    ? minimize(x => sse(baseSetup, kind, x, used), BC_MIN, BC_MAX, 0.0005, true)
    : minimize(x => sse(baseSetup, kind, x, used), Math.max(30, baseValue * (1 - V0_SPAN)), baseValue * (1 + V0_SPAN), 0.05, false);
  if (!found) return { ok: false, reason: 'unreachable' };
  const value = kind === 'bc' ? round(found.x, 4) : round(found.x, 1);
  const deviation = value / baseValue - 1;
  const trued = setupWith(baseSetup, kind, value);
  const usedIds = new Set(used.map(p => p.id));
  const residuals = (points || []).map(p => {
    const before = predictUpMrad(currentSetup, p);
    const after = predictUpMrad(trued, p);
    return {
      id: p.id,
      used: usedIds.has(p.id),
      before: before === null ? null : before - p.upMrad,
      after: after === null ? null : after - p.upMrad
    };
  });
  const maxRest = Math.max(0, ...residuals.filter(r => r.used && r.after !== null).map(r => Math.abs(r.after)));
  const warn = found.atLimit || Math.abs(deviation) > (kind === 'bc' ? TRUING_WARN_BC : TRUING_WARN_V0);
  return { ok: true, kind, value, baseValue, deviation, warn, atLimit: found.atLimit, used: used.length, residuals, maxRest };
}

// Neuen Abgleich als Datensatz (der bisherige wird für „Rückgängig“ gemerkt)
export function truingRecord(fit, previous, isoDay) {
  // nur eine Stufe zurück: der gemerkte Abgleich trägt selbst kein prev
  const prev = previous ? Object.fromEntries(Object.entries(previous).filter(([key]) => key !== 'prev')) : null;
  return { kind: fit.kind, v0: fit.kind === 'v0' ? fit.value : null, bcFactor: fit.kind === 'bc' ? fit.value : null, at: isoDay, points: fit.used, prev };
}

// Gleicher Abgleich schon gespeichert?
export function sameTruing(a, b) {
  return !!a && !!b && a.kind === b.kind && a.v0 === b.v0 && a.bcFactor === b.bcFactor && a.points === b.points;
}

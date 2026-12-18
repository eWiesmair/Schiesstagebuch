// Messpunkt aus einem Tagebuch-Eintrag (Phase 3, Entscheidung 1A): Distanz und Trefferbild des Eintrags liefern
// Entfernung und Lage der Gruppe, dazu die bei diesem Training gedrehten Klicks → nötige Höhe an der Kombination.
import { dopeNeededMrad, sanitizeDope, sanitizeDopePoint } from '../combos.js';
import { computeGroupStats, getPlotFace, MIN_CORRECTION_SHOTS, normalizeShotPlots, parseDistance } from '../shotPlot.js';

/**
 * Gruppe des Eintrags für einen Messpunkt: { distanceM (ganze m), offsetCm (+ = Gruppe hoch), count } oder
 * { reason }: 'distance' (keine lesbare Distanz), 'shots' (weniger als MIN_CORRECTION_SHOTS Treffer mit Lage).
 */
export function entryGroup(state) {
  const dist = parseDistance(state && state.distance);
  if (!dist) return { reason: 'distance' };
  const face = getPlotFace(state);
  const plots = face ? normalizeShotPlots(state.shotPlots, state.rounds) : [];
  const g = computeGroupStats(plots);
  if (!g || g.count < MIN_CORRECTION_SHOTS) return { reason: 'shots' };
  return { distanceM: Math.round(dist.meters), offsetCm: Math.round(g.meanY) / 10, count: g.count };
}

// Kombinationen für den Eintrag: passende Waffe vor passendem Kaliber vor passender Munition, sonst Reihenfolge
export function rankCombosForEntry(combos, state) {
  const s = state || {};
  const score = (c) => (s.weaponId && c.weaponId === s.weaponId ? 4 : 0)
    + (s.weaponCaliber && c.caliber === s.weaponCaliber ? 2 : 0)
    + (s.ammoId && c.ammoId === s.ammoId ? 1 : 0);
  return (combos || []).map((c, i) => ({ c, i, s: score(c) })).sort((a, b) => b.s - a.s || a.i - b.i).map(x => x.c);
}

// Schon übernommener Punkt dieses Eintrags an der Kombination (oder null)
export function entryPointOf(combo, sessionId) {
  return (combo && sessionId && (combo.dope || []).find(p => p.sessionId === sessionId)) || null;
}

/**
 * Messpunkt aus dem Eintrag: clicks gedreht (bzw. Winkel, wenn clickMrad = 1 Einheit in mrad), Wetter = Fleck-Wetter
 * der Kombination (der Eintrag kennt kein Wetter). Liefert den bereinigten Punkt oder null.
 */
export function entryDopePoint({ state, sessionId, combo, group, clicks, clickMrad, isClicks = true }) {
  const upMrad = dopeNeededMrad({ clicks, clickMrad, offsetCm: group.offsetCm, distanceM: group.distanceM });
  if (upMrad === null || !state || !combo) return null;
  return sanitizeDopePoint({
    date: state.date,
    distanceM: group.distanceM,
    upMrad,
    clicks: isClicks ? Math.round(clicks) : null,
    offsetCm: group.offsetCm,
    tempC: combo.zeroTempC,
    pressureHpa: combo.zeroPressureHpa,
    humidity: null,
    lookAngleDeg: 0,
    sessionId
  });
}

/**
 * Herkunft eines Messpunkts für die Liste: '' (Rechner), „aus dem Tagebuch“ oder – wenn der Eintrag gelöscht ist –
 * „aus gelöschtem Eintrag“. Der Punkt bleibt und zählt weiter (die Messung war echt); kommt der Eintrag aus dem
 * Papierkorb zurück (gleiche id), passt die Anzeige von selbst wieder. hasEntry(id) → Eintrag vorhanden?
 */
export function dopeSourceLabel(point, hasEntry) {
  if (!point || !point.sessionId) return '';
  return hasEntry(point.sessionId) ? 'aus dem Tagebuch' : 'aus gelöschtem Eintrag';
}

// Punkt an die Kombination hängen; ein früher übernommener Punkt desselben Eintrags wird ersetzt
export function putEntryPoint(combo, point) {
  if (!combo || !point) return combo;
  const rest = (combo.dope || []).filter(p => p.sessionId !== point.sessionId);
  return { ...combo, dope: sanitizeDope([...rest, point]) };
}

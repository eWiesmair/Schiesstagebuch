// Ballistik-Ansicht: gemerkte Eingaben des Rechners (Meta „ballisticsCalc“, nur dieses Gerät) und was daraus
// für die gewählte Kombination folgt (Optik, Raster, Entfernung, Ausgabe, Vergrößerung, Wetter, Rechnung).
// Grundlage der Teilmodule: Sie importieren nie view.js; neu gezeichnet wird über den Router (refreshView).
import { STANDARD_WEATHER } from '../../core/ballistics/atmosphere.js';
import {
  availableModes, cleanHoldLimit, defaultGrid, defaultMode, magRange, opticReticle, sanitizeCalcState, sanitizeGrid, sessionStartState
} from '../../core/ballistics/hold.js';
import { drawableReticle, markScale } from '../../core/ballistics/reticleDraw.js';
import { azimuthText, latitudeText } from '../../core/ballistics/direction.js';
import { buildSetup, computeShots } from '../../core/ballistics/shots.js';
import { weatherClock } from '../../core/ballistics/weather.js';
import { comboLabel } from '../../core/combos.js';
import { dbGetMeta } from '../../core/db.js';
import { formatFixed } from '../../core/format.js';
import { store } from '../../store.js';
import { comboRefs, resolvedOptic } from '../comboStore.js';
import { persist } from '../persist.js';
import { refreshView } from '../router.js';

export let state = sanitizeCalcState(null);
let loaded = false;
let saveTimer = null;

// Gemerkte Eingaben beim Start laden (gerätebezogen); Wind und Winkel beginnen bei 0
export async function loadBallisticsCalc() {
  state = sessionStartState(sanitizeCalcState(await dbGetMeta('ballisticsCalc', null)));
  loaded = true;
}

export function saveSoon() {
  if (!loaded) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => persist('ballisticsCalc', state), 400);
}

export function combos() {
  const r = comboRefs();
  return [...store.customCombos]
    .map(c => ({ c, label: comboLabel(c, r) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'de'));
}

export function currentCombo() {
  const list = store.customCombos;
  return list.find(c => c.id === state.comboId) || combos()[0]?.c || null;
}

export const opticOf = (combo) => resolvedOptic(store.customOptics.find(o => o.id === combo.opticId) || null);
export const gridOf = (combo) => (state.grids[combo.id] ? sanitizeGrid(state.grids[combo.id], combo.zeroDistanceM) : defaultGrid(combo.zeroDistanceM));
export const distanceOf = (combo) => state.distanceM ?? (combo.zeroDistanceM !== null && combo.zeroDistanceM <= 75 ? 100 : 300);

export function modeOf(combo, optic) {
  const wanted = state.modes[combo.id] || defaultMode(optic);
  return availableModes(optic).includes(wanted) ? wanted : 'turret';
}

export function magOf(combo, optic) {
  const range = magRange(optic);
  const m = state.mags[combo.id];
  return m !== undefined ? Math.min(range.max, Math.max(range.min, m)) : range.start;
}

// Kombiniert: gemerkte Grenze „Absehen bis“ (Strich im Glas); fehlt = Startwert 6 mrad (Nutzer 2026-12-29, 4A)
export const holdLimitOf = (combo, optic) => cleanHoldLimit(optic, state.holdLimits[combo.id] ?? null);
// SFP mit Kalibrier-Vergrößerung: Vergrößerung wirkt auf den Haltepunkt
export const sfpOf = (optic) => {
  const ret = optic ? opticReticle(optic) : null;
  return Boolean(ret && ret.focalPlane === 'sfp' && ret.calibrationMag !== null);
};
// Beschriftung der Haltewerte folgt dem Zahlen-Schalter (echte Zahlen an den Strichen gibt es nur im VPA-2)
export const scaleOf = (optic, o) => {
  const d = drawableReticle(optic);
  return markScale({ sfp: sfpOf(optic), labels: d && d.kind === 'vpa2' ? state.retLabels : 'print', factor: o.factor, unit: opticReticle(optic).unit });
};

// Wetter: eigene Eingabe bzw. per Knopf geholt, sonst Fleck-Wetter der Kombination, sonst Standard (Feuchte 0 %)
export function weatherOf(combo) {
  const zeroT = combo.zeroTempC ?? STANDARD_WEATHER.tempC;
  const zeroP = combo.zeroPressureHpa ?? STANDARD_WEATHER.pressureHpa;
  return {
    tempC: state.tempC ?? zeroT,
    pressureHpa: state.pressureHpa ?? zeroP,
    humidity: state.humidity ?? STANDARD_WEATHER.humidity,
    humiditySet: state.humidity !== null, // sonst Standard-Feuchte: nicht anzeigen und nicht am Messpunkt speichern
    fromZero: state.tempC === null && state.pressureHpa === null && state.humidity === null
  };
}

export const weatherLine = (w) => `${formatFixed(w.tempC, 0)} °C · ${formatFixed(w.pressureHpa, 0)} hPa${w.humiditySet ? ` · ${formatFixed(w.humidity, 0)} %` : ''}`;
// … mit Herkunft: „(Fleck)“ bzw. „(online 14:30)“
// Herkunft allein, neben „Wetter“ im Rechner: „Fleck“, „online 14:30“ bzw. leer (eigene Eingabe)
export const weatherSource = (w) => (w.fromZero ? 'Fleck' : state.weatherAt ? `online ${weatherClock(state.weatherAt)}` : '');
export const weatherText = (w) => `${weatherLine(w)}${weatherSource(w) ? ` (${weatherSource(w)})` : ''}`;

// Schussrichtung und Breitengrad (Erddrehung): „Richtung O 92° · 48° N“; leer = ohne
export const directionLine = () => [
  state.azimuthDeg !== null ? `Richtung ${azimuthText(state.azimuthDeg)}` : '',
  latitudeText(state.latitudeDeg)
].filter(Boolean).join(' · ');

// Erddrehung für computeShots: nur mit Breitengrad (Schussrichtung darf fehlen)
export const coriolisOf = () => (state.latitudeDeg !== null ? { latitudeDeg: state.latitudeDeg, azimuthDeg: state.azimuthDeg } : null);

// Bedingungen des Rechners für computeShots: Wetter, Winkel und Erddrehung, dazu der Wind (null = ohne Wind)
export function shotConditions(combo, ranges, wind = null) {
  const { tempC, pressureHpa, humidity } = weatherOf(combo);
  return { ranges, weather: { tempC, pressureHpa, humidity }, wind, lookAngleDeg: state.lookAngleDeg, coriolis: coriolisOf() };
}
export const calcWind = () => ({ speed: state.windSpeed, clock: state.windClock });

// Rechnung für die Entfernungen mit Wetter, Wind und Winkel des Rechners
export function compute(combo, ranges) {
  const { ok, missing, hints, setup, baseSetup, truing } = buildSetup(combo, comboRefs());
  if (!ok) return { ok: false, missing, hints };
  const result = computeShots(setup, shotConditions(combo, ranges, calcWind()));
  return { ok: result.ok, error: result.error, hints, setup, baseSetup, truing, result };
}

// Eingabe ändern: merken und neu zeichnen
export function update(change) {
  change();
  saveSoon();
  refreshView('ballistics');
}

// Ballistik-Ansicht: gemerkte Eingaben des Rechners (Meta „ballisticsCalc“, nur dieses Gerät) und was daraus
// für die gewählte Kombination folgt (Optik, Raster, Entfernung, Ausgabe, Vergrößerung, Wetter).
import { STANDARD_WEATHER } from '../../core/ballistics/atmosphere.js';
import {
  availableModes, defaultGrid, defaultMode, magRange, opticReticle, sanitizeCalcState, sanitizeGrid
} from '../../core/ballistics/hold.js';
import { drawableReticle, markScale } from '../../core/ballistics/reticleDraw.js';
import { comboLabel } from '../../core/combos.js';
import { dbGetMeta, dbSetMeta } from '../../core/db.js';
import { store } from '../../store.js';

// Zahl mit Komma; gerundete Null ohne Minus („0,0“ statt „−0,0“)
export const de = (n, digits = 1) => {
  const s = n.toFixed(digits);
  return (Number(s) === 0 ? s.replace('-', '') : s).replace('.', ',').replace(/^-/, '−');
};
export const refs = () => ({ weapons: store.customWeapons, optics: store.customOptics, ammo: store.customAmmo });
export const unitShort = (unit) => (unit === 'moa' ? 'MOA' : 'mrad');

export let state = sanitizeCalcState(null);
let loaded = false;
let saveTimer = null;
export const magText = (m) => `${de(m, m % 1 ? 1 : 0)}×`;

// Gemerkte Eingaben beim Start laden (gerätebezogen)
export async function loadBallisticsCalc() {
  state = sanitizeCalcState(await dbGetMeta('ballisticsCalc', null));
  loaded = true;
}

export function saveSoon() {
  if (!loaded) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { dbSetMeta('ballisticsCalc', state).catch(() => {}); }, 400);
}

export function combos() {
  const r = refs();
  return [...store.customCombos]
    .map(c => ({ c, label: comboLabel(c, r) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'de'));
}

export function currentCombo() {
  const list = store.customCombos;
  return list.find(c => c.id === state.comboId) || combos()[0]?.c || null;
}

export const opticOf = (combo) => store.customOptics.find(o => o.id === combo.opticId) || null;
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

// Kombiniert: gemerkte Turm-Klicks; fehlt = alles am Turm (Startwert, Entscheidung 1A)
export const clicksOf = (combo) => (state.clicks[combo.id] !== undefined ? state.clicks[combo.id] : null);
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
    fromZero: state.tempC === null && state.pressureHpa === null && state.humidity === null
  };
}

export const weatherLine = (w) => `${de(w.tempC, 0)} °C · ${de(w.pressureHpa, 0)} hPa${state.humidity !== null ? ` · ${de(w.humidity, 0)} %` : ''}`;

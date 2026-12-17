// Luft: Dichte aus Temperatur, Luftdruck (am Ort) und Luftfeuchte; Schallgeschwindigkeit aus der Temperatur.

// Standardwetter (ICAO, Meereshöhe, trockene Luft)
export const STANDARD_WEATHER = Object.freeze({ tempC: 15, pressureHpa: 1013.25, humidity: 0 });

const R_DRY = 287.058; // J/(kg·K)
const R_VAPOR = 461.495; // J/(kg·K)
const KAPPA = 1.4;

const kelvin = (tempC) => tempC + 273.15;

// Sättigungsdampfdruck über Wasser in hPa (Magnus-Formel)
function saturationPressureHpa(tempC) {
  return 6.1078 * 10 ** ((7.5 * tempC) / (tempC + 237.3));
}

// Wetter vervollständigen: fehlende Angaben → Standardwerte
export function normalizeWeather(w = {}) {
  const num = (v, fallback) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  return {
    tempC: num(w.tempC, STANDARD_WEATHER.tempC),
    pressureHpa: num(w.pressureHpa, STANDARD_WEATHER.pressureHpa),
    humidity: Math.min(100, Math.max(0, num(w.humidity, STANDARD_WEATHER.humidity)))
  };
}

// Luftdichte in kg/m³
export function airDensity(weather) {
  const { tempC, pressureHpa, humidity } = normalizeWeather(weather);
  const T = kelvin(tempC);
  const vapor = Math.min(pressureHpa, saturationPressureHpa(tempC) * humidity / 100);
  const dry = pressureHpa - vapor;
  return (dry * 100) / (R_DRY * T) + (vapor * 100) / (R_VAPOR * T);
}

// Schallgeschwindigkeit in m/s
export function speedOfSound(weather) {
  const { tempC } = normalizeWeather(weather);
  return Math.sqrt(KAPPA * R_DRY * kelvin(tempC));
}

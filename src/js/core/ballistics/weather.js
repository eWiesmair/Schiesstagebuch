// Wetter per Knopf (Ballistik, Phase 2): aktuelles Wetter am Standort vom freien Wetterdienst Open-Meteo.
// Nur auf Knopfdruck; der Standort wird auf 2 Nachkommastellen (~1 km) gerundet gesendet und nicht gespeichert.
// Luftdruck = surface_pressure (am Ort, nicht auf Meereshöhe umgerechnet) – so wie der Rechner ihn braucht.

export const WEATHER_HOST = 'api.open-meteo.com';
const WEATHER_TIMEOUT_MS = 10000;
const CURRENT_FIELDS = ['temperature_2m', 'relative_humidity_2m', 'surface_pressure', 'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m'];

const finite = (n) => typeof n === 'number' && Number.isFinite(n);
const inRange = (v, min, max) => (finite(v) && v >= min && v <= max ? v : null);

// Auf ~1 km runden (2 Nachkommastellen); ungültig → null
export function roundCoord(value, max) {
  if (!finite(value) || Math.abs(value) > max) return null;
  return Math.round(value * 100) / 100;
}

export function weatherUrl(lat, lon) {
  const la = roundCoord(lat, 90);
  const lo = roundCoord(lon, 180);
  if (la === null || lo === null) return null;
  const q = new URLSearchParams({
    latitude: la.toFixed(2),
    longitude: lo.toFixed(2),
    current: CURRENT_FIELDS.join(','),
    wind_speed_unit: 'ms',
    timezone: 'auto'
  });
  return `https://${WEATHER_HOST}/v1/forecast?${q.toString()}`;
}

/**
 * Antwort von Open-Meteo prüfen: { tempC, pressureHpa, humidity, windSpeed, windGust, windFromDeg, time } oder null.
 * Werte außerhalb plausibler Grenzen werden null; ohne Temperatur und Luftdruck gilt die Antwort als unbrauchbar.
 */
export function parseWeather(json) {
  const c = json && typeof json === 'object' ? json.current : null;
  if (!c || typeof c !== 'object') return null;
  const out = {
    tempC: inRange(c.temperature_2m, -60, 60),
    pressureHpa: inRange(c.surface_pressure, 500, 1100),
    humidity: inRange(c.relative_humidity_2m, 0, 100),
    windSpeed: inRange(c.wind_speed_10m, 0, 80),
    windGust: inRange(c.wind_gusts_10m, 0, 120),
    windFromDeg: inRange(c.wind_direction_10m, 0, 360),
    time: typeof c.time === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(c.time) ? c.time.slice(0, 16) : null
  };
  if (out.tempC === null || out.pressureHpa === null) return null;
  return out;
}

const COMPASS = ['N', 'NNO', 'NO', 'ONO', 'O', 'OSO', 'SO', 'SSO', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
// Himmelsrichtung, aus der der Wind kommt: 250 → „WSW“
export function compassText(deg) {
  if (!finite(deg)) return '';
  return COMPASS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

// Uhrzeit „HH:MM“ aus der Ortszeit-Angabe der Antwort
export function weatherClock(time) {
  return typeof time === 'string' && time.length >= 16 ? time.slice(11, 16) : '';
}

/**
 * Wetter holen. fetchImpl ist austauschbar (Tests). Fehler als { error: 'offline' | 'timeout' | 'http' | 'data' }.
 */
export async function fetchWeather(lat, lon, { fetchImpl = globalThis.fetch, timeoutMs = WEATHER_TIMEOUT_MS } = {}) {
  const url = weatherUrl(lat, lon);
  if (!url) return { error: 'data' };
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
    if (!res || !res.ok) return { error: 'http' };
    const data = parseWeather(await res.json());
    return data ? { weather: data } : { error: 'data' };
  } catch (e) {
    return { error: e && e.name === 'AbortError' ? 'timeout' : 'offline' };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export const WEATHER_ERRORS = {
  denied: 'Standort nicht freigegeben. Erlaube die Standort-Freigabe im Browser oder trage das Wetter manuell ein.',
  position: 'Standort nicht ermittelbar. Bitte trage das Wetter manuell ein.',
  offline: 'Wetterdienst nicht erreichbar. Bitte prüfe die Internetverbindung. Die Felder bleiben unverändert.',
  timeout: 'Der Wetterdienst antwortet nicht. Bitte versuche es später erneut.',
  http: 'Der Wetterdienst meldet einen Fehler. Bitte versuche es später erneut.',
  data: 'Die Antwort des Wetterdienstes ist ungültig. Bitte trage das Wetter manuell ein.',
  unsupported: 'Dieser Browser unterstützt keine Standortbestimmung. Bitte trage das Wetter manuell ein.'
};

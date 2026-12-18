import { describe, expect, it, vi } from 'vitest';
import {
  compassText, fetchWeather, parseWeather, roundCoord, WEATHER_ERRORS, WEATHER_HOST, weatherClock, weatherUrl
} from '../src/js/core/ballistics/weather.js';

// Erfundene Antwort im Format von Open-Meteo („current“)
const SAMPLE = {
  latitude: 47.5, longitude: 13.25, elevation: 612,
  current: {
    time: '2026-05-01T14:30', temperature_2m: 6.1, relative_humidity_2m: 82, surface_pressure: 968.4,
    wind_speed_10m: 4.2, wind_direction_10m: 250, wind_gusts_10m: 7.8
  }
};

describe('Anfrage', () => {
  it('Standort auf ~1 km gerundet (2 Nachkommastellen), nur gültige Werte', () => {
    expect(roundCoord(47.512345, 90)).toBe(47.51);
    expect(roundCoord(-13.2468, 180)).toBe(-13.25);
    expect(roundCoord(91, 90)).toBeNull();
    expect(roundCoord(Number.NaN, 90)).toBeNull();
  });

  it('URL an Open-Meteo mit gerundetem Standort, Wind in m/s, Ortszeit', () => {
    const url = new URL(weatherUrl(47.512345, 13.246789));
    expect(url.host).toBe(WEATHER_HOST);
    expect(url.protocol).toBe('https:');
    expect(url.searchParams.get('latitude')).toBe('47.51');
    expect(url.searchParams.get('longitude')).toBe('13.25');
    expect(url.searchParams.get('wind_speed_unit')).toBe('ms');
    expect(url.searchParams.get('timezone')).toBe('auto');
    expect(url.searchParams.get('current').split(',')).toEqual(expect.arrayContaining(['temperature_2m', 'surface_pressure', 'relative_humidity_2m', 'wind_speed_10m']));
    // keine weiteren Angaben in der Anfrage
    expect([...url.searchParams.keys()].sort()).toEqual(['current', 'latitude', 'longitude', 'timezone', 'wind_speed_unit']);
    expect(weatherUrl(200, 0)).toBeNull();
  });
});

describe('Antwort', () => {
  it('liest Temperatur, Luftdruck am Ort, Feuchte, Wind, Zeit', () => {
    expect(parseWeather(SAMPLE)).toEqual({
      tempC: 6.1, pressureHpa: 968.4, humidity: 82, windSpeed: 4.2, windGust: 7.8, windFromDeg: 250, time: '2026-05-01T14:30'
    });
  });

  it('unplausible Werte → null; ohne Temperatur oder Luftdruck unbrauchbar', () => {
    const odd = parseWeather({ current: { ...SAMPLE.current, relative_humidity_2m: 140, wind_speed_10m: -1, time: 'gestern' } });
    expect(odd).toMatchObject({ humidity: null, windSpeed: null, time: null, tempC: 6.1 });
    expect(parseWeather({ current: { ...SAMPLE.current, surface_pressure: null } })).toBeNull();
    expect(parseWeather({ current: { ...SAMPLE.current, temperature_2m: '6' } })).toBeNull();
    expect(parseWeather({})).toBeNull();
    expect(parseWeather(null)).toBeNull();
  });

  it('Himmelsrichtung und Uhrzeit', () => {
    expect(compassText(250)).toBe('WSW');
    expect(compassText(0)).toBe('N');
    expect(compassText(359)).toBe('N');
    expect(compassText(90)).toBe('O');
    expect(compassText(null)).toBe('');
    expect(weatherClock('2026-05-01T14:30')).toBe('14:30');
    expect(weatherClock(null)).toBe('');
  });
});

describe('Abfrage', () => {
  const okFetch = (json) => vi.fn(async () => ({ ok: true, json: async () => json }));

  it('liefert das Wetter und fragt genau einmal mit gerundetem Standort', async () => {
    const f = okFetch(SAMPLE);
    const res = await fetchWeather(47.512345, 13.246789, { fetchImpl: f });
    expect(res.weather).toMatchObject({ tempC: 6.1, pressureHpa: 968.4 });
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0][0]).toContain('latitude=47.51&longitude=13.25');
  });

  it('Fehler: HTTP, kaputte Daten, kein Netz, Zeitlimit, ungültiger Standort', async () => {
    expect(await fetchWeather(47, 13, { fetchImpl: async () => ({ ok: false }) })).toEqual({ error: 'http' });
    expect(await fetchWeather(47, 13, { fetchImpl: okFetch({ current: {} }) })).toEqual({ error: 'data' });
    expect(await fetchWeather(47, 13, { fetchImpl: async () => { throw new TypeError('Failed to fetch'); } })).toEqual({ error: 'offline' });
    const slow = (url, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(Object.assign(new Error('abgebrochen'), { name: 'AbortError' })));
    });
    expect(await fetchWeather(47, 13, { fetchImpl: slow, timeoutMs: 20 })).toEqual({ error: 'timeout' });
    expect(await fetchWeather(999, 13, { fetchImpl: okFetch(SAMPLE) })).toEqual({ error: 'data' });
  });

  it('für jeden Fehler gibt es einen Text', () => {
    ['denied', 'position', 'offline', 'timeout', 'http', 'data', 'unsupported'].forEach(k => expect(WEATHER_ERRORS[k]).toMatch(/\S/));
  });
});

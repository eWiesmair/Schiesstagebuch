// Drallstabilität nach Miller und Drall-Abdrift nach Litz (Näherungsformeln für Langgeschosse).
import { normalizeWeather } from './atmosphere.js';
import { MS_PER_FPS } from '../util.js';

const MM_PER_INCH = 25.4;

/**
 * Stabilitätsfaktor Sg (Miller) oder null, wenn Angaben fehlen.
 * spin: { massGr, diameterMm, lengthMm, twistIn }, v0 in m/s, weather wie atmosphere.js
 */
export function millerStability(spin, v0, weather) {
  if (!spin) return null;
  const { massGr, diameterMm, lengthMm, twistIn } = spin;
  if (![massGr, diameterMm, lengthMm, twistIn, v0].every(n => typeof n === 'number' && n > 0)) return null;
  const d = diameterMm / MM_PER_INCH;
  const t = twistIn / d; // Drall in Kalibern
  const l = lengthMm / MM_PER_INCH / d; // Länge in Kalibern
  const base = (30 * massGr) / (t * t * d ** 3 * l * (1 + l * l));
  const fps = v0 / MS_PER_FPS;
  const w = normalizeWeather(weather);
  const tempF = w.tempC * 9 / 5 + 32;
  const pressureInHg = w.pressureHpa * 0.02953;
  const atmos = ((tempF + 460) / (59 + 460)) * (29.92 / pressureInHg);
  return base * Math.cbrt(fps / 2800) * atmos;
}

// Bewertung wie üblich: unter 1 instabil, bis 1,4 grenzwertig, darüber stabil
export function stabilityRating(sg) {
  if (sg === null || sg === undefined) return '';
  if (sg < 1) return 'instabil';
  if (sg < 1.4) return 'grenzwertig';
  return 'stabil';
}

/**
 * Drall-Abdrift in Metern nach der Flugzeit t (Litz): 1,25 · (Sg + 1,2) · t^1,83 Zoll.
 * Rechtsdrall → nach rechts (positiv), Linksdrall → nach links.
 */
export function spinDrift(sg, timeS, twistDir = 'right') {
  if (sg === null || sg === undefined || !(timeS > 0)) return 0;
  const inches = 1.25 * (sg + 1.2) * timeS ** 1.83;
  return (twistDir === 'left' ? -1 : 1) * inches * MM_PER_INCH / 1000;
}

// Schussrichtung und Breitengrad für die Erddrehung (Coriolis, Phase 4): Texte, Schnellwahl, Windrichtung als
// Uhrzeit und die Umrechnung der Kompasswerte des Handys (reine Funktionen, ohne Sensor-Zugriff).
import { formatFixed } from '../format.js';
import { compassText } from './weather.js';

const finite = (n) => typeof n === 'number' && Number.isFinite(n);
const wrap360 = (deg) => ((deg % 360) + 360) % 360;

// Schnellwahl der Schussrichtung (Entscheidung E2 A): acht Himmelsrichtungen
export const AZIMUTH_CHIPS = [['N', 0], ['NO', 45], ['O', 90], ['SO', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];

/** Schussrichtung: „O 92°“; null → „“. */
export const azimuthText = (deg) => (finite(deg) ? `${compassText(deg)} ${formatFixed(deg, 0)}°` : '');

/** Breitengrad: „48° N“, „33° S“; null → „“. */
export const latitudeText = (lat) => (finite(lat) ? `${formatFixed(Math.abs(lat), 0)}° ${lat < 0 ? 'S' : 'N'}` : '');

/**
 * Windrichtung (woher, Grad) als Uhrzeit des Rechners bei bekannter Schussrichtung (Entscheidung E6 A):
 * Wind aus der Schussrichtung = 12 Uhr (von vorn), von rechts = 3 Uhr. null, wenn eine Angabe fehlt.
 */
export function windClockFrom(windFromDeg, azimuthDeg) {
  if (!finite(windFromDeg) || !finite(azimuthDeg)) return null;
  const h = Math.round(wrap360(windFromDeg - azimuthDeg) / 30) % 12;
  return h === 0 ? 12 : h;
}

/* --------------------------------- Kompass --------------------------------- */
// Handy flach, Oberkante zum Ziel (Entscheidung E7 A): darüber hinaus geneigt → Hinweis „flacher halten“
const FLAT_LIMIT_DEG = 35;

/**
 * Richtung der Bildschirm-Oberkante (Grad, 0 = Nord, im Uhrzeigersinn) aus einem Orientierungs-Ereignis, oder null.
 * e: { alpha, beta, gamma, absolute, webkitCompassHeading } – Safari (iPhone) liefert webkitCompassHeading,
 * Chrome (Android) alpha gegen Nord im Ereignis „deviceorientationabsolute“ (absolute = true). Ein alpha ohne
 * absolute bezieht sich nicht auf Nord und zählt nicht. screenAngle: Drehung des Bildschirms (0/90/180/270).
 */
export function compassHeading(e, screenAngle = 0) {
  if (!e) return null;
  let device = null;
  if (finite(e.webkitCompassHeading) && e.webkitCompassHeading >= 0) device = e.webkitCompassHeading;
  else if (e.absolute === true && finite(e.alpha)) device = 360 - e.alpha; // alpha wächst gegen den Uhrzeigersinn
  if (device === null) return null;
  return wrap360(device + (finite(screenAngle) ? screenAngle : 0));
}

/** Liegt das Handy flach genug für den Kompass? Ohne Neigungswerte: ja. */
export function isFlat(e) {
  if (!e || !finite(e.beta) || !finite(e.gamma)) return true;
  return Math.abs(e.beta) <= FLAT_LIMIT_DEG && Math.abs(e.gamma) <= FLAT_LIMIT_DEG;
}

/** Mittel mehrerer Richtungen über Einheitsvektoren (359° und 1° → 0°); null ohne Werte. */
export function averageHeading(list) {
  const vals = (list || []).filter(finite);
  if (!vals.length) return null;
  const rad = (d) => (d * Math.PI) / 180;
  const x = vals.reduce((sum, d) => sum + Math.cos(rad(d)), 0);
  const y = vals.reduce((sum, d) => sum + Math.sin(rad(d)), 0);
  if (Math.hypot(x, y) < 1e-9) return vals[vals.length - 1];
  return wrap360((Math.atan2(y, x) * 180) / Math.PI);
}

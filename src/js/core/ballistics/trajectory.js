// Flugbahn als Punktmasse: Luftwiderstand über Normtabelle (G1/G7) und ballistischen Koeffizienten,
// Schwerkraft, Wind, Schusswinkel, auf Wunsch Erddrehung (Coriolis); Integration nach Runge-Kutta (4. Ordnung)
// in festen Zeitschritten.
//
// Koordinaten: Ursprung Laufmündung, x waagrecht in Schussrichtung, y nach oben, z nach rechts.
// Die Visierlinie beginnt in Visierhöhe über der Seelenachse und ist um den Schusswinkel geneigt.
import { airDensity, speedOfSound } from './atmosphere.js';
import { dragCoefficient, dragTableFor } from './dragTables.js';

export const GRAVITY = 9.80665;
// Winkelgeschwindigkeit der Erde (rad/s, Sterntag)
export const EARTH_OMEGA = 7.2921159e-5;
// BC in lb/in² → kg/m²
const BC_TO_KG_M2 = 0.45359237 / (0.0254 * 0.0254);
const DEFAULT_STEP_S = 0.0005;
const MAX_TIME_S = 30;

const rad = (deg) => (deg * Math.PI) / 180;

/**
 * Wind als Vektor (m/s) aus Geschwindigkeit und Richtung als Uhrzeit (woher er kommt):
 * 12 Uhr = von vorn (Gegenwind), 3 Uhr = von rechts, 6 Uhr = von hinten, 9 Uhr = von links.
 */
export function windVector(wind) {
  const speed = wind && Number.isFinite(wind.speed) ? wind.speed : 0;
  if (!speed) return [0, 0, 0];
  const a = rad(((Number(wind.clock) || 0) % 12) * 30);
  return [-speed * Math.cos(a), 0, -speed * Math.sin(a)];
}

/**
 * Erddrehung im Koordinatensystem der Flugbahn (x Schussrichtung waagrecht, y oben, z rechts), rad/s.
 * coriolis: { latitudeDeg (+ = Nord), azimuthDeg (Schussrichtung, 0 = Nord, 90 = Ost; null = unbekannt) }.
 * Ohne Schussrichtung zählt nur der senkrechte Anteil: Er lenkt seitlich ab, unabhängig von der Richtung
 * (Nordhalbkugel nach rechts). null = ohne Erddrehung.
 */
export function earthRotation(coriolis) {
  if (!coriolis || !Number.isFinite(coriolis.latitudeDeg)) return null;
  const lat = rad(coriolis.latitudeDeg);
  const vertical = EARTH_OMEGA * Math.sin(lat);
  if (!Number.isFinite(coriolis.azimuthDeg)) return [0, vertical, 0];
  const az = rad(coriolis.azimuthDeg);
  const north = EARTH_OMEGA * Math.cos(lat);
  return [north * Math.cos(az), vertical, -north * Math.sin(az)];
}

/**
 * Eine Flugbahn rechnen und an den gewünschten Entfernungen (entlang der Visierlinie, in m) auswerten.
 * opts: { v0, bc, dragModel, elevation (rad, Seelenachse gegen Visierlinie), sightHeight (m), lookAngle (rad),
 *         weather, wind, coriolis (siehe earthRotation, leer = ohne), ranges: number[], step }
 * Liefert je Entfernung { range, time, velocity, mach, up, right } – up/right = Lage des Geschosses zur
 * Visierlinie in m (positiv = oberhalb/rechts); null, wenn die Entfernung nicht erreicht wird.
 */
export function flyTrajectory(opts) {
  const { v0, bc, dragModel, elevation = 0, sightHeight = 0, lookAngle = 0, weather, wind, coriolis = null, ranges = [], step = DEFAULT_STEP_S } = opts;
  const table = dragTableFor(dragModel);
  const rho = airDensity(weather);
  const sound = speedOfSound(weather);
  const k = (rho * Math.PI) / (8 * bc * BC_TO_KG_M2);
  const [wx, wy, wz] = windVector(wind);
  const omega = earthRotation(coriolis);
  const ux = Math.cos(lookAngle);
  const uy = Math.sin(lookAngle);
  // Visierlinie: Richtung u, Startpunkt s0 (senkrecht zur Visierlinie um die Visierhöhe versetzt)
  const s0x = -uy * sightHeight;
  const s0y = ux * sightHeight;
  const along = (x, y) => (x - s0x) * ux + (y - s0y) * uy;
  const across = (x, y) => -(x - s0x) * uy + (y - s0y) * ux;

  const accel = (vx, vy, vz) => {
    const rx = vx - wx;
    const ry = vy - wy;
    const rz = vz - wz;
    const speed = Math.hypot(rx, ry, rz);
    const f = k * dragCoefficient(table, speed / sound) * speed;
    const a = [-f * rx, -f * ry - GRAVITY, -f * rz];
    if (!omega) return a;
    // Coriolis-Beschleunigung −2 Ω × v (Geschwindigkeit über Grund)
    const [ox, oy, oz] = omega;
    return [
      a[0] - 2 * (oy * vz - oz * vy),
      a[1] - 2 * (oz * vx - ox * vz),
      a[2] - 2 * (ox * vy - oy * vx)
    ];
  };

  const launch = lookAngle + elevation;
  let s = [0, 0, 0, v0 * Math.cos(launch), v0 * Math.sin(launch), 0];
  let t = 0;
  const wanted = [...ranges].map((r, i) => [r, i]).sort((a, b) => a[0] - b[0]);
  const out = new Array(ranges.length).fill(null);
  let next = 0;
  let prevAlong = along(s[0], s[1]);

  const deriv = (st) => {
    const a = accel(st[3], st[4], st[5]);
    return [st[3], st[4], st[5], a[0], a[1], a[2]];
  };
  const add = (st, d, h) => st.map((v, i) => v + d[i] * h);

  while (next < wanted.length && t < MAX_TIME_S) {
    const k1 = deriv(s);
    const k2 = deriv(add(s, k1, step / 2));
    const k3 = deriv(add(s, k2, step / 2));
    const k4 = deriv(add(s, k3, step));
    const n = s.map((v, i) => v + (step / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    const nAlong = along(n[0], n[1]);
    while (next < wanted.length && nAlong >= wanted[next][0]) {
      const [range, idx] = wanted[next];
      const f = nAlong > prevAlong ? (range - prevAlong) / (nAlong - prevAlong) : 1;
      const p = s.map((v, i) => v + (n[i] - v) * f);
      const velocity = Math.hypot(p[3], p[4], p[5]);
      out[idx] = {
        range,
        time: t + step * f,
        velocity,
        mach: velocity / sound,
        up: across(p[0], p[1]),
        right: p[2]
      };
      next += 1;
    }
    if (nAlong <= prevAlong && n[4] < 0 && Math.hypot(n[3], n[4]) < 1) break; // fällt nur noch
    s = n;
    prevAlong = nAlong;
    t += step;
  }
  return out;
}

/**
 * Winkel zwischen Seelenachse und Visierlinie, bei dem das Geschoss auf der Fleck-Entfernung die Visierlinie
 * schneidet (waagrecht, ohne Wind). null, wenn die Entfernung nicht erreicht wird.
 */
export function findZeroElevation({ v0, bc, dragModel, sightHeight, zeroRange, weather, step = DEFAULT_STEP_S }) {
  let elevation = sightHeight / zeroRange;
  for (let i = 0; i < 40; i += 1) {
    const [p] = flyTrajectory({ v0, bc, dragModel, elevation, sightHeight, weather, ranges: [zeroRange], step });
    if (!p) return null;
    if (Math.abs(p.up) < 1e-6) return elevation;
    elevation -= Math.atan2(p.up, zeroRange);
  }
  return elevation;
}

// Schallgrenze: erste Entfernung (auf ganze Meter), an der das Geschoss unter Mach 1 fällt; null = nie / schon darunter
export function sonicCrossing(samples) {
  for (let i = 1; i < samples.length; i += 1) {
    const a = samples[i - 1];
    const b = samples[i];
    if (a && b && a.mach >= 1 && b.mach < 1) return b.range;
  }
  return null;
}

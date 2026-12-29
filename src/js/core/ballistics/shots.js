// Rechnung für eine Kombination: Angaben aus Waffe, Optik, Munition und Kombination zusammenführen,
// Fleck rechnen und Korrekturen je Entfernung liefern (Höhe/Seite als Winkel, Klicks, Geschwindigkeit, Energie).
import { resolveCombo } from '../combos.js';
import { getBarrel } from '../weapons.js';
import { MOA_PER_MRAD } from '../shotPlot.js';
import { normalizeWeather, speedOfSound, STANDARD_WEATHER } from './atmosphere.js';
import { aerodynamicJump, millerStability, spinDrift, stabilityRating } from './stability.js';
import { findZeroElevation, flyTrajectory, sonicCrossing, windVector } from './trajectory.js';
import { formatFixed } from '../format.js';
import { MS_PER_FPS } from '../util.js';

const GRAMS_PER_GRAIN = 0.06479891;
// Bezugstemperatur der Packungs-V0 (Standardwetter)
const V0_REFERENCE_TEMP_C = 15;
// Lauf um mehr als so viel kürzer als der Testlauf → Hinweis „V0 messen“
const BARREL_HINT_MM = 25;


function ammoVelocityMs(ammo) {
  const n = Number(ammo && ammo.velocity);
  if (!ammo || !ammo.velocity || !Number.isFinite(n) || n <= 0) return null;
  return ammo.velocityUnit === 'm/s' ? n : n * MS_PER_FPS;
}

/**
 * Rechen-Grundlage einer Kombination. Liefert { ok, missing: string[], hints: string[], setup, baseSetup, truing }.
 * missing = fehlende Pflichtangaben (dann ok = false), hints = Hinweise zur Genauigkeit; setup rechnet mit dem
 * gespeicherten Abgleich (truing = der angewandte, sonst null), baseSetup ohne ihn (Grundlage für einen neuen Abgleich).
 */
export function buildSetup(combo, refs) {
  const { weapon, optic, ammo, caliberOk } = resolveCombo(combo, refs);
  const missing = [];
  const hints = [];
  if (!weapon) missing.push('Waffe');
  if (!optic) missing.push('Optik');
  if (!ammo) missing.push('Munition');
  if (weapon && !caliberOk) missing.push('Kaliber an der Waffe');
  const b = (ammo && ammo.ballistics) || {};
  if (ammo && !(b.bc > 0)) missing.push('BC der Munition');
  const packageV0 = ammoVelocityMs(ammo);
  if (ammo && combo.measuredV0 === null && packageV0 === null) missing.push('V0 (Munition oder gemessen)');
  if (combo.sightHeightMm === null) missing.push('Visierhöhe');
  if (combo.zeroDistanceM === null) missing.push('Fleck-Entfernung');
  if (missing.length) return { ok: false, missing, hints, setup: null };

  const dragModel = b.dragModel || 'g1';
  if (!b.dragModel) hints.push('Widerstandsmodell nicht angegeben, G1 wird verwendet.');
  // Mit Abgleich aus Messpunkten entfallen die Hinweise auf spätere Treffer und auf die geschätzte V0
  const trued = !!combo.truing && combo.truing.kind === truingKind(combo);
  if (dragModel === 'kk' && !trued) hints.push('Das KK-Modell rechnet wie G1 mit dem BC der Packung. Mit deinen Treffern gleichst du es später ab.');
  const barrel = weapon ? getBarrel(weapon, combo.caliber) : null;
  if (combo.measuredV0 === null && !trued && barrel && b.testBarrelMm && barrel.lengthMm < b.testBarrelMm - BARREL_HINT_MM) {
    hints.push(`Lauf (${formatFixed(barrel.lengthMm, 0)} mm) kürzer als der Testlauf (${formatFixed(b.testBarrelMm, 0)} mm): V0 möglichst messen.`);
  }
  const massGr = Number(ammo.bulletWeight) > 0 ? Number(ammo.bulletWeight) : null;
  const spin = barrel && b.bulletLengthMm && b.bulletDiameterMm && massGr
    ? { massGr, lengthMm: b.bulletLengthMm, diameterMm: b.bulletDiameterMm, twistIn: barrel.twistIn, twistDir: barrel.twistDir }
    : null;
  const zeroWeather = normalizeWeather({
    tempC: combo.zeroTempC === null ? undefined : combo.zeroTempC,
    pressureHpa: combo.zeroPressureHpa === null ? undefined : combo.zeroPressureHpa
  });
  const baseSetup = {
    dragModel,
    bc: b.bc,
    massGr,
    // gemessene V0 gilt bei der Fleck-Temperatur, die Packungs-V0 bei 15 °C
    v0Ref: combo.measuredV0 !== null ? combo.measuredV0 : packageV0,
    v0RefTempC: combo.measuredV0 !== null ? zeroWeather.tempC : V0_REFERENCE_TEMP_C,
    tempCoef: b.tempCoef || 0,
    sightHeight: combo.sightHeightMm / 1000,
    zeroRange: combo.zeroDistanceM,
    zeroWeather,
    spin,
    optic: { unit: optic.unit, clickValue: optic.clickValue }
  };
  // Abgleich aus Messpunkten: rechnet mit der wirksamen V0 bzw. dem BC-Faktor; passt er nicht mehr zur
  // Kombination (V0 inzwischen gemessen oder gelöscht), gilt er nicht
  const kind = truingKind(combo);
  const truing = combo.truing || null;
  if (truing && truing.kind !== kind) hints.push('Der Abgleich passt nicht mehr, da sich die gemessene V0 geändert hat. Bitte gleiche neu ab.');
  const setup = applyTruing(baseSetup, truing, kind);
  return { ok: true, missing, hints, setup, baseSetup, truing: setup === baseSetup ? null : truing };
}

/* ------------------------------ Abgleich (Truing) ------------------------------ */
// Welcher Wert wird abgeglichen? Gemessene V0 bleibt, dann ein Faktor auf den BC – sonst die wirksame V0.
export function truingKind(combo) {
  return combo && combo.measuredV0 !== null && combo.measuredV0 !== undefined ? 'bc' : 'v0';
}

// Rechen-Grundlage mit einem Wert: V0 (Bezug wie v0Ref) bzw. BC-Faktor
export function setupWith(setup, kind, value) {
  return kind === 'bc' ? { ...setup, bc: setup.bc * value } : { ...setup, v0Ref: value };
}

// Gespeicherten Abgleich anwenden – nur, wenn er zur Kombination passt (Art gleich)
export function applyTruing(setup, truing, kind) {
  if (!setup || !truing || truing.kind !== kind) return setup;
  const value = kind === 'bc' ? truing.bcFactor : truing.v0;
  return value > 0 ? setupWith(setup, kind, value) : setup;
}

// V0 bei einer Temperatur (Temperatur-Einfluss der Munition)
export function muzzleVelocity(setup, tempC) {
  return Math.max(30, setup.v0Ref + setup.tempCoef * (tempC - setup.v0RefTempC));
}

// Erddrehung nur mit Breitengrad; Schussrichtung darf fehlen (dann nur seitlich)
function coriolisOf(c) {
  if (!c || !Number.isFinite(c.latitudeDeg)) return null;
  return { latitudeDeg: c.latitudeDeg, azimuthDeg: Number.isFinite(c.azimuthDeg) ? c.azimuthDeg : null };
}

/**
 * Korrekturen für eine Rechen-Grundlage. conditions: { ranges, weather, wind: { speed, clock }, lookAngleDeg,
 * coriolis: { latitudeDeg, azimuthDeg } (leer = ohne Erddrehung) }
 * Je Entfernung: { range, upMrad (+ = höher), rightMrad (+ = nach rechts), upClicks, rightClicks, velocity, mach,
 * energyJ, time, dropM, driftM, windM, spinM, jumpM, coriolisUpM, coriolisRightM } bzw. null, wenn das Geschoss
 * die Entfernung nicht erreicht. Lage des Treffers (+ = höher bzw. rechts): driftM = windM + spinM + coriolisRightM,
 * dropM enthält jumpM und coriolisUpM. spinM/jumpM = null ohne Angaben zu Drall bzw. Geschoss, coriolis… = null ohne
 * Breitengrad. Drall-Abdrift und Erddrehung sind auf der Fleck-Entfernung 0 (dort eingeschossen), der Sprung nicht
 * (eingeschossen ohne Wind).
 */
export function computeShots(setup, conditions = {}) {
  const ranges = conditions.ranges || [];
  const weather = normalizeWeather(conditions.weather || STANDARD_WEATHER);
  const zeroV0 = muzzleVelocity(setup, setup.zeroWeather.tempC);
  const v0 = muzzleVelocity(setup, weather.tempC);
  const base = { bc: setup.bc, dragModel: setup.dragModel, sightHeight: setup.sightHeight };
  const elevation = findZeroElevation({ ...base, v0: zeroV0, zeroRange: setup.zeroRange, weather: setup.zeroWeather });
  if (elevation === null) return { ok: false, error: 'Das Geschoss erreicht die Fleck-Entfernung nicht.', rows: [] };

  const lookAngle = ((conditions.lookAngleDeg || 0) * Math.PI) / 180;
  // dazu alle 5 m bis zur größten Entfernung, um den Übergang unter Schall zu finden
  const maxRange = Math.max(0, ...ranges);
  const dense = Array.from({ length: Math.floor(maxRange / 5) }, (_, i) => (i + 1) * 5);
  const coriolis = coriolisOf(conditions.coriolis);
  const flight = { ...base, v0, elevation, lookAngle, weather, wind: conditions.wind };
  const all = flyTrajectory({ ...flight, coriolis, ranges: [...ranges, ...dense] });
  const samples = all.slice(0, ranges.length);
  // ohne Erddrehung zum Vergleich: so viel macht Coriolis aus
  const plain = coriolis ? flyTrajectory({ ...flight, ranges }) : samples;
  // Drall-Abdrift: auf der Fleck-Entfernung eingeschossen (Seite dort 0)
  const sg = setup.spin ? millerStability(setup.spin, v0, weather) : null;
  const zeroSg = setup.spin ? millerStability(setup.spin, zeroV0, setup.zeroWeather) : null;
  const zeroFlight = { ...base, v0: zeroV0, elevation, weather: setup.zeroWeather, ranges: [setup.zeroRange] };
  const [zeroPoint] = setup.spin || coriolis ? flyTrajectory(zeroFlight) : [null];
  const zeroDrift = zeroPoint && setup.spin ? spinDrift(zeroSg, zeroPoint.time, setup.spin.twistDir) : 0;
  // Erddrehung auf der Fleck-Entfernung (als Winkel abgezogen: dort eingeschossen)
  const [zeroTurn] = coriolis ? flyTrajectory({ ...zeroFlight, coriolis }) : [null];
  const zeroCor = zeroTurn && zeroPoint
    ? { up: (zeroTurn.up - zeroPoint.up) / setup.zeroRange, right: (zeroTurn.right - zeroPoint.right) / setup.zeroRange }
    : { up: 0, right: 0 };
  // Aerodynamischer Sprung: Winkel aus dem Seitenwind (+ = weht nach rechts)
  const jumpAngle = sg === null ? null : aerodynamicJump(sg, setup.spin, windVector(conditions.wind)[2]);
  const massKg = setup.massGr ? (setup.massGr * GRAMS_PER_GRAIN) / 1000 : null;
  const factor = setup.optic.unit === 'moa' ? MOA_PER_MRAD : 1;
  const clicks = (mrad) => (setup.optic.clickValue ? Math.round((mrad * factor) / setup.optic.clickValue) : null);

  const rows = samples.map((p, i) => {
    if (!p) return null;
    const q = plain[i] || p;
    const drift = setup.spin ? spinDrift(sg, p.time, setup.spin.twistDir) - (zeroDrift * p.range) / setup.zeroRange : 0;
    const corUp = coriolis ? p.up - q.up - zeroCor.up * p.range : 0;
    const corRight = coriolis ? p.right - q.right - zeroCor.right * p.range : 0;
    const jump = jumpAngle === null ? 0 : jumpAngle * p.range;
    const right = q.right + drift + corRight;
    const up = q.up + corUp + jump;
    const upMrad = (-Math.atan2(up, p.range)) * 1000;
    const rightMrad = (-Math.atan2(right, p.range)) * 1000;
    return {
      range: p.range,
      upMrad,
      rightMrad,
      upClicks: clicks(upMrad),
      rightClicks: clicks(rightMrad),
      velocity: p.velocity,
      mach: p.mach,
      energyJ: massKg ? 0.5 * massKg * p.velocity * p.velocity : null,
      time: p.time,
      dropM: up,
      driftM: right,
      windM: q.right,
      spinM: sg === null ? null : drift,
      jumpM: jumpAngle === null ? null : jump,
      coriolisUpM: coriolis ? corUp : null,
      coriolisRightM: coriolis ? corRight : null
    };
  });
  return {
    ok: true,
    rows,
    v0,
    sg,
    stability: stabilityRating(sg),
    startMach: v0 / speedOfSound(weather),
    sonicAt: sonicCrossing(all.slice(ranges.length)),
    elevationMrad: elevation * 1000,
    coriolis,
    jumpMradPerMs: jumpAngle === null ? null : Math.abs(aerodynamicJump(sg, setup.spin, 1)) * 1000
  };
}

// Hinweise zu einem Rechenergebnis: Drallstabilität und Schallgrenze (vor den Hinweisen aus buildSetup)
export function resultNotes(result, setup) {
  const notes = [];
  if (!result || !result.ok) return notes;
  if (result.sg !== null) notes.push(`Drallstabilität ${result.stability} (Sg ${formatFixed(result.sg, 2)} nach Miller)`);
  if (result.startMach >= 1 && result.sonicAt !== null) notes.push(`unter Schall ab ${result.sonicAt} m – um die Schallgrenze ist die Rechnung ungenauer`);
  else if (result.startMach >= 1 && setup.dragModel === 'kk') notes.push('startet über Schall – um die Schallgrenze ist die Rechnung ungenauer');
  if (result.coriolis && result.coriolis.azimuthDeg === null) notes.push('Erddrehung ohne Schussrichtung: nur seitlich gerechnet');
  // Sprung nach Litz gilt für Langgeschosse über Schall (Entscheidung E5 A: bei KK trotzdem, mit Hinweis)
  const jumped = result.jumpMradPerMs !== null && result.rows.some(r => r && r.jumpM);
  if (jumped && (setup.dragModel === 'kk' || result.startMach < 1)) notes.push('Sprung bei Seitenwind für KK bzw. unter Schall nur genähert – deine Treffer zeigen, wie viel es wirklich ist');
  return notes;
}

// Entfernungen der Kontrolltabelle: kurzer Fleck (bis 75 m) → 25/50/100 m, sonst 100/200/300 m
export function checkRanges(zeroDistanceM) {
  return zeroDistanceM !== null && zeroDistanceM <= 75 ? [25, 50, 100] : [100, 200, 300];
}

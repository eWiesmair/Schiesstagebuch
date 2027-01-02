// Ballistik-Rechner: aus den Korrekturen des Rechenkerns (mrad) die Ausgabe für die Optik machen –
// Klicks am Turm oder Haltepunkt im Absehen (SFP umgerechnet, Fallpunkte), Warnungen zum Verstellweg,
// Raster der Schusstafel und die auf dem Gerät gemerkten Eingaben des Rechners.
import { findReticle } from '../reticles.js';
import { MOA_PER_MRAD } from '../shotPlot.js';
import { formatFixed } from '../format.js';
import { mradToUnit, unitShort } from '../optics.js';

const OUTPUT_MODES = ['turret', 'reticle', 'combined'];
export const OUTPUT_MODE_LABELS = { turret: 'Turm', reticle: 'Absehen', combined: 'Kombiniert' };
// Schusstafel: höchstens so viele Zeilen
export const MAX_TABLE_ROWS = 60;

const finite = (n) => typeof n === 'number' && Number.isFinite(n);

// Absehen mit Maßen: eigenes aus den Stammdaten (optic.reticle, core/ownReticles.js withReticle) oder eingebautes; sonst null
export const knownReticle = (optic) => (optic ? optic.reticle || findReticle(optic.reticleId) : null);

/**
 * Absehen einer Optik: eingebautes, eigenes oder nur der Name. holdMarks: true/false aus den Maßen,
 * null = unbekannt (nur Name, ohne Maße oder kein Absehen) – dann darf der Haltepunkt trotzdem als Zahl gezeigt werden.
 */
export function opticReticle(optic) {
  const r = knownReticle(optic);
  return {
    name: r ? r.name : (optic && optic.reticleName) || '',
    unit: r ? r.unit : (optic && optic.unit) || 'mrad',
    focalPlane: (optic && optic.focalPlane) || 'sfp',
    calibrationMag: (optic && finite(optic.calibrationMag) ? optic.calibrationMag : null) || (r && r.calibrationMag) || null,
    holdMarks: r ? (r.holdMarks === null ? null : r.holdMarks === true) : null,
    // eigenes Absehen, das noch nicht mit der Herstellerzeichnung verglichen ist
    unverified: Boolean(r && r.own && !r.own.verified),
    // nur halten (z. B. Prisma mit VEP-CDR): keine Klicks im Gebrauch
    holdOnly: Boolean(r && r.holdOnly === true),
    // ohne Haltemarken, aber frei halten (4A-I): Turm oder Absehen, Haltewert in echten Winkeln
    freeHold: Boolean(r && r.freeHold === true),
    bdc: r && Array.isArray(r.bdc) ? r.bdc : null
  };
}

// Absehen ohne Haltemarken → nur Turm, frei halten (4A-I) → Turm oder Absehen; „nur halten“ (VEP-CDR) → nur Absehen
export function availableModes(optic) {
  const ret = opticReticle(optic);
  if (ret.holdOnly) return ['reticle'];
  if (ret.freeHold) return ['turret', 'reticle'];
  return ret.holdMarks === false ? ['turret'] : OUTPUT_MODES.slice();
}

// Entscheidung 2A: Türme mit Kappe UND Absehen mit Haltemarken → Absehen, sonst Turm
export function defaultMode(optic) {
  if (opticReticle(optic).holdOnly) return 'reticle';
  return optic && optic.turretCaps === true && opticReticle(optic).holdMarks === true ? 'reticle' : 'turret';
}

// Vergrößerungsbereich für den Regler (nur SFP relevant) und Startwert = Kalibrier-Vergrößerung
export function magRange(optic) {
  const ret = opticReticle(optic);
  const cal = ret.calibrationMag;
  let min = optic && finite(optic.magMin) ? optic.magMin : null;
  let max = optic && finite(optic.magMax) ? optic.magMax : null;
  if (min === null) min = cal !== null ? Math.min(cal, max !== null ? max : cal) : 1;
  if (max === null) max = Math.max(min, cal !== null ? cal : min);
  const start = cal !== null ? Math.min(max, Math.max(min, cal)) : max;
  return { min, max, start };
}

/**
 * Faktor vom wahren Winkel zur Ablesung im Absehen: FFP 1, SFP Vergrößerung / Kalibrier-Vergrößerung
 * (bei kleinerer Vergrößerung deckt ein Strich mehr ab → kleinere Ablesung). exact = false, wenn die
 * Kalibrier-Vergrößerung einer SFP-Optik fehlt (Ablesung gilt dann nur bei dieser Vergrößerung).
 */
export function reticleFactor(optic, mag) {
  const ret = opticReticle(optic);
  // frei halten ohne Marken: der Haltewert ist der echte Winkel, die Vergrößerung ändert nichts daran
  if (ret.focalPlane !== 'sfp' || ret.freeHold) return { factor: 1, exact: true };
  if (ret.calibrationMag === null) return { factor: 1, exact: false };
  if (!finite(mag) || mag <= 0) return { factor: 1, exact: true };
  return { factor: mag / ret.calibrationMag, exact: true };
}

// Nächste Haltemarke zur Ablesung (Absehen-Einheit): { label, name, value, rest } – rest > 0: Ziel um rest unter
// den Punkt. name = wie die Marke im Text heißt („Fallpunkt 5“ bzw. „Querstrich“ für Marken ohne Zahl).
export function nearestBdc(bdc, reading) {
  if (!Array.isArray(bdc) || !bdc.length || !finite(reading) || reading <= 0) return null;
  const near = bdc.reduce((a, b) => (Math.abs(b.mrad - reading) < Math.abs(a.mrad - reading) ? b : a));
  return { label: near.label, name: near.name || `Fallpunkt ${near.label}`, value: near.mrad, rest: reading - near.mrad };
}

/**
 * Sehfeld im Glas (Absehen-Einheit, ganze Breite) bei Vergrößerung mag – nur für FFP-Optiken aus dem Katalog mit
 * Sehfeld-Angabe (fovAtMaxMag in m/100 m bei der größten Vergrößerung). Näherung: Sehfeld ~ 1 / Vergrößerung.
 * null, wenn unbekannt.
 */
export function fieldOfView(optic, mag, catalogEntry) {
  if (!optic || optic.focalPlane !== 'ffp' || !catalogEntry || !finite(catalogEntry.fovAtMaxMag)) return null;
  const max = finite(optic.magMax) ? optic.magMax : catalogEntry.magMax;
  if (!finite(max) || !finite(mag) || mag <= 0) return null;
  const mrad = catalogEntry.fovAtMaxMag * 10 * (max / mag); // 1 m auf 100 m = 10 mrad
  return mradToUnit(mrad, opticReticle(optic).unit);
}

// SFP-Schnellwahl (Entscheidung 4): kleinste, übliche Stufen, Kalibrier-Vergrößerung, größte
export function sfpMags(optic) {
  const { min, max } = magRange(optic);
  const cal = opticReticle(optic).calibrationMag;
  const steps = [2, 3, 4, 5, 6, 8, 10, 12, 15, 16, 18, 20, 24, 25].filter(m => m > min && m < max);
  return [...new Set([min, ...steps, ...(finite(cal) && cal >= min && cal <= max ? [cal] : []), max])].sort((a, b) => a - b);
}

// SFP-Tabelle: echter Wert der ganzen Striche 1–n bei jeder Vergrößerung (Strich × Kalibrier- / eingestellte Vergr.)
export function sfpTable(optic, mags, lines = 10) {
  const cal = opticReticle(optic).calibrationMag;
  if (!finite(cal)) return null;
  return Array.from({ length: lines }, (_, i) => ({ line: i + 1, values: mags.map(m => ((i + 1) * cal) / m) }));
}

// Vergrößerungen für die FFP-Ansicht: kleinste, gerade Stufen dazwischen, größte
export function viewMags(optic) {
  const { min, max } = magRange(optic);
  const steps = [1, 2, 4, 6, 8, 10, 12, 16, 20, 24].filter(m => m > min && m < max);
  return [...new Set([min, ...steps, max])];
}

/**
 * Klickwert, mit dem gerechnet und gefragt wird – null, wenn die Optik keinen Klickwert hat oder ihr Absehen
 * „nur halten“ ist (Prisma): dann gibt es überall nur Winkel, nie Klicks. Neue Prisma-Optiken brauchen nur
 * das Katalog-Merkmal holdOnly am Absehen.
 */
export function usableClick(optic) {
  if (!optic || !finite(optic.clickValue) || !(optic.clickValue > 0)) return null;
  return opticReticle(optic).holdOnly ? null : optic.clickValue;
}

function turretPart(mrad, optic, range) {
  const unit = (optic && optic.unit) || 'mrad';
  const value = mradToUnit(mrad, unit);
  const click = usableClick(optic);
  return {
    kind: 'turret',
    unit,
    value,
    clicks: click ? Math.round(value / click) : null,
    cm: (Math.abs(mrad) * range) / 10
  };
}

function reticlePart(mrad, optic, factor, range, withBdc) {
  const ret = opticReticle(optic);
  const reading = mradToUnit(mrad, ret.unit) * factor;
  return {
    kind: 'reticle',
    unit: ret.unit,
    value: reading,
    cm: (Math.abs(mrad) * range) / 10,
    bdc: withBdc ? nearestBdc(ret.bdc, reading) : null
  };
}

/**
 * Ausgabe für eine Zeile des Rechenkerns ({ range, upMrad, rightMrad }).
 * mode: turret | reticle | combined; mag: eingestellte Vergrößerung (SFP);
 * holdLimit (nur combined): Höhe im Absehen bis zu diesem Strich (Ablesung im Glas, null = Startwert holdLimitRange).
 * Liefert { mode, elevation, windage, warnings[], factor, full };
 * elevation/windage je { kind, unit, value, clicks?, cm, bdc? };
 * elevation.stop = { value, clicks, rest, restCm }, wenn der Zero-Stop-Weg nicht reicht (Anschlag, Rest halten);
 * elevation.turret (combined) = { clicks, value, unit, need, limit, onMark, cm }: gedrehter Anteil der Höhe, Klicks für alles,
 * Grenze im Absehen, gehalten genau auf einem Strich.
 * full = ganze Korrektur als Ablesung im Absehen ({ up, right }, Absehen-Einheit) – „ohne Korrektur“ in der Grafik.
 * Vorzeichen: elevation.value + = höher (Turm hoch drehen bzw. höher halten), windage.value + = nach rechts.
 */
export function holdOutput(row, optic, { mode = 'turret', mag = null, holdLimit = null } = {}) {
  const modes = availableModes(optic);
  const m = modes.includes(mode) ? mode : 'turret';
  const { factor, exact } = reticleFactor(optic, mag);
  let elevation = m === 'reticle'
    ? reticlePart(row.upMrad, optic, factor, row.range, true)
    : turretPart(row.upMrad, optic, row.range);
  if (m === 'combined' && elevation.clicks !== null) elevation = combinedElevation(row, optic, factor, elevation, holdLimit);
  // Seite: Absehen nur im Modus „Absehen“; Turm und Kombiniert klicken sie (Nutzer 2026-12-29, Wind A)
  const windage = m === 'reticle'
    ? reticlePart(row.rightMrad, optic, factor, row.range, false)
    : turretPart(row.rightMrad, optic, row.range);
  // Zero-Stop: über den Weg über Null hinaus lässt sich nicht drehen → Anschlag, Rest halten
  if (elevation.kind === 'turret' && optic && optic.zeroStop && finite(optic.travelAboveZero)) {
    const half = finite(optic.clickValue) ? optic.clickValue / 2 : 0.05;
    if (elevation.value > optic.travelAboveZero + half) {
      const rest = elevation.value - optic.travelAboveZero;
      elevation.stop = {
        value: optic.travelAboveZero,
        clicks: elevation.clicks === null ? null : Math.round(optic.travelAboveZero / optic.clickValue),
        rest,
        restCm: elevation.cm * (rest / elevation.value)
      };
    }
  }
  const retUnit = opticReticle(optic).unit;
  const full = { up: mradToUnit(row.upMrad, retUnit) * factor, right: mradToUnit(row.rightMrad, retUnit) * factor };
  return { mode: m, elevation, windage, warnings: travelWarnings(row, optic, m, exact), factor, full };
}

/* ------------------------------- Kombiniert ------------------------------- */
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const unitToMrad = (v, unit) => (unit === 'moa' ? v / MOA_PER_MRAD : v);

/**
 * Striche des Absehens für die Höhe (Ablesung im Glas, Absehen-Einheit, aufsteigend): below = unter der Mitte (Treffer
 * tief, Turm hoch), above = über der Mitte. Teilung (VPA-2: alle 0,5) und Fallpunkte (VCO-1); null = Striche
 * unbekannt (Absehen nur mit Namen) – dann wird nicht auf einen Strich gerundet.
 */
export function elevationMarks(optic) {
  const r = knownReticle(optic);
  if (!r || r.holdOnly || r.freeHold || r.holdMarks !== true) return null;
  const steps = (to, step) => Array.from({ length: Math.floor(to / step + 1e-9) }, (_, i) => r4((i + 1) * step));
  const scale = r.scale && r.scale.step > 0 ? r.scale : null;
  const drops = Array.isArray(r.bdc) ? r.bdc.map(b => b.mrad) : [];
  if (!scale && !drops.length) return null;
  const below = [...new Set([...(scale ? steps(scale.down, scale.step) : []), ...drops])].sort((a, b) => a - b);
  return { below, above: scale ? steps(scale.up, scale.step) : [] };
}

/**
 * Grenze „Absehen bis“ im Modus „Kombiniert“ (Strich im Glas, Absehen-Einheit): Schritt, Bereich und Startwert
 * (Nutzer 2026-12-29: 6 mrad; bei MOA 20). Höchstens bis zum letzten Strich des Absehens.
 */
export function holdLimitRange(optic) {
  const moa = opticReticle(optic).unit === 'moa';
  const step = moa ? 1 : 0.5;
  const marks = elevationMarks(optic);
  const last = marks && marks.below.length ? marks.below[marks.below.length - 1] : null;
  const max = last !== null ? Math.ceil(last / step - 1e-9) * step : (moa ? 60 : 20);
  return { min: 0, max, step, start: Math.min(moa ? 20 : 6, max) };
}

/** Grenze aus der Eingabe auf Schritt und Bereich bringen; null/ungültig = Startwert. */
export function cleanHoldLimit(optic, limit) {
  const { min, max, step, start } = holdLimitRange(optic);
  if (!finite(limit)) return start;
  return Math.min(max, Math.max(min, Math.round(limit / step) * step));
}

// Kombiniert (Nutzer 2026-12-29, 1A–5A): Höhe im Absehen bis zur Grenze, auf den Strich darunter gerundet, den Rest
// (und alles über der Grenze) am Turm in Richtung der Korrektur; Zero-Stop beachtet (dann ohne Rundung auf einen Strich)
function combinedElevation(row, optic, factor, turret, holdLimit) {
  const ret = opticReticle(optic);
  const limit = cleanHoldLimit(optic, holdLimit);
  const reading = mradToUnit(row.upMrad, ret.unit) * factor;
  const sign = reading < 0 ? -1 : 1;
  const need = Math.abs(reading);
  // ein Klick als Ablesung im Glas
  const clickReading = mradToUnit(unitToMrad(optic.clickValue, turret.unit), ret.unit) * factor;
  const tol = clickReading / 2;
  const marks = elevationMarks(optic);
  const list = marks ? (sign > 0 ? marks.below : marks.above) : null;
  const cap = Math.min(need, limit);
  let hold = list ? Math.max(0, ...list.filter(v => v <= cap + tol)) : cap;
  let clicks = Math.max(0, Math.round((need - hold) / clickReading));
  let onMark = Boolean(list);
  // Zero-Stop: unter den Fleck gar nicht drehbar, darüber höchstens bis zum Anschlag – Rest halten
  if (optic.zeroStop) {
    const maxClicks = sign < 0 ? 0 : finite(optic.travelAboveZero) ? Math.round(optic.travelAboveZero / optic.clickValue) : Infinity;
    if (clicks > maxClicks) {
      clicks = maxClicks;
      hold = need - clicks * clickReading;
      onMark = false;
    }
  }
  const signedClicks = clicks === 0 ? 0 : sign * clicks;
  const value = signedClicks * optic.clickValue;
  // Haltepunkt genau auf dem Strich; der Rest unter einem halben Klick fällt wie beim Turm weg
  const holdMrad = onMark ? unitToMrad((sign * hold) / factor, ret.unit) : row.upMrad - unitToMrad(value, turret.unit);
  const part = reticlePart(holdMrad, optic, factor, row.range, true);
  if (onMark) part.value = r4(sign * hold);
  part.turret = { clicks: signedClicks, value, unit: turret.unit, need: turret.clicks, limit, onMark, cm: (Math.abs(unitToMrad(value, turret.unit)) * row.range) / 10 };
  return part;
}

function travelWarnings(row, optic, mode, exact) {
  const out = [];
  if (!optic) return out;
  const unit = optic.unit || 'mrad';
  const u = unitShort(unit);
  const up = mradToUnit(row.upMrad, unit);
  const right = mradToUnit(row.rightMrad, unit);
  const half = finite(optic.clickValue) ? optic.clickValue / 2 : 0.05;
  if (mode !== 'reticle') {
    // über dem Zero-Stop-Weg steht der Anschlag samt Rest schon in elevation.stop (Kombiniert: Rest wird gehalten)
    const overStop = mode === 'combined' || (optic.zeroStop && finite(optic.travelAboveZero) && up > optic.travelAboveZero + half);
    if (!overStop && optic.zeroStop && up < -half) {
      out.push(`Zero-Stop: unter den Fleck nicht drehbar – ${formatFixed((Math.abs(row.upMrad) * row.range) / 10, 0)} cm tiefer halten.`);
    } else if (!overStop && finite(optic.travelElevation) && optic.travelElevation > 0 && Math.abs(up) > optic.travelElevation / 2) {
      out.push(`Höhe über der Hälfte des Verstellwegs (${formatFixed(optic.travelElevation, 0)} ${u}) – Restweg der Optik prüfen.`);
    }
    if (!finite(optic.clickValue)) out.push('Klickwert der Optik fehlt – Turm nur als Winkel.');
  }
  if (mode !== 'reticle' && finite(optic.travelWindage) && optic.travelWindage > 0 && Math.abs(right) > optic.travelWindage / 2) {
    out.push(`Seite über der Hälfte des Verstellwegs (${formatFixed(optic.travelWindage, 0)} ${u}).`);
  }
  if (mode !== 'turret' && !exact) {
    out.push('Kalibrier-Vergrößerung der Optik fehlt – der Haltepunkt stimmt nur bei der Vergrößerung, für die das Absehen gilt.');
  }
  return out;
}

/* ------------------------------ Schusstafel ------------------------------ */
// Entscheidung 2A: Fleck bis 75 m → 25–200 m alle 25 m, sonst 100–600 m alle 50 m
export function defaultGrid(zeroDistanceM) {
  return finite(zeroDistanceM) && zeroDistanceM <= 75 ? { from: 25, to: 200, step: 25 } : { from: 100, to: 600, step: 50 };
}

const intIn = (v, min, max) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

export function sanitizeGrid(raw, zeroDistanceM = null) {
  const base = defaultGrid(zeroDistanceM);
  if (!raw || typeof raw !== 'object') return base;
  const from = intIn(raw.from, 5, 2000) ?? base.from;
  const step = intIn(raw.step, 5, 500) ?? base.step;
  let to = intIn(raw.to, 5, 2000) ?? base.to;
  if (to < from) to = from;
  return { from, to, step };
}

// Entfernungen der Tafel (höchstens MAX_TABLE_ROWS)
export function gridRanges(grid) {
  const out = [];
  for (let r = grid.from; r <= grid.to && out.length < MAX_TABLE_ROWS; r += grid.step) out.push(r);
  return out;
}

/* ----------------------- gemerkte Eingaben (Gerät) ----------------------- */
// Meta „ballisticsCalc“ (nur dieses Gerät, Entscheidung 4A): letzte Kombination, Entfernung, Wind, Wetter,
// Schussrichtung und Breitengrad (Erddrehung), je Kombination Ausgabe, Vergrößerung, Grenze „Absehen bis“ und Tafel-Raster.
// Wetter null = Fleck-Wetter der Kombination; Breitengrad null = ohne Erddrehung.
const MAX_MAP_ENTRIES = 200;
const num = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 100) / 100 : null);

// Schussrichtung: Zahl → ganze Grad 0–359 (360 = 0); sonst null
export function cleanAzimuth(v) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 360) return null;
  return Math.round(v) % 360;
}

function cleanMap(raw, clean) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  Object.entries(raw).slice(0, MAX_MAP_ENTRIES).forEach(([k, v]) => {
    const value = clean(v);
    if (typeof k === 'string' && k.length <= 80 && value !== null) out[k] = value;
  });
  return out;
}

export function sanitizeCalcState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const clock = intIn(s.windClock, 1, 12);
  return {
    comboId: typeof s.comboId === 'string' ? s.comboId.slice(0, 80) : '',
    distanceM: num(s.distanceM, 5, 2000),
    windSpeed: num(s.windSpeed, 0, 30) ?? 0,
    windClock: clock ?? 3,
    tempC: num(s.tempC, -40, 60),
    pressureHpa: num(s.pressureHpa, 500, 1100),
    humidity: num(s.humidity, 0, 100),
    // Zeitpunkt (Ortszeit „JJJJ-MM-TTTHH:MM“) des zuletzt per Knopf geholten Wetters; Hinweis zum Standort bestätigt
    weatherAt: typeof s.weatherAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s.weatherAt) ? s.weatherAt : null,
    weatherConsent: s.weatherConsent === true,
    lookAngleDeg: num(s.lookAngleDeg, -60, 60) ?? 0,
    // Schussrichtung in Grad (0 = Nord, 90 = Ost), ganze Grad; Breitengrad auf ganze Grad (+ = Nord), nie der Ort
    azimuthDeg: cleanAzimuth(s.azimuthDeg),
    latitudeDeg: typeof s.latitudeDeg === 'number' ? intIn(s.latitudeDeg, -90, 90) : null,
    modes: cleanMap(s.modes, v => (OUTPUT_MODES.includes(v) ? v : null)),
    mags: cleanMap(s.mags, v => num(v, 0.5, 100)),
    // Kombiniert: Grenze „Absehen bis“ (Strich im Glas) je Kombination; fehlt = Startwert (6 mrad). Die früheren
    // Turm-Klicks („clicks“) gelten nicht mehr und fallen weg.
    holdLimits: cleanMap(s.holdLimits, v => num(v, 0, 100)),
    // Absehen-Grafik: Zahlen echte mrad bzw. Aufdruck (SFP); Nacht im Vollbild „Groß“ (Standard an, Nutzer 2026-12-29 E3 A –
    // die Übersicht zeigt immer Nacht)
    retLabels: s.retLabels === 'print' ? 'print' : 'real',
    retNight: s.retNight !== false,
    grids: cleanMap(s.grids, v => (v && typeof v === 'object' ? sanitizeGrid(v) : null)),
    // Fleck-Assistent: zuletzt gewählte Scheibe (Nutzer 2027-01-02, E4 A)
    wizardTargetId: typeof s.wizardTargetId === 'string' ? s.wizardTargetId.slice(0, 80) : ''
  };
}

// Beim App-Start (Nutzer 2026-12-29, E2 A): Wind 0 m/s aus 12 Uhr und Winkel 0°, damit die Entfernung allein schnell eine Verstellung
// ergibt; während der Sitzung bleibt, was eingestellt wird. Wetter, Schussrichtung und Breitengrad bleiben gemerkt (E3 A).
export const sessionStartState = (s) => ({ ...s, windSpeed: 0, windClock: 12, lookAngleDeg: 0 });

/* --------------------------------- Texte --------------------------------- */
const CLOCK_WORDS = {
  12: 'von vorn', 1: 'von vorn rechts', 2: 'von rechts vorn', 3: 'voll von rechts', 4: 'von rechts hinten',
  5: 'von hinten rechts', 6: 'von hinten', 7: 'von hinten links', 8: 'von links hinten', 9: 'voll von links',
  10: 'von links vorn', 11: 'von vorn links'
};
export function windText(speed, clock) {
  if (!finite(speed) || speed <= 0) return 'kein Wind';
  return `${formatFixed(speed)} m/s ${CLOCK_WORDS[clock] || ''} (${clock} Uhr)`;
}

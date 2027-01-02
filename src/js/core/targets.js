// Stammdaten: Scheiben – nur Abmessungen (maßstabsgetreu, für Trefferbild und Foto-Auswertung).
// Wie viele Punkte es gibt, legt der Wertungsmodus fest (core/profiles.js; Nutzer 2026-12-26): „Punkte“ einer Ringwertung sind
// { innerScoring, ringMax } – hier stehen auch die Regeln dazu, weil sie von der Innenzone der Scheibe abhängen.
// Ältere Daten, in denen die Scheibe noch wertete, wandelt core/scoringSplit.js um.
import { cleanText, formatPlain } from './format.js';
import { clampInt, createId, parseDecimal, roundTo, sanitizeList } from './util.js';

const MAX_TARGET_RINGS = 20;
const MIN_RING_MAX = 1;
const MAX_RING_MAX = 20;
const DEFAULT_RING_MAX = 10;
const MAX_TARGET_MM = 1000;

/** Punkte der inneren Zone (Innenzehner/Mitte): „x“ = X, zählt wie der höchste Ring · „plus“ = eigene Zahl (höchster Ring + 1). */
export const INNER_SCORING = ['x', 'plus'];

const round1 = (v) => roundTo(v, 1);

const DEFAULT_TARGET_CALIBER = 9;
const isBlank = (v) => String(v === null || v === undefined ? '' : v).trim() === '';

// Leer zählt (wie bisher) als 0, also als Untergrenze; nur Ungültiges nimmt den Ersatzwert
function num(v, min, max, fallback) {
  const n = isBlank(v) ? 0 : parseDecimal(v);
  if (!Number.isFinite(n)) return fallback;
  return round1(Math.min(max, Math.max(min, n)));
}


function newTargetId() {
  return `tg_${createId()}`;
}

/** Kürzel für den Foto-Link (scheibe=…): Kleinbuchstaben und Ziffern aus dem Namen. */
export function targetCodeFromName(name) {
  return cleanText(name, 60).toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '').slice(0, 20);
}

/**
 * Vorlagen mit üblichen Scheiben (Maße als Durchmesser bzw. Ringbreite in mm):
 * - Präzision: ISSF 25-m-Präzision / 50-m-Pistole – 10er Ø 50, Ringbreite 25, Innenzehner Ø 25, Spiegel 7–10
 * - Schnellfeuer: ISSF 25-m-Duell/Schnellfeuer – 10er Ø 100, Ringbreite 40, Innenzehner Ø 50, Spiegel 5–10
 * - Luftpistole 12-kreisig (z. B. Scheibendruck Schmid 1020 SN): Ringe 1–11 + Mitte, alle 5 mm breit,
 *   11er Ø 20, Mitte Ø 10, Spiegel 10–11 (Maße aus einem Foto abgeleitet)
 * - Luftpistole 10 m (ISSF): 10er Ø 11,5, Ringbreite 8, Innenzehner Ø 5, Spiegel 7–10
 */
export const TARGET_TEMPLATES = [
  { id: 'tg_precision', name: 'Präzision', code: 'praezision', innerLabel: 'Innenzehner', rings: 10, topDiameter: 50, ringWidth: 25, innerDiameter: 25, blackFrom: 7, caliber: 9 },
  { id: 'tg_duel', name: 'Schnellfeuer', code: 'duell', innerLabel: 'Innenzehner', rings: 10, topDiameter: 100, ringWidth: 40, innerDiameter: 50, blackFrom: 5, caliber: 9 },
  { id: 'tg_lp', name: 'Luftpistole', code: 'lp', innerLabel: 'Mitte', rings: 11, topDiameter: 20, ringWidth: 5, innerDiameter: 10, blackFrom: 10, caliber: 4.5 },
  { id: 'tg_lp10', name: 'Luftpistole 10 m (ISSF)', code: 'lp10', innerLabel: 'Innenzehner', rings: 10, topDiameter: 11.5, ringWidth: 8, innerDiameter: 5, blackFrom: 7, caliber: 4.5 }
];

/** Eingebaute Scheiben (Kopie der Vorlagen). */
export function defaultTargets() {
  return sanitizeTargetList(TARGET_TEMPLATES);
}

/**
 * Scheibe prüfen und vervollständigen: { id, name, code, innerLabel, rings, topDiameter, ringWidth, innerDiameter, blackFrom, caliber }
 * bzw. Rasterscheibe (kind „grid“, sanitizeGridTarget).
 * Scheiben alter Form ohne Maße (scaled: false) sind keine mehr → null.
 */
export function sanitizeTarget(raw) {
  if (!raw || typeof raw !== 'object' || raw.scaled === false) return null;
  if (raw.kind === 'grid') return sanitizeGridTarget(raw);
  const name = cleanText(raw.name, 60);
  if (!name) return null;
  const rings = clampInt(raw.rings, 1, MAX_TARGET_RINGS, 10);
  const topDiameter = num(raw.topDiameter, 0.5, MAX_TARGET_MM, 50);
  return {
    id: cleanText(raw.id, 80) || newTargetId(),
    name,
    code: targetCodeFromName(raw.code) || targetCodeFromName(name) || 'scheibe',
    innerLabel: cleanText(raw.innerLabel, 20) || 'Innenzehner',
    rings,
    topDiameter,
    ringWidth: num(raw.ringWidth, 0.5, MAX_TARGET_MM, 25),
    innerDiameter: num(raw.innerDiameter, 0, topDiameter, 0),
    blackFrom: clampInt(raw.blackFrom, 0, rings, 0), // 0 = ohne schwarzen Spiegel
    // fehlendes Kaliber = übliches 9 mm (nicht die Untergrenze 4 mm wie bei den übrigen leeren Maßen)
    caliber: isBlank(raw.caliber) ? DEFAULT_TARGET_CALIBER : num(raw.caliber, 4, 13, DEFAULT_TARGET_CALIBER)
  };
}

export function sanitizeTargetList(list) {
  return sanitizeList(list, sanitizeTarget, { newId: newTargetId });
}

/* ------------------------------ Rasterscheiben ------------------------------ */
// Nutzer 2027-01-02: Scheibe mit Zentimeter-Raster und Mittelmarke (Raute mit Ring), ohne Ringe und ohne Punkte. Für den
// Fleck-Assistenten und im Tagebuch für die Wertungsart „Streuung“ (core/spread.js, nur Rasterscheiben: gridTargets); eine
// Ringwertung nimmt nur Ringscheiben (ringTargets). Maße in mm: halfMm = Raster von der Mitte bis zum Rand,
// stepMm = Rasterweite, boldEvery = dicke Linie alle n Felder (0 = keine), diamondMm/diamondInnerMm = schwarze Raute bzw. weiße
// Innenraute von Spitze zu Spitze (0 = keine), ringMm = Ø des weißen Rings in der Raute (0 = keiner).

/** Vorlagen: X-Targets „MRAD Target“ 26 × 26 cm, 1 cm Raster (Nutzer 2027-01-02, an der echten Scheibe nachgemessen). */
export const GRID_TARGET_TEMPLATES = [
  { id: 'tg_mrad_grid', kind: 'grid', name: 'MRAD-Raster 26 × 26 cm', code: 'mradraster', halfMm: 90, stepMm: 10, boldEvery: 5, diamondMm: 52, diamondInnerMm: 23, ringMm: 30, caliber: 5.6 }
];

export const isGridTarget = (t) => Boolean(t) && t.kind === 'grid';
/** Nur Ringscheiben (Ringwertung, Foto-Link). */
export const ringTargets = (list) => (list || []).filter(t => !isGridTarget(t));
/** Nur Rasterscheiben (Streuung, Fleck-Assistent). */
export const gridTargets = (list) => (list || []).filter(isGridTarget);
/** Scheiben, die zu einer Wertungsart passen: Ringe → Ringscheiben, Streuung → Rasterscheiben, sonst keine. */
export const targetsForMode = (mode, list) => (mode === 'rings' ? ringTargets(list) : mode === 'group' ? gridTargets(list) : []);

/** Rasterscheibe eines Eintrags mit Streuung (geprüfte Kopie); ohne gültige gilt die Vorlage, damit jeder solche Eintrag eine hat. */
export const gridTargetOrDefault = (target) => (isGridTarget(target) && sanitizeTarget(target)) || sanitizeTarget(GRID_TARGET_TEMPLATES[0]);

function sanitizeGridTarget(raw) {
  const name = cleanText(raw.name, 60);
  if (!name) return null;
  const halfMm = num(raw.halfMm, 10, 500, 90);
  const diamondMm = num(raw.diamondMm, 0, 2 * halfMm, 0);
  return {
    id: cleanText(raw.id, 80) || newTargetId(),
    kind: 'grid',
    name,
    code: targetCodeFromName(raw.code) || targetCodeFromName(name) || 'raster',
    halfMm,
    stepMm: num(raw.stepMm, 1, 100, 10),
    boldEvery: clampInt(raw.boldEvery, 0, 50, 5),
    diamondMm,
    diamondInnerMm: num(raw.diamondInnerMm, 0, diamondMm, 0),
    ringMm: num(raw.ringMm, 0, diamondMm || 2 * halfMm, 0),
    caliber: isBlank(raw.caliber) ? DEFAULT_TARGET_CALIBER : num(raw.caliber, 4, 13, DEFAULT_TARGET_CALIBER)
  };
}

/** Zeichnung und Ausschnitt einer Rasterscheibe: { kind: 'grid', id, half, step, bold, diamond, inner, ring, caliber } (Radien/halbe Maße in mm). */
export function getGridGeometry(target) {
  if (!isGridTarget(target)) return null;
  return {
    kind: 'grid', id: target.id, half: target.halfMm, step: target.stepMm, bold: target.boldEvery,
    diamond: target.diamondMm / 2, inner: target.diamondInnerMm / 2, ring: target.ringMm / 2, caliber: target.caliber
  };
}

/** Maße für die Zeichnung: Ringscheibe (getTargetGeometry) bzw. Rasterscheibe (getGridGeometry) oder null. */
export const getFaceOf = (target) => (isGridTarget(target) ? getGridGeometry(target) : getTargetGeometry(target));

/* ------------------------------ Punkte einer Ringwertung ------------------------------ */

/**
 * Gültige Punkte { innerScoring, ringMax } zu einer Scheibe: Der Höchstwert ergibt sich aus den Ringen (Innenzone „X“) bzw. ist
 * eins höher (Innenzone eigene Zahl, nur mit Innenzone). Ohne Scheibe (target null) gilt der angegebene Höchstwert, X zählt wie er.
 */
export function resolveScoring(target, { innerScoring = 'x', ringMax = DEFAULT_RING_MAX } = {}) {
  if (!target) return { innerScoring: 'x', ringMax: clampInt(ringMax || DEFAULT_RING_MAX, MIN_RING_MAX, MAX_RING_MAX, DEFAULT_RING_MAX) };
  const plus = innerScoring === 'plus' && target.innerDiameter > 0;
  return { innerScoring: plus ? 'plus' : 'x', ringMax: Math.min(MAX_RING_MAX, plus ? target.rings + 1 : target.rings) };
}

/** Kurzbeschreibung der Punkte: „1–10 + X“, „1–11“, ohne Innenzone „1–10“, ohne Scheibe „0–5“. */
export function describeScoring(target, scoring) {
  const { innerScoring, ringMax } = resolveScoring(target, scoring);
  if (!target) return `0–${ringMax}`;
  return innerScoring === 'plus' || !target.innerDiameter ? `1–${ringMax}` : `1–${ringMax} + X`;
}

/** Scheibe mit Punkten in einem Namen: „Präzision 1–11“, ohne Scheibe „Ringe 0–10“ (steht die Wertung schon im Namen, nur dieser). */
export function describeScoredTarget(target, scoring) {
  if (isGridTarget(target)) return target.name; // Raster: keine Punkte
  const points = describeScoring(target, scoring);
  if (!target) return `Ringe ${points}`;
  return target.name.endsWith(points) ? target.name : `${target.name} ${points}`;
}

/** Mögliche Punkte einer Scheibe: mit Innenzone als X oder als eigene Zahl, sonst nur eine. */
export function scoringOptions(target) {
  return (target && target.innerDiameter > 0 ? INNER_SCORING : ['x']).map(innerScoring => resolveScoring(target, { innerScoring }));
}

/**
 * Maße für Zeichnung und Ringberechnung (Radien in mm) oder null (ohne Scheibe):
 * { id, top, rTop, step, rX, blackFrom, border, caliber, ringMax, innerToken }. blackFrom > top = ohne Spiegel.
 * border = Abstand zur Ringlinie, ab dem ein Treffer als Grenzfall gilt (ein Zehntel der Ringbreite, höchstens 2 mm).
 * innerToken = Eintrag für Innenzehner/Mitte: „X“ (zählt wie der höchste Ring) bzw. die Zahl (höchster Ring + 1).
 */
export function getTargetGeometry(target, innerScoring = 'x') {
  if (!target || !target.rings) return null;
  const scoring = resolveScoring(target, { innerScoring });
  return {
    id: target.id,
    top: target.rings,
    rTop: target.topDiameter / 2,
    step: target.ringWidth,
    rX: target.innerDiameter / 2,
    blackFrom: target.blackFrom || target.rings + 1,
    border: Math.min(2, round1(target.ringWidth / 10)),
    caliber: target.caliber,
    ringMax: scoring.ringMax,
    innerToken: scoring.innerScoring === 'plus' ? String(target.rings + 1) : 'X'
  };
}

/** Eine Zeile für Listen: Maße und Ringe. */
export function describeTarget(target) {
  if (!target) return '';
  if (isGridTarget(target)) {
    const side = round1((2 * target.halfMm) / 10);
    return `Raster ${formatPlain(side)} × ${formatPlain(side)} cm, Rasterweite ${formatPlain(target.stepMm)} mm${target.diamondMm ? ' · Raute in der Mitte' : ''}`;
  }
  const outer = target.topDiameter + 2 * (target.rings - 1) * target.ringWidth;
  return `Ø ${formatPlain(round1(outer))} mm, Ringbreite ${formatPlain(target.ringWidth)} mm · ${target.rings} Ringe`;
}

/** Symbol in Grafik/Wasserzeichen: 'grid' | 'duel' | 'lp' | 'precision' (nach Kürzel bzw. Maßen; ohne Scheibe Präzision). */
export function iconFaceForTarget(target) {
  if (!target) return 'precision';
  if (isGridTarget(target)) return 'grid';
  if (target.code === 'duell' || target.code === 'duel') return 'duel';
  if (target.code.startsWith('lp') || target.rings > 10) return 'lp';
  return 'precision';
}

/** Kurzbezeichnung des Innenzehners bzw. der Mitte: { long, short } (z. B. Innenzehner/X, Mitte/Mitte). */
export function getInnerLabel(target) {
  const long = (target && target.innerLabel) || 'Innenzehner';
  return { long, short: long === 'Innenzehner' ? 'X' : long };
}

/** Schlüssel der Maße: gleich = dieselbe Scheibe (Name, Kennung und Bezeichnung der Innenzone zählen nicht). */
export const geometryKey = (t) => [t.rings, t.topDiameter, t.ringWidth, t.innerDiameter, t.blackFrom, t.caliber].join('|');

/** Vorlage mit genau diesen Maßen oder null */
export const templateForGeometry = (target) => TARGET_TEMPLATES.find(t => geometryKey(t) === geometryKey(target)) || null;

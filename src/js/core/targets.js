// Stammdaten: Scheiben – Abmessungen (maßstabsgetreu, für Trefferbild und Foto-Auswertung) und Punktewertung.
// Gleiche Kreise können verschieden gewertet werden (z. B. Präzision „1–10 + X“ oder „1–11“): je Wertung eine Scheibe.
// Ohne Maße („Ringe 0–5“) gibt eine Scheibe nur den Höchstwert vor (kein Trefferbild).

export const MAX_TARGET_RINGS = 20;
export const MIN_TARGET_RING_MAX = 1;
export const MAX_TARGET_RING_MAX = 20;
export const MAX_TARGET_MM = 1000;

/** Wertung der inneren Zone (Innenzehner/Mitte): „x“ = X, zählt wie der höchste Ring · „plus“ = eigene Zahl (höchster Ring + 1). */
export const INNER_SCORING = ['x', 'plus'];

const clean = (v, max) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
const round1 = (v) => Math.round(v * 10) / 10;

function num(v, min, max, fallback) {
  const n = Number(String(v === null || v === undefined ? '' : v).replace(',', '.'));
  if (!Number.isFinite(n)) return fallback;
  return round1(Math.min(max, Math.max(min, n)));
}

function int(v, min, max, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function newTargetId() {
  const rnd = globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  return `tg_${rnd}`;
}

/** Kürzel für den Foto-Link (scheibe=…): Kleinbuchstaben und Ziffern aus dem Namen. */
export function targetCodeFromName(name) {
  return clean(name, 60).toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '').slice(0, 20);
}

/**
 * Vorlagen mit üblichen Scheiben (Maße als Durchmesser bzw. Ringbreite in mm):
 * - Präzision: ISSF 25-m-Präzision / 50-m-Pistole – 10er Ø 50, Ringbreite 25, Innenzehner Ø 25, Spiegel 7–10
 * - Duell: ISSF 25-m-Duell/Schnellfeuer – 10er Ø 100, Ringbreite 40, Innenzehner Ø 50, Spiegel 5–10
 * - Luftpistole 12-kreisig (z. B. Scheibendruck Schmid 1020 SN): Ringe 1–11 + Mitte, alle 5 mm breit,
 *   11er Ø 20, Mitte Ø 10, Spiegel 10–11 (Maße aus einem Foto abgeleitet)
 * - Luftpistole 10 m (ISSF): 10er Ø 11,5, Ringbreite 8, Innenzehner Ø 5, Spiegel 7–10
 */
const PRECISION = { scaled: true, rings: 10, topDiameter: 50, ringWidth: 25, innerDiameter: 25, blackFrom: 7, caliber: 9, innerLabel: 'Innenzehner', code: 'praezision' };
const DUEL = { scaled: true, rings: 10, topDiameter: 100, ringWidth: 40, innerDiameter: 50, blackFrom: 5, caliber: 9, innerLabel: 'Innenzehner', code: 'duell' };
const LP12 = { scaled: true, rings: 11, topDiameter: 20, ringWidth: 5, innerDiameter: 10, blackFrom: 10, caliber: 4.5, innerLabel: 'Mitte', code: 'lp' };
const LP10 = { scaled: true, rings: 10, topDiameter: 11.5, ringWidth: 8, innerDiameter: 5, blackFrom: 7, caliber: 4.5, innerLabel: 'Innenzehner', code: 'lp10' };

export const TARGET_TEMPLATES = [
  { id: 'tg_precision_x', name: 'Präzision 1–10 + X', ...PRECISION, innerScoring: 'x' },
  { id: 'tg_precision_11', name: 'Präzision 1–11', ...PRECISION, innerScoring: 'plus' },
  { id: 'tg_duel_x', name: 'Duell 1–10 + X', ...DUEL, innerScoring: 'x' },
  { id: 'tg_duel_11', name: 'Duell 1–11', ...DUEL, innerScoring: 'plus' },
  { id: 'tg_lp_mitte', name: 'Luftpistole 1–11 + Mitte', ...LP12, innerScoring: 'x' },
  { id: 'tg_lp_12', name: 'Luftpistole 1–12', ...LP12, innerScoring: 'plus' },
  { id: 'tg_lp10_x', name: 'Luftpistole 10 m (ISSF) 1–10 + X', ...LP10, innerScoring: 'x' },
  { id: 'tg_rings_10', name: 'Ringe 0–10 (ohne Maße)', scaled: false, ringMax: 10, innerLabel: 'Innenzehner', code: 'ringe' }
];

/** Scheiben beim ersten Start (Kopie der Vorlagen). */
export function defaultTargets() {
  return sanitizeTargetList(TARGET_TEMPLATES);
}

/**
 * Scheibe prüfen und vervollständigen. Ergebnis:
 * { id, name, code, scaled, ringMax, innerLabel, innerScoring,
 *   rings, topDiameter, ringWidth, innerDiameter, blackFrom, caliber }  (Maße nur bei scaled, sonst null)
 * ringMax ist bei maßstabsgetreuen Scheiben abgeleitet: Ringe (innen „X“) bzw. Ringe + 1 (innen eigene Zahl).
 */
export function sanitizeTarget(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clean(raw.name, 60);
  if (!name) return null;
  const scaled = Boolean(raw.scaled);
  const innerLabel = clean(raw.innerLabel, 20) || 'Innenzehner';
  const code = targetCodeFromName(raw.code) || targetCodeFromName(name) || 'scheibe';
  const base = { id: clean(raw.id, 80) || newTargetId(), name, code, scaled, innerLabel };
  if (!scaled) {
    return {
      ...base,
      ringMax: int(raw.ringMax, MIN_TARGET_RING_MAX, MAX_TARGET_RING_MAX, 10),
      innerScoring: 'x',
      rings: null, topDiameter: null, ringWidth: null, innerDiameter: null, blackFrom: null, caliber: null
    };
  }
  const rings = int(raw.rings, 1, MAX_TARGET_RINGS, 10);
  const innerScoring = INNER_SCORING.includes(raw.innerScoring) ? raw.innerScoring : 'x';
  const topDiameter = num(raw.topDiameter, 0.5, MAX_TARGET_MM, 50);
  const ringWidth = num(raw.ringWidth, 0.5, MAX_TARGET_MM, 25);
  const innerDiameter = num(raw.innerDiameter, 0, topDiameter, 0);
  return {
    ...base,
    ringMax: Math.min(MAX_TARGET_RING_MAX, innerScoring === 'plus' && innerDiameter > 0 ? rings + 1 : rings),
    innerScoring: innerDiameter > 0 ? innerScoring : 'x',
    rings,
    topDiameter,
    ringWidth,
    innerDiameter,
    blackFrom: int(raw.blackFrom, 0, rings, 0), // 0 = ohne schwarzen Spiegel
    caliber: num(raw.caliber, 4, 13, 9)
  };
}

export function sanitizeTargetList(list) {
  const out = [];
  const names = new Set();
  const ids = new Set();
  (Array.isArray(list) ? list : []).forEach(raw => {
    const t = sanitizeTarget(raw);
    if (!t || names.has(t.name.toLowerCase())) return;
    if (ids.has(t.id)) t.id = newTargetId();
    names.add(t.name.toLowerCase());
    ids.add(t.id);
    out.push(t);
  });
  return out;
}

/**
 * Maße für Zeichnung und Ringberechnung (Radien in mm) oder null (ohne Maße):
 * { id, top, rTop, step, rX, blackFrom, border, caliber, ringMax, innerToken }. blackFrom > top = ohne Spiegel.
 * border = Abstand zur Ringlinie, ab dem ein Treffer als Grenzfall gilt (ein Zehntel der Ringbreite, höchstens 2 mm).
 * innerToken = Eintrag für Innenzehner/Mitte: „X“ (zählt wie der höchste Ring) bzw. die Zahl (höchster Ring + 1).
 */
export function getTargetGeometry(target) {
  if (!target || !target.scaled) return null;
  return {
    id: target.id,
    top: target.rings,
    rTop: target.topDiameter / 2,
    step: target.ringWidth,
    rX: target.innerDiameter / 2,
    blackFrom: target.blackFrom || target.rings + 1,
    border: Math.min(2, round1(target.ringWidth / 10)),
    caliber: target.caliber,
    ringMax: target.ringMax,
    innerToken: target.innerScoring === 'plus' && target.innerDiameter > 0 ? String(target.rings + 1) : 'X'
  };
}

/** Kurzbeschreibung der Wertung: „1–10 + X“, „1–11“, „1–11 + Mitte“, „0–5“. */
export function describeTargetScoring(target) {
  if (!target) return '';
  if (!target.scaled) return `0–${target.ringMax}`;
  if (!target.innerDiameter) return `1–${target.rings}`;
  return target.innerScoring === 'plus' ? `1–${target.ringMax}` : `1–${target.rings} + ${target.innerLabel === 'Innenzehner' ? 'X' : target.innerLabel}`;
}

/** Eine Zeile für Listen: Wertung und Maße. */
export function describeTarget(target) {
  if (!target) return '';
  const scoring = describeTargetScoring(target);
  if (!target.scaled) return `Wertung ${scoring} · ohne Maße (kein Trefferbild)`;
  const fmt = (v) => String(v).replace('.', ',');
  const outer = target.topDiameter + 2 * (target.rings - 1) * target.ringWidth;
  return `Wertung ${scoring} · Ø ${fmt(round1(outer))} mm, Ringbreite ${fmt(target.ringWidth)} mm`;
}

/* ------------------- Verwendung in Wertungsmodus und Aktivität ------------------- */

// Bisherige feste Scheiben (bis zum Umbau auf Stammdaten): Art → Vorlage je Höchstwert
const LEGACY_FACE_TEMPLATES = {
  precision: { 10: 'tg_precision_x', 11: 'tg_precision_11' },
  duel: { 10: 'tg_duel_x', 11: 'tg_duel_11' },
  lp: { 11: 'tg_lp_mitte', 12: 'tg_lp_12' }
};
const LEGACY_DEFAULT = { precision: 'tg_precision_x', duel: 'tg_duel_x', lp: 'tg_lp_mitte' };
const templateById = (id) => TARGET_TEMPLATES.find(t => t.id === id);

/** Vorlage für einen Wertungsmodus alter Form (Zielscheiben-Icon und Art), Wild u. a. → „Ringe 0–10“. */
export function legacyProfileTargetId(targetType, face) {
  return targetType === 'target' && LEGACY_DEFAULT[face] ? LEGACY_DEFAULT[face] : 'tg_rings_10';
}

/**
 * Scheibe einer Aktivität alter Form (ohne gespeicherte Scheibe): Art + Höchstwert → passende Vorlage;
 * Höchstwerte ohne Vorlage (Sonderwerte) → Standard-Vorlage der Art; Wild/ohne Art → Scheibe ohne Maße 0–Höchstwert.
 */
export function legacySessionTarget(targetType, face, ringMax) {
  if (targetType === 'target' && LEGACY_FACE_TEMPLATES[face]) {
    return sanitizeTarget(templateById(LEGACY_FACE_TEMPLATES[face][ringMax] || LEGACY_DEFAULT[face]));
  }
  if (ringMax === 10) return sanitizeTarget(templateById('tg_rings_10'));
  return sanitizeTarget({ id: `tg_rings_${ringMax}`, name: `Ringe 0–${ringMax}`, scaled: false, ringMax, code: 'ringe' });
}

/**
 * Scheibe einer Aktivität mit Ringwertung: gespeicherte Kopie, sonst aus alter Form abgeleitet
 * (Zielscheibe + Art + Höchstwert). Zielscheibe ohne Art = Präzision.
 */
export function resolveSessionTarget(src, targetType) {
  const own = src && sanitizeTarget(src.target);
  if (own) return own;
  const face = targetType === 'target' ? ((src && src.targetFace) || 'precision') : '';
  return legacySessionTarget(targetType, face, int(src && src.ringMax, MIN_TARGET_RING_MAX, MAX_TARGET_RING_MAX, 10));
}

/** Symbol in Grafik/Wasserzeichen: 'duel' | 'lp' | 'precision' (nach Kürzel bzw. Maßen). */
export function iconFaceForTarget(target) {
  if (!target) return 'precision';
  if (target.code === 'duell' || target.code === 'duel') return 'duel';
  if (target.code.startsWith('lp') || (target.scaled && target.rings > 10)) return 'lp';
  return 'precision';
}

/** Kurzbezeichnung des Innenzehners bzw. der Mitte: { long, short } (z. B. Innenzehner/X, Mitte/Mitte). */
export function getInnerLabel(target) {
  const long = (target && target.innerLabel) || 'Innenzehner';
  return { long, short: long === 'Innenzehner' ? 'X' : long };
}

/**
 * Scheibe zu einem Foto-Link: gleiches Kürzel, bei Angabe des Höchstwerts dieser, sonst bevorzugt „als X“.
 * preferId: diese Scheibe nehmen, wenn sie passt (z. B. die der offenen Aktivität).
 */
export function findTargetForLink(targets, code, ringMax = null, preferId = '') {
  const list = (targets || []).filter(t => t.scaled && (!code || t.code === code));
  const fit = list.filter(t => !ringMax || t.ringMax === ringMax);
  return fit.find(t => t.id === preferId) || fit.find(t => t.innerScoring === 'x') || fit[0] || null;
}

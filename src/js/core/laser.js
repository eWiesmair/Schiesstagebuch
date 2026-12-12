// Mantis Laser Academy: bekannte Scheiben, Laser-Schüsse eines Durchgangs (Normalisierung) und Kennzahlen.
// Reine Funktionen ohne DOM. Ein Laser-Schuss wird mit seiner Rohlage gespeichert – als Anteil 0–1 des
// Scheibenbilds der Laser Academy (396 × 512 px, US Letter) –, damit Schüsse auf eine (noch) unbekannte Scheibe
// erhalten bleiben und später gezeichnet werden können, sobald die Scheibe bekannt ist.

import { LASER_CATALOG } from './laserCatalog.js';

// Höchstzahl gespeicherter Laser-Schüsse je Durchgang (darüber wird abgeschnitten)
export const MAX_LASER_SHOTS = 1000;
// Höchstzahl Scheiben einer Laser-Session
export const MAX_LASER_TARGETS = 12;
const MAX_LASER_TIME = 9999;
const MAX_LASER_DIST_M = 100;

// Scheibenbild der Laser Academy: Breite × Höhe in px, Papierbreite in mm (US Letter 8,5″)
export const LASER_IMAGE = { width: 396, height: 512, paperWidthMm: 215.9 };

/**
 * Bekannte Scheiben (Kennung = Marker-Nummern „Start-Ende“ im Export). kind:
 * - ring: Ringscheibe mit Wertung 1–10, Mitte und Ringmaße in px des Scheibenbilds (vermessen)
 * - shapes / numbers: Formen- bzw. Zahlenscheibe, jeder Treffer zählt 1 Punkt
 * - zones: weitere Scheiben der Laser Academy (core/laserCatalog.js): Zeichnung und Trefferflächen, Bildgröße w × h
 * Die Ringscheibe „4-7“ ist eine verkleinerte 25-m-Präzisionsscheibe: 10er Ø = 2 Ringbreiten,
 * Innenzehner Ø = 1 Ringbreite, Spiegel ab Ring 7. Ring-, Formen- und Zahlenscheibe sind mit echten Treffern
 * gegen die Anzeige der Laser Academy geprüft, die übrigen nur aus den Scheibenbildern vermessen.
 */
export const LASER_TARGETS = {
  '4-7': { id: '4-7', kind: 'ring', name: 'Ringscheibe', cx: 198, cy: 254, ringPx: 18, innerPx: 9, rings: 10, blackFrom: 7 },
  '40-43': { id: '40-43', kind: 'shapes', name: 'Formenscheibe' },
  '28-31': { id: '28-31', kind: 'numbers', name: 'Zahlenscheibe' }
};
LASER_CATALOG.forEach(t => { LASER_TARGETS[t.id] = { ...t, kind: 'zones' }; });

/** Bildgröße einer Scheibe in px: { w, h } (Standard 396 × 512, Querformat z. B. 512 × 384). */
export function laserTargetSize(target) {
  return target && target.w && target.h ? { w: target.w, h: target.h } : { w: LASER_IMAGE.width, h: LASER_IMAGE.height };
}

/** Alle bekannten Scheiben nach Kennung sortiert (für die Übersicht in den Stammdaten). */
export function listLaserTargets() {
  return Object.values(LASER_TARGETS).sort((a, b) => a.id.localeCompare(b.id, 'de', { numeric: true }));
}

const MM_PER_PX = LASER_IMAGE.paperWidthMm / LASER_IMAGE.width;
const round = (n, digits) => Math.round(n * 10 ** digits) / 10 ** digits;

/** Scheiben-Kennung „Start-Ende“ (z. B. „4-7“, „40-43“) oder ''. */
export function normalizeLaserTargetId(value) {
  const str = String(value === null || value === undefined ? '' : value).trim();
  return /^\d{1,4}-\d{1,4}$/.test(str) ? str : '';
}

export function getLaserTarget(id) {
  return Object.prototype.hasOwnProperty.call(LASER_TARGETS, id) ? LASER_TARGETS[id] : null;
}

export const isKnownLaserTarget = (id) => Boolean(getLaserTarget(id));

/** Name einer Scheibe für Texte: „Ringscheibe“ bzw. „Scheibe 12-15“ (unbekannt). */
export function describeLaserTarget(id) {
  const t = getLaserTarget(id);
  return t ? t.name : `Scheibe ${id}`;
}

/** Maße der Ringscheibe in mm (Radien), passend zu einer maßstabsgetreuen Scheibe der Stammdaten. */
export function laserRingGeometryMm(target) {
  if (!target || target.kind !== 'ring') return null;
  return {
    rings: target.rings,
    topDiameter: round(target.ringPx * 2 * MM_PER_PX, 1),
    ringWidth: round(target.ringPx * MM_PER_PX, 1),
    innerDiameter: round(target.innerPx * 2 * MM_PER_PX, 1),
    blackFrom: target.blackFrom
  };
}

/** Lage eines Laser-Schusses (Anteil 0–1) in mm ab Mitte der Ringscheibe: x nach rechts, y nach oben. */
export function laserShotToMm(target, shot) {
  if (!target || target.kind !== 'ring' || !shot || shot.x === undefined || shot.y === undefined) return null;
  return {
    x: round((shot.x * LASER_IMAGE.width - target.cx) * MM_PER_PX, 1) || 0, // || 0: kein „-0“
    y: round((target.cy - shot.y * LASER_IMAGE.height) * MM_PER_PX, 1) || 0
  };
}

/**
 * Ein Laser-Schuss: { t, x, y, s, d }
 * - t: Kennung der getroffenen Scheibe oder '' (nicht eindeutig bzw. Laser nicht erkannt)
 * - x, y: Lage als Anteil 0–1 des Scheibenbilds (4 Nachkommastellen); fehlen, wenn der Laser nicht erkannt wurde
 * - s: Punkte (0–10, wie von der Laser Academy vergeben)
 * - d: Sekunden seit dem vorigen Schuss (2 Nachkommastellen) oder fehlt
 * Ungültige Einträge entfallen; null bei leerer Liste.
 */
export function normalizeLaserShots(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const raw of list) {
    if (out.length >= MAX_LASER_SHOTS) break;
    if (!raw || typeof raw !== 'object') continue;
    const s = Number(raw.s);
    if (!Number.isInteger(s) || s < 0 || s > 10) continue;
    const shot = { t: normalizeLaserTargetId(raw.t), s };
    const x = Number(raw.x);
    const y = Number(raw.y);
    if (raw.x !== undefined && raw.y !== undefined && raw.x !== null && raw.y !== null
      && Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 1 && y >= 0 && y <= 1) {
      shot.x = round(x, 4);
      shot.y = round(y, 4);
    }
    const d = Number(raw.d);
    if (raw.d !== undefined && raw.d !== null && raw.d !== '' && Number.isFinite(d) && d >= 0 && d <= MAX_LASER_TIME) shot.d = round(d, 2);
    out.push(shot);
  }
  return out.length ? out : null;
}

/** Angaben der Laser-Session: { targets: [Kennungen], dist: Entfernung in m } (leere Angaben entfallen) oder null. */
export function normalizeLaserInfo(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const targets = [...new Set((Array.isArray(raw.targets) ? raw.targets : []).map(normalizeLaserTargetId).filter(Boolean))]
    .slice(0, MAX_LASER_TARGETS);
  const n = Number(raw.dist);
  const out = {};
  if (targets.length) out.targets = targets;
  if (raw.dist !== undefined && raw.dist !== null && raw.dist !== '' && Number.isFinite(n) && n > 0 && n <= MAX_LASER_DIST_M) out.dist = round(n, 2);
  return Object.keys(out).length ? out : null;
}

/**
 * Kennzahlen der Laser-Schüsse eines oder mehrerer Durchgänge:
 * { shots, points, ringHits, ringAvg (oder null), hits1 (1-Punkt-Treffer), misses (0 Punkte mit Lage), unseen (ohne Lage) }
 * Ringtreffer = Schüsse mit 2–10 Punkten (nur die Ringscheibe vergibt mehr als 1 Punkt).
 */
export function summarizeLaserShots(shots) {
  const list = Array.isArray(shots) ? shots : [];
  const ring = list.filter(p => p.s >= 2);
  return {
    shots: list.length,
    points: list.reduce((a, p) => a + p.s, 0),
    ringHits: ring.length,
    ringAvg: ring.length ? ring.reduce((a, p) => a + p.s, 0) / ring.length : null,
    hits1: list.filter(p => p.s === 1).length,
    misses: list.filter(p => p.s === 0 && p.x !== undefined).length,
    unseen: list.filter(p => p.x === undefined).length
  };
}

/** Laser-Schüsse aller Durchgänge (Reihenfolge der Durchgänge). */
export function collectLaserShots(runs) {
  return (Array.isArray(runs) ? runs : []).flatMap(r => (r && Array.isArray(r.laserShots) ? r.laserShots : []));
}

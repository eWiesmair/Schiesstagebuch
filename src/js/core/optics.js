// Stammdaten Optik (Ballistik): Zielfernrohr mit Bildebene, Einheit, Klickwert, Verstellweg und Absehen.
// Zahlen werden als Zahl gespeichert (null = keine Angabe); Winkel in der Einheit der Optik (mrad oder MOA).
import { createId } from './model.js';
import { findReticle } from './reticles.js';
import { MOA_PER_MRAD } from './shotPlot.js';
import { formatPlain } from './format.js';

export const OPTIC_UNITS = [
  { id: 'mrad', label: 'mrad (MIL)' },
  { id: 'moa', label: 'MOA' }
];
export const FOCAL_PLANES = [
  { id: 'ffp', label: 'FFP (1. Bildebene)' },
  { id: 'sfp', label: 'SFP (2. Bildebene)' }
];
const UNIT_IDS = OPTIC_UNITS.map(u => u.id);
const PLANE_IDS = FOCAL_PLANES.map(p => p.id);

const clean = (v, max) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);

// Zahl aus Eingabe oder gespeichertem Wert: Zahl im Bereich, sonst null (leer oder ungültig)
export function toNumberOrNull(value, min, max) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).trim().replace(',', '.'));
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10000) / 10000 : null;
}

/**
 * Winkel-Angabe lesen und in die Einheit der Optik umrechnen: "0,1", "0.1 mrad", "1/10 MIL", "0,25 MOA",
 * "1 cm/100 m" (= 0,1 mrad), "170 cm" (Verstellweg auf 100 m). Liefert { value } (null bei leer) oder null (ungültig).
 */
export function parseAngleText(text, unit = 'mrad') {
  const s = String(text === null || text === undefined ? '' : text).trim().toLowerCase().replace(/^>\s*/, '');
  if (!s) return { value: null };
  const m = s.match(/^(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+))?\s*(mrad|mil|mils|moa|cm(?:\s*\/\s*100\s*m)?)?$/);
  if (!m) return null;
  let n = Number(m[1].replace(',', '.'));
  if (m[2]) n /= Number(m[2]);
  if (!Number.isFinite(n) || n < 0) return null;
  const given = !m[3] ? unit : (m[3] === 'moa' ? 'moa' : 'mrad');
  if (m[3] && m[3].startsWith('cm')) n /= 10; // 1 cm auf 100 m = 0,1 mrad
  const mrad = given === 'moa' ? n / MOA_PER_MRAD : n;
  const out = unit === 'moa' ? mrad * MOA_PER_MRAD : mrad;
  return { value: Math.round(out * 10000) / 10000 };
}

export function sanitizeOptic(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clean(raw.name, 120);
  if (!name) return null;
  const focalPlane = PLANE_IDS.includes(raw.focalPlane) ? raw.focalPlane : 'sfp';
  let magMin = toNumberOrNull(raw.magMin, 0.5, 100);
  let magMax = toNumberOrNull(raw.magMax, 0.5, 100);
  if (magMin !== null && magMax !== null && magMin > magMax) [magMin, magMax] = [magMax, magMin];
  const zeroStop = raw.zeroStop === true;
  const reticle = findReticle(raw.reticleId);
  return {
    id: clean(raw.id, 80) || `opt_${createId()}`,
    name,
    catalogId: OPTIC_CATALOG.some(c => c.catalogId === raw.catalogId) ? raw.catalogId : '',
    focalPlane,
    calibrationMag: focalPlane === 'sfp' ? toNumberOrNull(raw.calibrationMag, 0.5, 100) : null,
    magMin,
    magMax,
    unit: UNIT_IDS.includes(raw.unit) ? raw.unit : 'mrad',
    clickValue: toNumberOrNull(raw.clickValue, 0.001, 10),
    travelElevation: toNumberOrNull(raw.travelElevation, 0, 500),
    travelWindage: toNumberOrNull(raw.travelWindage, 0, 500),
    zeroStop,
    travelAboveZero: zeroStop ? toNumberOrNull(raw.travelAboveZero, 0, 500) : null,
    turretCaps: raw.turretCaps === true,
    reticleId: reticle ? reticle.id : '',
    // eigenes Absehen ohne Katalog-Eintrag: nur der Name (Haltepunkt als Zahl)
    reticleName: reticle ? '' : clean(raw.reticleName, 60),
    remark: clean(raw.remark, 160)
  };
}

// Entfernt leere und doppelte Namen, vergibt fehlende/doppelte IDs; nach Namen sortiert
export function sanitizeOpticList(list) {
  const out = [];
  const names = new Set();
  const ids = new Set();
  (Array.isArray(list) ? list : []).forEach(raw => {
    const o = sanitizeOptic(raw);
    if (!o || names.has(o.name.toLowerCase())) return;
    if (ids.has(o.id)) o.id = `opt_${createId()}`;
    names.add(o.name.toLowerCase());
    ids.add(o.id);
    out.push(o);
  });
  return out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export const unitShort = (unit) => (unit === 'moa' ? 'MOA' : 'mrad');

// Untertitel für Listen: "SFP · 0,1 mrad/Klick · 3–15× · VPA-2 MIL · Zero-Stop"
export function describeOptic(o) {
  if (!o) return '';
  const mag = o.magMin !== null && o.magMax !== null ? (o.magMin === o.magMax ? `${formatPlain(o.magMin)}×` : `${formatPlain(o.magMin)}–${formatPlain(o.magMax)}×`) : '';
  const reticle = findReticle(o.reticleId);
  return [
    o.focalPlane.toUpperCase(),
    o.clickValue !== null ? `${formatPlain(o.clickValue)} ${unitShort(o.unit)}/Klick` : unitShort(o.unit),
    mag,
    reticle ? reticle.name : o.reticleName,
    o.zeroStop ? 'Zero-Stop' : ''
  ].filter(Boolean).join(' · ');
}

/* ------------------------------ Optik-Katalog ------------------------------ */
// Herstellerangaben der Modelle; „Aus Katalog“ füllt das Formular, alle Werte bleiben änderbar.
export const OPTIC_CATALOG = [
  {
    catalogId: 'vo-paragon-3-15x50',
    name: 'Vector Optics Paragon 3-15x50 SFP Gen II (SCOM-25)',
    focalPlane: 'sfp', calibrationMag: 10, magMin: 3, magMax: 15,
    unit: 'mrad', clickValue: 0.1, travelElevation: 26, travelWindage: 26,
    zeroStop: false, travelAboveZero: null, turretCaps: false, reticleId: 'vpa2'
  },
  {
    catalogId: 'vo-constantine-1-8x24',
    name: 'Vector Optics Constantine 1-8x24 (SCFF-60)',
    focalPlane: 'ffp', calibrationMag: null, magMin: 1, magMax: 8,
    unit: 'mrad', clickValue: 0.1, travelElevation: 35, travelWindage: 35,
    zeroStop: false, travelAboveZero: null, turretCaps: true, reticleId: 'vco1-mil',
    // Sehfeld bei 8× in m/100 m – aus dem maßstäblichen Herstellerbild geschätzt (≈ 47 mil); nur für die Ansicht
    fovAtMaxMag: 4.7
  },
  {
    catalogId: 'steiner-ranger6-3-18x56',
    name: 'Steiner Ranger 6 3-18x56 (2024)',
    focalPlane: 'sfp', calibrationMag: null, magMin: 3, magMax: 18,
    unit: 'mrad', clickValue: 0.1, travelElevation: 17, travelWindage: 11,
    zeroStop: true, travelAboveZero: 7.4, turretCaps: true, reticleId: '4a-i'
  },
  {
    // Prismen-Optik 1× (Anleitung „Paragon Prism Scope“ + Shop-Tabelle): Klick 1 MOA, Verstellweg „>100 MOA“,
    // Parallaxe fest 100 yd; Absehen VEP-CDR (nur halten)
    catalogId: 'vo-paragon-1x18-prism',
    name: 'Vector Optics Paragon 1x18 Prism (SCPS-M10)',
    focalPlane: 'ffp', calibrationMag: null, magMin: 1, magMax: 1,
    unit: 'moa', clickValue: 1, travelElevation: 100, travelWindage: 100,
    zeroStop: false, travelAboveZero: null, turretCaps: true, reticleId: 'vep-cdr'
  }
];

export function findCatalogOptic(catalogId) {
  return OPTIC_CATALOG.find(c => c.catalogId === catalogId) || null;
}

// Munitions-Datensätze und Kaliber-Erkennung (reine Funktionen).
import { cleanText, compareAlphanumeric, formatFixed, formatPlain } from './format.js';
import { createId, MS_PER_FPS, sanitizeList, toNumberOrNull } from './util.js';

// Vereinheitlicht Kaliber-Schreibweisen für den Vergleich:
// "9×19" = "9x19" = "9mm Luger" = "9 mm Para", ".22lr" = ".22 LR" = ".22 l.f.B.",
// ".223" = ".223 Rem.", ".308" = ".308 Win" (5,56×45 / 7,62×51 bleiben bewusst eigene Kaliber)
export function normalizeCaliber(raw) {
  let s = String(raw || '').toLowerCase().trim();
  if (!s) return '';
  s = s
    .replace(/[×✕]/g, 'x')
    .replace(/\s+/g, '')
    .replace(/^(kal|cal)\.?/, '')
    .replace(/[.,]/g, '')
    .replace(/(luger|parabellum|para|remington|rem|winchester|win)$/, '');
  const aliases = { '9mm': '9x19', '9x19mm': '9x19', '22lfb': '22lr' };
  return aliases[s] || s;
}

// Kaliber aus dem Waffennamen lesen: bevorzugt das Format "Name - Kaliber",
// sonst typische Kaliber-Schreibweisen im Namen (z. B. "Walther Q5 9mm").
export function extractCaliberFromWeaponName(name) {
  const raw = String(name || '').trim();
  if (!raw) return '';
  const parts = raw.split(/\s+[-–—]\s+/);
  if (parts.length > 1) {
    const last = parts[parts.length - 1].trim();
    if (/\d/.test(last)) return last;
  }
  const m = raw.match(/(?:^|\s)(\.\d{2,3}(?:\s?(?:lr|l\.?f\.?b\.?|acp|wmr|win(?:\s?mag)?|rem|special|spl|magnum|mag|creedmoor))?|\d{1,2}(?:[.,]\d{1,2})?\s?[x×]\s?\d{2,3}(?:\s?mm)?|\d{1,2}(?:[.,]\d)?\s?mm(?:\s?(?:luger|para))?)(?=$|[\s),;])/i);
  return m ? m[1].trim() : '';
}

function findAmmoByName(ammo, name) {
  const key = String(name || '').trim().toLowerCase();
  return key ? (ammo || []).find(a => a.name.toLowerCase() === key) || null : null;
}

// Munition eines Eintrags: über die ID, sonst (ältere Einträge ohne ID) über die Bezeichnung
export function findAmmoForState(ammo, state) {
  const id = state && state.ammoId;
  return (id && (ammo || []).find(a => a.id === id)) || findAmmoByName(ammo, state && state.ammo);
}

// Munition nach Kaliber (Gruppen wie bisher), innerhalb des Kalibers alphanumerisch nach Name
export function sortAmmo(ammo) {
  return [...(ammo || [])].sort((a, b) => normalizeCaliber(a.caliber).localeCompare(normalizeCaliber(b.caliber), 'de')
    || compareAlphanumeric(a.name, b.name));
}

export function createAmmoId() {
  return 'ammo_' + createId();
}

// Liefert '' (leer), eine normalisierte Zahl als String oder null (ungültig)
export function normalizeBulletWeight(value) {
  const s = String(value === null || value === undefined ? '' : value)
    .trim()
    .replace(/\s*(grains|grain|grs|gr)\.?$/i, '')
    .replace(',', '.');
  if (!s) return '';
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0 || n > 1000) return null;
  return String(Math.round(n * 10) / 10);
}

export function formatBulletWeight(weight) {
  return weight ? `${formatPlain(weight)}gr` : '';
}

const GRAMS_PER_GRAIN = 0.06479891;

// "2,59 g" aus grain ('' ohne Gewicht)
export function formatBulletWeightGrams(weight) {
  const n = Number(weight);
  return weight && Number.isFinite(n) && n > 0 ? `${formatFixed(n * GRAMS_PER_GRAIN, 2)} g` : '';
}

/* ------------------------- Geschwindigkeitsklasse ------------------------- */
// Vor allem bei .22 l.f.B. wichtig (HV vs. Standard/Subsonic); short erscheint in der Bezeichnung,
// option in der (schmalen) Auswahl des Formulars
export const AMMO_VELOCITY_CLASSES = [
  { id: 'subsonic', label: 'Subsonic', option: 'Subsonic', short: 'Subsonic', pattern: /subsonic|\bsub\b/i },
  { id: 'standard', label: 'Standard Velocity (SV)', option: 'Standard (SV)', short: 'SV', pattern: /standard\s*velocity|\bsv\b/i },
  { id: 'high', label: 'High Velocity (HV)', option: 'High (HV)', short: 'HV', pattern: /high\s*velocity|\bhv\b/i },
  { id: 'hyper', label: 'Hyper Velocity', option: 'Hyper', short: 'Hyper', pattern: /hyper/i }
];

// Akzeptiert die ID oder übliche Schreibweisen ("HV", "High Velocity", "Standard", "Sub") -> ID oder ''
export function normalizeVelocityClass(value) {
  const s = String(value || '').trim().toLowerCase();
  if (!s) return '';
  const byId = AMMO_VELOCITY_CLASSES.find(c => c.id === s);
  if (byId) return byId.id;
  if (s === 'std' || s === 'standard') return 'standard';
  const byText = AMMO_VELOCITY_CLASSES.find(c => c.pattern.test(s));
  return byText ? byText.id : '';
}

export function velocityClassLabel(id) {
  const c = AMMO_VELOCITY_CLASSES.find(x => x.id === id);
  return c ? c.label : '';
}

/* --------------------------- Mündungsgeschwindigkeit ---------------------- */
// Einheit aus der Angabe oder dem Text ("378 m/s") – Standard fps (wie auf den meisten Packungen)
export function normalizeVelocityUnit(unit, text = '') {
  const s = `${unit || ''} ${text || ''}`.toLowerCase();
  return /m\s*\/\s*s|\bms\b|\bmps\b/.test(s) ? 'm/s' : 'fps';
}

// Liefert '' (leer), eine ganze Zahl als String oder null (ungültig)
export function normalizeVelocity(value) {
  const s = String(value === null || value === undefined ? '' : value)
    .trim()
    .replace(/\s*(fps|ft\/s|m\/s|ms|mps)\.?$/i, '')
    .replace(/(\d)[.'\s](\d{3})$/, '$1$2') // 1.130 / 1,130 als Tausendertrennung
    .replace(/(\d),(\d{3})$/, '$1$2')
    .replace(',', '.');
  if (!s) return '';
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0 || n > 5000) return null;
  return String(Math.round(n));
}

// "1240 fps (378 m/s)" bzw. "378 m/s (1240 fps)"
export function formatVelocity(velocity, unit) {
  const n = Number(velocity);
  if (!velocity || !Number.isFinite(n)) return '';
  return unit === 'm/s'
    ? `${n} m/s (${Math.round(n / MS_PER_FPS)} fps)`
    : `${n} fps (${Math.round(n * MS_PER_FPS)} m/s)`;
}

// Stück pro Packung: '' (leer), ganze Zahl als String oder null (ungültig)
export function normalizePackSize(value) {
  const s = String(value === null || value === undefined ? '' : value).trim().replace(/\s*(stk|stück|schuss|rds|rounds)\.?$/i, '');
  if (!s) return '';
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= 1 && n <= 10000 ? String(n) : null;
}

/* ------------------------------ Bezeichnung ------------------------------- */
// Kürzel der Geschwindigkeitsklasse – entfällt, wenn Produktlinie/Geschosstyp sie schon nennt
function velocityShort(rec) {
  const c = AMMO_VELOCITY_CLASSES.find(x => x.id === rec.velocityClass);
  if (!c) return '';
  return c.pattern.test(`${rec.product || ''} ${rec.bulletType || ''}`) ? '' : c.short;
}

// Bezeichnung: "Hersteller Produktlinie Kaliber Gewicht Geschosstyp Klasse (Los …)",
// z. B. "S&B 9×19 124gr FMJ", "SK Rifle Match .22 LR SV (Los 19260/23554)".
// Das Los gehört zur Bezeichnung, damit jedes Los ein eigener Datensatz sein kann.
export function buildAmmoLabel(rec) {
  const base = [rec.manufacturer, rec.product, rec.caliber, formatBulletWeight(rec.bulletWeight), rec.bulletType, velocityShort(rec)]
    .map(v => String(v || '').trim())
    .filter(Boolean)
    .join(' ');
  const lot = String(rec.lotNo || '').trim();
  return base && lot ? `${base} (Los ${lot})` : base;
}

// Zusatzangaben für Listen und die Auswahl: "40gr / 2,59 g · High Velocity (HV) · V0 1240 fps (378 m/s) · …"
export function describeAmmoDetails(rec) {
  if (!rec) return '';
  const weight = rec.bulletWeight ? `${formatBulletWeight(rec.bulletWeight)} / ${formatBulletWeightGrams(rec.bulletWeight)}` : '';
  const v0 = formatVelocity(rec.velocity, rec.velocityUnit);
  return [
    weight,
    velocityClassLabel(rec.velocityClass),
    v0 ? `V0 ${v0}` : '',
    rec.articleNo ? `Art.-Nr. ${rec.articleNo}` : '',
    rec.packSize ? `${rec.packSize} Stk./Packung` : '',
    rec.remark
  ].map(v => String(v || '').trim()).filter(Boolean).join(' · ');
}

export function sanitizeAmmoRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const velocity = normalizeVelocity(raw.velocity) || '';
  const rec = {
    id: cleanText(raw.id, 80) || createAmmoId(),
    manufacturer: cleanText(raw.manufacturer, 60),
    product: cleanText(raw.product, 60),
    caliber: cleanText(raw.caliber, 40),
    bulletType: cleanText(raw.bulletType, 60),
    bulletWeight: normalizeBulletWeight(raw.bulletWeight) || '',
    velocityClass: normalizeVelocityClass(raw.velocityClass),
    velocity,
    velocityUnit: normalizeVelocityUnit(raw.velocityUnit, typeof raw.velocity === 'string' ? raw.velocity : ''),
    articleNo: cleanText(raw.articleNo, 40),
    lotNo: cleanText(raw.lotNo, 40),
    packSize: normalizePackSize(raw.packSize) || '',
    remark: cleanText(raw.remark, 160)
  };
  const ballistics = sanitizeAmmoBallistics(raw.ballistics);
  if (ballistics) rec.ballistics = ballistics;
  rec.name = buildAmmoLabel(rec);
  return rec.name ? rec : null;
}

/* ------------------------------- Ballistik -------------------------------- */
// Luftwiderstand: G1/G7 mit BC (lb/in²); „kk“ = eigenes Modell für .22 lr (BC optional)
const DRAG_MODELS = [
  { id: 'g1', label: 'G1' },
  { id: 'g7', label: 'G7' },
  { id: 'kk', label: 'KK-Modell (.22 lr)' }
];
const DRAG_IDS = DRAG_MODELS.map(d => d.id);

// { dragModel, bc, bulletLengthMm, bulletDiameterMm, testBarrelMm, tempCoef, geeM? } oder null (keine Angaben).
// tempCoef = Änderung der V0 in m/s je °C; geeM = GEE laut Hersteller in m (nur zum Vergleich, nur gespeichert, wenn angegeben).
export function sanitizeAmmoBallistics(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const b = {
    dragModel: DRAG_IDS.includes(raw.dragModel) ? raw.dragModel : '',
    bc: toNumberOrNull(raw.bc, 0.01, 2),
    bulletLengthMm: toNumberOrNull(raw.bulletLengthMm, 1, 100),
    bulletDiameterMm: toNumberOrNull(raw.bulletDiameterMm, 1, 30),
    testBarrelMm: toNumberOrNull(raw.testBarrelMm, 50, 2000),
    tempCoef: toNumberOrNull(raw.tempCoef, 0, 10)
  };
  const gee = toNumberOrNull(raw.geeM, 10, 1000);
  if (gee !== null) b.geeM = Math.round(gee);
  const any = b.dragModel || Object.entries(b).some(([k, v]) => k !== 'dragModel' && v !== null);
  return any ? b : null;
}

// "G1 0,120 · Geschoss 12,7 mm · Ø 5,7 mm · Testlauf 610 mm · 0,8 m/s je °C"
export function describeAmmoBallistics(b) {
  if (!b) return '';
  const model = DRAG_MODELS.find(d => d.id === b.dragModel);
  return [
    [model ? (b.dragModel === 'kk' ? 'KK-Modell' : model.label) : '', b.bc !== null ? `BC ${formatPlain(b.bc)}` : ''].filter(Boolean).join(' '),
    b.bulletLengthMm !== null ? `Geschoss ${formatPlain(b.bulletLengthMm)} mm` : '',
    b.bulletDiameterMm !== null ? `Ø ${formatPlain(b.bulletDiameterMm)} mm` : '',
    b.testBarrelMm !== null ? `Testlauf ${formatPlain(b.testBarrelMm)} mm` : '',
    b.tempCoef !== null ? `${formatPlain(b.tempCoef)} m/s je °C` : '',
    b.geeM ? `GEE ${b.geeM} m` : ''
  ].filter(Boolean).join(' · ');
}

export function sanitizeAmmoList(list) {
  return sanitizeList(list, sanitizeAmmoRecord, { newId: createAmmoId });
}

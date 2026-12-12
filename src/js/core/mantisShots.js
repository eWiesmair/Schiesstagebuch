// MantisX-Einzelschüsse eines Durchgangs (aus der …-shots.csv des MantisX-Exports): Lesen, Normalisierung und
// Tabellen-Spalten. Reine Funktionen ohne DOM.
//
// Gespeichert je Schuss (kurze Schlüssel, leere Angaben entfallen; Reihenfolge = Zeitpunkt im Export):
//   s  Score 0–100                         (Spalte „Score“)
//   p  Fehlerbild als Code, z. B. „HEELING“ (Spalte „Problem“; deutsche Bezeichnung über sensorProblemLabel)
//   sp Split in s                           (Spalte „Split“; 0 = erster Schuss → entfällt)
//   a  Winkel in °                          (Spalte „Angle“; Richtung der Bewegung beim Schuss)
//   dr Ziehzeit in s                        (Spalte „Holster-Total Time“, nur Ziehübungen)
//   rt Erholzeit nach dem Rückstoß in s     (Spalte „Recovery Time“, nur live fire)
//   ra Rückstoß-Winkel in °                 (Spalte „Recoil Angle“, nur live fire)
//   rw Rückstoß-Breite                      (Spalte „Recoil Width“, nur live fire)
//   mr Mündungshub                          (Spalte „Muzzle Rise“, nur live fire)
// Einheiten der Rückstoß-Werte sind nicht an einem echten Live-Fire-Export geprüft (Anzeige ohne Einheit).

// Höchstzahl gespeicherter Einzelschüsse je Durchgang (darüber wird abgeschnitten)
export const MAX_MANTIS_SHOTS = 1000;
const MAX_VALUE = 99999;
const MAX_ANGLE = 360;

const round = (n, digits) => Math.round(n * 10 ** digits) / 10 ** digits;
const num = (v) => {
  if (v === undefined || v === null) return NaN;
  const s = String(v).trim();
  if (!s) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};

// Zahlenfelder: Schlüssel → { Spalte im Export, Nachkommastellen, kleinster Wert, 0 entfällt }
const NUMBER_FIELDS = {
  s: { column: 'Score', digits: 1, min: 0, max: 100, dropZero: false },
  sp: { column: 'Split', digits: 2, min: 0, max: MAX_VALUE, dropZero: true },
  a: { column: 'Angle', digits: 1, min: 0, max: MAX_ANGLE, dropZero: false },
  dr: { column: 'Holster-Total Time', digits: 2, min: 0, max: MAX_VALUE, dropZero: true },
  rt: { column: 'Recovery Time', digits: 2, min: 0, max: MAX_VALUE, dropZero: false },
  ra: { column: 'Recoil Angle', digits: 1, min: -MAX_VALUE, max: MAX_VALUE, dropZero: false },
  rw: { column: 'Recoil Width', digits: 2, min: -MAX_VALUE, max: MAX_VALUE, dropZero: false },
  mr: { column: 'Muzzle Rise', digits: 2, min: -MAX_VALUE, max: MAX_VALUE, dropZero: false }
};

function cleanNumber(value, { digits, min, max, dropZero }) {
  const n = num(value);
  if (!Number.isFinite(n) || n < min || n > max || (dropZero && n === 0)) return undefined;
  return round(n, digits);
}

// Fehlerbild-Code wie bei den Fehlerbildern je Durchgang (normalizeSensorProblems)
export function normalizeMantisProblemCode(value) {
  const code = String(value === undefined || value === null ? '' : value).trim().toUpperCase().replace(/\s+/g, ' ').slice(0, 40);
  return code && /^[A-Z0-9 ._-]+$/.test(code) ? code : '';
}

function cleanShot(read) {
  const shot = {};
  Object.entries(NUMBER_FIELDS).forEach(([key, def]) => {
    const v = cleanNumber(read(key, def), def);
    if (v !== undefined) shot[key] = v;
  });
  const p = normalizeMantisProblemCode(read('p', { column: 'Problem' }));
  if (p) shot.p = p;
  return shot;
}

/** Ein Schuss aus einer Zeile der …-shots.csv (Spaltennamen wie im Export). */
export function readMantisShot(row) {
  return cleanShot((key, def) => (row ? row[def.column] : undefined));
}

/** Gespeicherte Einzelschüsse prüfen (höchstens MAX_MANTIS_SHOTS); ohne Schüsse null. */
export function normalizeMantisShots(list) {
  if (!Array.isArray(list)) return null;
  const out = list
    .filter(raw => raw && typeof raw === 'object' && !Array.isArray(raw))
    .slice(0, MAX_MANTIS_SHOTS)
    .map(raw => cleanShot((key) => raw[key]));
  return out.length ? out : null;
}

// Spalten der Tabelle in der Eintragsansicht (unit: 's', '°' oder '' = ohne Einheit)
export const MANTIS_SHOT_COLUMNS = [
  { key: 's', label: 'Score', unit: '', always: true },
  { key: 'p', label: 'Fehlerbild', unit: '', always: true },
  { key: 'sp', label: 'Split', unit: 's' },
  { key: 'dr', label: 'Ziehzeit', unit: 's' },
  { key: 'a', label: 'Winkel', unit: '°' },
  { key: 'rt', label: 'Erholzeit', unit: 's' },
  { key: 'ra', label: 'Rückstoß-Winkel', unit: '°' },
  { key: 'rw', label: 'Rückstoß-Breite', unit: '' },
  { key: 'mr', label: 'Mündungshub', unit: '' }
];

/** Spalten mit Werten: nur die, in denen mindestens ein Schuss einen Wert hat (Score und Fehlerbild immer). */
export function mantisShotColumns(shots) {
  const list = Array.isArray(shots) ? shots : [];
  return MANTIS_SHOT_COLUMNS
    .filter(c => c.always || list.some(s => s && s[c.key] !== undefined))
    .map(({ key, label, unit }) => ({ key, label, unit }));
}

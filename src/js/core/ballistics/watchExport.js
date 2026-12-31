// „Für Uhr kopieren“: alle rechenbaren Kombinationen als kurzer Text für die Uhr-App „Ballistik“ (Garmin), zum
// Einfügen in Garmin Connect bei den Einstellungen der App. Die Uhr rechnet selbst (Rechengrundlage samt Abgleich).
// Format „STB1“ (docs/Garmin-Ballistik-Konzept.md, Abschnitt 5): Datensätze durch „|“, Werte durch „;“, Listen in
// einem Wert durch „,“. Zahlen mit Punkt, leerer Wert = keine Angabe. Erster Datensatz: STB1;Datum;Anzahl.
// parseWatchText ist die Gegenrichtung (Test und Vorlage für die Uhr-App).
import { comboRowText } from '../combos.js';
import { availableModes, defaultGrid, defaultMode, magRange, opticReticle, sanitizeGrid, usableClick } from './hold.js';
import { buildSetup } from './shots.js';

export const WATCH_FORMAT = 'STB1';
const NAME_MAX = 20;
const SUB_MAX = 32;
const MODE_LETTERS = { turret: 't', reticle: 'r', combined: 'c' };
const LETTER_MODES = { t: 'turret', r: 'reticle', c: 'combined' };

// Trennzeichen aus Namen entfernen, Länge begrenzen (zu lang: am letzten Leerzeichen kürzen)
function cleanName(s, max) {
  const t = String(s || '').replace(/[;|,:\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 1);
  const space = cut.lastIndexOf(' ');
  return (space > max / 2 ? cut.slice(0, space) : t.slice(0, max)).trim();
}
const finite = (n) => typeof n === 'number' && Number.isFinite(n);
// Zahl kurz: gerundet, ohne überflüssige Nullen; keine Angabe → leer
const n = (v, digits) => (finite(v) ? String(Number(v.toFixed(digits))) : '');
const num = (s) => (s === '' || s === undefined ? null : Number(s));

/** Entfernungen auf der Uhr: Schritt nach E1 (kurzer Fleck bis 75 m: 5 m, sonst 10 m), Bereich aus dem Tafel-Raster. */
export function watchDistance(combo, grid) {
  const g = grid ? sanitizeGrid(grid, combo.zeroDistanceM) : defaultGrid(combo.zeroDistanceM);
  return { step: finite(combo.zeroDistanceM) && combo.zeroDistanceM <= 75 ? 5 : 10, min: g.from, max: g.to };
}

function comboRecord(combo, refs, setup, optic, calc) {
  const row = comboRowText(combo, refs);
  const ret = opticReticle(optic);
  const modes = availableModes(optic);
  const wanted = (calc.modes && calc.modes[combo.id]) || defaultMode(optic);
  const mode = modes.includes(wanted) ? wanted : 'turret';
  const range = magRange(optic);
  const spin = setup.spin;
  const dist = watchDistance(combo, calc.grids && calc.grids[combo.id]);
  return [
    cleanName(row.title, NAME_MAX),
    cleanName(optic.name, SUB_MAX),
    setup.dragModel,
    n(setup.bc, 4),
    n(setup.v0Ref, 1),
    n(setup.v0RefTempC, 1),
    n(setup.tempCoef, 3),
    n(setup.sightHeight * 1000, 1),
    n(setup.zeroRange, 0),
    n(setup.zeroWeather.tempC, 1),
    n(setup.zeroWeather.pressureHpa, 2),
    n(setup.zeroWeather.humidity, 0),
    n(setup.massGr, 1),
    spin ? [n(spin.lengthMm, 2), n(spin.diameterMm, 3), n(spin.twistIn, 2), spin.twistDir === 'left' ? 'l' : 'r'].join(',') : '',
    setup.optic.unit === 'moa' ? 'moa' : 'mrad',
    n(usableClick(optic), 4),
    ret.focalPlane === 'ffp' ? 'ffp' : 'sfp',
    n(ret.calibrationMag, 1),
    [n(range.min, 1), n(range.max, 1)].join(','),
    MODE_LETTERS[mode],
    modes.map(m => MODE_LETTERS[m]).join(''),
    // die Uhr liest Fallpunkte in mrad
    ((ret.unit === 'mrad' && ret.bdc) || []).map(b => `${cleanName(b.label || b.name, 12)}:${n(b.mrad, 2)}`).join(','),
    optic.zeroStop && finite(optic.travelAboveZero) ? n(optic.travelAboveZero, 2) : '',
    [dist.step, dist.min, dist.max].join(',')
  ].join(';');
}

/**
 * Text für die Uhr aus allen Kombinationen. refs = { weapons, optics, ammo }; calc = gemerkte Eingaben des Rechners
 * (Ausgabe und Tafel-Raster je Kombination, nur dieses Gerät); date = Stand (YYYY-MM-DD).
 * Liefert { text, included: [Name], skipped: [{ name, missing: [..] }], bytes }; text = '' ohne rechenbare Kombination.
 */
export function buildWatchText(combos, refs, { calc = {}, date = '' } = {}) {
  const records = [];
  const included = [];
  const skipped = [];
  for (const combo of combos || []) {
    const row = comboRowText(combo, refs);
    const name = combo.name || row.title;
    const built = buildSetup(combo, refs);
    if (!built.ok) { skipped.push({ name, missing: built.missing }); continue; }
    const optic = (refs.optics || []).find(o => o.id === combo.opticId);
    records.push(comboRecord(combo, refs, built.setup, optic, calc));
    included.push(name);
  }
  if (!records.length) return { text: '', included, skipped, bytes: 0 };
  const text = [[WATCH_FORMAT, date, records.length].join(';'), ...records].join('|');
  return { text, included, skipped, bytes: new TextEncoder().encode(text).length };
}

/**
 * Gegenrichtung: Text der Uhr lesen. Liefert { date, combos: [{ name, sub (Name der Optik), setup, optic, mode, modes,
 * bdc, travelAboveZero, distance }] } oder null, wenn der Text kein STB1 ist. setup hat die Form von buildSetup().setup
 * (Klickwert: null bei Absehen „nur halten“).
 */
export function parseWatchText(text) {
  const [head, ...records] = String(text || '').trim().split('|');
  const [format, date, count] = (head || '').split(';');
  if (format !== WATCH_FORMAT || Number(count) !== records.length) return null;
  const combos = records.map((rec) => {
    const f = rec.split(';');
    const [len, dia, twist, dir] = f[13] ? f[13].split(',') : [];
    const [magMin, magMax] = f[18].split(',').map(num);
    const [step, min, max] = f[23].split(',').map(Number);
    const unit = f[14];
    return {
      name: f[0],
      sub: f[1],
      setup: {
        dragModel: f[2],
        bc: num(f[3]),
        massGr: num(f[12]),
        v0Ref: num(f[4]),
        v0RefTempC: num(f[5]),
        tempCoef: num(f[6]),
        sightHeight: num(f[7]) / 1000,
        zeroRange: num(f[8]),
        zeroWeather: { tempC: num(f[9]), pressureHpa: num(f[10]), humidity: num(f[11]) },
        spin: f[13] ? { massGr: num(f[12]), lengthMm: num(len), diameterMm: num(dia), twistIn: num(twist), twistDir: dir === 'l' ? 'left' : 'right' } : null,
        optic: { unit, clickValue: num(f[15]) }
      },
      optic: { unit, clickValue: num(f[15]), focalPlane: f[16], calibrationMag: num(f[17]), magMin, magMax },
      mode: LETTER_MODES[f[19]],
      modes: f[20].split('').map(l => LETTER_MODES[l]),
      bdc: f[21] ? f[21].split(',').map(p => { const i = p.lastIndexOf(':'); return { label: p.slice(0, i), mrad: Number(p.slice(i + 1)) }; }) : [],
      travelAboveZero: num(f[22]),
      distance: { step, min, max }
    };
  });
  return { date, combos };
}

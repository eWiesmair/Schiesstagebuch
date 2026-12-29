// Munition per Link anlegen (KI-Munitionsdaten, Nutzer 2026-12-29): Die KI sucht die Herstellerdaten und antwortet mit
//   …/Schiesstagebuch.html#munition?v=1&hersteller=S%26B&kaliber=9%C3%9719&typ=FMJ&gr=124&v0=360&einheit=ms&quelle=example.com
// Der Link füllt nur das Formular „Neue Munition“ (bzw. das der vorhandenen); gespeichert wird erst mit „Speichern“ (E1 A).
// Ein Link je Munition (E5 A). Werte ohne Herstellerangabe lässt die KI weg (E3 A), die Quelle kommt in die Bemerkung (E4 A).
// Die Daten stehen nach dem „#“ und werden daher nicht an den Server übertragen.
import { buildAmmoLabel, normalizeBulletWeight, normalizeCaliber, normalizePackSize, normalizeVelocity, normalizeVelocityClass, sanitizeAmmoBallistics } from './ammo.js';
import { COMMON_AMMO_MANUFACTURERS, COMMON_CALIBERS } from './constants.js';
import { cleanText } from './format.js';
import { toNumberOrNull } from './util.js';

const AMMO_LINK_PREFIX = '#munition';
const AMMO_LINK_VERSION = 1;
const REMARK_MAX = 160;

/** Felder der Munition (Formular und Datensatz), in der Reihenfolge des Formulars */
export const AMMO_TEXT_FIELDS = ['manufacturer', 'product', 'caliber', 'bulletType', 'bulletWeight', 'velocityClass', 'velocity', 'velocityUnit',
  'packSize', 'articleNo', 'lotNo', 'remark'];
/** Ballistik-Angaben: Feld → [kleinster, größter Wert, Bezeichnung] (Grenzen wie core/ammo.js: sanitizeAmmoBallistics) */
const BALLISTICS_LIMITS = {
  bc: [0.01, 2, 'BC'], bulletLengthMm: [1, 100, 'Geschosslänge'], bulletDiameterMm: [1, 30, 'Durchmesser'], testBarrelMm: [50, 2000, 'Testlauf'],
  tempCoef: [0, 10, 'Temperatureinfluss']
};
const DRAG_MODELS = ['g1', 'g7', 'kk'];

export const isAmmoLink = (hash) => /^#munition\?/i.test(String(hash || ''));

/**
 * Munitions-Link aus eingefügtem Text holen (ganze Adresse, nur „#munition?…“ oder „munition?…“, auch mitten in einer
 * KI-Antwort, mit &amp; oder URL-kodiert in einer Weiterleitung). Liefert „#munition?…“ oder ''.
 */
export function extractAmmoLink(text) {
  const find = (src) => {
    const m = String(src || '').replace(/&amp;/gi, '&').match(/#?munition\?[^\s`'"<>()[\]]+/i);
    return m ? `#${m[0].replace(/^#/, '')}`.replace(/[.,;:!]+$/, '') : '';
  };
  const direct = find(text);
  if (direct) return direct;
  try {
    return find(decodeURIComponent(String(text || '')));
  } catch {
    return '';
  }
}

/** Quelle als kurze Adresse: „https://www.example.com/datenblatt“ → „example.com“ */
export function normalizeSource(raw) {
  return cleanText(raw, 200).replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '').replace(/[/?#].*$/, '').slice(0, 60);
}

/** Text der Quelle in der Bemerkung */
export const sourceNote = (source) => (source ? `Daten: ${source} (KI)` : '');

/**
 * Link-Teil nach „#“ auslesen. Ergebnis: { ok: true, values: Felder wie im Formular (Texte, ballistics: Zahlen bzw. null),
 * dropped: [Bezeichnungen ungültiger Werte], source } oder { ok: false, error: 'Text' }.
 */
export function parseAmmoLink(hash) {
  if (!isAmmoLink(hash)) return { ok: false, error: 'Kein Munitions-Link.' };
  let params;
  try {
    params = new URLSearchParams(String(hash).slice(AMMO_LINK_PREFIX.length + 1));
  } catch {
    return { ok: false, error: 'Der Munitions-Link ist beschädigt.' };
  }
  if (Number(params.get('v') || AMMO_LINK_VERSION) > AMMO_LINK_VERSION) {
    return { ok: false, error: 'Der Munitions-Link stammt aus einer neueren App-Version. Bitte aktualisiere die App.' };
  }
  const dropped = [];
  // Zahl mit Prüfung: ungültige Angaben fallen weg und werden genannt
  const checked = (raw, normalize, label) => {
    if (raw === null || !String(raw).trim()) return '';
    const value = normalize(String(raw).trim());
    if (value === null || value === '') { dropped.push(label); return ''; }
    return value;
  };
  const v0Raw = params.get('v0');
  const unitRaw = String(params.get('einheit') || '').trim().toLowerCase();
  const classRaw = params.get('klasse');
  const source = normalizeSource(params.get('quelle'));
  const values = {
    manufacturer: cleanText(params.get('hersteller'), 60),
    product: cleanText(params.get('produkt'), 60),
    caliber: cleanText(params.get('kaliber'), 40),
    bulletType: cleanText(params.get('typ'), 60),
    bulletWeight: checked(params.get('gr'), normalizeBulletWeight, 'Gewicht'),
    velocityClass: checked(classRaw, normalizeVelocityClass, 'Geschwindigkeit'),
    velocity: checked(v0Raw, normalizeVelocity, 'V0'),
    velocityUnit: /^(ms|m\/s|mps)$/.test(unitRaw) || /m\s*\/\s*s/i.test(String(v0Raw || '')) ? 'm/s' : 'fps',
    packSize: checked(params.get('stk'), normalizePackSize, 'Stück / Packung'),
    articleNo: cleanText(params.get('artnr'), 40),
    lotNo: cleanText(params.get('los'), 40),
    remark: [cleanText(params.get('bem'), REMARK_MAX), sourceNote(source)].filter(Boolean).join(' · ').slice(0, REMARK_MAX)
  };
  const modelRaw = String(params.get('modell') || '').trim().toLowerCase();
  if (modelRaw && !DRAG_MODELS.includes(modelRaw)) dropped.push('Luftwiderstand');
  const raw = { dragModel: DRAG_MODELS.includes(modelRaw) ? modelRaw : '' };
  const ballisticsRaw = {
    bc: params.get('bc'), bulletLengthMm: params.get('laenge'), bulletDiameterMm: params.get('d'), testBarrelMm: params.get('testlauf'), tempCoef: params.get('tk')
  };
  for (const [key, [min, max, label]] of Object.entries(BALLISTICS_LIMITS)) {
    raw[key] = checked(ballisticsRaw[key], (s) => toNumberOrNull(s, min, max), label);
  }
  const ballistics = sanitizeAmmoBallistics(raw);
  if (ballistics) values.ballistics = ballistics;
  if (!values.manufacturer && !values.caliber) return { ok: false, error: 'Der Munitions-Link enthält weder Hersteller noch Kaliber.' };
  return { ok: true, values, dropped, source };
}

/* ----------------------------- Schreibweisen der Stammdaten ----------------------------- */

const looseKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9äöüß]/g, '');

/**
 * Schreibweisen der eigenen Stammdaten übernehmen (E6 A, auch bei einem veralteten Auftrag): „9mm Luger“ → „9×19“, wenn
 * die eigene Munition oder Waffe so heißt; Hersteller und Geschosstyp ohne Rücksicht auf Groß-/Kleinschreibung und Zeichen.
 * known: { calibers, manufacturers, bulletTypes } – Listen mit Texten, die ersten Treffer gelten.
 */
export function adoptSpelling(values, known = {}) {
  const pick = (value, list, keyOf) => {
    const key = keyOf(value);
    return (key && (list || []).find(item => keyOf(item) === key)) || value;
  };
  return {
    ...values,
    caliber: pick(values.caliber, known.calibers, normalizeCaliber),
    manufacturer: pick(values.manufacturer, known.manufacturers, looseKey),
    bulletType: pick(values.bulletType, known.bulletTypes, looseKey)
  };
}

/** Schreibweisen für Auftrag und Abgleich: eigene zuerst, dann die üblichen (ohne Doppelte) */
export function knownSpellings({ ammo = [], weapons = [] } = {}) {
  const unique = (list, keyOf) => {
    const seen = new Set();
    return list.map(v => String(v || '').trim()).filter(v => {
      const key = keyOf(v);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  return {
    calibers: unique([...ammo.map(a => a.caliber), ...weapons.flatMap(w => w.calibers || []), ...COMMON_CALIBERS], normalizeCaliber),
    manufacturers: unique([...ammo.map(a => a.manufacturer), ...COMMON_AMMO_MANUFACTURERS], looseKey),
    bulletTypes: unique(ammo.map(a => a.bulletType), looseKey)
  };
}

/* ----------------------------------- Vorhandene Munition ----------------------------------- */

const labelKey = (rec) => buildAmmoLabel(rec).toLowerCase();

/**
 * Vorhandene Munition mit gleicher Bezeichnung (E2) oder null. Nennt der Link kein Los, passt auch die einzige
 * Munition, die sich nur im Los unterscheidet.
 */
export function findMatchingAmmo(list, values) {
  const key = labelKey(values);
  const exact = (list || []).find(a => labelKey(a) === key);
  if (exact || values.lotNo) return exact || null;
  const sameBase = (list || []).filter(a => labelKey({ ...a, lotNo: '' }) === key);
  return sameBase.length === 1 ? sameBase[0] : null;
}

const ballisticsKeys = ['dragModel', ...Object.keys(BALLISTICS_LIMITS)];
const filled = (v) => v !== null && v !== undefined && v !== '';

/**
 * Formularstand aus dem Link: neu (base = null) oder vorhandene Munition mit den Werten der KI (E2 A). Die KI-Werte gehen
 * vor, leere lassen den vorhandenen Wert; die Quelle wird an eine eigene Bemerkung angehängt. Liefert { rec, changed }:
 * rec mit allen Formularfeldern und ballistics, changed = geänderte Felder (Ballistik als „ballistics.bc“ usw.).
 */
export function mergeAmmoValues(base, values) {
  const rec = {};
  const changed = [];
  for (const key of AMMO_TEXT_FIELDS) {
    const old = String((base && base[key]) || (key === 'velocityUnit' ? 'fps' : ''));
    let next = filled(values[key]) ? String(values[key]) : old;
    if (key === 'velocityUnit') next = filled(values.velocity) ? values.velocityUnit : old; // Einheit gehört zur V0 aus dem Link
    if (key === 'remark' && old && filled(values.remark)) {
      next = old.includes(values.remark) ? old : `${old} · ${values.remark}`.slice(0, REMARK_MAX);
    }
    rec[key] = next;
    if (next !== old) changed.push(key);
  }
  const oldB = (base && base.ballistics) || {};
  const newB = values.ballistics || {};
  const merged = {};
  for (const key of ballisticsKeys) {
    const value = filled(newB[key]) ? newB[key] : (filled(oldB[key]) ? oldB[key] : (key === 'dragModel' ? '' : null));
    merged[key] = value;
    if (filled(newB[key]) && newB[key] !== oldB[key]) changed.push(`ballistics.${key}`);
  }
  const ballistics = sanitizeAmmoBallistics(merged);
  if (ballistics) rec.ballistics = ballistics;
  return { rec, changed };
}

/* --------------------------------------- KI-Auftrag --------------------------------------- */

const listLine = (list, max) => list.slice(0, max).join(', ');

/** Auftrag für die KI-App (Einstellungen → Funktionen → KI-Munitionsdaten). spellings: aus knownSpellings */
export function buildAmmoInstructions(appUrl, spellings = knownSpellings()) {
  return `# Aufgabe
Du legst Munition für mein Schießtagebuch an. Ich nenne dir eine Munition oder schicke ein Foto der Packung. Du suchst die Daten des Herstellers und antwortest mit einer kurzen Liste und einem Link, der die Munition in der App anlegt.
Genauigkeit geht vor Vollständigkeit: Erfinde und schätze nie einen Wert. Was du in keiner verlässlichen Quelle findest, lässt du weg und nennst es unter „Nicht gefunden“.

# Was ich dir schicke
- Einen Namen, zum Beispiel „Hersteller 9mm 124gr FMJ“ oder „Hersteller Match .22 lr“.
- Oder ein Foto der Packung. Lies Hersteller, Produktlinie, Kaliber, Geschoss, Gewicht, Artikel-Nr. und Los-Nr. ab.
Nenne ich mehrere Munitionen, antwortest du je Munition mit eigener Liste und eigenem Link.
Passen mehrere Produkte (zum Beispiel verschiedene Gewichte), frag kurz nach und gib noch keinen Link aus.

# Quellen
1. Website oder Datenblatt des Herstellers
2. Katalog des Herstellers
3. Händlerseite, die die Herstellerangaben wiedergibt
Keine Foren, keine Nachladedaten, keine Werte anderer Munition. Die Los-Nr. kommt nur vom Foto.

# Werte
- Hersteller: übliche Kurzform. Passt einer davon, genau diese Schreibweise: ${listLine(spellings.manufacturers, 40)}
- Kaliber: Passt eines davon, genau diese Schreibweise: ${listLine(spellings.calibers, 40)}
- Produktlinie: nur, wenn der Hersteller eine nennt, zum Beispiel „Match“.
- Geschosstyp: übliches Kürzel wie FMJ, JHP, LRN, HPBT.
- Gewicht: in grain.
- Geschwindigkeitsklasse: nur bei Randfeuer (.22 lr), subsonic, standard, high oder hyper.
- V0: wie vom Hersteller angegeben, in fps oder m/s, nicht umrechnen.
- Testlauf: Lauflänge, für die die V0 gilt, in mm (Zoll × 25,4).
- BC: nur, wenn veröffentlicht, mit dem Modell G1 oder G7 wie angegeben.
- Geschosslänge und Durchmesser in mm, Temperatureinfluss in m/s je °C: nur, wenn angegeben.
- Stück je Packung und Artikel-Nr.

# Antwort
Kurz und immer in dieser Form (Werte nur als Beispiel):

**Hersteller 9×19 124gr FMJ**
Kaliber: 9×19
Geschoss: FMJ, 124 gr
V0: 360 m/s, Testlauf 150 mm
BC: G1 0,145
Packung: 50 Stück, Art.-Nr. 123456
Quelle: example.com
Nicht gefunden: Geschosslänge, Temperatureinfluss

[Im Schießtagebuch anlegen](LINK)

Danach denselben Link noch einmal als reinen Text in einem Codeblock.

# Link
${appUrl}${AMMO_LINK_PREFIX}?v=${AMMO_LINK_VERSION}&hersteller=HERSTELLER&produkt=PRODUKTLINIE&kaliber=KALIBER&typ=GESCHOSSTYP&gr=GEWICHT&klasse=KLASSE&v0=V0&einheit=EINHEIT&testlauf=TESTLAUF&modell=MODELL&bc=BC&laenge=LAENGE&d=DURCHMESSER&tk=TEMPERATUR&stk=STUECK&artnr=ARTIKELNR&los=LOSNR&quelle=QUELLE
- Großbuchstaben durch die Werte ersetzen. Fehlt ein Wert, den Teil samt „&“ weglassen.
- Texte URL-kodieren: Leerzeichen %20, & %26, × %C3%97.
- Zahlen ohne Einheit, Punkt als Dezimalzeichen.
- einheit: fps oder ms. modell: g1 oder g7.
- quelle: nur die Adresse der Website, zum Beispiel example.com.

# Kontrolle
Prüfe vor dem Senden: Jeder Wert im Link steht auch in der Liste, kein Wert ist geschätzt, der Link hat keine Leerzeichen.`;
}

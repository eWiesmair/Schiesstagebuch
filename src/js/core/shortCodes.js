// Kürzel der Stammdaten (Nutzer 2026-12-25: „ein Key für alles“): je Waffe, Kaliber, Schießstand, Wertungsmodus und Munition ein kurzes
// Kürzel. Daraus setzt sich der Schlüssel der Scheibenkarten zusammen – fünf Teile:
// Waffe-Kaliber-Stand-Distanz-Wertungsmodus, z. B. „CS2-K-FSV-25-P10“; bei IPSC vier, ohne Distanz: „CS2-K-FSV-IPMI“
// (Munition gehört nicht dazu, siehe core/cards.js). Dahinter stehen die Zusätze der Karte, z. B. „/KH=LI/AV=BP“ (core/keyExtras.js).
// Gespeichert in einer geteilten Einstellung (shortCodes, core/settings.js) statt an den Datensätzen: So überschreiben weder
// Vorlage noch Stammdaten-Datei oder ältere App-Versionen die eigenen Kürzel. Reine Funktionen.
import { normalizeCaliber } from './ammo.js';
import { cardKeyBase, normalizeCardCode, normalizeCardDistance, profileFitsCard, profileHasDistance, sanitizeCard } from './cards.js';
import { checkStance, formatExtras, readExtras, splitKeyExtras, stanceOf } from './keyExtras.js';
import { cleanText, sortByName } from './format.js';
import { getProfileTarget } from './profiles.js';
import { resolveScoring } from './targets.js';
import { isLongGun } from './weapons.js';

export const MAX_SHORT_CODE = 6;

/** Arten in der Reihenfolge der Anzeige; one: Einzahl (Hinweise) */
export const SHORT_CODE_KINDS = [
  { kind: 'weapon', label: 'Waffen', one: 'Waffe' },
  { kind: 'caliber', label: 'Kaliber', one: 'Kaliber' },
  { kind: 'range', label: 'Schießstände', one: 'Schießstand' },
  { kind: 'profile', label: 'Wertungsmodi', one: 'Wertungsmodus' },
  { kind: 'ammo', label: 'Munition', one: 'Munition' }
];
export const SHORT_CODE_LABELS = Object.fromEntries(SHORT_CODE_KINDS.map(k => [k.kind, `Kürzel ${k.label}`]));
export const DEFAULT_SHORT_CODES = Object.fromEntries(SHORT_CODE_KINDS.map(k => [k.kind, {}]));

const plainText = (raw, max = 120) => cleanText(raw, max).toUpperCase().replace(/ß/g, 'SS').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Nur Großbuchstaben und Ziffern (der Bindestrich trennt die Teile des Schlüssels), höchstens MAX_SHORT_CODE. */
export const normalizeShortCode = (raw) => plainText(raw, 40).replace(/[^A-Z0-9]/g, '').slice(0, MAX_SHORT_CODE);

// Vergleichsform: O/0 und I/1 gleich (am Foto leicht zu verwechseln)
const codeKey = (raw) => normalizeShortCode(raw).replace(/O/g, '0').replace(/I/g, '1');

/**
 * { weapon: { <ID>: Kürzel }, caliber: { <normalisiertes Kaliber>: Kürzel }, range, profile, ammo }; Ungültiges entfällt.
 * target: Kürzel der Scheiben alter Form (z. B. aus der Cloud) – bleibt nur, bis core/scoringSplit.js sie den Wertungsmodi zuordnet.
 */
export function sanitizeShortCodes(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const clean = (map) => Object.fromEntries(Object.entries(map && typeof map === 'object' && !Array.isArray(map) ? map : {})
    .map(([id, code]) => [cleanText(id, 80), normalizeShortCode(typeof code === 'string' ? code : '')])
    .filter(([id, code]) => id && id !== '__proto__' && code));
  const target = clean(src.target);
  return { ...Object.fromEntries(SHORT_CODE_KINDS.map(({ kind }) => [kind, clean(src[kind])])), ...(Object.keys(target).length ? { target } : {}) };
}

/**
 * Was ein Kürzel haben kann: { weapon: [{ id, name, rec }], … }. refs: { weapons, ranges, profiles, targets, ammo }.
 * Kaliber = alle der Waffen, je Kaliber einmal (Nutzer 2026-12-25: bei allen Waffen gleich); Wertungsmodi mit target: deren Scheibe,
 * null = ohne (IPSC, Fallscheiben, nur Höchstwert – das Kürzel des letzten gilt nur in der Notiz eines Termins, nicht für Karten).
 */
export function listCodeItems({ weapons = [], ranges = [], profiles = [], targets = [], ammo = [] } = {}) {
  const items = (list) => sortByName(list).map(rec => ({ id: rec.id, name: rec.name, rec }));
  const calibers = new Map();
  weapons.forEach(w => (w.calibers || []).forEach(c => {
    const id = normalizeCaliber(c);
    if (id && !calibers.has(id)) calibers.set(id, { id, name: c });
  }));
  return {
    weapon: items(weapons), caliber: sortByName([...calibers.values()]), range: items(ranges),
    profile: items(profiles).map(it => ({ ...it, target: getProfileTarget(it.rec, targets) })), ammo: items(ammo)
  };
}

/* --------------------------------- Vorschläge --------------------------------- */

const TARGET_LETTERS = { praezision: 'P', duell: 'S', duel: 'S', lp: 'LP', lp10: 'LP' };
// Anfangsbuchstaben und Ziffern: „CZ Shadow 2“ → „CS2“, „Glock 17“ → „G17“
const initials = (text) => (plainText(text).match(/[A-Z]+|\d+/g) || []).map(w => (/\d/.test(w) ? w : w[0])).join('');

const SUGGEST = {
  weapon: ({ name }) => initials(name),
  // Zahl am Anfang: „.22 lr“ → „22“, „9 mm“ → „9“, „.308 Win“ → „308“
  caliber: ({ id, name }) => (id.match(/^\d+/) || [plainText(name).replace(/[^A-Z0-9]/g, '').slice(0, 4)])[0],
  // Abkürzung im Namen („FSV Musterstadt“ → „FSV“), sonst Anfangsbuchstaben bzw. die ersten drei
  range: ({ name }) => {
    const short = cleanText(name, 120).match(/(?:^|[^\p{L}\d])([A-ZÄÖÜ]{2,6})(?![\p{L}\d])/u);
    if (short) return short[1];
    const all = initials(name);
    return all.length > 1 ? all : plainText(name).replace(/[^A-Z0-9]/g, '').slice(0, 3);
  },
  // Buchstabe und Höchstwert (Nutzer 2026-12-25): P10, P11, S10, S11, LP10, LP11, LP12; ohne Scheibe R10, IPMI/IPMA (IPSC), FS, STR (Streuung)
  profile: ({ rec, target }) => {
    if (rec.mode === 'ipsc') return rec.ipscFactor === 'major' ? 'IPMA' : 'IPMI';
    if (rec.mode === 'plates') return 'FS';
    if (rec.mode === 'group') return 'STR';
    const letters = target ? TARGET_LETTERS[target.code] || initials(target.name).replace(/\d/g, '').slice(0, 3) : 'R';
    return `${letters}${resolveScoring(target, rec).ringMax}`;
  },
  ammo: ({ name, rec }) => initials([rec.manufacturer, rec.product, rec.bulletWeight].filter(Boolean).join(' ')) || initials(name)
};

// Bisher von Hand vergebene Karten-Kürzel in der Form Waffe-Kaliber-Stand-Distanz(-Scheibe) bzw. IPSC ohne Distanz geben die Vorschläge vor
function codesFromCards(cards) {
  const out = { weapon: {}, caliber: {}, range: {} };
  (cards || []).forEach(c => {
    const parts = cardKeyBase(c.name).split('-');
    if (parts.length !== 4 && (parts.length !== 5 || !c.distance)) return;
    if (c.distance && parts[3] !== distanceCode(c.distance)) return;
    const put = (kind, id, code) => { if (id && !(id in out[kind])) out[kind][id] = code; };
    put('weapon', c.weaponId, parts[0]);
    put('caliber', normalizeCaliber(c.caliber), parts[1]);
    put('range', c.rangeId, parts[2]);
  });
  return out;
}

/**
 * Kürzel zu jedem Datensatz: vergebene bleiben, für die übrigen ein noch freier Vorschlag.
 * Liefert { weapon: { <ID>: { code, stored } }, … } – stored false = nur vorgeschlagen.
 */
export function resolveShortCodes(codes, refs, cards = []) {
  const items = listCodeItems(refs);
  const known = codesFromCards(cards);
  return Object.fromEntries(SHORT_CODE_KINDS.map(({ kind }) => {
    const own = (codes && codes[kind]) || {};
    const taken = new Set(items[kind].filter(it => own[it.id]).map(it => codeKey(own[it.id])));
    const free = (raw) => {
      const base = normalizeShortCode(raw) || 'X';
      // Wertungsmodi enden auf den Höchstwert: Buchstabe statt Zahl dahinter (P10, P10B)
      const suffixes = kind === 'profile' ? [...'BCDEFGHJKLMNPQRSTUVWXYZ'] : Array.from({ length: 98 }, (_, i) => String(i + 2));
      for (const suffix of ['', ...suffixes]) {
        const code = `${base.slice(0, MAX_SHORT_CODE - suffix.length)}${suffix}`;
        if (!taken.has(codeKey(code))) return code;
      }
      return '';
    };
    const out = {};
    items[kind].forEach(it => { if (own[it.id]) out[it.id] = { code: own[it.id], stored: true }; });
    // Erst die aus den Karten bekannten, damit kein anderer Vorschlag sie belegt
    const rest = items[kind].filter(it => !out[it.id]);
    const fromCards = (it) => (known[kind] && known[kind][it.id]) || '';
    [...rest.filter(fromCards), ...rest.filter(it => !fromCards(it))].forEach(it => {
      const code = free(fromCards(it) || SUGGEST[kind](it));
      if (!code) return;
      taken.add(codeKey(code));
      out[it.id] = { code, stored: false };
    });
    return [kind, out];
  }));
}

/** Anderer Datensatz derselben Art mit gleichem oder verwechselbarem Kürzel (O/0, I/1), sonst null. */
export function findCodeConflict(codes, kind, id, code, refs) {
  const key = codeKey(code);
  const own = (codes && codes[kind]) || {};
  return (key && listCodeItems(refs)[kind].find(it => it.id !== id && own[it.id] && codeKey(own[it.id]) === key)) || null;
}

/** Kürzel setzen (leer = entfernen); liefert ein neues Objekt. */
export function withShortCode(codes, kind, id, code) {
  const next = sanitizeShortCodes(codes);
  const value = normalizeShortCode(code);
  if (value) next[kind][id] = value;
  else delete next[kind][id];
  return next;
}

/** Alle Vorschläge übernehmen; onlyFor: { kind: ID } beschränkt auf diese Datensätze (Teile einer Karte). */
export function adoptSuggestions(codes, resolved, onlyFor = null) {
  const next = sanitizeShortCodes(codes);
  Object.entries(resolved).forEach(([kind, map]) => Object.entries(map).forEach(([id, { code, stored }]) => {
    if (!stored && (!onlyFor || onlyFor[kind] === id)) next[kind][id] = code;
  }));
  return next;
}

/* ---------------------------------- Schlüssel ---------------------------------- */

const findById = (list, id) => (list || []).find(x => x.id === id) || null;

// „25m“ → „25“, „1000m“ → „1000“, „12.5m“ → „12M5“ (Punkt geht im Schlüssel nicht)
function distanceCode(distance) {
  return normalizeCardDistance(distance).replace(/m$/, '').replace('.', 'M');
}
const parseDistanceCode = (part) => (/^\d{1,4}(?:M\d)?$/.test(part) ? normalizeCardDistance(part.replace('M', '.')) : '');

/** Datensätze einer Karte je Art: { weapon, caliber, range, profile } (IDs) */
export const cardCodeIds = (card) => ({
  weapon: card.weaponId, caliber: normalizeCaliber(card.caliber), range: card.rangeId, profile: card.profileId
});

/**
 * Schlüssel einer Karte aus resolveShortCodes: { key, added } – added: Teile, deren Kürzel erst vorgeschlagen ist
 * ([{ kind, code }]). profiles: Wertungsmodi (IPSC ohne Distanz). Fehlt eine Angabe (z. B. Waffe ohne Kaliber) → key ''.
 * Mit Anschlag hängen dessen Zusätze dahinter: „DB-308-DS-100-P10/KH=LI/AV=BP“.
 */
export function buildCardKey(card, resolved, profiles) {
  const ids = cardCodeIds(card);
  const part = (kind) => (resolved[kind] && resolved[kind][ids[kind]]) || null;
  const [weapon, caliber, range, profile] = ['weapon', 'caliber', 'range', 'profile'].map(part);
  const distance = distanceCode(card.distance);
  const withDistance = profileHasDistance(findById(profiles, card.profileId));
  if (!weapon || !caliber || !range || !profile || (withDistance && !distance)) return { key: '', added: [] };
  return {
    key: [weapon.code, caliber.code, range.code, ...(withDistance ? [distance] : []), profile.code].join('-') + formatExtras(stanceOf(card)),
    added: Object.entries({ weapon, caliber, range, profile }).filter(([, p]) => !p.stored).map(([kind, p]) => ({ kind, code: p.code }))
  };
}

/**
 * Karten auf ihren Schlüssel bringen, sobald alle Teile ein vergebenes Kürzel haben. Zwei Karten mit gleichem Schlüssel
 * (ältere Bestände: nur andere Munition): die zweite behält ihr Kürzel. Liefert { cards, renamed: [{ from, to }] }.
 */
export function renameCards(cards, codes, refs) {
  const resolved = resolveShortCodes(codes, refs);
  const wanted = (cards || []).map(card => {
    const { key, added } = buildCardKey(card, resolved, refs.profiles);
    return key && !added.length && profileFitsCard(findById(refs.profiles, card.profileId), refs.targets) ? key : card.name;
  });
  const renamed = [];
  const used = new Set((cards || []).filter((c, i) => wanted[i] === c.name).map(c => c.name));
  const out = (cards || []).map((card, i) => {
    if (wanted[i] === card.name || used.has(wanted[i])) return card;
    used.add(wanted[i]);
    renamed.push({ from: card.name, to: wanted[i] });
    return { ...card, name: wanted[i] };
  });
  return { cards: out, renamed };
}

/** Datensatz-ID zu einem Kürzel (nur vergebene; O/0 und I/1 gleich). Unbekannt oder mehrdeutig → ''. */
export function findByShortCode(codes, kind, code, refs) {
  const key = codeKey(code);
  const own = (codes && codes[kind]) || {};
  const fits = key ? listCodeItems(refs)[kind].filter(it => own[it.id] && codeKey(own[it.id]) === key) : [];
  const exact = fits.filter(it => own[it.id] === normalizeShortCode(code));
  const hit = exact.length === 1 ? exact[0] : fits.length === 1 ? fits[0] : null;
  return hit ? hit.id : '';
}

// Karte aus dem Schlüssel ohne Zusätze (fünf Teile, IPSC: vier) oder null
function cardFromBase(text, codes, refs) {
  const parts = normalizeCardCode(text).split('-');
  if (parts.length !== 4 && parts.length !== 5) return null;
  const [weaponId, caliberId, rangeId, profileId] = [['weapon', 0], ['caliber', 1], ['range', 2], ['profile', parts.length - 1]]
    .map(([kind, i]) => findByShortCode(codes, kind, parts[i], refs));
  const weapon = findById(refs.weapons, weaponId);
  const profile = findById(refs.profiles, profileId);
  if (!profileFitsCard(profile, refs.targets)) return null;
  const withDistance = profileHasDistance(profile);
  const distance = withDistance && parts.length === 5 ? parseDistanceCode(parts[3]) : '';
  if (withDistance && !distance) return null;
  const name = [...parts.slice(0, 3), ...(withDistance ? [parts[3]] : []), parts[parts.length - 1]].join('-');
  const caliber = weapon && caliberId ? weapon.calibers.find(c => normalizeCaliber(c) === caliberId) : '';
  return caliber ? sanitizeCard({ id: 'key', name, weaponId, caliber, rangeId, distance, profileId }) : null;
}

/**
 * Schlüssel samt Zusätzen verstehen („DB-308-DS-100-P10/AB=3x10/KH=LI“, auch der alte Ablauf dahinter „…-P10-3x10“):
 * { card (nicht gespeichert, mit Anschlag; null = Schlüssel unbekannt), key (ohne Ablauf und Zusätze), format (Ablauf als Text, '' = keiner), problems }.
 * Ein unzulässiger Zusatz gilt nicht und wird genannt, der Rest bleibt (Nutzer 2027-01-01, F5 A). Eine Distanz bei IPSC zählt nicht.
 */
export function readCardKey(text, codes, refs) {
  const { base, extras } = splitKeyExtras(String(text || '').trim());
  const { key, format: oldFormat } = splitKeyFormat(base, codes, refs);
  const card = cardFromBase(key, codes, refs);
  const { values, problems } = readExtras(extras);
  const format = values.format || oldFormat;
  if (!card) return { card: null, key, format, problems };
  const weapon = findById(refs.weapons, card.weaponId);
  const profile = findById(refs.profiles, card.profileId);
  const checked = checkStance(values, { longGun: Boolean(weapon) && isLongGun(weapon.icon), ipsc: Boolean(profile) && profile.mode === 'ipsc' });
  const withStance = { ...card, ...checked.stance };
  return { card: { ...withStance, name: card.name + formatExtras(checked.stance) }, key, format, problems: [...problems, ...checked.problems] };
}

/** Schlüssel ohne angelegte Karte verstehen: Karte (nicht gespeichert) samt Anschlag aus den Zusätzen, oder null (readCardKey). */
export const cardFromKey = (text, codes, refs) => readCardKey(text, codes, refs).card;

// Fünf Teile mit Distanz bzw. vier ohne; ein Buchstabe außer dem M der Distanz muss vorkommen (keine Telefonnummern)
const KEY_PATTERN = /^(?:[A-Z0-9]{1,6}-){3}(?:\d{1,4}(?:M\d)?-)?[A-Z0-9]{1,6}$/i;

/** Soll der Text ein Schlüssel sein, auch mit unbekanntem Teil? Vier Teile nur, wenn Waffe oder Wertungsmodus bekannt sind. */
export function looksLikeCardKey(text, codes, refs) {
  if (!KEY_PATTERN.test(text) || !/[A-Z]/i.test(text.replace(/M/gi, ''))) return false;
  const parts = text.split('-');
  return parts.length === 5 || Boolean(findByShortCode(codes, 'weapon', parts[0], refs) || findByShortCode(codes, 'profile', parts[3], refs));
}

/**
 * Ablauf am Ende des Schlüssels abtrennen: „CS2-K-FSV-25-P10-3x10“ → { key: 'CS2-K-FSV-25-P10', format: '3x10' }, ohne Ablauf format ''.
 * Auch ein unlesbarer („…-P10-abc“) wird abgetrennt, wenn der Rest ein bekannter Schlüssel ist.
 */
export function splitKeyFormat(text, codes, refs) {
  const at = text.lastIndexOf('-');
  const [key, format] = [text.slice(0, at), text.slice(at + 1)];
  const cut = at > 0 && format && !cardFromBase(text, codes, refs)
    && (cardFromBase(key, codes, refs) || (/^\d+[x×*+]\d+$/i.test(format) && looksLikeCardKey(key, codes, refs)));
  return cut ? { key, format } : { key: text, format: '' };
}

/** Andere Karte mit derselben Kombination samt Anschlag (Munition zählt nicht), sonst null. */
export function findSameCard(cards, card) {
  const combo = (c) => JSON.stringify([cardCodeIds(c), c.distance, stanceOf(c)]);
  return (cards || []).find(c => c.id !== card.id && combo(c) === combo(card)) || null;
}

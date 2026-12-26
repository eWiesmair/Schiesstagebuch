// Stammdaten Scheibenkarten: fertige Kombination aus Waffe, Kaliber, Schießstand, Distanz und Wertungsmodus (mit
// Scheibe) unter einem Kürzel (= Name), das die App aus den Kürzeln der Stammdaten zusammensetzt (core/shortCodes.js). Gedruckt liegt die Karte neben der Scheibe: Die KI liest das Kürzel am Foto (Treffer-Link „karte=“),
// der QR-Code öffnet die App mit dem passenden Eintrag (Link „#start?karte=…“). Dazu die Regel, welcher Eintrag zur Karte
// passt, und der neue Eintrag aus einer Karte (reine Funktionen).
import { normalizeCaliber } from './ammo.js';
import { MAX_SHOTS_PER_ROUND } from './constants.js';
import { cleanText, sortByName } from './format.js';
import { createNewEditorState } from './model.js';
import { applyProfileToState, getProfileTarget } from './profiles.js';
import { isShootingSession } from './sessionType.js';
import { getPlotFace, parseCaliberMm } from './shotPlot.js';
import { createId, parseDecimal, sanitizeList } from './util.js';
import { applyWeaponToState, findWeaponForState, getActiveCaliber } from './weapons.js';

const MAX_CARD_CODE = 40; // fünf Teile, z. B. CS2-K-FSV-1000-P10
const CARD_LINK_PREFIX = '#start';
const CARD_LINK_VERSION = 1;

/** Kürzel in Druckform: Großbuchstaben, Ziffern und Bindestriche („cs2 – k – fsv – 25 – p10“ → „CS2-K-FSV-25-P10“). */
export function normalizeCardCode(raw) {
  return cleanText(raw, 80).toUpperCase().replace(/\s*[–—_]\s*/g, '-').replace(/[^A-Z0-9-]/g, '')
    .replace(/-{2,}/g, '-').slice(0, MAX_CARD_CODE).replace(/^-|-$/g, '');
}

// Vergleichsform: ohne Bindestrich; O/0 und I/1 gleich (am Foto leicht zu verwechseln)
const codeKey = (raw) => normalizeCardCode(raw).replace(/-/g, '').replace(/O/g, '0').replace(/I/g, '1');

/** Karte zum (gelesenen) Kürzel: genau gleich, sonst die einzige ähnliche; mehrdeutig oder unbekannt → null. */
export function findCardByCode(cards, code) {
  const key = codeKey(code);
  const similar = key ? (cards || []).filter(c => codeKey(c.name) === key) : [];
  return similar.find(c => c.name === normalizeCardCode(code)) || (similar.length === 1 ? similar[0] : null);
}

/** Distanz in Schreibweise der Einträge: „25“, „25 m“ → „25m“; keine Meterangabe → ''. */
export function normalizeCardDistance(raw) {
  const m = cleanText(raw, 20).toLowerCase().replace(/\s+/g, '').match(/^(\d{1,4}(?:[.,]\d)?)(?:m|meter)?$/);
  const n = m ? parseDecimal(m[1]) : NaN;
  return n > 0 ? `${n}m` : '';
}

export function sanitizeCard(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = normalizeCardCode(raw.name);
  const rangeId = cleanText(raw.rangeId, 80);
  const weaponId = cleanText(raw.weaponId, 80);
  const profileId = cleanText(raw.profileId, 80);
  const distance = normalizeCardDistance(raw.distance);
  if (!name || !rangeId || !weaponId || !profileId || !distance) return null;
  return {
    id: cleanText(raw.id, 80) || `crd_${createId()}`,
    name, // Kürzel auf der Karte
    rangeId,
    weaponId,
    caliber: cleanText(raw.caliber, 40),
    distance,
    profileId, // Wertungsmodus mit Scheibe
    ammoId: cleanText(raw.ammoId, 80) // optional: nur für neue Einträge, zählt beim Vergleich nicht
  };
}

export function sanitizeCardList(list) {
  return sortByName(sanitizeList(list, sanitizeCard, { newId: () => `crd_${createId()}` }));
}

/* ------------------------------ Verweise auflösen ------------------------------ */

/**
 * Datensätze zu einer Karte. refs: { ranges, weapons, profiles, targets, ammo } (Listen der Stammdaten).
 * target: Scheibe des Wertungsmodus.
 * missing: Pflichtangaben, die es nicht (mehr) gibt – mit ihnen lässt sich kein Eintrag anlegen.
 */
export function resolveCard(card, { ranges = [], weapons = [], profiles = [], targets = [], ammo = [] } = {}) {
  const pick = (list, id) => (id && list.find(x => x.id === id)) || null;
  const profile = pick(profiles, card.profileId);
  const out = {
    range: pick(ranges, card.rangeId), weapon: pick(weapons, card.weaponId), profile, target: getProfileTarget(profile, targets), ammo: pick(ammo, card.ammoId)
  };
  const missing = [];
  if (!out.range) missing.push('Schießstand');
  if (!out.weapon) missing.push('Waffe');
  if (!profile) missing.push('Wertungsmodus');
  else if (!out.target) missing.push('Scheibe im Wertungsmodus');
  return { ...out, missing };
}

/** „Glock 17 · 9 mm · 25m · Ringwertung · Stand Nord“ für Listen und Auswahl */
export function describeCard(card, refs) {
  const r = resolveCard(card, refs);
  return [
    r.weapon ? r.weapon.name : 'Waffe fehlt', card.caliber, card.distance, r.profile ? r.profile.name : 'Wertungsmodus fehlt',
    r.range ? r.range.name : 'Schießstand fehlt'
  ].filter(Boolean).join(' · ');
}

// Kaliber der Karte; ohne Angabe das erste der Waffe (so legt createStateFromCard den Eintrag an)
const cardCaliber = (card, weapon) => card.caliber || weapon.calibers[0] || '';

/* --------------------------- Passender Eintrag zur Karte --------------------------- */

/**
 * Passt der Eintrag zur Karte? Gleicher Stand, Waffe, Kaliber, Distanz, Scheibe und Punkte (Nutzer 2026-12-23: andere Munition
 * zählt nicht, anderes Kaliber schon). Nur Training/Bewerb mit Ablauf und Scheibe.
 */
function matchesCard(entry, card, refs) {
  if (!entry || !isShootingSession(entry) || entry.withFormat === false || !getPlotFace(entry)) return false;
  const { weapons = [] } = refs;
  const weapon = findWeaponForState(weapons, entry);
  const { profile } = resolveCard(card, refs);
  return entry.rangeId === card.rangeId
    && Boolean(weapon) && weapon.id === card.weaponId
    && normalizeCaliber(getActiveCaliber(weapons, entry)) === normalizeCaliber(cardCaliber(card, weapon))
    && normalizeCardDistance(entry.distance) === card.distance
    && Boolean(profile) && entry.target.id === profile.targetId && entry.innerScoring === profile.innerScoring;
}

/** Passt der Eintrag zur Karte und ist er vom Tag day (JJJJ-MM-TT)? */
export const matchesCardOn = (entry, card, refs, day) => Boolean(entry) && entry.date === day && matchesCard(entry, card, refs);

/** Gespeicherter Eintrag vom Tag day, der zur Karte passt – bei mehreren der zuletzt angelegte –, sonst null. */
export function findSessionForCard(sessions, card, refs, day) {
  const fitting = (sessions || []).filter(s => matchesCardOn(s, card, refs, day));
  return fitting.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0] || null;
}

/**
 * Neuer Eintrag (Training) aus einer Karte. Der Ablauf kommt vom letzten Eintrag, der zur Karte passt; sonst gelten
 * die Schüsse aus dem Link je Runde. shots: Anzahl Treffer im Link (0 = ohne Link).
 */
export function createStateFromCard(card, refs, { sessions = [], day, shots = 0 }) {
  const { range, weapon, profile, target, ammo } = resolveCard(card, refs);
  const last = sessions.find(s => matchesCard(s, card, refs));
  const perRound = Math.min(MAX_SHOTS_PER_ROUND, Math.max(last ? last.shotsPerRound : 0, shots));
  const state = createNewEditorState({
    date: day, sessionType: 'training', withFormat: true, scoringMode: 'rings', targetType: 'target', target,
    distance: card.distance, rangeId: range.id, location: range.name,
    ammoId: ammo ? ammo.id : '', ammo: ammo ? ammo.name : '',
    ...(last ? { roundsCount: last.roundsCount } : {}), ...(perRound ? { shotsPerRound: perRound } : {})
  });
  applyWeaponToState(state, weapon);
  state.weaponCaliber = cardCaliber(card, weapon);
  return applyProfileToState(state, profile, refs.targets);
}

/** Treffer-Link für einen Eintrag der Karte: Das Kaliber der Karte gilt vor dem der KI (falls als Maß bekannt). */
export const linkForCard = (link, card) => (parseCaliberMm(card.caliber) ? { ...link, caliberMm: null } : link);

/* ------------------------------ Link im QR-Code ------------------------------ */

export const isCardLink = (hash) => /^#start\?/i.test(String(hash || ''));

export const buildCardLink = (base, code) => `${base}${CARD_LINK_PREFIX}?karte=${normalizeCardCode(code)}`;

/** „#start?karte=G17-25“ → { ok: true, code } oder { ok: false, error } */
export function parseCardLink(hash) {
  if (!isCardLink(hash)) return { ok: false, error: 'Kein Karten-Link.' };
  const params = new URLSearchParams(String(hash).slice(CARD_LINK_PREFIX.length + 1));
  if (Number(params.get('v') || CARD_LINK_VERSION) > CARD_LINK_VERSION) {
    return { ok: false, error: 'Der Karten-Link stammt aus einer neueren App-Version – bitte die App aktualisieren.' };
  }
  const code = normalizeCardCode(params.get('karte'));
  return code ? { ok: true, code } : { ok: false, error: 'Im Karten-Link steht kein Kürzel.' };
}

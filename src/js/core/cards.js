// Stammdaten Scheibenkarten: fertige Kombination aus Waffe, Kaliber, Schießstand, Distanz und Wertungsmodus (mit Scheibe,
// Streuung mit Rasterscheibe, IPSC ohne Distanz oder Fallscheiben; Treffer aus dem Foto gibt es nur mit Scheibe) unter einem Kürzel (= Name), das die App aus den Kürzeln der Stammdaten zusammensetzt (core/shortCodes.js). Gedruckt liegt die Karte neben der Scheibe: Die KI liest das Kürzel am Foto (Treffer-Link „karte=“),
// der QR-Code öffnet die App mit dem passenden Eintrag (Link „#start?karte=…“). Dazu die Regel, welcher Eintrag zur Karte
// passt, und der neue Eintrag aus einer Karte (reine Funktionen).
// Anschlag (Nutzer 2027-01-01): Eine Karte kann Körperhaltung, Auflage vorne/hinten und bewegtes Ziel festlegen; sie stehen als Zusätze
// hinter dem Schlüssel („…-P10/KH=LI/AV=BP“, core/keyExtras.js). Eine Karte ohne Anschlag passt zu jedem.
import { normalizeCaliber } from './ammo.js';
import { MAX_SHOTS_PER_ROUND } from './constants.js';
import { cleanText, sortByName } from './format.js';
import { canonicalExtras, EXTRA_SEPARATOR, extraValueLabel, stanceFits, stanceOf } from './keyExtras.js';
import { createNewEditorState } from './model.js';
import { applyProfileToState, getProfileTarget } from './profiles.js';
import { isShootingSession } from './sessionType.js';
import { getStance } from './position.js';
import { getPlotFace, parseCaliberMm } from './shotPlot.js';
import { copyStages, usesStages } from './stages.js';
import { createId, parseDecimal, sanitizeList } from './util.js';
import { applyWeaponToState, findWeaponForState, getActiveCaliber } from './weapons.js';

const MAX_CARD_CODE = 80; // fünf Teile, z. B. CS2-K-FSV-1000-P10, dazu die Zusätze (/KH=KN/AV=Z3/AH=FR/BZ=J)
const CARD_LINK_PREFIX = '#start';
const CARD_LINK_VERSION = 1;

/**
 * Kürzel in Druckform: Großbuchstaben, Ziffern und Bindestriche, Zusätze mit „/“ und „=“
 * („cs2 – k – fsv – 25 – p10 / kh = li“ → „CS2-K-FSV-25-P10/KH=LI“).
 */
export function normalizeCardCode(raw) {
  return cleanText(raw, 120).toUpperCase().replace(/\s*[–—_]\s*/g, '-').replace(/[^A-Z0-9/=-]/g, '')
    .replace(/-{2,}/g, '-').replace(/\/{2,}/g, '/').slice(0, MAX_CARD_CODE).replace(/^[-/]+|[-/]+$/g, '');
}

// Vergleichsform: Zusätze in fester Reihenfolge, ohne Bindestrich und Schrägstrich; O/0 und I/1 gleich (am Foto leicht zu verwechseln)
const codeKey = (raw) => canonicalExtras(normalizeCardCode(raw)).replace(/[-/]/g, '').replace(/O/g, '0').replace(/I/g, '1');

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

/** Bei IPSC speichert die App keine Distanz: Die Karte hat dann keine, ihr Schlüssel nur vier Teile. */
export const profileHasDistance = (profile) => !profile || profile.mode !== 'ipsc';

/** Treffer aus dem Foto gibt es mit Ringscheibe und mit Rasterscheibe (Streuung), nicht bei IPSC und Fallscheiben. */
export const isPhotoMode = (mode) => mode === 'rings' || mode === 'group';

/** Geht der Wertungsmodus auf eine Karte? Mit Ringscheibe, Streuung mit Rasterscheibe, IPSC und Fallscheiben (Nutzer 2026-12-26); nur Höchstwert ohne Scheibe nicht. */
export const profileFitsCard = (profile, targets) => Boolean(profile) && (!isPhotoMode(profile.mode) || Boolean(getProfileTarget(profile, targets)));

export function sanitizeCard(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = normalizeCardCode(raw.name);
  const rangeId = cleanText(raw.rangeId, 80);
  const weaponId = cleanText(raw.weaponId, 80);
  const profileId = cleanText(raw.profileId, 80);
  const distance = normalizeCardDistance(raw.distance);
  const printedAs = normalizeCardCode(raw.printedAs);
  if (!name || !rangeId || !weaponId || !profileId || (!distance && cleanText(raw.distance, 20))) return null;
  return {
    id: cleanText(raw.id, 80) || `crd_${createId()}`,
    name, // Kürzel auf der Karte
    rangeId,
    weaponId,
    caliber: cleanText(raw.caliber, 40),
    distance, // '' nur bei IPSC (sonst meldet resolveCard sie als fehlend)
    profileId,
    ammoId: cleanText(raw.ammoId, 80), // optional: nur für neue Einträge, zählt beim Vergleich nicht
    ...stanceOf(raw), // optional: Anschlag (position, supportFront, supportRear, movingTarget); fehlt ohne Angabe
    // Kürzel, mit dem die Karte zuletzt gedruckt wurde; fehlt bei nie gedruckten (so bleiben alte Datensätze unverändert)
    ...(printedAs ? { printedAs } : {})
  };
}

export function sanitizeCardList(list) {
  return sortByName(sanitizeList(list, sanitizeCard, { newId: () => `crd_${createId()}` }));
}

/** Noch nie oder mit einem anderen Kürzel gedruckt: ist im Druck-Fenster vorgewählt (Nutzer 2026-12-26). */
export const isCardUnprinted = (card) => card.printedAs !== card.name;

/** Gedruckte Karten merken. printed: [{ id, code }] mit dem Kürzel, das am Papier steht. */
export function markCardsPrinted(cards, printed) {
  const codes = new Map(printed.map(p => [p.id, p.code]));
  return cards.map(c => (codes.has(c.id) ? { ...c, printedAs: codes.get(c.id) } : c));
}

/* ------------------------------ Verweise auflösen ------------------------------ */

/**
 * Datensätze zu einer Karte. refs: { ranges, weapons, profiles, targets, ammo } (Listen der Stammdaten).
 * target: Scheibe des Wertungsmodus (null bei IPSC und Fallscheiben); distance: '' bei IPSC.
 * missing: Pflichtangaben, die es nicht (mehr) gibt – mit ihnen lässt sich kein Eintrag anlegen.
 */
export function resolveCard(card, { ranges = [], weapons = [], profiles = [], targets = [], ammo = [] } = {}) {
  const pick = (list, id) => (id && list.find(x => x.id === id)) || null;
  const profile = pick(profiles, card.profileId);
  const out = {
    range: pick(ranges, card.rangeId), weapon: pick(weapons, card.weaponId), profile, target: getProfileTarget(profile, targets), ammo: pick(ammo, card.ammoId),
    distance: profileHasDistance(profile) ? card.distance : ''
  };
  const missing = [];
  if (!out.range) missing.push('Schießstand');
  if (!out.weapon) missing.push('Waffe');
  if (!profile) missing.push('Wertungsmodus');
  else if (!profileFitsCard(profile, targets)) missing.push('Scheibe im Wertungsmodus');
  if (profile && profileHasDistance(profile) && !card.distance) missing.push('Distanz');
  return { ...out, missing };
}

/** Anschlag der Karte in Worten: „Liegend · Zweibein“ (Kurzformen, wie in der Tagebuch-Liste); '' ohne */
export const describeCardStance = (card) => Object.entries(stanceOf(card)).map(([f, v]) => extraValueLabel(f, v, { short: true })).join(' · ');

/** „Glock 17 · 9 mm · 25m · Ringwertung · Stand Nord“ für Listen und Auswahl; mit Anschlag „… · 100m · Liegend · Zweibein · …“ */
export function describeCard(card, refs) {
  const r = resolveCard(card, refs);
  return [
    r.weapon ? r.weapon.name : 'Waffe fehlt', card.caliber, r.distance, describeCardStance(card), r.profile ? r.profile.name : 'Wertungsmodus fehlt',
    r.range ? r.range.name : 'Schießstand fehlt'
  ].filter(Boolean).join(' · ');
}

/** Schlüssel ohne Zusätze: „DB-308-DS-100-P10/KH=LI“ → „DB-308-DS-100-P10“ */
export const cardKeyBase = (name) => String(name || '').split(EXTRA_SEPARATOR)[0];

// Kaliber der Karte; ohne Angabe das erste der Waffe (so legt createStateFromCard den Eintrag an)
const cardCaliber = (card, weapon) => card.caliber || weapon.calibers[0] || '';

/* --------------------------- Passender Eintrag zur Karte --------------------------- */

// Gleiche Wertung: bei Ringen Scheibe und Punkte, bei Streuung die Scheibe, bei IPSC der Faktor, bei Fallscheiben die Art; die ID des Modus zählt nicht
function sameScoring(entry, profile) {
  if (!profile || entry.scoringMode !== profile.mode) return false;
  if (profile.mode === 'ipsc') return entry.ipscFactor === profile.ipscFactor;
  if (profile.mode === 'plates') return true;
  return Boolean(getPlotFace(entry)) && entry.target.id === profile.targetId && (profile.mode === 'group' || entry.innerScoring === profile.innerScoring);
}

/** Gleiche Waffe und gleiches Kaliber wie auf der Karte */
export function sameGunAsCard(entry, card, { weapons = [] }) {
  const weapon = findWeaponForState(weapons, entry);
  return Boolean(weapon) && weapon.id === card.weaponId
    && normalizeCaliber(getActiveCaliber(weapons, entry)) === normalizeCaliber(cardCaliber(card, weapon));
}

/** Gleiche Distanz wie auf der Karte */
export const sameDistanceAsCard = (entry, card) => normalizeCardDistance(entry.distance) === card.distance;

/** Gleicher Anschlag wie auf der Karte? Was die Karte festlegt, muss am Eintrag gleich sein; ohne Anschlag passt jeder (Nutzer 2027-01-01, F2 A). */
export const sameStanceAsCard = (entry, card) => stanceFits(card, getStance(entry));

/**
 * Passt der Eintrag zur Karte? Gleicher Stand, Waffe, Kaliber, Distanz (nicht bei IPSC), Wertung (Nutzer 2026-12-23: andere
 * Munition zählt nicht, anderes Kaliber schon) und der Anschlag, den die Karte festlegt. Nur Training/Bewerb mit Ablauf.
 */
function matchesCard(entry, card, refs) {
  if (!entry || !isShootingSession(entry)) return false;
  const { profile } = resolveCard(card, refs);
  return sameScoring(entry, profile) && entry.rangeId === card.rangeId && sameGunAsCard(entry, card, refs)
    && (!profileHasDistance(profile) || sameDistanceAsCard(entry, card)) && sameStanceAsCard(entry, card);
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
  const { range, weapon, profile, target, ammo, distance } = resolveCard(card, refs);
  const last = sessions.find(s => matchesCard(s, card, refs));
  const perRound = Math.min(MAX_SHOTS_PER_ROUND, Math.max(last ? last.shotsPerRound : 0, target ? shots : 0));
  const state = createNewEditorState({
    date: day, sessionType: 'training', withFormat: true, scoringMode: profile.mode, ipscFactor: profile.ipscFactor, targetType: profile.targetType, target,
    distance, rangeId: range.id, location: range.name,
    ammoId: ammo ? ammo.id : '', ammo: ammo ? ammo.name : '',
    ...(last ? (usesStages(last) ? { stages: copyStages(last) } : { roundsCount: last.roundsCount }) : {}), ...(perRound ? { shotsPerRound: perRound } : {})
  });
  applyWeaponToState(state, weapon);
  state.weaponCaliber = cardCaliber(card, weapon);
  applyProfileToState(state, profile, refs.targets);
  return Object.assign(state, stanceOf(card));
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
    return { ok: false, error: 'Der Karten-Link stammt aus einer neueren App-Version. Bitte aktualisiere die App.' };
  }
  const code = normalizeCardCode(params.get('karte'));
  return code ? { ok: true, code } : { ok: false, error: 'Der Karten-Link enthält kein Kürzel.' };
}

// Anschlag eines Eintrags (Training, Bewerb, DryFire) mit Langwaffe: Körperhaltung, Auflage vorne und hinten, bewegtes Ziel
// (Nutzer 2026-12-30/31). Alles freiwillig: Ohne Angabe fehlt das Feld ganz, damit ältere Einträge im Abgleich unverändert bleiben.
import { getSessionTypeConfig } from './sessionType.js';
import { isLongGun } from './weapons.js';

/** Körperhaltung (Feld `position`) in der Reihenfolge der Auswahl: [{ id, label }] */
export const POSITIONS = [
  { id: 'prone', label: 'Liegend' },
  { id: 'sitting', label: 'Sitzend' },
  { id: 'kneeling', label: 'Kniend' },
  { id: 'squatting', label: 'Hockend' },
  { id: 'standing', label: 'Stehend' },
  { id: 'supine', label: 'Rückenlage' }
];

/** Auflage vorne (Feld `supportFront`), gruppiert; short: Kurzform für Liste, Ergebnisbild und Analyse (fehlt = label) */
export const FRONT_SUPPORT_GROUPS = [
  { label: 'Ohne Auflage', items: [
    { id: 'free', label: 'Frei' },
    { id: 'sling', label: 'Riemen' }
  ] },
  { label: 'Feste Auflage', items: [
    { id: 'rested', label: 'Aufgelegt (Sack / Rucksack / Brüstung)', short: 'Aufgelegt' },
    { id: 'barricade', label: 'Barrikade + Schießsack', short: 'Barrikade' },
    { id: 'braced', label: 'Angestrichen' },
    { id: 'benchrest', label: 'Benchrest-Auflage (Front Rest)', short: 'Benchrest' },
    { id: 'gunrest', label: 'Einschießgestell' }
  ] },
  { label: 'Zweibein und Stativ', items: [
    { id: 'bipod', label: 'Zweibein (Bipod)', short: 'Zweibein' },
    { id: 'tripodClamped', label: 'Dreibein / Stativ (geklemmt)', short: 'Stativ' },
    { id: 'tripodBag', label: 'Dreibein / Stativ (Sackauflage)', short: 'Stativ + Sack' }
  ] },
  { label: 'Zielstock', items: [
    { id: 'stick1', label: 'Einbein-Zielstock', short: 'Einbeinstock' },
    { id: 'stick2', label: 'Zweibein-Zielstock', short: 'Zweibeinstock' },
    { id: 'stick3', label: 'Dreibein-Zielstock', short: 'Dreibeinstock' },
    { id: 'stick4', label: 'Vierbein-Zielstock', short: 'Vierbeinstock' }
  ] }
];

/** Auflage hinten (Feld `supportRear`) */
export const REAR_SUPPORTS = [
  { id: 'none', label: 'Keine (frei in Schulter)' },
  { id: 'bag', label: 'Rear Bag / Squeeze Bag' },
  { id: 'monopod', label: 'Monopod (Erdsporn)' },
  { id: 'tripod', label: 'Dreibein / Stativ (Heckauflage)' },
  { id: 'stick4', label: 'Vierbein-Zielstock (Heckauflage)' }
];

const FRONT_SUPPORTS = FRONT_SUPPORT_GROUPS.flatMap(g => g.items);
const WITHOUT_REST = ['free', 'sling']; // vorne ohne Auflage: keine Auflage hinten
const find = (list, id) => list.find(x => x.id === id);

/** „Liegend“; ohne oder mit unbekannter Angabe '' */
export const positionLabel = (id) => find(POSITIONS, id)?.label || '';
/** „Zweibein (Bipod)“, short: „Zweibein“ */
export function frontSupportLabel(id, { short = false } = {}) {
  const item = find(FRONT_SUPPORTS, id);
  return item ? (short && item.short) || item.label : '';
}
export const rearSupportLabel = (id) => find(REAR_SUPPORTS, id)?.label || '';

/** Hat der Eintrag einen Anschlag? Nur mit gewählter Langwaffe, nicht bei IPSC (dort wechselt er innerhalb der Stage). */
export function offersPosition(state) {
  const type = getSessionTypeConfig(state);
  return Boolean(type.position && state && String(state.weaponName || '').trim() && isLongGun(state.weaponIcon)
    && !(type.live && state.scoringMode === 'ipsc'));
}

/** Passt zu dieser Auflage vorne eine Auflage hinten? Nur mit Auflage (nicht bei Frei und Riemen). */
export const allowsRearSupport = (supportFront) => Boolean(frontSupportLabel(supportFront)) && !WITHOUT_REST.includes(supportFront);

/** Auflage hinten wählbar? Nur mit einer Auflage vorne (nicht bei Frei und Riemen). */
export const offersRearSupport = (state) => offersPosition(state) && allowsRearSupport(state.supportFront);

/** Gültige Angaben eines Eintrags: { position?, supportFront?, supportRear?, movingTarget? } – nur vorhandene ({} = keine) */
export function getStance(state) {
  if (!offersPosition(state)) return {};
  const out = {};
  if (positionLabel(state.position)) out.position = state.position;
  if (frontSupportLabel(state.supportFront)) out.supportFront = state.supportFront;
  if (offersRearSupport(state) && rearSupportLabel(state.supportRear)) out.supportRear = state.supportRear;
  if (state.movingTarget === true) out.movingTarget = true;
  return out;
}

/** Kurzform „Liegend · Zweibein“ (Körperhaltung und Auflage vorne; '' ohne Angabe) */
export function describeStance(state) {
  const { position, supportFront } = getStance(state);
  return [positionLabel(position), frontSupportLabel(supportFront, { short: true })].filter(Boolean).join(' · ');
}

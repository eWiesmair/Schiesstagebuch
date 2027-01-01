// Zusätze am Schlüssel (Nutzer 2027-01-01): hinter dem Schlüssel der Scheibenkarte je Angabe „/KEY=WERT“, z. B.
// „DB-308-DS-100-P10/AB=3x10/KH=LI/AV=BP“. Der Schlüssel selbst bleibt, wie er ist. Jeder Zusatz sagt selbst, was er ist:
// Reihenfolge egal, fehlende stören nicht, neue Schlüssel und Werte kommen je nach Anwendungsfall dazu (bestehende nie ändern).
// Die Kürzel sind fest (nicht änderbar, sichtbar unter Stammdaten → Kürzel). Gelesen werden sie auf der Karte (Foto, QR-Code),
// im Treffer-Link und im Termin (Titel und Notiz). Trenner „/“ und „=“ gehen unverändert durch Foto, Link, QR-Code und Kalender
// (verworfen: „|“ wird am Foto zu I oder 1, „#“ beginnt im Link einen neuen Abschnitt). Reine Funktionen.
import { allowsRearSupport, FRONT_SUPPORT_GROUPS, frontSupportLabel, positionLabel, REAR_SUPPORTS, rearSupportLabel } from './position.js';

export const EXTRA_SEPARATOR = '/';

/** Felder des Anschlags, die ein Zusatz setzen kann (wie am Eintrag, core/position.js) */
export const STANCE_FIELDS = ['position', 'supportFront', 'supportRear', 'movingTarget'];

const FRONT_IDS = FRONT_SUPPORT_GROUPS.flatMap(g => g.items);
const code = (c, id) => ({ code: c, id });

/**
 * Feste Kürzel in der Reihenfolge, in der die App sie schreibt: { key, label, field, values?: [{ code, id }], examples? }.
 * AB (Ablauf) hat keine feste Liste: „3x10“ (Runden × Schuss) bzw. bei IPSC „8+4“ (Papier + Stahl), nur im Termin.
 */
export const KEY_EXTRAS = [
  { key: 'AB', label: 'Ablauf', field: 'format', examples: [['3x10', 'Runden × Schuss'], ['8+4', 'IPSC: Papier + Stahl']] },
  { key: 'KH', label: 'Körperhaltung', field: 'position', values: [
    code('LI', 'prone'), code('SI', 'sitting'), code('KN', 'kneeling'), code('HO', 'squatting'), code('ST', 'standing'), code('RL', 'supine')
  ] },
  { key: 'AV', label: 'Auflage vorne', field: 'supportFront', values: [
    code('FR', 'free'), code('RI', 'sling'), code('AU', 'rested'), code('BA', 'barricade'), code('AN', 'braced'), code('BR', 'benchrest'),
    code('EG', 'gunrest'), code('BP', 'bipod'), code('SG', 'tripodClamped'), code('SS', 'tripodBag'),
    code('Z1', 'stick1'), code('Z2', 'stick2'), code('Z3', 'stick3'), code('Z4', 'stick4')
  ] },
  { key: 'AH', label: 'Auflage hinten', field: 'supportRear', values: [
    code('FR', 'none'), code('RB', 'bag'), code('MP', 'monopod'), code('ST', 'tripod'), code('Z4', 'stick4')
  ] },
  { key: 'BZ', label: 'Bewegtes Ziel', field: 'movingTarget', values: [code('J', true)] }
];

const byKey = (key) => KEY_EXTRAS.find(x => x.key === key) || null;
const byField = (field) => KEY_EXTRAS.find(x => x.field === field) || null;
// Vergleichsform wie bei den Kürzeln: O/0 und I/1 gleich (am Foto leicht zu verwechseln)
const compareKey = (raw) => String(raw || '').toUpperCase().replace(/O/g, '0').replace(/I/g, '1');
const KEYS = KEY_EXTRAS.map(x => x.key).join('|');

/** Klartext eines Werts: „Liegend“, „Zweibein (Bipod)“; short: Kurzform (Karte, Liste) */
export function extraValueLabel(field, id, { short = false } = {}) {
  if (field === 'position') return positionLabel(id);
  if (field === 'supportFront') return frontSupportLabel(id, { short });
  if (field === 'supportRear') return rearSupportLabel(id);
  if (field === 'movingTarget') return id === true ? 'Bewegtes Ziel' : '';
  return '';
}

/** Alle festen Kürzel zum Anzeigen (Stammdaten → Kürzel): [{ key, label, values: [{ code, text }] }] */
export const listKeyExtras = () => KEY_EXTRAS.map(x => ({
  key: x.key, label: x.label,
  values: x.values ? x.values.map(v => ({ code: v.code, text: x.field === 'movingTarget' ? 'Ja' : extraValueLabel(x.field, v.id) })) : x.examples.map(([c, text]) => ({ code: c, text }))
}));

/**
 * Schreibweise vereinheitlichen: Leerzeichen um „/“ und „=“ weg, fehlender Trenner vor einem bekannten Zusatz ergänzt
 * („… P10 / KH = LI“, „…P10KH=LI“ → „…P10/KH=LI“). Andere Schrägstriche bleiben.
 */
export function tidyExtras(text) {
  return String(text || '')
    .replace(new RegExp(`\\s*\\/\\s*(?=(?:${KEYS})\\s*=)`, 'gi'), '/')
    .replace(new RegExp(`\\b(${KEYS})\\s*=\\s*`, 'gi'), (m, k) => `${k.toUpperCase()}=`)
    .replace(new RegExp(`([^\\s/,;(])(?=(?:${KEYS})=)`, 'g'), `$1${EXTRA_SEPARATOR}`);
}

/**
 * Wort in Schlüssel und Zusätze teilen: „DB-…-P10/KH=LI/AV=BP“ → { base: 'DB-…-P10', extras: [{ key: 'KH', value: 'LI' }, …] }.
 * Ohne Schlüssel davor (Zusatz allein in der Notiz) ist base ''. Ein Teil ohne „=“ kommt mit key '' (nicht lesbar).
 */
export function splitKeyExtras(word) {
  const [base, ...parts] = tidyExtras(word).split(EXTRA_SEPARATOR);
  const extras = parts.filter(Boolean).map(part => {
    const at = part.indexOf('=');
    return at > 0 ? { key: part.slice(0, at).toUpperCase(), value: part.slice(at + 1) } : { key: '', value: part };
  });
  // „KH=LI“ allein: der erste Teil ist selbst ein Zusatz
  const first = base.match(new RegExp(`^(${KEYS})=(.*)$`, 'i'));
  return first ? { base: '', extras: [{ key: first[1].toUpperCase(), value: first[2] }, ...extras] } : { base, extras };
}

/** Steht im Wort nur ein Zusatz (ohne Schlüssel)? „KH=LI“, „/AV=BP“ */
export const isExtrasOnly = (word) => {
  const { base, extras } = splitKeyExtras(String(word || '').replace(/^\//, ''));
  return !base && extras.length > 0 && extras.every(e => byKey(e.key));
};

const show = (e) => (e.key ? `${e.key}=${e.value}` : e.value);

/**
 * Zusätze lesen: { values: { format? (Text, z. B. „3x10“), position?, supportFront?, supportRear?, movingTarget? }, problems }.
 * Unbekannter Schlüssel oder Wert und doppelte: Hinweis, der Zusatz gilt nicht (Nutzer 2027-01-01, F5 A), der Rest schon.
 */
export function readExtras(extras) {
  const values = {};
  const problems = [];
  const seen = new Set();
  (extras || []).forEach(e => {
    const def = byKey(e.key);
    if (!def) { problems.push(`Zusatz „${show(e)}“ unbekannt`); return; }
    if (seen.has(def.key)) { problems.push(`Zusatz „${def.key}“ doppelt, es gilt der erste`); return; }
    seen.add(def.key);
    if (!def.values) {
      if (e.value) values[def.field] = e.value;
      else problems.push(`${def.label} (${def.key}) ohne Wert`);
      return;
    }
    const hit = def.values.find(v => compareKey(v.code) === compareKey(e.value));
    if (hit) values[def.field] = hit.id;
    else problems.push(`${def.label} „${e.value}“ unbekannt (${def.key}=${def.values.map(v => v.code).join(', ')})`);
  });
  return { values, problems };
}

/** Gültige Anschlag-Angaben eines Datensatzes (Karte, Eintrag): nur vorhandene, Auflage hinten nur mit Auflage vorne ({} = keine) */
export function stanceOf(rec) {
  const out = {};
  if (!rec) return out;
  if (positionLabel(rec.position)) out.position = rec.position;
  if (FRONT_IDS.some(x => x.id === rec.supportFront)) out.supportFront = rec.supportFront;
  if (REAR_SUPPORTS.some(x => x.id === rec.supportRear) && allowsRearSupport(out.supportFront)) out.supportRear = rec.supportRear;
  if (rec.movingTarget === true) out.movingTarget = true;
  return out;
}

/**
 * Anschlag prüfen, wo er gelten soll (F5 A): nur mit Langwaffe und nicht bei IPSC; Auflage hinten nur mit Auflage vorne.
 * Liefert { stance (das Gültige), problems }.
 */
export function checkStance(values, { longGun, ipsc }) {
  const wanted = Object.fromEntries(STANCE_FIELDS.filter(f => values && values[f] !== undefined).map(f => [f, values[f]]));
  const keys = (list) => list.map(f => byField(f).key).join(', ');
  if (!Object.keys(wanted).length) return { stance: {}, problems: [] };
  if (!longGun || ipsc) return { stance: {}, problems: [`Anschlag (${keys(Object.keys(wanted))}) nur bei Langwaffen${ipsc ? ', nicht bei IPSC' : ''}`] };
  const stance = stanceOf(wanted);
  return { stance, problems: wanted.supportRear && !stance.supportRear ? ['Auflage hinten (AH) nur mit Auflage vorne (nicht bei Frei oder Riemen)'] : [] };
}

/** Zusätze schreiben, in fester Reihenfolge: { format: '3x10', position: 'prone', … } → „/AB=3x10/KH=LI“ ('' ohne Angabe) */
export function formatExtras(values) {
  if (!values) return '';
  return KEY_EXTRAS.map(def => {
    const value = values[def.field];
    if (value === undefined || value === '' || value === false || value === null) return '';
    if (!def.values) return `${EXTRA_SEPARATOR}${def.key}=${value}`;
    const hit = def.values.find(v => v.id === value);
    return hit ? `${EXTRA_SEPARATOR}${def.key}=${hit.code}` : '';
  }).join('');
}

/** Zeilen für die Karte: [{ code: 'KH=LI', text: 'Liegend' }] (Anschlag in fester Reihenfolge) */
export const describeStanceExtras = (stance) => KEY_EXTRAS.filter(def => def.values && stance && stance[def.field] !== undefined)
  .map(def => ({ code: formatExtras({ [def.field]: stance[def.field] }).slice(1), text: extraValueLabel(def.field, stance[def.field], { short: true }) }))
  .filter(x => x.code);

/** Vergleichsform eines ganzen Kürzels mit Zusätzen: Zusätze in fester Reihenfolge, unbekannte dahinter */
export function canonicalExtras(word) {
  const { base, extras } = splitKeyExtras(word);
  const rank = (e) => { const i = KEY_EXTRAS.findIndex(x => x.key === e.key); return i < 0 ? KEY_EXTRAS.length : i; };
  return base + [...extras].sort((a, b) => rank(a) - rank(b)).map(e => `${EXTRA_SEPARATOR}${show(e)}`).join('');
}

/** Gleicher Anschlag? Felder, die a festlegt, müssen bei b gleich sein (a ohne Angabe passt zu allem; Nutzer 2027-01-01, F2 A) */
export const stanceFits = (a, b) => Object.entries(stanceOf(a)).every(([f, v]) => stanceOf(b)[f] === v);

// Notiz eines Termins lesen (Nutzer 2026-12-26): Kürzel darin füllen den Eintrag vor, der übrige Text bleibt Notiz.
//   „CS2-K-FSV-25-P10“            ganzer Schlüssel (core/shortCodes.js); mehrere Zeilen = mehrere Einträge
//   „CS2-K-FSV-IPMI 8+4“          IPSC: Schlüssel ohne Distanz
//   „Bewerb 2: CS2-K-FSV-25-P10“  dazu eine Bezeichnung für den Namen des Eintrags
//   „CS2-K-FSV-25-P10 3x10“       eigener Ablauf dieses Eintrags (Nutzer 2026-12-26); ohne gilt „Ablauf:“
//   „Waffe: CS2“                  einzelne Angabe als Kürzel oder Name (NOTE_FIELDS); gilt für alle Schlüssel der Notiz,
//                                 was schon im Schlüssel steht, geht vor
// Nicht Verstandenes wird genannt (problems) und bleibt in der Notiz stehen. Reine Funktionen.
import { normalizeCaliber } from './ammo.js';
import { normalizeCardDistance, resolveCard } from './cards.js';
import {
  MAX_IPSC_PAPER_TARGETS, MAX_IPSC_STEEL_TARGETS, MAX_ROUNDS, MAX_SHOTS_PER_ROUND, MIN_ROUNDS, MIN_SHOTS_PER_ROUND
} from './constants.js';
import { cleanText } from './format.js';
import { getProfileTarget } from './profiles.js';
import { cardFromKey, findByShortCode, findSameCard, looksLikeCardKey } from './shortCodes.js';
import { describeScoredTarget, scoringOptions } from './targets.js';

// Schlüssel und Ablauf dahinter: „… 3x10“, „…, 3 x 10“, „… (3x10)“, „… Ablauf: 3x10“
const KEY_FORMAT = /^(\S+?)[\s,;(]+(\d[^)]*)\)?$/;
const FORMAT_LABEL = /(\S)[\s,;(]+Ablauf\s*:?\s*(?=\d)/i;
const FIELD_PATTERN = /^(Waffe|Kaliber|Distanz|Scheibe|Munition|Wertung|Ablauf)\s*:\s*(.+)$/i;
// Bezeichnungen vor dem Schlüssel, die nicht zum Namen gehören
const KEY_LABELS = /^(schlüssel|key|kürzel|karte|scheibenkarte|waffe|scheibe)$/i;

const findRecord = (list, kind, raw, codes, refs) => {
  const id = findByShortCode(codes, kind, raw, refs);
  const name = cleanText(raw, 200).toLowerCase();
  return (list || []).find(r => r.name.toLowerCase() === name) || (id && list.find(r => r.id === id)) || null;
};

// „3x10“ → Runden × Schuss; „8+4“ → IPSC: Papier- + Stahlziele; sonst null
function parseFormat(raw) {
  const between = (n, min, max) => n >= min && n <= max;
  const rounds = raw.match(/^(\d{1,2})\s*(?:Runden?|Serien?)?\s*[x×*]\s*(\d{1,2})(?:\s*Schuss)?$/i);
  if (rounds) {
    const [r, s] = [Number(rounds[1]), Number(rounds[2])];
    return between(r, MIN_ROUNDS, MAX_ROUNDS) && between(s, MIN_SHOTS_PER_ROUND, MAX_SHOTS_PER_ROUND) ? { ipsc: false, roundsCount: r, shotsPerRound: s } : null;
  }
  const targets = raw.match(/^(\d{1,2})\s*(?:Papier)?\s*\+\s*(\d{1,2})(?:\s*Stahl)?$/i);
  if (!targets) return null;
  const [p, s] = [Number(targets[1]), Number(targets[2])];
  return p <= MAX_IPSC_PAPER_TARGETS && s <= MAX_IPSC_STEEL_TARGETS && p + s > 0 ? { ipsc: true, paperTargets: p, steelTargets: s } : null;
}

// Kaliber einer Waffe zu Kürzel oder Name, sonst ''
function findCaliber(weapon, raw, codes, refs) {
  const wanted = [findByShortCode(codes, 'caliber', raw, refs), normalizeCaliber(raw)].filter(Boolean);
  return weapon.calibers.find(c => wanted.includes(normalizeCaliber(c))) || '';
}

// Wertungsmodus zu Kürzel oder Name
const findProfile = (raw, codes, refs) => findRecord(refs.profiles, 'profile', raw, codes, refs);

// „Scheibe:“ – Name der Scheibe, auch mit Punkten („Präzision 1–11“), oder das Kürzel ihres Wertungsmodus („P11“):
// { target, innerScoring ('' = egal), profile } oder null
function findSheet(raw, codes, refs) {
  const plain = (text) => cleanText(text, 200).toLowerCase().replace(/-/g, '–');
  const name = plain(raw);
  for (const target of refs.targets || []) {
    if (plain(target.name) === name) return { target, innerScoring: '', profile: null };
    const option = scoringOptions(target).find(o => plain(describeScoredTarget(target, o)) === name);
    if (option) return { target, innerScoring: option.innerScoring, profile: null };
  }
  const profile = findProfile(raw, codes, refs);
  const target = getProfileTarget(profile, refs.targets);
  return target ? { target, innerScoring: profile.innerScoring, profile } : null;
}

const READ_FIELD = {
  waffe: ['weapon', (raw, codes, refs) => findRecord(refs.weapons, 'weapon', raw, codes, refs)],
  kaliber: ['caliber', (raw) => raw], // erst mit der Waffe zu prüfen
  distanz: ['distance', (raw) => normalizeCardDistance(raw.replace(/^(\d{1,4})M(\d)$/i, '$1.$2'))],
  scheibe: ['sheet', findSheet],
  munition: ['ammo', (raw, codes, refs) => findRecord(refs.ammo, 'ammo', raw, codes, refs)],
  wertung: ['profile', findProfile],
  ablauf: ['format', parseFormat]
};

/** Notiz zerlegen: { text (übrige Notiz), keys: [{ label, card, format }], fields: { weapon, caliber, distance, sheet, ammo, profile, format }, problems }.
 * refs: Stammdaten der Karten (core/cards.js resolveCard). */
export function readAppointmentNote(note, codes, refs) {
  const out = { keys: [], fields: {}, problems: [] };
  const rest = [];
  String(note || '').split('\n').forEach(rawLine => {
    const line = rawLine.replace(/^\s*[-•*]\s+/, '').trim();
    const [, label = '', tail] = line.replace(FORMAT_LABEL, '$1 ').match(/^(?:(.{1,60}):\s*)?(.*)$/);
    const joined = tail.replace(/\s*[-–—]\s*/g, '-');
    const [, front = '', rawFormat = ''] = joined.match(KEY_FORMAT) || [];
    const key = looksLikeCardKey(front, codes, refs) ? front : joined;
    const isKey = looksLikeCardKey(key, codes, refs);
    if (isKey) {
      const card = cardFromKey(key, codes, refs);
      const format = key === front ? parseFormat(rawFormat.trim()) : null;
      if (card) out.keys.push({ label: KEY_LABELS.test(label.trim()) ? '' : cleanText(label, 60), card, format });
      if (card && key === front && !format) out.problems.push(`Ablauf „${cleanText(rawFormat, 40)}“ nicht lesbar`);
      else if (card) return;
      else out.problems.push(`Schlüssel „${key}“ nicht ganz bekannt`);
    }
    const field = line.match(FIELD_PATTERN);
    if (field && !isKey) {
      const [name, read] = READ_FIELD[field[1].toLowerCase()];
      const value = read(field[2].trim(), codes, refs);
      if (value) { out.fields[name] = value; return; }
      const title = field[1][0].toUpperCase() + field[1].slice(1).toLowerCase();
      out.problems.push(`${title} „${cleanText(field[2], 40)}“ ${name === 'distance' || name === 'format' ? 'nicht lesbar' : 'unbekannt'}`);
    }
    rest.push(rawLine);
  });
  return { ...out, text: rest.join('\n').trim() };
}

/**
 * Einträge zu einem Termin: je Schlüssel einer (titleCard: Schlüssel aus dem Titel), ohne Schlüssel genau einer.
 * Liefert { entries: [{ label, card, weapon, caliber, distance, target, innerScoring, ammo, profile, mode, format }], problems }.
 * Angaben, die nicht zusammenpassen (z. B. Kaliber und Waffe), entfallen und werden genannt.
 */
export function planEntries({ keys, fields }, { titleCard = null, range = null, codes, refs }) {
  const problems = [];
  // Doppelte Schlüssel (Titel und Notiz) zählen einmal, außer mit verschiedenem Ablauf
  const all = [];
  [...(titleCard ? [{ label: '', card: titleCard, format: null }] : []), ...keys].forEach(k => {
    const same = all.find(o => o.label === k.label && findSameCard([{ ...o.card, id: 'other' }], k.card)
      && (!o.format || !k.format || JSON.stringify(o.format) === JSON.stringify(k.format)));
    if (same) same.format = same.format || k.format;
    else all.push({ ...k });
  });
  const other = all.find(k => range && k.card.rangeId !== range.id);
  if (other) problems.push(`Schießstand im Schlüssel „${other.card.name}“ anders als im Titel`);

  let own = { weapon: fields.weapon || null, caliber: '', distance: fields.distance || '', target: null, innerScoring: '', ...(fields.sheet || { profile: null }) };
  if (!all.length && fields.caliber) {
    own = { ...own, caliber: own.weapon ? findCaliber(own.weapon, fields.caliber, codes, refs) : '' };
    if (!own.caliber) problems.push(own.weapon ? `Kaliber „${cleanText(fields.caliber, 40)}“ passt nicht zur Waffe` : 'Kaliber ohne Waffe');
  } else if (own.weapon && own.weapon.calibers.length === 1) own.caliber = own.weapon.calibers[0];

  const bases = all.length ? all.map(({ label, card, format }) => {
    const { weapon, target, profile, distance } = resolveCard(card, refs);
    return { label, card, weapon, caliber: card.caliber, distance, target, innerScoring: profile.innerScoring, profile, format };
  }) : [{ label: '', card: null, ...own }];

  const { ammo, profile, format } = fields;
  const fitsAmmo = (e) => ammo && (!e.caliber || !ammo.caliber || normalizeCaliber(ammo.caliber) === normalizeCaliber(e.caliber));
  // Zum Schlüssel ohne Scheibe (IPSC, Fallscheiben) passt nur derselbe Wertungsmodus
  const fitsProfile = (e) => profile && ((!e.target && (!e.card || e.profile.id === profile.id))
    || (e.target && profile.mode === 'rings' && profile.targetId === e.target.id && (!e.innerScoring || profile.innerScoring === e.innerScoring)));
  // Wertungsart, die der Eintrag bekommt: ohne Angabe die des ersten Wertungsmodus
  const modeOf = (e) => (e.profile ? e.profile.mode : e.target ? 'rings' : ((refs.profiles || [])[0] || {}).mode || 'rings');
  const entries = bases
    .map(e => ({ ...e, ammo: fitsAmmo(e) ? ammo : null, profile: fitsProfile(e) ? profile : e.profile, ownProfile: fitsProfile(e) }))
    .map(e => ({ ...e, mode: modeOf(e) }))
    .map(e => ({ ...e, ownFormat: e.format, wanted: e.format || format }))
    .map(e => ({ ...e, format: e.wanted && e.wanted.ipsc === (e.mode === 'ipsc') ? e.wanted : null }));
  if (ammo && !entries.some(e => e.ammo)) problems.push(`Munition „${ammo.name}“ passt nicht zum Kaliber`);
  if (profile && !entries.some(e => e.ownProfile)) problems.push(`Wertung „${profile.name}“ passt nicht ${all.length ? 'zum Schlüssel' : 'zur Scheibe'}`);
  // Eigener Ablauf muss passen, „Ablauf:“ wenigstens bei einem Eintrag ohne eigenen
  const shared = entries.filter(e => !e.ownFormat && e.wanted);
  const unfit = entries.find(e => e.ownFormat && !e.format) || (shared.some(e => e.format) ? null : shared[0]);
  if (unfit) problems.push(unfit.wanted.ipsc ? 'Ablauf mit „+“ (Papier + Stahl) gilt nur bei IPSC' : 'Ablauf bei IPSC als Papier + Stahl schreiben, z. B. „8+4“');
  return { entries: entries.map(({ ownProfile, ownFormat, wanted, ...e }) => e), problems };
}

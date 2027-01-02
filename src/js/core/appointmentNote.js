// Notiz eines Termins lesen (Nutzer 2026-12-26): Jeder Eintrag ist ein durchgängiger Schlüssel. Was dazwischen steht (Leerzeichen,
// Umbruch), ist egal, denn manche Kalender liefern die Zeilenumbrüche nicht mit.
//   „CS2-K-FSV-25-P10-3x10“       ganzer Schlüssel (core/shortCodes.js) mit Ablauf; jeder Schlüssel = ein Eintrag, auch zwei gleiche
//   „CS2-K-FSV-25-P10“            Ablauf darf fehlen; dann gilt „Ablauf:“
//   „CS2-K-FSV-IPMI-8+4“          IPSC: Schlüssel ohne Distanz, Papier + Stahl
//   „DB-308-DS-100-P10/AB=3x10/KH=LI/AV=BP“  Zusätze am Schlüssel (core/keyExtras.js, Nutzer 2027-01-01): Ablauf und Anschlag
//   „KH=LI AV=BP“ allein            gilt für alle Schlüssel ohne eigenen Anschlag, „AB=3x10“ allein wie „Ablauf:“ (F3 A)
//   „/* Nennschluss 1.12. */“     Kommentar, auch über mehrere Zeilen: bleibt als Notiz, Kürzel darin zählen nicht
// Weiter verstanden: Ablauf mit Leerzeichen („… 3x10“), Bezeichnung für den Namen („Bewerb 2: <Schlüssel>“) und einzelne Angaben als
// Kürzel oder Name („Waffe: CS2“, READ_FIELD); sie gelten für alle Schlüssel der Notiz, was schon im Schlüssel steht, geht vor.
// Nicht Verstandenes wird genannt (problems), Text ohne Kommentarzeichen ebenso (hint); beides bleibt in der Notiz stehen. Reine Funktionen.
import { normalizeCaliber } from './ammo.js';
import { normalizeCardDistance, resolveCard } from './cards.js';
import { checkStance, formatExtras, isExtrasOnly, readExtras, splitKeyExtras, stanceOf, tidyExtras } from './keyExtras.js';
import {
  MAX_IPSC_PAPER_TARGETS, MAX_IPSC_STEEL_TARGETS, MAX_ROUNDS, MAX_SHOTS_PER_ROUND, MIN_ROUNDS, MIN_SHOTS_PER_ROUND
} from './constants.js';
import { cleanText } from './format.js';
import { getProfileTarget } from './profiles.js';
import { findByShortCode, findSameCard, looksLikeCardKey, readCardKey, splitKeyFormat } from './shortCodes.js';
import { describeScoredTarget, isGridTarget, scoringOptions } from './targets.js';
import { isLongGun } from './weapons.js';

const COMMENT = /\/\*([\s\S]*?)(\*\/|$)/g;
const LINE_BREAK = /\r\n?|[\n\v\f\u0085\u2028\u2029]/;
// Ablauf mit Leerzeichen hinter dem Schlüssel: „… 3x10“, „…, 3 x 10“, „… (3x10)“, „… Ablauf: 3x10“
const FORMAT_BEHIND = /^[\s,;(]*(Ablauf\s*:?\s*)?(\d+\s*(?:Runden?|Serien?)?\s*[x×*]\s*\d+(?:\s*Schuss)?|\d+\s*(?:Papier)?\s*\+\s*\d+(?:\s*Stahl)?)\)?(?=[\s,;.]|$)/i;
const FIELDS = 'Waffe|Kaliber|Distanz|Scheibe|Munition|Wertung|Ablauf';
const FIELD_PATTERN = new RegExp(`^(${FIELDS})\\s*:\\s*(.+)$`, 'i');
const NEXT_FIELD = new RegExp(`\\s+(?=(?:${FIELDS})\\s*:)`, 'i');
// Bezeichnung direkt vor dem Schlüssel, wenn davor noch etwas anderes steht: „Munition: G124 Bewerb 2:“
const LAST_LABEL = /(?:^|\s)([^\s:]+(?:\s+\d{1,3})?)\s*:$/;
// Bezeichnungen vor dem Schlüssel, die nicht zum Namen gehören
const KEY_LABELS = /^(schlüssel|key|kürzel|karte|scheibenkarte|waffe|scheibe)$/i;

const findRecord = (list, kind, raw, codes, refs) => {
  const id = findByShortCode(codes, kind, raw, refs);
  const name = cleanText(raw, 200).toLowerCase();
  return (list || []).find(r => r.name.toLowerCase() === name) || (id && list.find(r => r.id === id)) || null;
};

/** „3x10“ → Runden × Schuss; „8+4“ → IPSC: Papier- + Stahlziele; sonst null */
export function parseFormat(raw) {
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

/** Was an einem Ablauf nicht passt: über der Grenze oder nicht lesbar */
export function describeFormatProblem(raw) {
  const [, a, sign, b] = raw.match(/^(\d+)\D*?([x×*+])\s*(\d+)/i) || [];
  const over = sign === '+'
    ? (a > MAX_IPSC_PAPER_TARGETS ? `${MAX_IPSC_PAPER_TARGETS} Papierziele` : b > MAX_IPSC_STEEL_TARGETS ? `${MAX_IPSC_STEEL_TARGETS} Stahlziele` : '')
    : (a > MAX_ROUNDS ? `${MAX_ROUNDS} Runden` : b > MAX_SHOTS_PER_ROUND ? `${MAX_SHOTS_PER_ROUND} Schuss je Runde` : '');
  return `Ablauf „${cleanText(raw, 40)}“${over ? `: max. ${over}` : ' nicht lesbar'}`;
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
    const option = !isGridTarget(target) && scoringOptions(target).find(o => plain(describeScoredTarget(target, o)) === name);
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

// Trennzeichen und Aufzählungsstriche am Rand
const trimEdges = (text) => text.replace(/^(?:[\s,;]|[-–—•*](?=\s|$))+|(?:[\s,;]|(?<=\s)[-–—•*])+$/g, '');

// Schlüssel einer Zeile suchen: [{ start, end, word (samt Ablauf und Zusätzen), key (ohne) }]
function findKeys(line, codes, refs) {
  return [...line.matchAll(/[^\s,;()]+/g)].map(m => {
    const word = m[0].replace(/[.:]+$/, '').replace(/[–—]/g, '-');
    const { key } = splitKeyFormat(splitKeyExtras(word).base, codes, refs);
    return { start: m.index, end: m.index + word.length, word, key };
  }).filter(k => looksLikeCardKey(k.key, codes, refs));
}

// Zusätze ohne Schlüssel („KH=LI AV=BP“, „AB=3x10“): aus der Zeile nehmen; [{ start, end, word }]
const findLoneExtras = (line) => [...line.matchAll(/[^\s,;()]+/g)].filter(m => isExtrasOnly(m[0])).map(m => ({ start: m.index, end: m.index + m[0].length, word: m[0] }));

/** Notiz zerlegen: { text (übrige Notiz), keys: [{ label, card, format }], fields: { weapon, caliber, distance, sheet, ammo, profile, format, stance }, problems, hint }.
 * card: mit dem Anschlag aus den Zusätzen am Schlüssel; fields.stance: Anschlag aus Zusätzen ohne Schlüssel (noch nicht geprüft, planEntries).
 * hint: Hinweis auf Text ohne Kommentarzeichen, sonst ''. refs: Stammdaten der Karten (core/cards.js resolveCard). */
export function readAppointmentNote(note, codes, refs) {
  const out = { keys: [], fields: {}, problems: [], hint: '' };
  const rest = [];

  const readField = (part) => {
    const [, title, raw] = part.match(FIELD_PATTERN);
    const [name, read] = READ_FIELD[title.toLowerCase()];
    const value = read(raw.trim(), codes, refs);
    if (value) { out.fields[name] = value; return; }
    out.problems.push(name === 'format' ? describeFormatProblem(raw)
      : `${title[0].toUpperCase()}${title.slice(1).toLowerCase()} „${cleanText(raw, 40)}“ ${name === 'distance' ? 'nicht lesbar' : 'unbekannt'}`);
    rest.push(part);
  };
  // Teil ohne Schlüssel: Angaben („Waffe: CS2 Munition: G124“) oder freier Text
  const readPlain = (raw) => {
    const text = trimEdges(raw);
    if (!text) return;
    if (FIELD_PATTERN.test(text)) { text.split(NEXT_FIELD).map(trimEdges).forEach(part => (FIELD_PATTERN.test(part) ? readField(part) : rest.push(part))); return; }
    rest.push(text);
    out.hint = out.hint || `Text ohne Kommentarzeichen. In der Notiz so schreiben: /* ${text.length > 40 ? `${text.slice(0, 40).trim()} …` : text} */`;
  };
  // Teil vor einem Schlüssel: liefert die Bezeichnung, der Rest wird gelesen
  const readLabel = (raw) => {
    const text = trimEdges(raw);
    if (!text.endsWith(':')) { readPlain(text); return ''; }
    const whole = text.slice(0, -1).trim();
    const label = whole.length <= 60 && !FIELD_PATTERN.test(whole) ? whole : (text.match(LAST_LABEL) || [])[1] || '';
    if (label !== whole) readPlain(whole.slice(0, whole.length - label.length));
    return KEY_LABELS.test(label) ? '' : cleanText(label, 60);
  };

  // Zusätze ohne Schlüssel: Anschlag für alle ohne eigenen, Ablauf wie „Ablauf:“ (der erste gilt)
  const readLone = (word) => {
    const { values, problems } = readExtras(splitKeyExtras(word.replace(/^\//, '')).extras);
    out.problems.push(...problems);
    const { format, ...stance } = values;
    if (format) {
      const parsed = parseFormat(format);
      if (!parsed) out.problems.push(describeFormatProblem(format));
      else if (!out.fields.format) out.fields.format = parsed;
    }
    if (Object.keys(stance).length) out.fields.stance = { ...stance, ...(out.fields.stance || {}) };
  };

  const readLine = (source) => {
    const tidy = tidyExtras(source);
    const lone = findLoneExtras(tidy);
    lone.forEach(({ word }) => readLone(word));
    // ohne die Zusätze allein (Leerzeichen statt, damit die Stellen bleiben)
    const raw = lone.reduce((text, { start, end }) => text.slice(0, start) + ' '.repeat(end - start) + text.slice(end), tidy);
    // Schlüssel mit Leerzeichen um die Striche („CS2 – K – FSV – 25 – P10“) nur, wenn sonst keiner da ist
    const joined = trimEdges(raw).replace(/\s*[-–—]\s*/g, '-');
    const line = findKeys(raw, codes, refs).length ? raw : joined;
    const found = findKeys(line, codes, refs);
    if (!found.length) { readPlain(raw); return; }
    // „Ablauf:“ am Ende einer Zeile mit mehreren Schlüsseln gilt für alle, sonst nur für den Schlüssel davor
    const shared = found.length > 1 && line.match(/Ablauf\s*:/gi)?.length === 1;
    let at = 0;
    found.forEach(({ start, end, word, key }, i) => {
      const label = readLabel(line.slice(at, start));
      const read = readCardKey(word, codes, refs);
      const behind = read.format ? null : line.slice(end, (found[i + 1] || {}).start).match(FORMAT_BEHIND);
      const own = behind && !(behind[1] && shared) ? behind : null;
      at = end + (own ? own[0].length : 0);
      const written = read.format || (own ? own[2] : '');
      const { card } = read;
      out.problems.push(...read.problems);
      if (!card) {
        out.problems.push(`Schlüssel „${key}“ nicht vollständig bekannt`);
        rest.push(`${label ? `${label}: ` : ''}${line.slice(start, at)}`);
        return;
      }
      const format = written ? parseFormat(written) : null;
      out.keys.push({ label, card, format });
      if (written && !format) {
        out.problems.push(describeFormatProblem(written));
        rest.push(`${label ? `${label}: ` : ''}${line.slice(start, at)}`);
      }
    });
    readPlain(line.slice(at));
  };

  const readCode = (text) => text.split(LINE_BREAK).forEach(readLine);
  const source = String(note || '');
  let at = 0;
  for (const m of source.matchAll(COMMENT)) {
    readCode(source.slice(at, m.index));
    if (m[1].trim()) rest.push(m[1].trim());
    if (!m[2]) out.problems.push('Kommentar „/*“ endet nicht mit „*/“');
    at = m.index + m[0].length;
  }
  readCode(source.slice(at));
  return { ...out, text: rest.join('\n') };
}

/**
 * Einträge zu einem Termin: je Schlüssel einer (titleCard, titleFormat: Schlüssel aus dem Titel), ohne Schlüssel genau einer.
 * Liefert { entries: [{ label, card, weapon, caliber, distance, target, innerScoring, ammo, profile, mode, format, stance }], problems }.
 * stance: Anschlag des Eintrags (vom Schlüssel, sonst aus Zusätzen ohne Schlüssel; {} = keiner).
 * Angaben, die nicht zusammenpassen (z. B. Kaliber und Waffe), entfallen und werden genannt.
 */
export function planEntries({ keys, fields }, { titleCard = null, titleFormat = null, range = null, codes, refs }) {
  const problems = [];
  // Jeder Schlüssel der Notiz zählt. Steht der aus dem Titel auch in der Notiz, ist das derselbe Eintrag, außer mit verschiedenem Ablauf
  const same = titleCard ? keys.find(k => !k.label && findSameCard([{ ...k.card, id: 'other' }], titleCard)
    && (!k.format || !titleFormat || JSON.stringify(k.format) === JSON.stringify(titleFormat))) : null;
  const all = [...(titleCard ? [{ label: '', card: titleCard, format: titleFormat || (same && same.format) }] : []), ...keys.filter(k => k !== same)];
  const other = all.find(k => range && k.card.rangeId !== range.id);
  if (other) problems.push(`Schießstand im Schlüssel „${other.card.name}“ anders als im Titel`);

  let own = { weapon: fields.weapon || null, caliber: '', distance: fields.distance || '', target: null, innerScoring: '', ...(fields.sheet || { profile: null }) };
  if (!all.length && fields.caliber) {
    own = { ...own, caliber: own.weapon ? findCaliber(own.weapon, fields.caliber, codes, refs) : '' };
    if (!own.caliber) problems.push(own.weapon ? `Kaliber „${cleanText(fields.caliber, 40)}“ passt nicht zur Waffe` : 'Kaliber ohne Waffe');
  } else if (own.weapon && own.weapon.calibers.length === 1) own.caliber = own.weapon.calibers[0];

  // Anschlag aus Zusätzen ohne Schlüssel: für jeden Eintrag ohne eigenen, nur mit Langwaffe und nicht bei IPSC (Nutzer 2027-01-01, F3 A)
  const lone = (weapon, profile) => {
    if (!fields.stance) return {};
    const checked = checkStance(fields.stance, { longGun: Boolean(weapon) && isLongGun(weapon.icon), ipsc: Boolean(profile) && profile.mode === 'ipsc' });
    checked.problems.forEach(p => { if (!problems.includes(p)) problems.push(p); });
    return checked.stance;
  };
  const withStance = (card, weapon, profile) => {
    if (Object.keys(stanceOf(card)).length) return card;
    const stance = lone(weapon, profile);
    return Object.keys(stance).length ? { ...card, ...stance, name: card.name + formatExtras(stance) } : card;
  };
  const bases = all.length ? all.map(({ label, card, format }) => {
    const { weapon, target, profile, distance } = resolveCard(card, refs);
    const own = withStance(card, weapon, profile);
    return { label, card: own, weapon, caliber: card.caliber, distance, target, innerScoring: profile.innerScoring, profile, format, stance: stanceOf(own) };
  }) : [{ label: '', card: null, ...own, stance: lone(own.weapon, fields.profile || own.profile) }];

  const { ammo, profile, format } = fields;
  const fitsAmmo = (e) => ammo && (!e.caliber || !ammo.caliber || normalizeCaliber(ammo.caliber) === normalizeCaliber(e.caliber));
  // Zum Schlüssel ohne Scheibe (IPSC, Fallscheiben) passt nur derselbe Wertungsmodus
  const fitsProfile = (e) => profile && ((!e.target && (!e.card || e.profile.id === profile.id))
    || (e.target && profile.targetId === e.target.id && (!e.innerScoring || profile.innerScoring === e.innerScoring)));
  // Wertungsart, die der Eintrag bekommt: ohne Angabe die des ersten Wertungsmodus
  const modeOf = (e) => (e.profile ? e.profile.mode : e.target ? (isGridTarget(e.target) ? 'group' : 'rings') : ((refs.profiles || [])[0] || {}).mode || 'rings');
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
  if (unfit) problems.push(unfit.wanted.ipsc ? 'Ablauf mit „+“ (Papier + Stahl) gilt nur bei IPSC' : 'Bei IPSC wird der Ablauf als Papier + Stahl angegeben, z. B. „8+4“');
  return { entries: entries.map(({ ownProfile, ownFormat, wanted, ...e }) => e), problems };
}

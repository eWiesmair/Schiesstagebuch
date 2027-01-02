// Umstellung „Scheibe und Wertung trennen“ (Nutzer 2026-12-26): Bis Format 9 wertete die Scheibe selbst (je Wertung eine Scheibe,
// Felder scaled/ringMax/innerScoring). Jetzt beschreibt sie nur die Maße, die Punkte legt der Wertungsmodus fest.
// Reine Funktionen: splitScoring wandelt Stammdaten, Kürzel und Einträge zusammen um (Start, nach dem Cloud-Abgleich, Backup,
// Stammdaten-Datei), resolveSessionScoring versteht einen einzelnen Eintrag alter Form.
// Zwei Geräte müssen unabhängig dasselbe Ergebnis bekommen (sonst fragt der Cloud-Abgleich nach): IDs hängen nur an den Maßen
// bzw. alten IDs, und schon Umgewandeltes bleibt unverändert.
import { SESSION_SCHEMA_VERSION } from './constants.js';
import { cleanText } from './format.js';
import {
  describeScoring, geometryKey, INNER_SCORING, isGridTarget, resolveScoring, ringTargets, sanitizeTarget, TARGET_TEMPLATES, templateForGeometry
} from './targets.js';

/* --------------------------- Eingebaute Scheiben alter Form --------------------------- */

// Alte ID → heutige Vorlage und Punkte
const OLD_BUILTIN = {
  tg_precision_x: ['tg_precision', 'x'], tg_precision_11: ['tg_precision', 'plus'],
  tg_duel_x: ['tg_duel', 'x'], tg_duel_11: ['tg_duel', 'plus'],
  tg_lp_mitte: ['tg_lp', 'x'], tg_lp_12: ['tg_lp', 'plus'],
  tg_lp10_x: ['tg_lp10', 'x']
};
const template = (id) => TARGET_TEMPLATES.find(t => t.id === id);
const builtinName = (id) => {
  const [templateId, innerScoring] = OLD_BUILTIN[id];
  return `${template(templateId).name} ${describeScoring(template(templateId), { innerScoring })}`;
};
// Alte Namen der eingebauten Scheiben → neuer Name („Präzision 1–11“ → „Präzision“)
const NEW_NAMES = new Map(Object.entries(OLD_BUILTIN).map(([id, [templateId]]) => [builtinName(id), template(templateId).name]));
const newName = (target) => (templateForGeometry(target) && NEW_NAMES.get(target.name)) || target.name;

// Noch ältere Form (feste Scheiben): Art und Höchstwert → eingebaute Scheibe
const FACES = {
  precision: { default: 'tg_precision_x', 11: 'tg_precision_11' },
  duel: { default: 'tg_duel_x', 11: 'tg_duel_11' },
  lp: { default: 'tg_lp_mitte', 12: 'tg_lp_12' }
};

/** Scheibe alter Form? (heutige haben das Feld nicht) */
const isOldTarget = (t) => Boolean(t) && typeof t === 'object' && 'scaled' in t;

/** Scheibe alter Form → { target (null = ohne Maße), innerScoring, ringMax } */
function splitTarget(old) {
  const target = sanitizeTarget({ ...old, scaled: Boolean(old.scaled) });
  return { target, ...resolveScoring(target, old) };
}

const builtinTarget = (id) => {
  const [templateId, innerScoring] = OLD_BUILTIN[id];
  const target = sanitizeTarget(template(templateId));
  return { target, ...resolveScoring(target, { innerScoring }) };
};

/* ------------------------------------ Eintrag ------------------------------------ */

/**
 * Scheibe und Punkte eines Eintrags mit Ringwertung: { target | null (ohne Scheibe), innerScoring, ringMax } – aus heutiger Form,
 * aus einer wertenden Scheibe (bis Format 9) oder aus Art und Höchstwert (vor den Stammdaten-Scheiben; ohne Angabe Präzision 1–10 + X).
 */
export function resolveSessionScoring(src, targetType = (src && src.targetType) || 'target') {
  const own = (src && src.target) || null;
  if (isOldTarget(own)) {
    const split = splitTarget(own);
    if (split.target) {
      const known = templateForGeometry(split.target);
      split.target = { ...split.target, id: known ? known.id : split.target.id, name: newName(split.target) };
    }
    return split;
  }
  const target = own && !isGridTarget(own) ? sanitizeTarget(own) : null; // Rasterscheibe (Wechsel von Streuung): keine Ringe
  if (target || (src && INNER_SCORING.includes(src.innerScoring))) return { target, ...resolveScoring(target, src) };
  const face = targetType === 'target' ? FACES[(src && src.targetFace) || 'precision'] : null;
  if (face) return builtinTarget(face[src && src.ringMax] || face.default);
  return { target: null, ...resolveScoring(null, src || {}) };
}

const byId = (list) => [...(list || [])].sort((a, b) => (a.id < b.id ? -1 : 1));
const isRings = (x) => !['ipsc', 'plates', 'group'].includes(x.mode === undefined ? x.scoringMode : x.mode);

const isOldSession = (s) => isRings(s) && (isOldTarget(s.target) || !INNER_SCORING.includes(s.innerScoring));

/**
 * Gespeicherten Eintrag umwandeln und mit der Scheibe der Stammdaten verknüpfen (verändert das Objekt). true = geändert.
 * Gibt es die Scheibe des Eintrags nicht (mehr), gilt die mit denselben Maßen. moved: alte ID → heutige Scheibe (splitScoring).
 */
export function linkSessionTarget(session, allTargets = [], moved = null) {
  if (!session || !isRings(session)) return false;
  const targets = ringTargets(allTargets); // Rasterscheiben werten nicht (core/targets.js)
  const old = isOldSession(session);
  const oldId = (session.target && session.target.id) || '';
  const next = old ? resolveSessionScoring(session) : { target: session.target, innerScoring: session.innerScoring, ringMax: session.ringMax };
  if (next.target) {
    const same = byId(targets).filter(t => geometryKey(t) === geometryKey(next.target));
    const mine = targets.find(t => t.id === (moved && moved.has(oldId) ? moved.get(oldId) : oldId));
    // Umwandlung: bekannte Zuordnung, sonst gleiche Maße, sonst bleibt die eigene ID
    const record = old ? (moved && moved.has(oldId) && mine) || same[0] || mine : (!mine && same[0]) || null;
    if (record) next.target = { ...next.target, id: record.id, name: record.name, code: record.code, innerLabel: record.innerLabel };
    if (!old && !record) return false;
  } else if (!old) return false;
  Object.assign(session, next, old ? { schemaVersion: SESSION_SCHEMA_VERSION } : {});
  return true;
}

/* ----------------------------------- Stammdaten ----------------------------------- */

const list = (v) => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
const isOldProfile = (p) => isRings(p) && !INNER_SCORING.includes(p.innerScoring);
const isOldCard = (c) => Boolean(c.targetId) && !c.profileId;
const oldCodes = (codes) => (codes && typeof codes === 'object' && codes.target && typeof codes.target === 'object' ? codes.target : null);

/** Steckt in den Daten noch die alte Form? data wie splitScoring. */
export function needsScoringSplit(data) {
  return list(data.targets).some(isOldTarget) || list(data.scoringProfiles).some(isOldProfile)
    || list(data.targetCards).some(isOldCard) || Boolean(oldCodes(data.shortCodes));
}

// Name, den noch kein Datensatz der Liste trägt („Präzision“, „Präzision 2“ …)
function freeName(name, records) {
  const taken = new Set(records.map(r => cleanText(r.name, 60).toLowerCase()));
  let out = name;
  for (let i = 2; taken.has(out.toLowerCase()); i++) out = `${cleanText(name, 56)} ${i}`;
  return out;
}

// Alte Scheiben mit gleichen Maßen zusammenlegen: { targets, moved: alte ID → ID, points: alte ID → Punkte, report }
function mergeTargets(targets, uses, known) {
  const current = targets.filter(t => !isOldTarget(t));
  const anchors = byId([...known, ...current]);
  const old = byId(targets.filter(t => isOldTarget(t) && t.id));
  const groups = new Map();
  const moved = new Map();
  const points = new Map();
  const report = { merged: [], removed: [] };
  old.forEach(t => {
    const split = splitTarget(t);
    points.set(t.id, { innerScoring: split.innerScoring, ringMax: split.ringMax, target: split.target, name: cleanText(t.name, 60) });
    if (!split.target) { report.removed.push(cleanText(t.name, 60)); return; }
    const key = geometryKey(split.target);
    groups.set(key, [...(groups.get(key) || []), split.target]);
  });
  const added = [];
  const all = () => [...current, ...added];
  groups.forEach((members, key) => {
    let record = anchors.find(t => geometryKey(t) === key);
    if (!record) {
      // Name der meistgenutzten Scheibe; eingebaute heißen neu ohne Wertung (E1 A)
      const count = new Map();
      members.forEach(t => count.set(newName(t), (count.get(newName(t)) || 0) + (uses.get(t.id) || 0)));
      const builtin = new Set(NEW_NAMES.values());
      const [name] = [...count.keys()].sort((a, b) => count.get(b) - count.get(a) || builtin.has(b) - builtin.has(a) || (a < b ? -1 : 1));
      const known = templateForGeometry(members[0]);
      const id = known && !all().some(t => t.id === known.id) ? known.id : members[0].id;
      record = { ...members.find(t => newName(t) === name), id, name: freeName(name, all()) };
    }
    if (!all().some(t => t.id === record.id)) added.push({ ...record });
    members.forEach(t => moved.set(t.id, record.id));
    const from = members.map(t => t.name).sort((a, b) => a.localeCompare(b, 'de'));
    if (from.length > 1 || from[0] !== record.name) report.merged.push({ name: record.name, from });
  });
  // Reihenfolge der Liste wie bisher
  const place = (t) => targets.findIndex(o => o.id === t.id || moved.get(o.id) === t.id);
  return { targets: all().sort((a, b) => place(a) - place(b)), moved, points, report };
}

/**
 * Daten alter Form umwandeln (ohne die Eingabe zu verändern).
 * data: { targets, scoringProfiles, targetCards, shortCodes, sessions } – rohe Werte, fehlende bleiben fehlend.
 * known: Scheiben dieses Geräts beim Einspielen einer Datei (gleiche Maße → deren Datensatz gilt).
 * Liefert { data (gleiche Felder), changed: Einträge mit Änderung, report: { merged: [{ name, from }], removed, profiles, codes } } –
 * merged: Scheiben mit neuem Namen bzw. zusammengelegt, removed: Scheiben ohne Maße, profiles: neu angelegte Wertungsmodi,
 * codes: Kürzel ohne Wertungsmodus (entfallen).
 */
export function splitScoring(data, { known = [] } = {}) {
  const sessions = list(data.sessions);
  const count = (key) => sessions.reduce((map, s) => map.set(key(s), (map.get(key(s)) || 0) + 1), new Map());
  const uses = count(s => (s.target && s.target.id) || '');
  const profileUses = count(s => s.scoringProfileId || '');
  const { targets, moved, points, report } = mergeTargets(list(data.targets), uses, known);

  // Alte Scheiben-ID → { targetId, innerScoring, ringMax } für Wertungsmodi, Karten und Kürzel
  const scoringOf = (id) => {
    if (points.has(id)) {
      const p = points.get(id);
      return p.target ? { targetId: moved.get(id), innerScoring: p.innerScoring, ringMax: null } : { targetId: '', innerScoring: 'x', ringMax: p.ringMax };
    }
    if (OLD_BUILTIN[id]) return { targetId: OLD_BUILTIN[id][0], innerScoring: OLD_BUILTIN[id][1], ringMax: null };
    const none = /^tg_rings_(\d+)$/.exec(id);
    return none ? { targetId: '', innerScoring: 'x', ringMax: Number(none[1]) } : { targetId: id, innerScoring: 'x', ringMax: null };
  };
  const oldProfileTarget = (p) => p.targetId
    || ((p.targetType || 'target') === 'target' && FACES[p.targetFace || 'precision'] ? FACES[p.targetFace || 'precision'].default : 'tg_rings_10');
  const profiles = list(data.scoringProfiles).map(p => (isOldProfile(p) ? { ...p, ...scoringOf(oldProfileTarget(p)) } : p));

  // Wertungsmodus zu einer alten Scheibe: bevorzugt Icon „Zielscheibe“, dann der meistgenutzte
  const findProfile = (s) => profiles
    .filter(p => isRings(p) && (p.targetId || '') === s.targetId && p.innerScoring === s.innerScoring && (s.targetId || p.ringMax === s.ringMax))
    .sort((a, b) => (b.targetType === 'target') - (a.targetType === 'target') || (profileUses.get(b.id) || 0) - (profileUses.get(a.id) || 0) || (a.id < b.id ? -1 : 1))[0] || null;
  const created = [];
  const cards = byId(list(data.targetCards)).map(({ targetId, ...card }) => {
    if (!isOldCard({ ...card, targetId })) return card;
    const found = findProfile(scoringOf(targetId));
    if (found) return { ...card, profileId: found.id };
    if (!points.has(targetId) && !OLD_BUILTIN[targetId]) return { ...card, profileId: targetId }; // Scheibe fehlte schon: „fehlt“
    const name = freeName(points.has(targetId) ? points.get(targetId).name : builtinName(targetId), profiles);
    const profile = {
      id: cleanText(`sp_${targetId}`, 80), name, mode: 'rings', ipscFactor: 'minor', targetType: 'target', ...scoringOf(targetId),
      sortRoundHitsDesc: true, showXCount: true
    };
    profiles.push(profile); // F4 A: Karte mit einer Wertung ohne Wertungsmodus
    created.push(name);
    return { ...card, profileId: profile.id };
  });

  const out = {};
  if (Array.isArray(data.targets)) out.targets = targets;
  if (Array.isArray(data.scoringProfiles) || created.length) out.scoringProfiles = profiles;
  if (Array.isArray(data.targetCards)) out.targetCards = cards;
  const lost = [];
  if (data.shortCodes && typeof data.shortCodes === 'object') {
    const { target, ...codes } = data.shortCodes;
    const byProfile = { ...(codes.profile || {}) };
    Object.keys(oldCodes(data.shortCodes) || {}).sort().forEach(id => {
      const profile = findProfile(scoringOf(id));
      if (profile && !byProfile[profile.id]) byProfile[profile.id] = target[id];
      else if (points.has(id)) lost.push(target[id]);
    });
    out.shortCodes = { ...codes, profile: byProfile };
  }
  const changed = [];
  if (Array.isArray(data.sessions)) {
    out.sessions = data.sessions.map(s => {
      const next = s && typeof s === 'object' ? { ...s } : s;
      if (linkSessionTarget(next, [...targets, ...known], moved)) { changed.push(next); return next; }
      return s;
    });
  }
  return { data: out, changed, report: { ...report, profiles: created, codes: lost } };
}

/** Backup bzw. Stammdaten-Datei alter Form auf heutige Form bringen (unverändert, wenn schon heutige Form). known: Scheiben dieses Geräts. */
export function upgradeScoringFile(file, known = []) {
  if (Array.isArray(file)) return splitScoring({ sessions: file }, { known }).data.sessions; // sehr alte Backups: nur Einträge
  if (!file || typeof file !== 'object') return file;
  const settings = file.settings && typeof file.settings === 'object' ? file.settings : null;
  const input = { ...file, shortCodes: settings ? settings.shortCodes : undefined };
  const oldSessions = list(file.sessions).some(isOldSession);
  if (!needsScoringSplit(input) && !oldSessions) return file;
  const { shortCodes, ...data } = splitScoring(input, { known }).data;
  return { ...file, ...data, ...(shortCodes ? { settings: { ...settings, shortCodes } } : {}) };
}

/* ------------------------------------ Übersicht ------------------------------------ */

/** Was die Umstellung sichtbar geändert hat, als Zeilen ([] = nichts zu melden; E2 A) */
export function describeSplitReport(report) {
  const r = report && typeof report === 'object' ? report : {};
  const names = (v) => (Array.isArray(v) ? v.map(String) : []);
  const quoted = (v) => names(v).map(n => `„${n}“`).join(', ');
  return [
    ...(Array.isArray(r.merged) ? r.merged : []).map(m => `Scheibe „${m.name}“ statt ${quoted(m.from)}`),
    ...(names(r.removed).length ? [`Keine Scheibe mehr: ${quoted(r.removed)}. Der Höchstwert steht im Wertungsmodus.`] : []),
    ...(names(r.profiles).length ? [`Für deine Karten angelegt: Wertungsmodus ${quoted(r.profiles)}`] : []),
    ...(names(r.codes).length ? [`Kürzel ohne passenden Wertungsmodus entfallen: ${names(r.codes).sort().join(', ')}. Brauchst du eines davon, lege den Wertungsmodus an.`] : [])
  ];
}

// Schüsse von der Uhr per Link übernehmen (Schusszähler auf der Garmin-Uhr, Nutzer 2026-12-29), nur IPSC:
//   …/Schiesstagebuch.html#uhr?v=1&datum=2026-12-29&dauer=42&s=24,12,32,19
// datum (optional): Tag (JJJJ-MM-TT), sonst heute; dauer (optional): Minuten; s: Schüsse je Stage bzw. Durchgang in der Reihenfolge der Uhr.
// Die Daten stehen nach dem „#“ und werden daher nicht an den Server übertragen. Statisches Training läuft über den Treffer-Link (core/shotLink.js).
import { MAX_STAGES } from './constants.js';
import { cleanText, plural } from './format.js';
import { createNewEditorState, pickTemplateFields } from './model.js';
import { applyProfileToState } from './profiles.js';
import { normalizeShotCount } from './rounds.js';
import { getLinkDay } from './shotLink.js';
import { getStages, normalizeDuration, normalizeStage, usesStages } from './stages.js';

const WATCH_LINK_PREFIX = '#uhr';
const WATCH_LINK_VERSION = 1;

export const isWatchLink = (hash) => /^#uhr\?/i.test(String(hash || ''));

/** Link aus eingefügtem Text holen (ganze Adresse oder nur „#uhr?…“): „#uhr?…“ oder ''. */
export function extractWatchLink(text) {
  const m = String(text || '').replace(/&amp;/gi, '&').match(/#uhr\?[^\s`'"<>()[\]]+/i);
  return m ? m[0] : '';
}

/**
 * Link-Teil nach „#“ auslesen: { ok: true, shots: [Schüsse je Stage], dropped (Stages über dem Höchstwert), duration: Minuten | null,
 * date: ungeprüft, siehe getWatchDay } oder { ok: false, error: 'Text' }. Eine unlesbare Zahl verwirft den ganzen Link:
 * Fiele nur sie weg, stünden alle folgenden Schüsse bei der falschen Stage.
 */
export function parseWatchLink(hash) {
  if (!isWatchLink(hash)) return { ok: false, error: 'Kein Link von der Uhr.' };
  const params = new URLSearchParams(String(hash).slice(WATCH_LINK_PREFIX.length + 1));
  if (Number(params.get('v') || WATCH_LINK_VERSION) > WATCH_LINK_VERSION) {
    return { ok: false, error: 'Der Link stammt von einer neueren Uhr-App. Bitte aktualisiere das Schießtagebuch.' };
  }
  const raw = String(params.get('s') || '').trim();
  if (!raw) return { ok: false, error: 'Der Link von der Uhr enthält keine Schüsse.' };
  const shots = raw.split(',').map(normalizeShotCount);
  if (shots.includes('')) return { ok: false, error: 'Der Link von der Uhr ist beschädigt. Bitte sende ihn erneut.' };
  if (!shots.some(n => n > 0)) return { ok: false, error: 'Der Link von der Uhr enthält keine Schüsse.' };
  return {
    ok: true, shots: shots.slice(0, MAX_STAGES), dropped: Math.max(0, shots.length - MAX_STAGES),
    duration: normalizeDuration(params.get('dauer')), date: cleanText(params.get('datum'), 20)
  };
}

/** Tag des Links; ungültig oder in der Zukunft → heute mit Hinweis (note) */
export function getWatchDay(link, today) {
  const { day } = getLinkDay(link, today);
  return { day, note: link.date && link.date !== day ? `Datum „${link.date}“ aus dem Link ist ungültig. Das heutige Datum wird verwendet.` : '' };
}

export const sumShots = (link) => link.shots.reduce((a, b) => a + b, 0);

/** Link bauen (Beispiel in den Einstellungen, Tests; Vorlage für die Uhr-App). base: Adresse der App ohne „#“. */
export function buildWatchLink(base, { shots, duration = null, date = '' }) {
  return `${base}${WATCH_LINK_PREFIX}?${[
    `v=${WATCH_LINK_VERSION}`, date ? `datum=${date}` : '', duration ? `dauer=${duration}` : '', `s=${shots.join(',')}`
  ].filter(Boolean).join('&')}`;
}

/* ------------------------------ In den Eintrag ------------------------------ */

/**
 * IPSC-Einträge vom Tag day, in die die Schüsse passen: zuerst der offene mit ungespeicherten Änderungen (open), dann das Tagebuch.
 * Liefert [{ entry, open }].
 */
export function findWatchEntries({ state, isDirty, sessions, day }) {
  const fits = (s) => usesStages(s) && s.date === day;
  const open = Boolean(isDirty) && fits(state);
  return [
    ...(open ? [{ entry: state, open: true }] : []),
    ...(sessions || []).filter(s => fits(s) && !(open && s.id === state.id)).map(entry => ({ entry, open: false }))
  ];
}

/** Anzahl eingetragener Schusszahlen, die die Uhr ändern würde (Schüsse laut Zielen sind nur ein Vorschlag und zählen nicht) */
export const countOverwritten = (entry, link) => getStages(entry).filter((stage, i) => i < link.shots.length && stage.shots !== '' && stage.shots !== link.shots[i]).length;

/** „überschreibt 2 Schusszahlen“ bzw. '' */
export function describeOverwrite(entry, link) {
  const n = countOverwritten(entry, link);
  return n ? `überschreibt ${plural(n, 'Schusszahl', 'Schusszahlen')}` : '';
}

/**
 * Schüsse der Reihe nach in die Stages schreiben (verändert state). Die Uhr überschreibt eingetragene Schusszahlen (Nutzer 2026-12-29, E9 B);
 * Name, Zeit, Ziele, Treffer und weitere Stages bleiben, fehlende kommen dazu. Dauer nur, wenn der Link eine nennt.
 */
export function applyWatchShots(state, link) {
  link.shots.forEach((shots, i) => {
    if (state.stages[i]) state.stages[i] = { ...state.stages[i], shots };
    else state.stages.push(normalizeStage({ shots }));
  });
  if (link.duration !== null) state.duration = link.duration;
  return state;
}

/**
 * Neuer Eintrag mit den Schüssen: Waffe, Munition, Schießstand und Wertung vom letzten IPSC-Eintrag, ohne dessen Name und Ziele.
 * Ohne einen solchen der erste IPSC-Wertungsmodus. sessions: neueste zuerst.
 */
export function createStateFromWatch(link, { sessionType, day, sessions = [], profiles = [], targets = [] }) {
  const last = sessions.find(usesStages);
  const base = last ? pickTemplateFields(last, { sensor: false }) : {};
  const state = createNewEditorState({ ...base, competitionName: '', stages: undefined, scoringMode: 'ipsc', sessionType, date: day });
  const profile = last ? null : profiles.find(p => p.mode === 'ipsc');
  return applyWatchShots(profile ? applyProfileToState(state, profile, targets) : state, link);
}

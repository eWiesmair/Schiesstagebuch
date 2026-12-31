// Absehen per Link anlegen (KI-Absehen, Nutzer 2026-12-31, Teil 3): Die KI liest die Maßzeichnung des Herstellers und antwortet mit
//   …/Schiesstagebuch.html#absehen?v=1&name=Hersteller%20MR-2&einheit=mrad&strich=1&unten=12&wind=1-2:1-2;3-4:1-3
// meist zusammen mit dem Optik-Link (core/opticLink.js) in einer Antwort. Verbunden werden beide über den Namen: absehen= im
// Optik-Link ist name= hier, die Reihenfolge ist egal (core/ownReticles.js: linkOptics, findReticleByName). Der Link füllt nur
// das Formular „Neues Absehen“, gespeichert wird erst mit „Speichern“; das Häkchen „verglichen“ setzt immer der Nutzer.
import { cleanText } from './format.js';
import { extractHashLink, isHashLink, looseKey, normalizeSource, readHashLink, valueChecker } from './kiLink.js';
import { findReticleByName, parseDrops, parseWindRows, RETICLE_NUMBERS } from './ownReticles.js';
import { RETICLES } from './reticles.js';
import { toNumberOrNull } from './util.js';

export const RETICLE_LINK_NAME = 'absehen';
export const RETICLE_LINK_VERSION = 1;

export const isReticleLink = (hash) => isHashLink(hash, RETICLE_LINK_NAME);

/** Absehen-Link aus eingefügtem Text holen (core/kiLink.js); liefert „#absehen?…“ oder ''. */
export const extractReticleLink = (text) => extractHashLink(text, RETICLE_LINK_NAME);

const oneOf = (map) => (s) => { const v = map[s.toLowerCase()]; return v === undefined ? null : v; };
const readUnit = oneOf({ mrad: 'mrad', mil: 'mrad', mils: 'mrad', moa: 'moa' });
const readShape = oneOf({ voll: 'full', luecken: 'cross', lücken: 'cross', hufeisen: 'open' });
const readBool = oneOf({ ja: true, 1: true, true: true, nein: false, 0: false, false: false });
const fromList = (parse, key) => (s) => { const r = parse(s); return r.error || !r[key].length ? null : r[key]; };

/** Leerer Stand des Formulars (wie sanitizeReticle ohne Angaben) */
export const EMPTY_RETICLE = {
  name: '', maker: '', unit: 'mrad', ...Object.fromEntries(Object.keys(RETICLE_NUMBERS).map(k => [k, null])),
  drops: [], windRows: [], ringShape: 'full', postLine: false, source: '', remark: '', verified: false
};

/**
 * Link-Teil nach „#“ auslesen. Ergebnis: { ok: true, values, dropped, source } oder { ok: false, error }. values: nur
 * angegebene Felder wie core/ownReticles.js. Maße ohne Einheit werden nicht übernommen (wie Winkel im Optik-Link).
 */
export function parseReticleLink(hash) {
  const link = readHashLink(hash, { name: RETICLE_LINK_NAME, version: RETICLE_LINK_VERSION, label: 'Absehen-Link' });
  if (!link.ok) return link;
  const { params } = link;
  const dropped = [];
  const checked = valueChecker(dropped);
  const source = normalizeSource(params.get('quelle'));
  const unit = checked(params.get('einheit'), readUnit, 'Einheit');
  // Maße: Feld → Angabe im Link (die Hilfeseite und tests/help.test.js lesen die Namen aus params.get)
  const raw = {
    step: params.get('strich'), down: params.get('unten'), up: params.get('oben'), labelStep: params.get('zahlen'),
    sideStep: params.get('seite'), side: params.get('seitebis'), sideFrom: params.get('seiteab'), sideFine: params.get('fein'), sideFineFrom: params.get('feinab'),
    windDot: params.get('wpunkt'), windDotEven: params.get('wpunkt2'), dot: params.get('punkt'), gap: params.get('frei'),
    ring: params.get('kreis'), ringWidth: params.get('kreisstrich'),
    postSide: params.get('balkenseite'), postDown: params.get('balkenunten'), postUp: params.get('balkenoben'), postWidth: params.get('balkenbreite'),
    drops: params.get('fall'), windRows: params.get('wind')
  };
  const values = { name: cleanText(params.get('name'), 60) };
  const text = (key, value) => { if (value) values[key] = value; };
  text('maker', cleanText(params.get('hersteller'), 60));
  text('unit', unit);
  text('ringShape', checked(params.get('kreisform'), readShape, 'Kreis: Form'));
  const line = checked(params.get('linie'), readBool, 'Feine Linie bis zum Balken');
  if (line !== '') values.postLine = line;
  text('remark', cleanText(params.get('bem'), 160));
  text('source', source ? `${source} (KI)` : '');
  const measures = Object.entries(raw).filter(([, v]) => v !== null && String(v).trim());
  if (!unit && measures.length) dropped.push('Maße (Einheit fehlt)');
  else {
    measures.forEach(([key, value]) => {
      const label = key === 'drops' ? 'Fallpunkte' : key === 'windRows' ? 'Windpunkte' : RETICLE_NUMBERS[key][2];
      const read = key === 'drops' ? fromList(parseDrops, 'drops') : key === 'windRows' ? fromList(parseWindRows, 'rows')
        : (s) => toNumberOrNull(s, RETICLE_NUMBERS[key][0], RETICLE_NUMBERS[key][1]);
      text(key, checked(value, read, label));
    });
  }
  if (!values.name) return { ok: false, error: 'Der Absehen-Link enthält keinen Namen.' };
  return { ok: true, values, dropped, source };
}

/** Eingebautes Absehen mit diesem Namen („VPA-2 MIL“, auch ohne „MIL“) oder null: Dafür legt der Link nichts an. */
export function builtInByName(name) {
  const key = looseKey(name);
  return RETICLES.find(r => key && (key === looseKey(r.name) || key === looseKey(r.name.replace(/\s(MIL|MOA)$/, '')))) || null;
}

/** Vorhandenes eigenes Absehen zum Namen aus dem Link (Groß-/Kleinschreibung und Satzzeichen egal) oder null */
export const findMatchingReticle = (reticles, name) => findReticleByName(reticles, name);

const filled = (v) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Formularstand aus dem Link: neu (base = null) oder vorhandenes Absehen mit den Werten der KI. Angegebene Werte gehen vor,
 * fehlende lassen den vorhandenen; der Name des vorhandenen bleibt. Ändert sich etwas, ist das Absehen wieder ungeprüft.
 * Liefert { rec, changed }: changed = Felder mit Werten der KI (neu) bzw. geänderte Felder.
 */
export function mergeReticleValues(base, values) {
  const old = { ...EMPTY_RETICLE, ...base };
  const rec = { ...old };
  Object.entries(values).forEach(([key, value]) => { if (key !== 'name' && filled(value)) rec[key] = value; });
  if (!base) rec.name = values.name;
  const changed = Object.keys(EMPTY_RETICLE).filter(key => key !== 'verified' && (base ? !same(rec[key], old[key]) : filled(values[key])));
  if (changed.length) rec.verified = false;
  return { rec, changed };
}

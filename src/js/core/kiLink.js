// Gemeinsames der KI-Links, die ein Stammdaten-Formular vorausfüllen (core/ammoLink.js „#munition?…“, core/opticLink.js
// „#optik?…“): Link aus Text holen, Version prüfen, Werte prüfen, Quelle und Bemerkung. Reine Funktionen.
import { cleanText } from './format.js';

export const REMARK_MAX = 160;

/** Vergleich ohne Groß-/Kleinschreibung, Leer- und Satzzeichen */
export const looseKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9äöüß]/g, '');

export const isHashLink = (hash, name) => String(hash || '').toLowerCase().startsWith(`#${name}?`);

/**
 * Link aus eingefügtem Text holen (ganze Adresse, nur „#name?…“ oder „name?…“, auch mitten in einer KI-Antwort, mit
 * &amp; oder URL-kodiert in einer Weiterleitung). Liefert „#name?…“ oder ''.
 */
export function extractHashLink(text, name) {
  const pattern = new RegExp(`#?${name}\\?[^\\s\`'"<>()[\\]]+`, 'i');
  const find = (src) => {
    const m = String(src || '').replace(/&amp;/gi, '&').match(pattern);
    return m ? `#${m[0].replace(/^#/, '')}`.replace(/[.,;:!]+$/, '') : '';
  };
  const direct = find(text);
  if (direct) return direct;
  try {
    return find(decodeURIComponent(String(text || '')));
  } catch {
    return '';
  }
}

/** Angaben nach „#name?“: { ok: true, params } oder { ok: false, error }. label: „Munitions-Link“ */
export function readHashLink(hash, { name, version, label }) {
  if (!isHashLink(hash, name)) return { ok: false, error: `Kein ${label}.` };
  const params = new URLSearchParams(String(hash).slice(name.length + 2));
  if (Number(params.get('v') || version) > version) {
    return { ok: false, error: `Der ${label} stammt aus einer neueren App-Version. Bitte aktualisiere die App.` };
  }
  return { ok: true, params };
}

/**
 * Prüfer für einzelne Werte: checked(raw, normalize, label) liefert den geprüften Wert, '' ohne Angabe. Ungültige
 * (normalize ergibt null oder '') fallen weg, ihre Bezeichnung kommt in die Liste dropped.
 */
export const valueChecker = (dropped) => (raw, normalize, label) => {
  if (raw === null || !String(raw).trim()) return '';
  const value = normalize(String(raw).trim());
  if (value === null || value === '') { dropped.push(label); return ''; }
  return value;
};

/** Quelle als kurze Adresse: „https://www.example.com/datenblatt“ → „example.com“ */
export function normalizeSource(raw) {
  return cleanText(raw, 200).replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '').replace(/[/?#].*$/, '').slice(0, 60);
}

/** Bemerkung aus dem Link, dahinter die Quelle: „Match · Daten: example.com (KI)“ */
export const linkRemark = (remark, source) =>
  [cleanText(remark, REMARK_MAX), source ? `Daten: ${source} (KI)` : ''].filter(Boolean).join(' · ').slice(0, REMARK_MAX);

/** Bemerkung aus dem Link an die vorhandene hängen (nicht doppelt) */
export function appendRemark(old, added) {
  if (!old || !added) return old || added || '';
  return old.includes(added) ? old : `${old} · ${added}`.slice(0, REMARK_MAX);
}

// Gefühl eines Eintrags (Training, Bewerb, DryFire): 1 „Sehr schwach“ … 5 „Sehr stark“, freiwillig (Nutzer 2026-12-26).
// Ohne Angabe fehlt das Feld ganz, damit ältere Einträge im Abgleich unverändert bleiben.
import { getSessionTypeConfig } from './sessionType.js';

const LABELS = ['Sehr schwach', 'Schwach', 'Normal', 'Stark', 'Sehr stark'];

/** Auswahl in der Reihenfolge der Karte: [{ value, label }] */
export const FEELINGS = LABELS.map((label, i) => ({ value: i + 1, label }));

/** 1 … 5, alles andere null */
export function normalizeFeeling(value) {
  const n = typeof value === 'string' && value.trim() ? Number(value) : value;
  return Number.isInteger(n) && n >= 1 && n <= LABELS.length ? n : null;
}

/** Gefühl eines Eintrags oder null (keine Angabe bzw. Art ohne Gefühl) */
export const getFeeling = (state) => (getSessionTypeConfig(state).feeling ? normalizeFeeling(state && state.feeling) : null);

/** „Stark“; ohne Angabe '' */
export const feelingLabel = (value) => LABELS[normalizeFeeling(value) - 1] || '';

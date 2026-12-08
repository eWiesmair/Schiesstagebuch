// Munitions-Datensätze und Kaliber-Erkennung (reine Funktionen).
import { createId } from './model.js';

// Vereinheitlicht Kaliber-Schreibweisen für den Vergleich:
// "9×19" = "9x19" = "9mm Luger" = "9 mm Para", ".22lr" = ".22 LR" = ".22 l.f.B.",
// ".223" = ".223 Rem.", ".308" = ".308 Win" (5,56×45 / 7,62×51 bleiben bewusst eigene Kaliber)
export function normalizeCaliber(raw) {
  let s = String(raw || '').toLowerCase().trim();
  if (!s) return '';
  s = s
    .replace(/[×✕]/g, 'x')
    .replace(/\s+/g, '')
    .replace(/^(kal|cal)\.?/, '')
    .replace(/[.,]/g, '')
    .replace(/(luger|parabellum|para|remington|rem|winchester|win)$/, '');
  const aliases = { '9mm': '9x19', '9x19mm': '9x19', '22lfb': '22lr' };
  return aliases[s] || s;
}

// Kaliber aus dem Waffennamen lesen: bevorzugt das Format "Name - Kaliber",
// sonst typische Kaliber-Schreibweisen im Namen (z. B. "Walther Q5 9mm").
export function extractCaliberFromWeaponName(name) {
  const raw = String(name || '').trim();
  if (!raw) return '';
  const parts = raw.split(/\s+[-–—]\s+/);
  if (parts.length > 1) {
    const last = parts[parts.length - 1].trim();
    if (/\d/.test(last)) return last;
  }
  const m = raw.match(/(?:^|\s)(\.\d{2,3}(?:\s?(?:lr|l\.?f\.?b\.?|acp|wmr|win(?:\s?mag)?|rem|special|spl|magnum|mag|creedmoor))?|\d{1,2}(?:[.,]\d{1,2})?\s?[x×]\s?\d{2,3}(?:\s?mm)?|\d{1,2}(?:[.,]\d)?\s?mm(?:\s?(?:luger|para))?)(?=$|[\s),;])/i);
  return m ? m[1].trim() : '';
}

export function findAmmoByName(ammo, name) {
  const key = String(name || '').trim().toLowerCase();
  return key ? (ammo || []).find(a => a.name.toLowerCase() === key) || null : null;
}

// Munition einer Aktivität: über die ID, sonst (ältere Einträge ohne ID) über die Bezeichnung
export function findAmmoForState(ammo, state) {
  const id = state && state.ammoId;
  return (id && (ammo || []).find(a => a.id === id)) || findAmmoByName(ammo, state && state.ammo);
}

export function createAmmoId() {
  return 'ammo_' + createId();
}

// Liefert '' (leer), eine normalisierte Zahl als String oder null (ungültig)
export function normalizeBulletWeight(value) {
  const s = String(value === null || value === undefined ? '' : value)
    .trim()
    .replace(/\s*(grains|grain|gr)\.?$/i, '')
    .replace(',', '.');
  if (!s) return '';
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0 || n > 1000) return null;
  return String(Math.round(n * 10) / 10);
}

export function formatBulletWeight(weight) {
  return weight ? `${String(weight).replace('.', ',')}gr` : '';
}

// Bezeichnung: "Hersteller Kaliber Gewicht Geschosstyp", z. B. "S&B 9×19 124gr FMJ"
export function buildAmmoLabel(rec) {
  return [rec.manufacturer, rec.caliber, formatBulletWeight(rec.bulletWeight), rec.bulletType]
    .map(v => String(v || '').trim())
    .filter(Boolean)
    .join(' ');
}

export function sanitizeAmmoRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const clean = (v, max) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
  const rec = {
    id: clean(raw.id, 80) || createAmmoId(),
    manufacturer: clean(raw.manufacturer, 60),
    caliber: clean(raw.caliber, 40),
    bulletType: clean(raw.bulletType, 60),
    bulletWeight: normalizeBulletWeight(raw.bulletWeight) || '',
    remark: clean(raw.remark, 160)
  };
  rec.name = buildAmmoLabel(rec);
  return rec.name ? rec : null;
}

export function sanitizeAmmoList(list) {
  if (!Array.isArray(list)) return [];
  const result = [];
  const names = new Set();
  const ids = new Set();
  list.forEach(raw => {
    const rec = sanitizeAmmoRecord(raw);
    if (!rec) return;
    const key = rec.name.toLowerCase();
    if (names.has(key)) return;
    if (ids.has(rec.id)) rec.id = createAmmoId();
    names.add(key);
    ids.add(rec.id);
    result.push(rec);
  });
  return result;
}

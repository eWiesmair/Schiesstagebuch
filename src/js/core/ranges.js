// Stammdaten: Schießstände (Adresse, Kontakt, Öffnungszeiten, Distanzen) – reine Funktionen.
import { createId } from './model.js';

const clean = (v, max) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
const MAX_DISTANCES = 12;

// "www.verein.at" -> "https://www.verein.at"; nur http(s) zulassen
export function normalizeHomepage(raw) {
  const s = clean(raw, 200).replace(/\s/g, '');
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return ''; // andere Schemata (javascript:, mailto: …) verwerfen
  return `https://${s.replace(/^\/+/, '')}`;
}

// Anzeige ohne http(s):// und abschließenden Schrägstrich
export function displayHomepage(url) {
  return String(url || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

// Telefonnummer für tel:-Links (nur Ziffern und führendes +)
export function phoneHref(phone) {
  const s = String(phone || '').trim();
  const digits = s.replace(/[^\d]/g, '');
  return digits ? `tel:${s.startsWith('+') ? '+' : ''}${digits}` : '';
}

// Ein Distanz-Wert: "25" / "25 m" / "25M" -> "25m"; sonst Text unverändert
export function normalizeDistance(raw) {
  const s = clean(raw, 20);
  if (!s) return '';
  const m = s.match(/^(\d{1,4}(?:[.,]\d+)?)\s*m?$/i);
  return m ? `${m[1].replace('.', ',')}m` : s;
}

// "25m, 50 m; 100" -> ["25m", "50m", "100m"] (ohne Doppelte, nach Länge sortiert)
export function parseDistances(raw) {
  const parts = Array.isArray(raw) ? raw : String(raw || '').split(/[,;/|\n]+/);
  const out = [];
  const seen = new Set();
  parts.forEach(p => {
    const d = normalizeDistance(p);
    if (!d || seen.has(d.toLowerCase())) return;
    seen.add(d.toLowerCase());
    out.push(d);
  });
  const num = (d) => { const n = parseFloat(d.replace(',', '.')); return Number.isFinite(n) ? n : Infinity; };
  return out.sort((a, b) => num(a) - num(b) || a.localeCompare(b, 'de')).slice(0, MAX_DISTANCES);
}

export function sanitizeRange(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clean(raw.name, 120);
  if (!name) return null;
  return {
    id: clean(raw.id, 80) || `r_${createId()}`,
    name,
    street: clean(raw.street, 120),
    zip: clean(raw.zip, 12),
    city: clean(raw.city, 80),
    country: clean(raw.country, 60),
    homepage: normalizeHomepage(raw.homepage),
    phone: clean(raw.phone, 40),
    email: clean(raw.email, 120),
    openingHours: String(raw.openingHours === null || raw.openingHours === undefined ? '' : raw.openingHours)
      .replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, 300),
    distances: parseDistances(raw.distances)
  };
}

// Entfernt leere und doppelte Namen, vergibt fehlende/doppelte IDs, sortiert nach Name.
export function sanitizeRangeList(list) {
  const out = [];
  const names = new Set();
  const ids = new Set();
  (Array.isArray(list) ? list : []).forEach(raw => {
    const r = sanitizeRange(raw);
    if (!r || names.has(r.name.toLowerCase())) return;
    if (ids.has(r.id)) r.id = `r_${createId()}`;
    names.add(r.name.toLowerCase());
    ids.add(r.id);
    out.push(r);
  });
  return out.sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export function findRangeByName(ranges, name) {
  const key = String(name || '').trim().toLowerCase();
  return key ? (ranges || []).find(r => r.name.toLowerCase() === key) || null : null;
}

// "Straße 1, 1234 Ort, Land" (leere Teile entfallen)
export function formatRangeAddress(range) {
  if (!range) return '';
  const cityLine = [range.zip, range.city].filter(Boolean).join(' ');
  return [range.street, cityLine, range.country].filter(Boolean).join(', ');
}

// Google-Maps-Route zur Adresse (öffnet am Handy die Maps-App). Ohne Adresse: Suche nach dem Namen.
export function buildMapsRouteUrl(range) {
  if (!range) return '';
  const address = formatRangeAddress(range);
  const destination = address ? (range.street ? address : `${range.name}, ${address}`) : range.name;
  return destination ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}` : '';
}

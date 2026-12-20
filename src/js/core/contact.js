// Adresse und Kontakt – gemeinsam für Schießstände, Vereine und Schützendaten: Land, Homepage, Telefon, Anschrift,
// Route in Google Maps. Reine Funktionen.
import { cleanText } from './format.js';

// "www.verein.at" -> "https://www.verein.at"; nur http(s) zulassen
export function normalizeHomepage(raw) {
  const s = cleanText(raw, 200).replace(/\s/g, '');
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return ''; // andere Schemata (javascript:, mailto: …) verwerfen
  return `https://${s.replace(/^\/+/, '')}`;
}

// Homepage-Eingabe brauchbar? Leer gilt als gültig.
export const isValidHomepage = (raw) => !cleanText(raw, 200) || Boolean(normalizeHomepage(raw));

// E-Mail-Adresse plausibel (name@domain.tld)? Leer gilt als gültig.
export function isValidEmail(raw) {
  const s = String(raw || '').trim();
  return !s || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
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

// Länder (Österreich + Nachbarländer); Österreich ist Standard
export const COUNTRIES = ['Österreich', 'Deutschland', 'Schweiz', 'Liechtenstein', 'Italien', 'Slowenien', 'Ungarn', 'Slowakei', 'Tschechien'];
export const DEFAULT_COUNTRY = COUNTRIES[0];

export function sanitizeCountry(raw) {
  const key = cleanText(raw, 60).toLowerCase();
  return COUNTRIES.find(c => c.toLowerCase() === key) || DEFAULT_COUNTRY;
}

// "Straße 1, 1234 Ort, Land" (leere Teile entfallen)
export function formatAddress(place) {
  if (!place) return '';
  const cityLine = [place.zip, place.city].filter(Boolean).join(' ');
  return [place.street, cityLine, place.country].filter(Boolean).join(', ');
}

// Google-Maps-Route zur Adresse (öffnet am Handy die Maps-App). Ohne Adresse: Suche nach dem Namen.
export function buildMapsRouteUrl(place) {
  if (!place) return '';
  const address = formatAddress(place);
  const destination = address ? (place.street ? address : `${place.name}, ${address}`) : place.name;
  return destination ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}` : '';
}

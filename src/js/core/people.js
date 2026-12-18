// Stammdaten: Schütze (eigene Person) und Vereine (Mitgliedschaften) – reine Funktionen.
import { cleanText, sortByName } from './format.js';
import { createId } from './model.js';
import { normalizeHomepage, sanitizeCountry } from './ranges.js';
import { sanitizeList } from './util.js';

const isoDate = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? v.trim() : '');

/* -------------------------------- Schütze -------------------------------- */

export function sanitizeShooter(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    name: cleanText(src.name, 120),
    birthDate: isoDate(src.birthDate),
    street: cleanText(src.street, 120),
    zip: cleanText(src.zip, 12),
    city: cleanText(src.city, 80),
    country: sanitizeCountry(src.country),
    phone: cleanText(src.phone, 40),
    email: cleanText(src.email, 120),
    permitNo: cleanText(src.permitNo, 60) // Waffenpass / Waffenbesitzkarte
  };
}

// Ohne Name gilt der Schütze als nicht angelegt
export function hasShooter(shooter) {
  return Boolean(shooter && cleanText(shooter.name, 120));
}

/* -------------------------------- Vereine -------------------------------- */

export function sanitizeClub(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = cleanText(raw.name, 120);
  if (!name) return null;
  return {
    id: cleanText(raw.id, 80) || `c_${createId()}`,
    name,
    memberNo: cleanText(raw.memberNo, 40),
    memberSince: cleanText(raw.memberSince, 20),
    federation: cleanText(raw.federation, 120),
    licenseNo: cleanText(raw.licenseNo, 40),
    street: cleanText(raw.street, 120),
    zip: cleanText(raw.zip, 12),
    city: cleanText(raw.city, 80),
    country: sanitizeCountry(raw.country),
    homepage: normalizeHomepage(raw.homepage),
    contact: cleanText(raw.contact, 120),
    phone: cleanText(raw.phone, 40),
    email: cleanText(raw.email, 120)
  };
}

// Entfernt leere und doppelte Namen, vergibt fehlende/doppelte IDs, sortiert nach Name.
export function sanitizeClubList(list) {
  return sortByName(sanitizeList(list, sanitizeClub, { newId: () => `c_${createId()}` }));
}

// "Mitgl.-Nr. 0815 · seit 2019" bzw. "Landesverband · Lizenz-Nr. 12345" (leere Teile entfallen)
export function describeMembership(club) {
  if (!club) return '';
  return [club.memberNo ? `Mitgl.-Nr. ${club.memberNo}` : '', club.memberSince ? `seit ${club.memberSince}` : ''].filter(Boolean).join(' · ');
}

export function describeFederation(club) {
  if (!club) return '';
  return [club.federation, club.licenseNo ? `Lizenz-Nr. ${club.licenseNo}` : ''].filter(Boolean).join(' · ');
}

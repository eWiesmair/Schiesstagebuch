// Stammdaten: Schütze (eigene Person) und Vereine (Mitgliedschaften) – reine Funktionen.
import { sortByName } from './format.js';
import { createId } from './model.js';
import { normalizeHomepage, sanitizeCountry } from './ranges.js';

const clean = (v, max) => String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
const isoDate = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? v.trim() : '');

/* -------------------------------- Schütze -------------------------------- */

export function sanitizeShooter(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    name: clean(src.name, 120),
    birthDate: isoDate(src.birthDate),
    street: clean(src.street, 120),
    zip: clean(src.zip, 12),
    city: clean(src.city, 80),
    country: sanitizeCountry(src.country),
    phone: clean(src.phone, 40),
    email: clean(src.email, 120),
    permitNo: clean(src.permitNo, 60) // Waffenpass / Waffenbesitzkarte
  };
}

// Ohne Name gilt der Schütze als nicht angelegt
export function hasShooter(shooter) {
  return Boolean(shooter && clean(shooter.name, 120));
}

/* -------------------------------- Vereine -------------------------------- */

export function sanitizeClub(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clean(raw.name, 120);
  if (!name) return null;
  return {
    id: clean(raw.id, 80) || `c_${createId()}`,
    name,
    memberNo: clean(raw.memberNo, 40),
    memberSince: clean(raw.memberSince, 20),
    federation: clean(raw.federation, 120),
    licenseNo: clean(raw.licenseNo, 40),
    street: clean(raw.street, 120),
    zip: clean(raw.zip, 12),
    city: clean(raw.city, 80),
    country: sanitizeCountry(raw.country),
    homepage: normalizeHomepage(raw.homepage),
    contact: clean(raw.contact, 120),
    phone: clean(raw.phone, 40),
    email: clean(raw.email, 120)
  };
}

// Entfernt leere und doppelte Namen, vergibt fehlende/doppelte IDs, sortiert nach Name.
export function sanitizeClubList(list) {
  const out = [];
  const names = new Set();
  const ids = new Set();
  (Array.isArray(list) ? list : []).forEach(raw => {
    const c = sanitizeClub(raw);
    if (!c || names.has(c.name.toLowerCase())) return;
    if (ids.has(c.id)) c.id = `c_${createId()}`;
    names.add(c.name.toLowerCase());
    ids.add(c.id);
    out.push(c);
  });
  return sortByName(out);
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

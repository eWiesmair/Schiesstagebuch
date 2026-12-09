// Firebase-Konfiguration des eigenen Projekts (reine Funktionen).
// Jeder Nutzer legt ein eigenes Firebase-Projekt an und fügt das Konfigurations-Schnipsel aus der
// Firebase-Konsole in die App ein (siehe docs/Firebase-Einrichtung.md). Die Werte sind laut Google
// kein Geheimnis; geschützt wird über Anmeldung und Sicherheitsregeln.

export const REQUIRED_FIREBASE_KEYS = ['apiKey', 'authDomain', 'projectId', 'appId'];
export const OPTIONAL_FIREBASE_KEYS = ['storageBucket', 'messagingSenderId'];
const ALL_KEYS = [...REQUIRED_FIREBASE_KEYS, ...OPTIONAL_FIREBASE_KEYS];

// Kürzel für den Gerätelink/QR-Code (Konfiguration aufs zweite Gerät übertragen)
export const CONFIG_TOKEN_PREFIX = 'stb1.';

const LABELS = { apiKey: 'apiKey', authDomain: 'authDomain', projectId: 'projectId', appId: 'appId', storageBucket: 'storageBucket', messagingSenderId: 'messagingSenderId' };

const VALIDATORS = {
  apiKey: (v) => /^[A-Za-z0-9_-]{30,60}$/.test(v),
  authDomain: (v) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(v) && v.length <= 120,
  projectId: (v) => /^[a-z0-9][a-z0-9-]{3,38}[a-z0-9]$/.test(v),
  appId: (v) => /^\d+:\d+:web:[0-9a-f]+$/i.test(v) && v.length <= 80,
  storageBucket: (v) => /^[a-z0-9._-]{3,120}$/i.test(v),
  messagingSenderId: (v) => /^\d{1,20}$/.test(v)
};

/**
 * Prüft ein Konfigurations-Objekt. Liefert { config, error }:
 * config = nur bekannte, gültige Felder (oder null), error = '' oder Hinweistext.
 */
export function sanitizeFirebaseConfig(raw) {
  if (!raw || typeof raw !== 'object') return { config: null, error: 'Keine Firebase-Konfiguration gefunden.' };
  const config = {};
  for (const key of ALL_KEYS) {
    const value = String(raw[key] === null || raw[key] === undefined ? '' : raw[key]).trim();
    if (!value) {
      if (REQUIRED_FIREBASE_KEYS.includes(key)) return { config: null, error: `In der Konfiguration fehlt „${LABELS[key]}“.` };
      continue;
    }
    if (!VALIDATORS[key](value)) return { config: null, error: `„${LABELS[key]}“ sieht nicht wie ein Wert aus der Firebase-Konsole aus.` };
    config[key] = value;
  }
  return { config, error: '' };
}

/**
 * Liest das Schnipsel aus der Firebase-Konsole – als JSON oder als JavaScript, z. B.
 *   const firebaseConfig = { apiKey: "AIza…", authDomain: "x.firebaseapp.com", … };
 */
export function parseFirebaseConfig(text) {
  const src = String(text || '').trim();
  if (!src) return { config: null, error: 'Bitte das Konfigurations-Schnipsel aus der Firebase-Konsole einfügen.' };
  if (src.startsWith(CONFIG_TOKEN_PREFIX)) return decodeConfigToken(src);
  try {
    const parsed = JSON.parse(src);
    if (parsed && typeof parsed === 'object') return sanitizeFirebaseConfig(parsed);
  } catch { /* kein JSON – als JavaScript lesen */ }
  const found = {};
  const re = /["']?([A-Za-z]+)["']?\s*:\s*(["'])([^"'\r\n]*)\2/g;
  let m;
  while ((m = re.exec(src))) {
    if (ALL_KEYS.includes(m[1]) && !(m[1] in found)) found[m[1]] = m[3];
  }
  return sanitizeFirebaseConfig(found);
}

const toBase64Url = (s) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64Url = (s) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  return atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
};

// Kompakte Zeichenkette für Link/QR-Code (alle Werte sind ASCII)
export function encodeConfigToken(config) {
  const { config: clean, error } = sanitizeFirebaseConfig(config);
  if (error) throw new Error(error);
  return CONFIG_TOKEN_PREFIX + toBase64Url(JSON.stringify(clean));
}

export function decodeConfigToken(token) {
  const s = String(token || '').trim();
  if (!s.startsWith(CONFIG_TOKEN_PREFIX)) return { config: null, error: 'Unbekannter Geräte-Code.' };
  try {
    return sanitizeFirebaseConfig(JSON.parse(fromBase64Url(s.slice(CONFIG_TOKEN_PREFIX.length))));
  } catch {
    return { config: null, error: 'Der Geräte-Code ist beschädigt.' };
  }
}

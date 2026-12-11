// Gerätelink/QR-Code: die Firebase-Konfiguration des eigenen Projekts aufs zweite Gerät übertragen (reine Funktionen).
// Der Link enthält nur die (laut Google nicht geheime) Projektkonfiguration – keine Passwörter, keine Daten, keinen
// Schlüssel. Auf dem zweiten Gerät folgen weiterhin Anmeldung und Sync-Passwort. Siehe docs/Firebase-Sync-Konzept.md.
import { CONFIG_TOKEN_PREFIX, decodeConfigToken, encodeConfigToken, REQUIRED_FIREBASE_KEYS } from './firebaseConfig.js';

// „#stb1.…“ (Adresse nach dem Öffnen des Links)?
export const isDeviceLink = (hash) => String(hash || '').replace(/^#/, '').startsWith(CONFIG_TOKEN_PREFIX);

// Link zur App mit der Konfiguration im Teil nach „#“ (nur Pflichtfelder: kürzer, für QR-Codes gut lesbar)
export function buildDeviceLink(baseUrl, config) {
  const required = Object.fromEntries(REQUIRED_FIREBASE_KEYS.map(key => [key, config && config[key]]));
  const base = String(baseUrl || '').split('#')[0].split('?')[0];
  return `${base}#${encodeConfigToken(required)}`;
}

// Konfiguration aus „#stb1.…“ lesen: { config, error }
export function parseDeviceLink(hash) {
  if (!isDeviceLink(hash)) return { config: null, error: 'Das ist kein Geräte-Link.' };
  return decodeConfigToken(String(hash).replace(/^#/, ''));
}

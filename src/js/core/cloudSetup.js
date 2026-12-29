// Cloud-Abgleich (eigenes Firebase-Projekt): Einrichtungsschritte und Meldungen (reine Funktionen).
// Siehe docs/Firebase-Sync-Konzept.md, Abschnitt 9.

export const CLOUD_CONFIG_META_KEY = 'cloudConfig'; // Konfiguration des eigenen Projekts (nur auf diesem Gerät)
export const CLOUD_KEY_META_KEY = 'cloudKey';       // { projectId, uid, email, key (CryptoKey), rulesOkAt }

/**
 * Aktueller Schritt der Einrichtung:
 *   'unavailable' – lokale HTML-Datei (file://): Abgleich nur über die GitHub-Seite / installierte App
 *   'config'      – Konfiguration einfügen
 *   'login'       – anmelden
 *   'rules'       – Sicherheitsregeln veröffentlichen/prüfen
 *   'create'      – Sync-Passwort festlegen (noch kein Schlüsselbund in der Cloud)
 *   'unlock'      – Sync-Passwort eingeben (Schlüsselbund vorhanden)
 *   'ready'       – eingerichtet (Datenschlüssel auf diesem Gerät)
 * rules: 'ok' | 'missing' | 'too-open' | 'unknown' …; keyring: true/false (vorhanden in der Cloud)
 */
export function getCloudStep({ fileProtocol = false, config = null, user = null, localKey = null, rules = 'unknown', keyring = false } = {}) {
  if (fileProtocol) return 'unavailable';
  if (!config) return 'config';
  if (!user) return 'login';
  if (localKey && localKey.key && localKey.projectId === config.projectId && localKey.uid === user.uid) return 'ready';
  if (rules !== 'ok') return 'rules';
  return keyring ? 'unlock' : 'create';
}

// Kurzinfo im Kopf des Abschnitts: { text, tone ('' | 'warn' | 'ok') }
export function describeCloudStep(step) {
  return {
    unavailable: { text: 'Nur über die Webseite', tone: '' },
    config: { text: 'Nicht eingerichtet', tone: '' },
    login: { text: 'Anmeldung nötig', tone: 'warn' },
    rules: { text: 'Sicherheitsregeln fehlen', tone: 'warn' },
    create: { text: 'Sync-Passwort festlegen', tone: 'warn' },
    unlock: { text: 'Sync-Passwort nötig', tone: 'warn' },
    ready: { text: 'Eingerichtet', tone: 'ok' }
  }[step] || { text: '', tone: '' };
}

// Ergebnis der Regelprüfung → Hinweistext ('' bei ok)
export function describeRulesStatus(status) {
  const texts = {
    ok: '',
    unknown: 'Noch nicht geprüft.',
    missing: 'Die Regeln sind noch nicht veröffentlicht oder noch nicht aktiv. Bitte warte nach dem Veröffentlichen bis zu einer Minute und prüfe erneut.',
    'too-open': 'Die Datenbank erlaubt mehr als vorgesehen (z. B. „Testmodus“). Bitte füge genau diese Regeln ein und veröffentliche sie.',
    'no-database': 'Im Projekt gibt es noch keine Firestore-Datenbank (Firebase-Konsole → Firestore Database → Datenbank erstellen).',
    offline: 'Keine Verbindung zu Firebase. Bitte prüfe die Internetverbindung.'
  };
  return status in texts ? texts[status] : 'Prüfung fehlgeschlagen. Bitte versuche es später erneut.';
}

const errorCode = (err) => String((err && err.code) || '').replace(/^firestore\//, '');

const ERROR_MESSAGES = {
  'auth/invalid-credential': 'E-Mail oder Anmelde-Passwort ist falsch.',
  'auth/invalid-login-credentials': 'E-Mail oder Anmelde-Passwort ist falsch.',
  'auth/wrong-password': 'E-Mail oder Anmelde-Passwort ist falsch.',
  'auth/user-not-found': 'E-Mail oder Anmelde-Passwort ist falsch.',
  'auth/invalid-email': 'Die E-Mail-Adresse ist ungültig.',
  'auth/missing-password': 'Bitte gib das Anmelde-Passwort ein.',
  'auth/user-disabled': 'Dieser Benutzer ist im Firebase-Projekt gesperrt.',
  'auth/too-many-requests': 'Zu viele Versuche. Bitte warte einige Minuten.',
  'auth/operation-not-allowed': 'Die Anmeldung mit E-Mail/Passwort ist im Firebase-Projekt nicht aktiviert (Authentication → Anmeldemethode).',
  'auth/configuration-not-found': 'Authentication ist im Firebase-Projekt noch nicht eingerichtet (Authentication → Jetzt starten).',
  'auth/invalid-api-key': 'Der apiKey ist ungültig. Bitte kopiere die Konfiguration erneut aus der Firebase-Konsole.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'Der apiKey ist ungültig. Bitte kopiere die Konfiguration erneut aus der Firebase-Konsole.',
  'auth/unauthorized-domain': 'Diese Adresse ist im Firebase-Projekt nicht freigegeben (Authentication → Einstellungen → Autorisierte Domains).',
  'auth/network-request-failed': 'Keine Verbindung zu Firebase. Bitte prüfe die Internetverbindung.',
  'permission-denied': 'Zugriff verweigert. Bitte prüfe, ob die Sicherheitsregeln veröffentlicht sind.',
  unavailable: 'Keine Verbindung zu Firebase. Bitte prüfe die Internetverbindung.',
  'not-found': 'Im Projekt gibt es noch keine Firestore-Datenbank.',
  'wrong-passphrase': 'Das Sync-Passwort ist falsch.',
  'weak-passphrase': 'Das Sync-Passwort ist zu kurz.',
  'bad-keyring': 'Der Schlüsselbund in der Cloud ist beschädigt oder stammt von einer neueren App-Version.',
  'decrypt-failed': 'Cloud-Daten lassen sich mit dem Schlüssel dieses Geräts nicht entschlüsseln. Bitte melde dich ab und entsperre die Cloud mit dem aktuellen Sync-Passwort.',
  'deadline-exceeded': 'Firebase antwortet nicht. Bitte versuche es später erneut.',
  'resource-exhausted': 'Tageskontingent des Firebase-Projekts erreicht. Der Abgleich ist ab morgen wieder möglich.'
};

/**
 * Fehler von Firebase (code z. B. 'auth/invalid-credential', 'permission-denied') oder der Verschlüsselung
 * ('wrong-passphrase' …) → verständliche Meldung.
 */
export function describeCloudError(err) {
  const code = errorCode(err);
  if (code === 'weak-passphrase' && err.message) return err.message;
  return ERROR_MESSAGES[code] || `Unerwarteter Fehler${code ? ` (${code})` : ''}. Bitte versuche es erneut.`;
}

// Bekannter Fehler (falsches Passwort, offline …)? Unbekannte werden zusätzlich in der Konsole protokolliert.
export const isKnownCloudError = (err) => Object.hasOwn(ERROR_MESSAGES, errorCode(err));

// Fehlercode für die Regelprüfung einordnen
export function classifyProbeError(err) {
  const code = String((err && err.code) || '').replace(/^firestore\//, '');
  if (code === 'permission-denied') return 'denied';
  if (code === 'unavailable' || code === 'deadline-exceeded') return 'offline';
  if (code === 'not-found' || code === 'failed-precondition') return 'no-database';
  return 'error';
}

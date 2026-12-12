// Sicherheitsregeln für das eigene Firebase-Projekt (reine Funktionen).
// Die App zeigt sie nach der Anmeldung mit der eigenen Benutzer-ID zum Kopieren an; der Nutzer fügt sie in
// der Firebase-Konsole unter Firestore Database → Regeln ein. Dieselbe Vorlage prüfen die Emulator-Tests
// (tests-firebase/rules.test.js). Siehe docs/Firebase-Sync-Konzept.md, Abschnitt 10.

export const RULES_UID_PLACEHOLDER = 'EIGENE_BENUTZER_ID';
export const RULES_VERSION_TAG = 'schiesstagebuch-regeln v1';

// Felder eines Datensatz-Dokuments users/{uid}/records/{kind:id}
export const RECORD_FIELDS = ['kind', 'id', 'updatedAt', 'deletedAt', 'serverTime', 'schemaVersion', 'deviceId', 'enc'];
// Felder des Schlüsselbunds users/{uid}/meta/keyring
export const KEYRING_FIELDS = ['v', 'alg', 'iterations', 'salt', 'iv', 'wrapped', 'updatedAt'];
export const MAX_ENC_LENGTH = 700000;

const list = (fields) => fields.map(f => `'${f}'`).join(', ');

export const RULES_TEMPLATE = `rules_version = '2';
// ${RULES_VERSION_TAG} – nur der eigene Benutzer darf lesen und schreiben.
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner(uid) {
      return request.auth != null && request.auth.uid == uid && uid == '${RULES_UID_PLACEHOLDER}';
    }
    function validRecord(key) {
      let d = request.resource.data;
      return d.keys().hasOnly([${list(RECORD_FIELDS)}])
        && d.kind is string && d.id is string && key == d.kind + ':' + d.id
        && d.serverTime == request.time
        && d.updatedAt is timestamp && d.updatedAt <= request.time + duration.value(5, 'm')
        && (d.deletedAt == null || d.deletedAt is timestamp)
        && d.schemaVersion is int && d.deviceId is string
        && d.enc is string && d.enc.size() < ${MAX_ENC_LENGTH};
    }
    function validKeyring() {
      let d = request.resource.data;
      return d.keys().hasOnly([${list(KEYRING_FIELDS)}])
        && d.v is int && d.alg is string && d.iterations is int
        && d.salt is string && d.iv is string && d.wrapped is string;
    }
    match /users/{uid}/meta/keyring {
      allow read: if isOwner(uid);
      allow create, update: if isOwner(uid) && validKeyring();
      allow delete: if isOwner(uid);
    }
    match /users/{uid}/records/{key} {
      allow read: if isOwner(uid);
      allow create: if isOwner(uid) && validRecord(key);
      allow update: if isOwner(uid) && validRecord(key)
        && request.resource.data.updatedAt > resource.data.updatedAt
        && request.resource.data.schemaVersion >= resource.data.schemaVersion;
      allow delete: if isOwner(uid);
    }
  }
}
`;

// Firebase-Benutzer-IDs bestehen aus Buchstaben und Ziffern (Emulator/Tests: auch - und _)
export function isValidUid(uid) {
  return typeof uid === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(uid);
}

export function buildRules(uid) {
  if (!isValidUid(uid)) throw new Error('Ungültige Benutzer-ID.');
  return RULES_TEMPLATE.replace(RULES_UID_PLACEHOLDER, uid);
}

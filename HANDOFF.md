# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-065d98e2-y1if01` (PR „Cloud-Abgleich: Firebase-Konzept und Vorarbeiten“) | **Status:** `stabil`

## Aktueller Stand
- **Cloud-Abgleich – Entscheidung Nutzer:** jeder Nutzer **eigenes Firebase-Projekt** (kein gemeinsames Projekt, Herausgeber betreibt nichts); **Verschlüsselung Pflicht**; Abgleich freiwillig, App ohne Cloud wie bisher.
- Konzept `docs/Firebase-Sync-Konzept.md` (vollständig): direkte Verbindung App ↔ Firebase (kein Server), E-Mail+Passwort-Anmeldung, Datenmodell `users/{uid}/records/{kind:id}` (verschlüsselt), Abgleich „neuester gewinnt“, Löschung vom anderen Gerät → Papierkorb, Sicherheitsregeln mit fester Benutzer-ID, Stufen A–D.
- Anleitung `docs/Firebase-Einrichtung.md`: Schritte in der Firebase-Konsole (Projekt, Auth, Firestore Frankfurt, Web-App); App-Schritte als „kommt mit Stufe A/C“ markiert.
- **Vorarbeiten umgesetzt (dieser PR), noch nicht in die App eingebunden** (Build unverändert 836 KB):
  - `core/crypto.js`: Schlüsselbund (PBKDF2-SHA-256, 600.000 Iterationen → verpackt AES-GCM-256-Datenschlüssel), `encryptJson`/`decryptJson` mit `kind:id` als Zusatzdaten, `changePassphrase`, `validatePassphrase` (≥ 10 Zeichen), `CryptoError`-Codes.
  - `core/firebaseConfig.js`: Schnipsel aus der Konsole lesen (JS/JSON), Felder prüfen, Geräte-Code `stb1.…` (Base64url).
  - `core/journal.js`: Abgleich-Status `y` je Eintrag; `listPendingChanges`, `markSynced`, `applyRemoteEntry` (kein Echo).
- Gemessen: firebase 13.4.0 (`app`+`auth`+`firestore/lite`) gebündelt ≈ 263 KB (gzip ≈ 70 KB).
- Davor (stabil, PR #71): Änderungsprotokoll (`syncJournal`) und Papierkorb (Backup → Papierkorb, 30 Tage).
- Verifiziert: Lint, 339 Unit-Tests, 94 E2E-Tests (Desktop + Pixel 7; 6 übersprungen) lokal grün.

## Relevante Dateien
- `docs/Firebase-Sync-Konzept.md`, `docs/Firebase-Einrichtung.md`: Konzept bzw. Nutzeranleitung (neu).
- `docs/SQL-Sync-Konzept.md`: zurückgestellt (Stufe 1 gilt weiter); `docs/Speicherkonzept.md` Stufe 7 → Firebase.
- `src/js/core/crypto.js`, `src/js/core/firebaseConfig.js` (neu), `src/js/core/journal.js` (Abgleich-Status).
- `src/js/core/db.js` (`dbUpdateJournal`, Papierkorb-Transaktionen), `src/js/ui/trash.js` (Papierkorb) – aus PR #71.
- Tests: `tests/crypto.test.js`, `tests/firebaseConfig.test.js`, `tests/journal.test.js`, `tests/trash.test.js`, `e2e/trash.spec.js`.

## Entscheidungen & verworfene Ansätze
- Eigenes Projekt je Nutzer statt gemeinsamem Projekt (keine Betreiberrolle/Haftung, eigene Kontingente).
- E-Mail+Passwort statt Google-OAuth (kein Zustimmungsbildschirm/Prüfung, keine Popups in installierten iPhone-Apps).
- Zwei Passwörter: Anmelde-Passwort (in Konsole rücksetzbar) und Sync-Passwort (nicht wiederherstellbar).
- Regeln mit fester Benutzer-ID (App zeigt sie nach der Anmeldung zum Kopieren) → sperrt fremde Konten trotz öffentlicher Konfiguration.
- Firestore Lite + eigene IndexedDB als Hauptspeicher (nicht Firestore-Offline-Cache); ein Dokument je Datensatz.
- Verworfen: eigener SQL-Server je Nutzer, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant (zurückgestellt).
- Bisherige gelten: Journal zentral in `core/db.js`; „Tagebuch leeren“ → Papierkorb; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Cloud-Abgleich Stufen A–D offen; Sicherheitsregeln nur Entwurf (Emulator-Tests in Stufe A); Namensgleiche Stammdaten mit verschiedener ID beim Einspielen noch ungelöst (Konzept 7).
- Firebase-Konsole-Bezeichnungen in der Anleitung beim ersten echten Durchlauf prüfen (UI ändert sich).
- Papierkorb: kein „Rückgängig“ im Hinweis; Schnappschuss vor Import fehlt.
- MantisX: CSV-Import fehlt, kein Bewerb/Analyse-Bereich, CSV ohne Durchgänge.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Siegerehrung nicht mit Cup-Runden verknüpft; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: eigenes Firebase-Projekt nach `docs/Firebase-Einrichtung.md` Schritte 1–4 anlegen (für Tests in Stufe A).
- Stufe A: npm `firebase` einbinden (Build), `firebase/firestore.rules` + Emulator-Tests in der CI, Abschnitt „Cloud-Abgleich“ (Konfiguration, Anmeldung, Regeln prüfen, Sync-Passwort, Schlüsselbund in Firestore).

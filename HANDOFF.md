# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-599328b1-gwabw5` (PR „Direkt-Sync und CSV-Export entfernen“) | **Status:** `stabil`

## Aktueller Stand
- **Entfernt (dieser PR):** Direkt-Sync (verknüpfte Backup-Datei, File System Access API, nur PC) und CSV-Export – UI, Logik, Tests, Doku.
  - Beim Start löscht `removeLegacyFileSync` (main.js) Reste älterer Versionen: Meta `backupFileHandle`/`backupFileSync`, localStorage `schiesstagebuch_fsHandleRestorePending` (nur löschen, nie lesen).
  - Nach-dem-Speichern-Hinweis (`openAfterSaveSheet()`) ohne Dateistatus, immer Standardtext.
- Backup-Ansicht: JSON-Backup, Stammdaten teilen, Cloud-Abgleich (Firebase), Lokale Datenbank, Papierkorb, Zurücksetzen, Über die App.
- **Cloud-Abgleich Stufe A** (PR #73): Backup → „Cloud-Abgleich (Firebase)“ (`#backupCloud`): Konfiguration → Anmelden (E-Mail+Passwort) → Regeln mit UID prüfen → Sync-Passwort festlegen/eingeben → Meta `cloudKey`. Als file:// nur Hinweis.
- Datenabgleich der Einträge (Stufe B) **noch nicht** vorhanden; Journal/Krypto/Config aus PR #71/#72 bereit.
- Verifiziert lokal: Lint, 339 Unit-Tests, 92 E2E (Desktop + Pixel 7). `npm run test:firebase` nur in CI.

## Relevante Dateien
- `src/js/ui/backup.js`: nur noch JSON-Backup, Import, Stammdaten teilen (Direkt-Sync/CSV entfernt).
- `src/js/core/backup.js`: Backup-Objekt, Import-Plan/-Normalisierung (CSV entfernt). `core/storage.js`: `isMobileDevice` entfernt.
- `src/js/main.js`: `removeLegacyFileSync` beim Start. `src/js/store.js`: `backupFile*`-Felder entfernt.
- `src/views/backup.html`: Abschnitte `backupSync`, `backupCsv` entfernt.
- `e2e/backup.spec.js`: Direkt-Sync-Tests (OPFS-Stub, https-Umleitung) entfernt; neuer Test „entfernt Reste des früheren Direkt-Sync“.
- Cloud: `src/js/cloud/firebase.js` (einziges Modul mit Firebase-SDK), `core/cloudRules.js`, `core/cloudSetup.js`, `ui/cloud.js`.
- Emulator-Tests: `firebase.json`, `tests-firebase/rules.test.js`, `e2e-firebase/cloud.spec.js`, `npm run test:firebase`; CI `.github/workflows/ci.yml` (Java 21, Emulator-Cache).
- Doku: `docs/Firebase-Einrichtung.md`, `docs/Firebase-Sync-Konzept.md`, `docs/Speicherkonzept.md` (Variante A als entfernt markiert), README.

## Entscheidungen & verworfene Ansätze
- Direkt-Sync entfernt (Nutzerwunsch): funktionierte nur am PC (Android-Chrome verweigert Dateizugriff); Ersatz: Cloud-Abgleich. CSV-Export entfernt (Nutzerwunsch); Notfallweg ohne Cloud = JSON-Backup/Import.
- Eigenes Firebase-Projekt je Nutzer; E-Mail+Passwort; zwei Passwörter (Anmelde- vs. Sync-Passwort, nicht wiederherstellbar); Verschlüsselung Pflicht.
- Regeln mit fester UID; App prüft aktiv auf „zu offen“. Firestore Lite + IndexedDB als Hauptspeicher; ein Dokument je Datensatz.
- Firebase statisch gebündelt (Single-File); nur Firebase-Modul minifiziert.
- Verworfen: eigener SQL-Server je Nutzer, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant (zurückgestellt), verknüpfte Datei dauerhaft merken.
- Bisherige gelten: Journal zentral in `core/db.js`; „Tagebuch leeren“ → Papierkorb; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Cloud-Abgleich noch nicht mit dem echten Projekt des Nutzers durchgespielt (nur Emulator) – Texte/`auth/…`-Fehler prüfen.
- Gespeicherter `cloudKey` wird nicht gegen neu angelegten Schlüsselbund geprüft (Kontowechsel-Schutz, Stufe B/C).
- Stufen B (Abgleich), C (Geräte-Link/QR, Passwort ändern, Cloud-Daten löschen), D offen; namensgleiche Stammdaten mit verschiedener ID beim Einspielen ungelöst (Konzept 7).
- Papierkorb: kein „Rückgängig“ im Hinweis; Schnappschuss vor Import fehlt.
- MantisX: CSV-Import fehlt, kein Bewerb/Analyse-Bereich.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Siegerehrung nicht mit Cup-Runden verknüpft; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: auf der GitHub-Seite Backup → Cloud-Abgleich mit dem eigenen Projekt einrichten (Anleitung Schritte 5–7), Rückmeldung zu Fehlern/Texten.
- Stufe B: `core/cloudSync.js` (reine Logik: `listPendingChanges` → verschlüsseln → hochladen → `markSynced`; Einspielen via `applyRemoteEntry`, Konflikte, Löschung → Papierkorb), `ui/cloudSync.js` (Auslöser, Status-Symbol, Erstabgleich mit Vorschau), E2E gegen Emulator.

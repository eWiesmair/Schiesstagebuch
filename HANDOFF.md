# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-065d98e2-y1if01` (PR „Cloud-Abgleich Stufe A“) | **Status:** `stabil`

## Aktueller Stand
- **Cloud-Abgleich – Entscheidung Nutzer:** jeder Nutzer **eigenes Firebase-Projekt** (Herausgeber betreibt nichts); **Verschlüsselung Pflicht**; Abgleich freiwillig, App ohne Cloud wie bisher. Nutzer hat sein Projekt angelegt (Konsole-Schritte 1–4).
- **Stufe A umgesetzt (dieser PR):** Backup → „Cloud-Abgleich (Firebase)“ (`#backupCloud`), Schritte:
  1. Konfiguration einfügen (Schnipsel JS/JSON oder `stb1.`-Code) → Meta `cloudConfig`.
  2. Anmelden E-Mail + Anmelde-Passwort (Firebase Auth, Sitzung bleibt in IndexedDB).
  3. Regeln mit eigener UID anzeigen/kopieren/„Prüfen“ (`probeRules`: fehlen / zu offen / keine Datenbank / offline).
  4. Sync-Passwort festlegen (Transaktion `createKeyringIfMissing`; gewinnt anderes Gerät → muss dessen Passwort sein) bzw. eingeben (weiteres Gerät) → nicht exportierbarer Datenschlüssel in Meta `cloudKey` {projectId, uid, email, key, rulesOkAt}.
  - „Eingerichtet“; Abmelden (löscht `cloudKey`), Projekt entfernen (löscht beides). Als file:// nur Hinweis.
- Datenabgleich der Einträge (Stufe B) **noch nicht** vorhanden; Journal/Krypto/Config aus PR #71/#72 bereit.
- Build: `Schiesstagebuch.html` ≈ 1,1 MB (vorher 836 KB); nur `cloud/firebase.js` wird beim Bauen minifiziert eingebettet.
- Verifiziert lokal: Lint, 346 Unit-Tests, 96 E2E (Desktop + Pixel 7), `npm run test:firebase` (13 Regel-Tests + 2 E2E gegen Emulatoren).

## Relevante Dateien
- `src/js/cloud/firebase.js` (neu): einziges Modul mit Firebase-SDK (`app`, `auth`, `firestore/lite`); `connectCloud`, `cloudSignIn/Out`, `readKeyring`, `createKeyringIfMissing`, `probeRules`; `demo-…`-Projekt → Emulatoren 127.0.0.1:9099/8080.
- `src/js/core/cloudRules.js` (neu): `RULES_TEMPLATE`, `buildRules(uid)`, `isValidUid` – Quelle der Regeln.
- `src/js/core/cloudSetup.js` (neu): `getCloudStep`, `describeCloudStep/RulesStatus/CloudError`, `isKnownCloudError`, `classifyProbeError`, Meta-Schlüssel.
- `src/js/ui/cloud.js` (neu): Zustand + Aktionen; `initCloud` (main.js, verbindet im Hintergrund), `renderCloudSection` (aus `renderBackupView`), `bindCloudEvents`.
- `src/views/backup.html`: Abschnitt `backupCloud` vor Direkt-Sync. `src/js/ui/about.js`: `copyText` exportiert.
- `scripts/build.mjs`: Plugin `minify-vendor`. `scripts/serve.mjs`: Test-Webserver für dist/.
- Emulator-Tests: `firebase.json`, `firebase/emulator-start.rules` (alles gesperrt), `tests-firebase/rules.test.js`, `vitest.firebase.config.js`, `e2e-firebase/cloud.spec.js`, `playwright.firebase.config.js`; Script `npm run test:firebase` (baut, `firebase emulators:exec --project demo-schiesstagebuch`).
- CI `.github/workflows/ci.yml`: Java 21 (temurin), Cache `~/.cache/firebase/emulators`, Schritt `test:firebase`.
- Doku: `docs/Firebase-Einrichtung.md` (Schritte 5–8 real), `docs/Firebase-Sync-Konzept.md` (Abschnitt 8 Regeln, Stufe A ✅), README.

## Entscheidungen & verworfene Ansätze
- Eigenes Projekt je Nutzer; E-Mail+Passwort statt Google-OAuth; zwei Passwörter (Anmelde- vs. Sync-Passwort, letzteres nicht wiederherstellbar).
- Regeln mit fester UID (App zeigt sie mit UID) → fremde Konten trotz öffentlicher Konfiguration gesperrt; App prüft aktiv auf „zu offen“.
- Firestore Lite + eigene IndexedDB als Hauptspeicher; ein Dokument je Datensatz.
- Firebase statisch gebündelt (Single-File, kein Nachladen); nur das Firebase-Modul minifiziert, App-Code bleibt lesbar.
- Emulator-Tests: ein Projekt `demo-schiesstagebuch` (singleProjectMode); E2E über http-Server (Firebase unter file:// abgeschaltet); erwartete „Failed to load resource“-Konsolenmeldungen werden dort ignoriert; bekannte Fehler nicht in die Konsole.
- Verworfen: eigener SQL-Server je Nutzer, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant (zurückgestellt).
- Bisherige gelten: Journal zentral in `core/db.js`; „Tagebuch leeren“ → Papierkorb; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Noch nicht mit dem echten Projekt des Nutzers durchgespielt (nur Emulator) – Konsole-Bezeichnungen und Fehlertexte (z. B. `auth/…`-Codes) beim ersten echten Durchlauf prüfen.
- Gespeicherter `cloudKey` wird nicht gegen einen inzwischen neu angelegten Schlüsselbund geprüft (Stufe B/C: Kontowechsel-Schutz).
- Stufen B (Abgleich), C (Geräte-Link/QR, Passwort ändern, Cloud-Daten löschen), D offen; namensgleiche Stammdaten mit verschiedener ID beim Einspielen ungelöst (Konzept 7).
- Papierkorb: kein „Rückgängig“ im Hinweis; Schnappschuss vor Import fehlt.
- MantisX: CSV-Import fehlt, kein Bewerb/Analyse-Bereich, CSV ohne Durchgänge.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Siegerehrung nicht mit Cup-Runden verknüpft; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: auf der GitHub-Seite Backup → Cloud-Abgleich mit dem eigenen Projekt einrichten (Anleitung Schritte 5–7), Rückmeldung zu Fehlern/Texten.
- Stufe B: `core/cloudSync.js` (reine Logik: `listPendingChanges` → verschlüsseln → hochladen → `markSynced`; Einspielen via `applyRemoteEntry`, Konflikte, Löschung → Papierkorb), `ui/cloudSync.js` (Auslöser, Status-Symbol, Erstabgleich mit Vorschau), E2E gegen Emulator.

# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/cloud-stage-c-1796992330` (PR „Cloud Stufe C: Sync-Passwort ändern, Cloud neu hochladen“, Basis main nach #126) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Cloud Stufe C (Teil).** Einstellungen → Cloud-Abgleich (Zustand „Eingerichtet“), zwei `<details>`:
  - **Sync-Passwort ändern** (`changeSyncPassword`, ui/cloud.js): `readKeyring` → `changePassphrase` (altes Passwort geprüft) → `replaceKeyring` (cloud/firebase.js, Transaktion: nur wenn `wrapped` unverändert, sonst Hinweis). Datenschlüssel/Datensätze unverändert; andere Geräte bleiben entsperrt.
  - **Cloud-Daten löschen und neu hochladen** (`startCloudReupload`, ui/cloudSync.js, Rückfrage): `deleteAllRecords` (Schlüsselbund bleibt) → `dbClearSyncedMarks` (core/db.js, entfernt `y` im Journal) → Meta `cloudSync` (Lesezeiger) verwerfen → `executeSync`.
  - Keine Datenstruktur geändert (nur Aktionen), Konsistenz-Test grün; Doku: README, Firebase-Einrichtung („Pflege“), Firebase-Sync-Konzept (8.3a, Stufen-Tabelle), Speicherkonzept.
- **Aus #126:** zu große Datensätze (`enc` ≥ 700.000) → eigener Zähler `tooLarge` (Warnung „nur lokal“, bleibt ausstehend, kein Voll-Abgleich nach dem Speichern); E2E „Durchgang verschieben“ gesperrt bei ungespeicherten Editor-Änderungen (Quelle/Ziel).
- **Aus #125:** Trainingsnachweis-Dialog zieht beim Abgleich nach (`applyIncomingRecordOptions`, `mergeRecordOptions`, 3-Wege-Zusammenführung je Option).
- **Aus #124:** nicht übernommene Cloud-Stände je Grund (`countSkipped`): `name` → „gleicher Name, andere ID – bitte einen umbenennen“, `kind` → „in dieser App-Version unbekannt – bitte App aktualisieren“.
- **Aus #123: Durchgang verschieben.** Eintrag-Ansicht → `#btnEntryMoveRun` → `#moveRunModal`: Durchgang + Ziel (andere Training-/DryFire-Aktivität, nach Datumsnähe; „nicht möglich“ bei 30 Durchgängen oder gleicher MantisX-ID). `planMoveSensorRun` → beide Einträge in einer Transaktion (`dbPutSessions`, Journal → Cloud), MantisX-ID wandert mit, `shotCount` (Training ohne Ablauf) nur nachgeführt, wenn er der Summe entsprach. Gesperrt bei ungespeicherten Editor-Änderungen an Quelle/Ziel.
- **Aus #119:** offene MantisX-Import-Vorschau rechnet mit `store.mantisDeletedIds` (zieht bei Abgleich/Backup-Import nach).
- **Aus #118/#120–#122:** Einstellungen (`mantisEnabled`, `afterSaveOffer`, `recordOptions`) im Cloud-Abgleich (`setting:<key>`) und JSON-Backup (`settings`); Regel Datenkonsistenz; Konsistenz-Test `tests/dataConsistency.test.js`.
- **MantisX** (#115–#117): CSV-Import, Löschliste `mantis:deleted` (Vereinigung), Backup-Feld `mantisDeletedIds`. Android-Dateiauswahl und Foto-KI vom Nutzer geprüft.
- Verifiziert lokal: Lint, Build, 496 Unit-Tests, 150 E2E (desktop + pixel7), `npm run test:firebase` (14 Regel-Tests + 9 Firebase-E2E; +2: Passwort ändern inkl. falsches Passwort/anderes Gerät/neues Gerät, Cloud löschen + neu hochladen inkl. Altlast).

## Relevante Dateien
- **Dieser PR:** `src/js/ui/cloud.js` (`changeSyncPassword`), `src/js/ui/cloudSync.js` (`startCloudReupload`, Knopf-Sperre), `src/js/cloud/firebase.js` (`replaceKeyring`, `deleteAllRecords`), `src/js/core/db.js` (`dbClearSyncedMarks`), `src/views/backup.html` (`#cloudChangePass`, `#btnCloudReupload`). Tests: `e2e-firebase/cloud.spec.js` (2 neue).
- `src/js/ui/cloudSync.js`/`core/cloudSync.js` (#126): `tooLarge` in `uploadAll`/`describeSyncResult`; Test „gesperrt bei ungespeicherten Editor-Änderungen“ in `e2e/mantisImport.spec.js`.
- `src/js/ui/record.js` (#125): `baseOpts`, `applyIncomingRecordOptions`; `src/js/core/record.js`: `mergeRecordOptions`; `reloadFromDb` ruft es auf.
- `src/js/core/cloudSync.js` (#124): `countSkipped`, `describeSyncResult` (`skippedName`/`skippedKind`).
- Tests (#125): `tests/record.test.js`, `e2e-firebase/cloud.spec.js` (Test „Trainingsnachweis: offener Dialog …“).
- `src/js/core/moveRun.js` (#123): `canMoveRunsFrom`, `listMoveTargets`, `planMoveSensorRun`, `MOVE_RUN_REASONS` (rein).
- `src/js/ui/moveRun.js` (#123): Dialog, `openMoveRunModal(sourceId, onMoved)`, `closeMoveRunModal`, `bindMoveRunEvents`, `describeMoveTarget`.
- `src/js/ui/entryView.js`: Knopf-Sichtbarkeit in `renderEntryView`, Klick → Dialog, Rückruf aktualisiert `store.viewState`.
- `src/views/entry.html` (Knopf in „Eckdaten“), `src/views/dialogs.html` (`#moveRunModal`); `main.js`, `ui/backButton.js`, `ui/events.js` (Escape) angebunden.
- Tests: `tests/moveRun.test.js`, `e2e/mantisImport.spec.js` (Import → DryFire-Durchgang ins Training → Ansicht aktualisiert → erneuter CSV-Import „2 unverändert“).
- Doku: README (MantisX-Abschnitt, Dateiliste `moveRun.js`).
- Weiter wichtig: `core/mantisImport.js`, `core/sensor.js`, `core/journal.js`, `core/cloudSync.js`, `core/backup.js`, `ui/cloudSync.js` (`reloadFromDb`), `ui/sessions.js`.

## Entscheidungen & verworfene Ansätze
- Cloud neu aufbauen löscht nur Datensätze, nicht den Schlüsselbund (Sync-Passwort/andere Geräte bleiben nutzbar); vergessenes Sync-Passwort löst es nicht (Notweg in docs/Firebase-Einrichtung.md bleibt). Kein automatischer Abgleich vor dem Löschen (bei defekter Cloud könnte er scheitern) – Warntext + Backup-Tipp stattdessen.
- Passwort ändern per Transaktion mit Vergleich von `wrapped` (zwei Geräte gleichzeitig → eines bekommt Hinweis).
- Zu große Datensätze (≥ 700.000 Zeichen): eigener Zähler statt „fehlgeschlagen“ (Wiederholen hilft nie), kein Voll-Abgleich nach dem Speichern (spart Lesekontingent); weder Aufteilen noch Komprimieren umgesetzt – Sicherung über JSON-Backup. Datensatz bleibt ausstehend (wird bei jedem Abgleich erneut geprüft).
- Trainingsnachweis: Zusammenführen je Option (3-Wege mit Stand beim Öffnen) statt „eingehend überschreibt alles“ (verlöre Eingaben im offenen Dialog) oder „Dialog gewinnt“ (alter Fehler).
- Nicht übernommene Stände (#124): zwei Meldungen je Grund statt einer allgemeinen – nur bei `name` hilft Umbenennen, bei `kind` nur ein App-Update. Unbekannte Stände bleiben im Journal unberührt (nächster Abgleich nach Update übernimmt sie).
- Verschieben in der **Eintrag-Ansicht** (gespeicherte Einträge, atomar) statt im Editor: im Editor wären ungespeicherte Entwürfe beteiligt; Verwerfen hätte den Durchgang doppelt (Quelle gespeichert + Ziel) hinterlassen.
- Kein „neue Aktivität als Ziel“ (bewusst klein gehalten; ggf. erst Aktivität anlegen, dann verschieben).
- Verschobene MantisX-ID nicht als „entfernt“ merken – sie liegt im Ziel und gilt dort als bekannt.
- Aus #119: Vorschau liest Löschliste aus dem Store. Aus #118–#122: ein Datensatz je Einstellung; Backup-Import überschreibt keine Einstellungen; Konsistenz-Test nie abschwächen.
- Bisherige gelten: Löschliste als ein Datensatz mit Vereinigung; CSV direkt in der App; live fire → Training des Tages; Import überschreibt keine Benutzeränderungen; Scheiben-Kopie je Aktivität; `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Verschieben: kein „Rückgängig“ (zurückverschieben möglich); mehrere Durchgänge nur einzeln.
- Backup-Import kann eine bereits gesetzte Einstellung nicht ändern (bewusst).
- MantisX-Import: Fehlerbilder-Übersetzungen nur für bekannte Codes; keine Fehlerbilder-Auswertung über mehrere Aktivitäten. Neue Trainings aus live fire ohne Wertungsmodus/Munition/Stand.
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- LP-Maße nicht nachgemessen; X-Statistik bei Wertung „plus“; alte Einträge ohne `scoringProfileId`; Profil-Formular aktualisiert Scheiben-Auswahl nicht live.
- Konsistenz-Test prüft nicht: Papierkorb/Teilen/Export, Stores außer `sessions`/`meta`, `localStorage`.
- Cloud neu aufbauen: nur im Emulator-E2E geprüft, nicht gegen echtes Projekt; Löschen in Stapeln zu 400 (große Cloud-Bestände ungetestet).
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht systematisch auf echtem Handy geprüft (Nutzer: bis #125 kein Datenverlust bemerkt); „Sync-Passwort vergessen“ nur manuell; Stufe C Rest (Gerät per Link/QR verbinden, Rückfrage bei Kontowechsel); B-Rest (Status-Symbol im App-Kopf, Timer, Wiederholen mit Abstand); zu große Datensätze (≥ 700.000 Zeichen) bleiben nur lokal (Warnung, kein Aufteilen/Komprimieren; `tooLarge` nur per Unit-Test, nicht im Emulator-E2E); Papierkorb ohne „Rückgängig“; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: „Sync-Passwort ändern“ und „Cloud-Daten löschen und neu hochladen“ einmal gegen das echte Projekt ausprobieren (vorher JSON-Backup).
- Danach Stufe C Rest: „Weiteres Gerät per Link/QR verbinden“ (`encodeConfigToken`), Rückfrage bei Kontowechsel.
- Optional: `tooLarge` im Emulator-E2E; Konsistenz-Test auf Papierkorb/Teilen/Export erweitern; Fehlerbilder-Verlauf; Ø Ziehzeit-Trend.

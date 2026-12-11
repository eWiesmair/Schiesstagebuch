# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/nice-lamport-vshof6` (PR „Konsistenz-Test erweitert“, Basis main nach #130) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Konsistenz-Test erweitert** (`tests/dataConsistency.test.js`, +6 Tests, nur Test/Doku, keine App-Änderung): IndexedDB-Stores (`STORE_*` ↔ `createObjectStore` ↔ `STORE_CLASSIFICATION` + Doku), `localStorage`-Schlüssel (`LOCAL_STORAGE_CLASSIFICATION`), Teilen (jede abgeglichene Liste in `SHARE_CATEGORIES` oder `NOT_SHARED_META_KEYS`; Teilen-Datei ohne Waffen/Schütze/Behörden), Feld-Rundreise eines Eintrags über Backup-Import/Cloud-Abgleich/Papierkorb, Snapshot der Kennzahlen-Felder (`SUMMARY_VERSION`). Export (PNG/Trainingsnachweis) nicht automatisch prüfbar (Sichten auf Eintragsfelder).
- **Aus #130: Backup-Erinnerung getrennt vom Cloud-Abgleich** (Cloud zählt bewusst **nicht** als Backup: Kopie desselben Bestands, Fehler werden mitsynchronisiert).
  - `getBackupReminder(lastBackupAt, sessions, now, { enabled, cloud, changes })` (core/storage.js): ohne Cloud fällig bei Änderungen seit dem letzten Backup und ≥ 14 Tagen oder ≥ 5 Änderungen; **mit Cloud** nur bei ≥ 1 Änderung und ≥ 30 Tagen (`BACKUP_REMINDER_DAYS_CLOUD`); noch nie gesichert: einmal, aber nur mit Einträgen (frische App hat nur Standard-Modi/-Scheiben); `enabled=false` → nie.
  - **Zählung über alle Daten:** `countChangesSince(journal, lastBackupAt)` über das Änderungsprotokoll (Einträge, Stammdaten, Schütze, Behördenkontakte, MantisX-Löschliste; Löschungen zählen; `setting:*` nicht). `store.changedSinceBackup` wird in `initBackupReminder` (ui/storage.js, main.js nach `dbUpdateJournal`) gesetzt und per `onJournalChange` nachgeführt; `markBackupDone` → 0.
  - **Schalter** „Backup-Erinnerung anzeigen“ (`#toggleBackupReminder` in „JSON-Backup & Import“), Meta `backupReminderEnabled`, **je Gerät** (nicht abgeglichen/nicht im Backup; in `LOCAL_ONLY_META_KEYS` begründet). `store.cloudActive` = Konfiguration + Schlüssel auf diesem Gerät (`ui/cloud.js`). Zusammensetzung in `ui/backupReminder.js` (`currentBackupReminder`), genutzt von home.js/backup.js.
  - Doku: README, Firebase-Einrichtung, Firebase-Sync-Konzept („Nicht abgeglichen“, Stufen), Speicherkonzept.
- **Aus #129:** Status-Symbol im App-Kopf (`#syncBadge`, `describeSyncBadge`, `renderSyncBadge`; ✓/↻/↑N/⟳/⏸/⚠, Tippen → Cloud-Einstellungen); „Rückfrage bei Kontowechsel“ gestrichen.
- **Aus #128:** „Weiteres Gerät verbinden“ per Link/QR (`#btnCloudDeviceLink`, `#deviceLinkModal`, `#stb1.…` im Link, immer Rückfrage beim Öffnen, `qrcode-generator` eingebettet; Dateien `core/deviceLink.js`, `core/qrCode.js`, `ui/deviceLink.js`).
- **Aus #127:** Cloud Stufe C Teil 1: „Sync-Passwort ändern“ (`changeSyncPassword`, `replaceKeyring`) und „Cloud-Daten löschen und neu hochladen“ (`startCloudReupload`, `deleteAllRecords`, `dbClearSyncedMarks`; Schlüsselbund bleibt, Rückfrage, nur im Emulator-E2E geprüft).
- **Aus #126:** zu große Datensätze (`enc` ≥ 700.000) → eigener Zähler `tooLarge` (Warnung „nur lokal“, bleibt ausstehend, kein Voll-Abgleich nach dem Speichern); E2E „Durchgang verschieben“ gesperrt bei ungespeicherten Editor-Änderungen (Quelle/Ziel).
- **Aus #125:** Trainingsnachweis-Dialog zieht beim Abgleich nach (`applyIncomingRecordOptions`, `mergeRecordOptions`, 3-Wege-Zusammenführung je Option).
- **Aus #124:** nicht übernommene Cloud-Stände je Grund (`countSkipped`): `name` → „gleicher Name, andere ID – bitte einen umbenennen“, `kind` → „in dieser App-Version unbekannt – bitte App aktualisieren“.
- **Aus #123: Durchgang verschieben.** Eintrag-Ansicht → `#btnEntryMoveRun` → `#moveRunModal`: Durchgang + Ziel (andere Training-/DryFire-Aktivität, nach Datumsnähe; „nicht möglich“ bei 30 Durchgängen oder gleicher MantisX-ID). `planMoveSensorRun` → beide Einträge in einer Transaktion (`dbPutSessions`, Journal → Cloud), MantisX-ID wandert mit, `shotCount` (Training ohne Ablauf) nur nachgeführt, wenn er der Summe entsprach. Gesperrt bei ungespeicherten Editor-Änderungen an Quelle/Ziel.
- **Aus #119:** offene MantisX-Import-Vorschau rechnet mit `store.mantisDeletedIds` (zieht bei Abgleich/Backup-Import nach).
- **Aus #118/#120–#122:** Einstellungen (`mantisEnabled`, `afterSaveOffer`, `recordOptions`) im Cloud-Abgleich (`setting:<key>`) und JSON-Backup (`settings`); Regel Datenkonsistenz; Konsistenz-Test `tests/dataConsistency.test.js`.
- **MantisX** (#115–#117): CSV-Import, Löschliste `mantis:deleted` (Vereinigung), Backup-Feld `mantisDeletedIds`. Android-Dateiauswahl und Foto-KI vom Nutzer geprüft.
- Verifiziert lokal: Lint, Build, 523 Unit-Tests (+6 Konsistenz), E2E unverändert (nur Tests/Doku geändert), `npm run test:firebase` (14 + 11).

## Relevante Dateien
- **Dieser PR:** `tests/dataConsistency.test.js` (neuer Block „Stores, localStorage, Teilen, Papierkorb“), `docs/Speicherkonzept.md` (Hinweis auf Test).
- **#130:** `src/js/core/storage.js` (`getBackupReminder`, `countChangesSince`), `src/js/ui/backupReminder.js` (neu), `src/js/ui/storage.js` (`initBackupReminder`, `setBackupReminderEnabled`, `markBackupDone`), `src/js/ui/home.js`/`backup.js` (nutzen `currentBackupReminder`), `src/js/ui/cloud.js` (`store.cloudActive`), `src/js/store.js`, `src/js/main.js`, `src/views/backup.html` (`#toggleBackupReminder`). Tests: `tests/storage.test.js`, `tests/dataConsistency.test.js` (`LOCAL_ONLY_META_KEYS`), `e2e/backupReminder.spec.js`.
- **#129:** `core/cloudSync.js` (`describeSyncBadge`), `ui/cloudSync.js` (`renderSyncBadge`), `src/index.html` (`#syncBadge`); Tests `tests/cloudSync.test.js`, `e2e-firebase/cloud.spec.js`.
- **#128:** `core/deviceLink.js`, `core/qrCode.js`, `ui/deviceLink.js`, `ui/cloud.js` (`adoptConfig`), `backup.html` (`#btnCloudDeviceLink`), `dialogs.html` (`#deviceLinkModal`); Tests `tests/deviceLink.test.js`, `e2e-firebase/cloud.spec.js` („Weiteres Gerät verbinden“).
- **#127:** `ui/cloud.js` (`changeSyncPassword`), `ui/cloudSync.js` (`startCloudReupload`), `cloud/firebase.js` (`replaceKeyring`, `deleteAllRecords`), `core/db.js` (`dbClearSyncedMarks`), `backup.html` (`#cloudChangePass`, `#btnCloudReupload`).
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
- Backup-Erinnerung: Cloud ≠ Backup (zählt nicht als Sicherung); mit Cloud selten (monatlich), ohne Cloud öfter; Schalter schaltet die ganze Erinnerung ab (kein zweiter Schalter), je Gerät; „Änderungen“ = alle Daten laut Journal (Nutzerwunsch: viele Munitionsvarianten sollen nicht verloren gehen), Einstellungen ausgenommen. Verworfen: „erfolgreicher Abgleich zählt als Backup“ (B-Rest-Punkt entfernt).
- „Rückfrage bei Kontowechsel“ gestrichen (verworfen): Schutz besteht (Schlüssel anderer Konten/Projekte wird verworfen, Erstabgleich mit Daten auf beiden Seiten fragt nach, Geräte-Link fragt immer nach); offen nur „neues leeres Konto + lokale Daten → stilles Hochladen“ – für Einzelnutzer ohne Bedeutung.
- Status-Symbol: ⏸ (offline/nicht erreichbar) ist kein Fehler; ⚠ nur bei Handlungsbedarf. Zustand von `resultTone`/`unreachable` gilt nur je Sitzung (nach Neustart zeigt das Symbol ✓/↑N, bis der nächste Abgleich lief).
- Geräte-Link: immer Rückfrage vor dem Übernehmen (ein Link bestimmt, mit welchem Projekt sich die App verbindet); nur Pflichtfelder (kürzer, QR-tauglich); kein In-App-Scanner (Kamera-App genügt), kein automatisches Übernehmen. Eigene QR-Implementierung verworfen zugunsten `qrcode-generator` (geprüfte Bibliothek, keine Abhängigkeiten).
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
- Konsistenz-Test prüft nicht: Export (PNG/Trainingsnachweis), MantisX-Import-Felder.
- Status-Symbol: Layout im schmalen App-Kopf (320–360 px) nicht per Screenshot geprüft; Aussehen/Texte nicht vom Nutzer gesehen.
- Geräte-Link: Scannen/Öffnen auf echtem Handy (Kamera-App → Browser statt installierter PWA?) nicht geprüft; QR-Dichte (Version 12, 69 Module) auf kleinen Displays ungetestet.
- Cloud neu aufbauen: nur im Emulator-E2E geprüft, nicht gegen echtes Projekt; Löschen in Stapeln zu 400 (große Cloud-Bestände ungetestet).
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht systematisch auf echtem Handy geprüft (Nutzer: bis #125 kein Datenverlust bemerkt); „Sync-Passwort vergessen“ nur manuell; B-Rest (gleichnamige Stammdaten zusammenführen statt überspringen, Timer „alle 5 min“, Wiederholen mit wachsendem Abstand); zu große Datensätze (≥ 700.000 Zeichen) bleiben nur lokal (Warnung, kein Aufteilen/Komprimieren; `tooLarge` nur per Unit-Test, nicht im Emulator-E2E); Papierkorb ohne „Rückgängig“; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App aktualisieren; Backup-Erinnerung beobachten (Handy-Test laut Nutzer erledigt) (Schalter unter „JSON-Backup & Import“); Status-Symbol im Kopf beobachten (✓/↑N/⏸/⚠); „Weiteres Gerät verbinden“ (QR), „Sync-Passwort ändern“, „Cloud löschen + neu hochladen“ gegen das echte Projekt probieren (vorher JSON-Backup).
- Danach optional: B-Rest; `tooLarge` im Emulator-E2E; Fehlerbilder-Verlauf; Ø Ziehzeit-Trend.

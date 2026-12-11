# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/gracious-wright-m92kg3` (PR „Trainingsnachweis-Dialog zieht beim Abgleich nach“, Basis main nach #124) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Trainingsnachweis-Dialog zieht beim Abgleich nach.** `applyIncomingRecordOptions()` (ui/record.js), aufgerufen in `reloadFromDb` nach `loadSettingsFromDb`:
  - `baseOpts` = gespeicherter Stand beim Öffnen/Speichern; `mergeRecordOptions(base, local, incoming)` (core/record.js): im Dialog unveränderte Optionen → eingehender Wert, geänderte bleiben; Zeitraum (`period`/`from`/`to`) als Ganzes. Offener Dialog wird neu gezeichnet; aus der Vorschau zurück zeigt den zusammengeführten Stand.
  - Vorschau speichert (`saveOptions`) den zusammengeführten Stand → überschreibt eingehende Optionen nicht mehr.
- **Aus #124:** nicht übernommene Cloud-Stände je Grund (`countSkipped`): `name` → „gleicher Name, andere ID – bitte einen umbenennen“, `kind` → „in dieser App-Version unbekannt – bitte App aktualisieren“.
- **Aus #123: Durchgang verschieben.** Eintrag-Ansicht → `#btnEntryMoveRun` → `#moveRunModal`: Durchgang + Ziel (andere Training-/DryFire-Aktivität, nach Datumsnähe; „nicht möglich“ bei 30 Durchgängen oder gleicher MantisX-ID). `planMoveSensorRun` → beide Einträge in einer Transaktion (`dbPutSessions`, Journal → Cloud), MantisX-ID wandert mit, `shotCount` (Training ohne Ablauf) nur nachgeführt, wenn er der Summe entsprach. Gesperrt bei ungespeicherten Editor-Änderungen an Quelle/Ziel.
- Datenkonsistenz (CLAUDE.md): keine Datenstruktur geändert (nur Anzeige/Zusammenführen im Dialog), Konsistenz-Test grün.
- **Aus #119:** offene MantisX-Import-Vorschau rechnet mit `store.mantisDeletedIds` (zieht bei Abgleich/Backup-Import nach).
- **Aus #118/#120–#122:** Einstellungen (`mantisEnabled`, `afterSaveOffer`, `recordOptions`) im Cloud-Abgleich (`setting:<key>`) und JSON-Backup (`settings`); Regel Datenkonsistenz; Konsistenz-Test `tests/dataConsistency.test.js`.
- **MantisX** (#115–#117): CSV-Import, Löschliste `mantis:deleted` (Vereinigung), Backup-Feld `mantisDeletedIds`. Android-Dateiauswahl und Foto-KI vom Nutzer geprüft.
- Verifiziert lokal: Lint, Build, 496 Unit-Tests (+4 `mergeRecordOptions` in `tests/record.test.js`), 14 Regel-Tests + 7 Firebase-E2E (+1: A ändert im offenen Dialog, B speichert andere Option → A übernimmt nach Abgleich, eigene bleibt; ohne Fix rot), 146 E2E (desktop + pixel7).

## Relevante Dateien
- `src/js/ui/record.js`: **dieser PR** – `baseOpts`, `applyIncomingRecordOptions`. `src/js/core/record.js`: `mergeRecordOptions`. `src/js/ui/cloudSync.js`: `reloadFromDb` ruft es auf.
- `src/js/core/cloudSync.js` (#124): `countSkipped`, `describeSyncResult` (`skippedName`/`skippedKind`).
- Doku **dieser PR**: `docs/Firebase-Sync-Konzept.md` (Zeile `setting`). Tests: `tests/record.test.js`, `e2e-firebase/cloud.spec.js` (Test „Trainingsnachweis: offener Dialog …“).
- `src/js/core/moveRun.js` (#123): `canMoveRunsFrom`, `listMoveTargets`, `planMoveSensorRun`, `MOVE_RUN_REASONS` (rein).
- `src/js/ui/moveRun.js` (#123): Dialog, `openMoveRunModal(sourceId, onMoved)`, `closeMoveRunModal`, `bindMoveRunEvents`, `describeMoveTarget`.
- `src/js/ui/entryView.js`: Knopf-Sichtbarkeit in `renderEntryView`, Klick → Dialog, Rückruf aktualisiert `store.viewState`.
- `src/views/entry.html` (Knopf in „Eckdaten“), `src/views/dialogs.html` (`#moveRunModal`); `main.js`, `ui/backButton.js`, `ui/events.js` (Escape) angebunden.
- Tests: `tests/moveRun.test.js`, `e2e/mantisImport.spec.js` (Import → DryFire-Durchgang ins Training → Ansicht aktualisiert → erneuter CSV-Import „2 unverändert“).
- Doku: README (MantisX-Abschnitt, Dateiliste `moveRun.js`).
- Weiter wichtig: `core/mantisImport.js`, `core/sensor.js`, `core/journal.js`, `core/cloudSync.js`, `core/backup.js`, `ui/cloudSync.js` (`reloadFromDb`), `ui/sessions.js`.

## Entscheidungen & verworfene Ansätze
- Trainingsnachweis: Zusammenführen je Option (3-Wege mit Stand beim Öffnen) statt „eingehend überschreibt alles“ (verlöre Eingaben im offenen Dialog) oder „Dialog gewinnt“ (alter Fehler).
- Nicht übernommene Stände (#124): zwei Meldungen je Grund statt einer allgemeinen – nur bei `name` hilft Umbenennen, bei `kind` nur ein App-Update. Unbekannte Stände bleiben im Journal unberührt (nächster Abgleich nach Update übernimmt sie).
- Verschieben in der **Eintrag-Ansicht** (gespeicherte Einträge, atomar) statt im Editor: im Editor wären ungespeicherte Entwürfe beteiligt; Verwerfen hätte den Durchgang doppelt (Quelle gespeichert + Ziel) hinterlassen.
- Kein „neue Aktivität als Ziel“ (bewusst klein gehalten; ggf. erst Aktivität anlegen, dann verschieben).
- Verschobene MantisX-ID nicht als „entfernt“ merken – sie liegt im Ziel und gilt dort als bekannt.
- Aus #119: Vorschau liest Löschliste aus dem Store. Aus #118–#122: ein Datensatz je Einstellung; Backup-Import überschreibt keine Einstellungen; Konsistenz-Test nie abschwächen.
- Bisherige gelten: Löschliste als ein Datensatz mit Vereinigung; CSV direkt in der App; live fire → Training des Tages; Import überschreibt keine Benutzeränderungen; Scheiben-Kopie je Aktivität; `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Verschieben: Sperre bei ungespeicherten Editor-Änderungen nur per Code geprüft (kein E2E); kein „Rückgängig“ (zurückverschieben möglich); mehrere Durchgänge nur einzeln.
- Backup-Import kann eine bereits gesetzte Einstellung nicht ändern (bewusst).
- MantisX-Import: Fehlerbilder-Übersetzungen nur für bekannte Codes; keine Fehlerbilder-Auswertung über mehrere Aktivitäten. Neue Trainings aus live fire ohne Wertungsmodus/Munition/Stand.
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- LP-Maße nicht nachgemessen; X-Statistik bei Wertung „plus“; alte Einträge ohne `scoringProfileId`; Profil-Formular aktualisiert Scheiben-Auswahl nicht live.
- Konsistenz-Test prüft nicht: Papierkorb/Teilen/Export, Stores außer `sessions`/`meta`, `localStorage`.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud (Gerät per Link/QR verbinden, Sync-Passwort ändern, Cloud löschen + neu hochladen, Rückfrage bei Kontowechsel); Datensätze ≥ 700.000 Zeichen; Papierkorb ohne „Rückgängig“; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App aktualisieren; „Durchgang verschieben …“ in einem MantisX-Eintrag ausprobieren.
- Danach optional: Fehlerbilder-Verlauf in der Analyse; Ø Ziehzeit-Trend.

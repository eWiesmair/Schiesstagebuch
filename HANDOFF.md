# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/gracious-wright-m92kg3` (PR „Durchgang zwischen Aktivitäten verschieben“, Basis main nach #119) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Durchgang verschieben.** Eintrag-Ansicht → Knopf `#btnEntryMoveRun` „Durchgang verschieben …“ (nur bei Sensor + eingetragenen Durchgängen) → Dialog `#moveRunModal`: Durchgang wählen (`#selectMoveRun`), Ziel (`#selectMoveRunTarget`) → „Verschieben“.
  - Ziele (`listMoveTargets`): alle anderen Aktivitäten mit Sensor-Art (Training inkl. ohne Ablauf, DryFire), nach Datumsabstand, dann neueste. „nicht möglich“ (deaktiviert): 30 Durchgänge erreicht oder gleiche MantisX-ID schon im Ziel.
  - Plan (`planMoveSensorRun`): Quelle ohne den Durchgang, Ziel hinten angefügt, Ziel-Sensor gesetzt; `updatedAt` beider = jetzt, `summary` neu (`toStoredSession`). MantisX-ID wandert mit (nicht in `mantisSkipped` der Quelle; im Ziel aus `mantisSkipped` entfernt) → CSV-Import zeigt „schon importiert“.
  - Training ohne Ablauf: `shotCount` wird nur nachgeführt, wenn er vorher der Summe der Durchgänge entsprach (bzw. leer und Summe 0).
  - Speichern: `dbPutSessions([quelle, ziel])` (eine Transaktion, Journal → Cloud), `upsertStoreSessions`, Ansicht der Quelle sofort neu (ohne erneuten Navigationsschritt). Im Editor ohne Änderungen offen → Editor-Stand nachgeführt; mit ungespeicherten Änderungen (`store.isDirty`) an Quelle/Ziel → gesperrt mit Hinweis.
  - Dialog schließt per ✕, Abbrechen, Hintergrund, Escape, Zurück-Taste (`OVERLAYS` in backButton.js).
  - Quelle ohne Durchgänge bleibt als Aktivität bestehen (Toast „hier keine Durchgänge mehr“).
- Datenkonsistenz (CLAUDE.md): keine neue Datenstruktur – DB, Backup, Sync, Konsistenz-Test unverändert; beide Einträge laufen über den normalen Speicherweg.
- **Aus #119:** offene MantisX-Import-Vorschau rechnet mit `store.mantisDeletedIds` (zieht bei Abgleich/Backup-Import nach).
- **Aus #118/#120–#122:** Einstellungen (`mantisEnabled`, `afterSaveOffer`, `recordOptions`) im Cloud-Abgleich (`setting:<key>`) und JSON-Backup (`settings`); Regel Datenkonsistenz; Konsistenz-Test `tests/dataConsistency.test.js`.
- **MantisX** (#115–#117): CSV-Import, Löschliste `mantis:deleted` (Vereinigung), Backup-Feld `mantisDeletedIds`. Android-Dateiauswahl und Foto-KI vom Nutzer geprüft.
- Verifiziert lokal: Lint, Build, 490 Unit-Tests (+7 `tests/moveRun.test.js`), 14 Regel-Tests + 6 Firebase-E2E (Emulator), 146 E2E (desktop + pixel7, +1 Verschieben). Screenshot Dialog/Knopf auf Pixel 7 geprüft.

## Relevante Dateien
- `src/js/core/moveRun.js` (**neu**): `canMoveRunsFrom`, `listMoveTargets`, `planMoveSensorRun`, `MOVE_RUN_REASONS` (rein).
- `src/js/ui/moveRun.js` (**neu**): Dialog, `openMoveRunModal(sourceId, onMoved)`, `closeMoveRunModal`, `bindMoveRunEvents`, `describeMoveTarget`.
- `src/js/ui/entryView.js`: Knopf-Sichtbarkeit in `renderEntryView`, Klick → Dialog, Rückruf aktualisiert `store.viewState`.
- `src/views/entry.html` (Knopf in „Eckdaten“), `src/views/dialogs.html` (`#moveRunModal`); `main.js`, `ui/backButton.js`, `ui/events.js` (Escape) angebunden.
- Tests: `tests/moveRun.test.js`, `e2e/mantisImport.spec.js` (Import → DryFire-Durchgang ins Training → Ansicht aktualisiert → erneuter CSV-Import „2 unverändert“).
- Doku: README (MantisX-Abschnitt, Dateiliste `moveRun.js`).
- Weiter wichtig: `core/mantisImport.js`, `core/sensor.js`, `core/journal.js`, `core/cloudSync.js`, `core/backup.js`, `ui/cloudSync.js` (`reloadFromDb`), `ui/sessions.js`.

## Entscheidungen & verworfene Ansätze
- Verschieben in der **Eintrag-Ansicht** (gespeicherte Einträge, atomar) statt im Editor: im Editor wären ungespeicherte Entwürfe beteiligt; Verwerfen hätte den Durchgang doppelt (Quelle gespeichert + Ziel) hinterlassen.
- Kein „neue Aktivität als Ziel“ (bewusst klein gehalten; ggf. erst Aktivität anlegen, dann verschieben).
- Verschobene MantisX-ID nicht als „entfernt“ merken – sie liegt im Ziel und gilt dort als bekannt.
- Aus #119: Vorschau liest Löschliste aus dem Store. Aus #118–#122: ein Datensatz je Einstellung; Backup-Import überschreibt keine Einstellungen; Konsistenz-Test nie abschwächen.
- Bisherige gelten: Löschliste als ein Datensatz mit Vereinigung; CSV direkt in der App; live fire → Training des Tages; Import überschreibt keine Benutzeränderungen; Scheiben-Kopie je Aktivität; `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Verschieben: Sperre bei ungespeicherten Editor-Änderungen nur per Code geprüft (kein E2E); kein „Rückgängig“ (zurückverschieben möglich); mehrere Durchgänge nur einzeln.
- Offener Trainingsnachweis-Dialog übernimmt eingehende `recordOptions` erst beim nächsten Öffnen.
- Hinweis bei `skipped` (reason `kind`, z. B. alte App-Version) lautet „gleicher Name, andere ID“ – unpassend.
- Backup-Import kann eine bereits gesetzte Einstellung nicht ändern (bewusst).
- MantisX-Import: Fehlerbilder-Übersetzungen nur für bekannte Codes; keine Fehlerbilder-Auswertung über mehrere Aktivitäten. Neue Trainings aus live fire ohne Wertungsmodus/Munition/Stand.
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- LP-Maße nicht nachgemessen; X-Statistik bei Wertung „plus“; alte Einträge ohne `scoringProfileId`; Profil-Formular aktualisiert Scheiben-Auswahl nicht live.
- Konsistenz-Test prüft nicht: Papierkorb/Teilen/Export, Stores außer `sessions`/`meta`, `localStorage`.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud (Gerät per Link/QR verbinden, Sync-Passwort ändern, Cloud löschen + neu hochladen, Rückfrage bei Kontowechsel); Datensätze ≥ 700.000 Zeichen; Papierkorb ohne „Rückgängig“; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App aktualisieren, in einem MantisX-Eintrag „Durchgang verschieben …“ ausprobieren (z. B. live-fire-Durchgang aus falschem Training).
- Danach optional: Hinweistext für `skipped` reason `kind` korrigieren; Trainingsnachweis-Dialog bei eingehenden `recordOptions` nachführen; Fehlerbilder-Verlauf in der Analyse; Ø Ziehzeit-Trend.

# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/gracious-wright-m92kg3` (PR „MantisX-Import: offene Vorschau zieht bei Cloud-Abgleich nach“, Basis main nach #117) | **Status:** `stabil`

## Aktueller Stand
- **MantisX-CSV-Import** (#115/#116): Einstellungen → Funktionen → `#mantisImportCard` (nur bei freigeschaltetem MantisX). Je MantisX-Session ein Durchgang (Ø Score, beste/Ø Ziehzeit bzw. Dauer, Fehlerbilder, `mantisId`); Gruppen je lokalem Datum/Art/Waffe; schon bekannte IDs (`collectKnownMantisIds`: alle Einträge, `mantisSkipped`, Papierkorb, `store.mantisDeletedIds`) werden nie neu angelegt. Auf echtem Android-Handy (Dateiauswahl) vom Nutzer geprüft.
- **Neu (dieser PR):** Offene Import-Vorschau rechnet bei jedem Zeichnen mit `store.mantisDeletedIds` statt mit einer beim Dateiwählen gelesenen Kopie (Meta). Eingehender Abgleich (`reloadFromDb` → `refreshSessionsFromDb` → `renderBackupView` → `renderMantisImport`) bzw. Backup-Import aktualisiert die offene Vorschau sofort (Einträge, Papierkorb, Löschliste).
- **Cloud-Abgleich Löschliste** (#117): Meta `mantisDeletedIds` als Datensatz `mantis:deleted` `{ ids }` (Journal + Firestore, verschlüsselt). Einspielen = Vereinigung lokal ∪ Cloud (`mergeMantisDeletedIds`: Ziffern-IDs, eindeutig, numerisch sortiert, max. 5000 größte); Abweichung → eigene Änderung im Journal, automatisches Hochladen. „Cloud-Stand prüfen“: Zeile „Gelöschte MantisX-Sessions“.
- **JSON-Backup** (#117): Feld `mantisDeletedIds`; Import vereinigt (`mergeBackupMantisIds`).
- `store.mantisDeletedIds`: geladen beim Start (main.js), nachgeführt beim Löschen (ui/trash.js), nach Cloud-Einspielen (`reloadFromDb`) und Backup-Import (ui/backup.js).
- Nicht synchronisiert (bewusst, Geräte-Einstellung): `mantisEnabled` – auf jedem Gerät einzeln einschalten.
- Foto-KI für Scheiben: laut Nutzer in eigenen Tests funktionsfähig.
- Verifiziert lokal: Lint, Build, 470 Unit-Tests, 14 Regel-Tests + 6 Firebase-E2E (Emulator), 144 E2E (desktop + pixel7). Neuer E2E-Schritt schlägt ohne Fix nachweislich fehl („1 neu · 1 unverändert“ statt „2 unverändert“).

## Relevante Dateien
- `src/js/ui/mantisImport.js`: **dieser PR** – `pending.deletedIds`/`dbGetMeta` entfernt, `planMantisImport(… deletedIds: store.mantisDeletedIds)`.
- `e2e-firebase/cloud.spec.js`: **dieser PR** – Test „MantisX: IDs gelöschter Einträge …“: Gerät B öffnet Vorschau vor dem ersten Abgleich („2 neu“), nach „Jetzt abgleichen“ „2 unverändert“ / „schon importiert, gelöscht“.
- `src/js/core/mantisImport.js`: Parser, `planMantisImport`, `addDeletedMantisIds`.
- `src/js/core/journal.js`: `MANTIS_DELETED_META_KEY`, `MANTIS_DELETED_RECORD_ID`, `metaKeyKind`, `mergeMantisDeletedIds`.
- `src/js/core/cloudSync.js`: `planRemoteApply` Zweig `mantis`, `localChanges`. `src/js/ui/cloudSync.js`: `reloadFromDb`.
- `src/js/core/backup.js` / `ui/backup.js`: Backup-Feld + Import. `ui/sessions.js`: `renderSessionViews` (zeichnet aktive Ansicht neu).
- Tests: `tests/journal.test.js`, `tests/cloudSync.test.js`, `tests/backup.test.js`, `e2e/mantisImport.spec.js`, `e2e/mantisCsv.js`.
- Doku: README (MantisX, Backup), `docs/Firebase-Sync-Konzept.md`, `docs/Firebase-Einrichtung.md`, `docs/Speicherkonzept.md`.

## Entscheidungen & verworfene Ansätze
- Vorschau liest Löschliste aus dem Store (eine Quelle, überall nachgeführt) statt bei Abgleich erneut aus IndexedDB – kein eigener Beobachter nötig, da Abgleich die Backup-Ansicht ohnehin neu zeichnet.
- Löschliste als **ein** Datensatz mit Vereinigung statt „neuerer Stand gewinnt“ (sonst gehen parallel gelöschte IDs verloren). Backup-Import und Cloud entfernen nie IDs.
- Ferngelöschte Einträge ergänzen die Liste auf dem empfangenden Gerät nicht selbst – kommt über `mantis:deleted`.
- Firestore-Regeln prüfen keine `kind`-Werte; ältere App-Versionen überspringen `mantis` („nicht übernommen“).
- Aus #115/#116: CSV direkt in der App statt KI; live fire → Training des Tages; Session-Score der Liste nicht verwenden; Split-Zeiten nicht übernommen; Import überschreibt keine Benutzeränderungen; `mantisSkipped` im Eintrag; kein „Gelöschte erneut importieren“.
- Bisherige gelten: Scheiben-Kopie je Aktivität; `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Durchgang zwischen Aktivitäten verschieben nicht möglich.
- MantisX-Import: Fehlerbilder-Übersetzungen nur für bekannte Codes; keine Fehlerbilder-Auswertung über mehrere Aktivitäten. Neue Trainings aus live fire ohne Wertungsmodus/Munition/Stand.
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- LP-Maße nicht nachgemessen; X-Statistik bei Wertung „plus“; alte Einträge ohne `scoringProfileId`; Profil-Formular aktualisiert Scheiben-Auswahl nicht live.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud (Gerät per Link/QR verbinden, Sync-Passwort ändern, Cloud löschen + neu hochladen, Rückfrage bei Kontowechsel); Datensätze ≥ 700.000 Zeichen; Papierkorb ohne „Rückgängig“; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App aktualisieren; auf Gerät B Vorschau offen lassen, „Jetzt abgleichen“ → Vorschau zeigt gelöschte Einträge sofort als „schon importiert, gelöscht“.
- Danach optional: Fehlerbilder-Verlauf in der Analyse; Ø Ziehzeit-Trend; Durchgang zwischen Aktivitäten verschieben.

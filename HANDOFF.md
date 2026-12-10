# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/sleepy-hawking-foy4v2` (PR „MantisX-Import: geänderte/entfernte/gelöschte Sessions nicht erneut importieren“, Basis main nach #115) | **Status:** `stabil`

## Aktueller Stand
- **MantisX-CSV-Import** (#115): Einstellungen → Funktionen → `#mantisImportCard` (nur bei freigeschaltetem MantisX). `…-sessions.csv` + `…-shots.csv` wählen, Waffe je MantisX-Waffe zuordnen, Vorschau je Tag, Import über `dbPutSessions`.
  - Je MantisX-Session ein Durchgang (Ø Score aus Einzelschüssen, beste/Ø Ziehzeit bzw. Dauer, Fehlerbilder, `mantisId`). Gruppen je lokalem Datum, Art (dry → DryFire, live fire → Training), Waffe. Von Hand eingetragener Durchgang mit gleicher Übung + Schusszahl wird ersetzt; max. 30 Durchgänge; im Editor offene Aktivität übersprungen.
- **Neu (dieser PR): Nachträgliche Korrekturen bleiben erhalten** – Anlass: Nutzer stellte ein fälschlich als „live fire“ erfasstes Training auf DryFire um, Vorschau bot es danach als „neu“ an.
  - `collectKnownMantisIds` (core/mantisImport.js): bekannte IDs aus **allen** Einträgen (beliebiger Tag/Art/Waffe), `mantisSkipped` aller Einträge, Papierkorb (`store.trash`) und Meta `mantisDeletedIds`. Bekannte Sessions werden nie neu angelegt.
  - Durchgang entfernt (✕ `removeSensorRun`, MantisX-Häkchen aus `setSensor`) → `rememberRemovedMantisRuns` schreibt ID in `state.mantisSkipped`. `cloneSessionToEditor` übernimmt `mantisSkipped` und ergänzt IDs von Durchgängen, die durch Wechsel auf eine Art ohne Sensor-Daten wegfallen; Feld nur wenn nicht leer (max. 300).
  - Eintrag gelöscht (`moveSessionsToTrash`) → `addDeletedMantisIds` hängt IDs an Meta `mantisDeletedIds` (nur Gerät, max. 5000) – gilt auch nach Papierkorb leeren.
  - Neue Session einer Gruppe, deren andere Sessions schon in einer (geänderten) Aktivität stehen → kommt zu dieser Aktivität (ID-Suche global vor Tag/Art).
  - Vorschau: „schon importiert“, „schon importiert (n entfernt)“, „schon importiert, gelöscht“; bei Ergänzung „n schon importiert“. Anzeige mit aktueller Art/Datum/Waffe der Aktivität.
- **CI:** Test-Job fest auf `ubuntu-24.04`.
- Verifiziert lokal: Lint, 460 Unit-Tests, Build, 142 E2E (desktop + pixel7).

## Relevante Dateien
- `src/js/core/mantisImport.js`: `MANTIS_DELETED_META_KEY`, `addDeletedMantisIds`, `collectKnownMantisIds`, `planMantisImport` (Optionen `trash`, `deletedIds`; Tag-Felder `removed`, `deleted`), CSV-Parser wie #115.
- `src/js/core/sensor.js`: `normalizeMantisIdList`, `getMantisIds`, `rememberRemovedMantisRuns`. `core/constants.js`: `MAX_MANTIS_SKIPPED`, `MAX_MANTIS_DELETED`.
- `src/js/core/model.js`: `cloneSessionToEditor` → `mantisSkipped`.
- `src/js/ui/sensor.js` (✕/Häkchen merken IDs), `ui/trash.js` (`rememberDeletedMantisIds`), `ui/mantisImport.js` (Meta laden in `readFiles`, Texte `describeDay`), `src/views/backup.html` (Hinweistext).
- Tests: `tests/mantisImport.test.js` (+4 Fälle), `e2e/mantisImport.spec.js` (+1: Training→DryFire, Durchgang entfernen, löschen + Papierkorb leeren). Doku: README (MantisX).

## Entscheidungen & verworfene Ansätze
- Gemerkte IDs für entfernte Durchgänge **im Eintrag** (`mantisSkipped`): wird mit Eintrag gespeichert, gesichert und synchronisiert; Abbrechen im Editor verwirft es mit.
- Gelöschte Einträge: Papierkorb (30 Tage, synchronisiert) + lokale Meta-Liste; verworfen: eigener Sync-Datensatztyp (Aufwand Journal/Backup/Cloud).
- Bewusst kein „Gelöschte erneut importieren“ – Wiederherstellen über Papierkorb.
- Aus #115 unverändert: CSV direkt in der App statt KI; live fire → Training des Tages (gleiche Waffe/ohne Waffe); Session-Score der Liste nicht verwenden; Split-Zeiten nicht übernommen; `time` = beste Ziehzeit, Ø in `avgTime`; Import überschreibt keine Benutzeränderungen.
- Bisherige gelten: Scheiben-Kopie je Aktivität; `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- `mantisDeletedIds` nicht in Backup/Cloud: auf anderem Gerät (oder nach Neuinstallation) wird ein vor >30 Tagen gelöschter Eintrag erneut angeboten.
- Durchgang zwischen Aktivitäten verschieben nicht möglich (z. B. falsches live fire in vorhandene DryFire des Tages übernehmen).
- MantisX-Import: Fehlerbilder-Übersetzungen nur für bekannte Codes; keine Fehlerbilder-Auswertung über mehrere Aktivitäten; Grafik ohne Fehlerbilder; auf echtem Handy (Android-Dateiauswahl) nicht geprüft. Neue Trainings aus live fire ohne Wertungsmodus/Munition/Stand.
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- LP-Maße nicht nachgemessen; X-Statistik bei Wertung „plus“; alte Einträge ohne `scoringProfileId`; Profil-Formular aktualisiert Scheiben-Auswahl nicht live. Praxistest Foto-KI fehlt.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud; Datensätze > 700.000 Zeichen; Papierkorb ohne „Rückgängig“; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App aktualisieren, CSV erneut wählen → 28.10. (jetzt DryFire) muss „schon importiert“ zeigen, Import-Knopf bleibt aus.
- Danach optional: Fehlerbilder-Verlauf in der Analyse, Ø Ziehzeit-Trend; ggf. Durchgang in andere Aktivität verschieben.

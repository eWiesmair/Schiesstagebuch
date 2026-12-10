# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/focused-wozniak-h3phjp` (PR „MantisX-CSV-Import“, Basis main nach #114) | **Status:** `stabil`

## Aktueller Stand
- **MantisX-CSV-Import** (dieser PR): Einstellungen → Funktionen → Karte `#mantisImportCard` (nur bei freigeschaltetem MantisX). Datei-Auswahl (mehrfach, auch nacheinander) erkennt `…-sessions.csv` (Kopf `ID,…`) und `…-shots.csv` (Kopf `Session ID,…`), Angaben davor („Username,…“) werden übersprungen. Ohne Sessions-Datei kein Import; ohne Schuss-Datei Score aus der Session-Liste (0 → leer), ohne Zeiten/Fehlerbilder.
  - Je MantisX-Session ein Durchgang: Ø Score = Mittel der Einzelschüsse (Session-Score ist bei Holster-Ziehen-Analyse ab 10/2026 0,0, bei „1-Nachladen-1“ ein anderer Wert, z. B. 15,9 statt 86,0); mit `Holster-Total Time` → `time` = beste, `avgTime` = Ø Ziehzeit, `timeKind` draw; sonst Dauer Start→letzter Schuss; `problems` = Zählung Spalte „Problem“; `mantisId`.
  - Gruppen je lokalem Datum (Gerätezeitzone, Zeiten im Export UTC), Art (dry → DryFire, live fire → Training) und Waffe. Vorhandene Aktivität: zuerst eine mit gleicher `mantisId`, sonst gleicher Tag/Art mit gleicher Waffe oder einer Seite ohne Waffe. Sonst neu; Training dann `withFormat: false`, `shotCount` = Summe.
  - Ergänzen: gleiche `mantisId` bleibt unverändert (erneuter Import = „N unverändert“); Durchgang von Hand mit gleicher Übung (Groß/klein egal) und Schusszahl wird ersetzt; max. 30 Durchgänge (Rest entfällt, Vorschau zeigt es); im Editor offene Aktivität (`store.state.id`) übersprungen. Schreiben über `dbPutSessions` (Journal), danach `refreshSessionsFromDb`.
  - Waffe je MantisX-Waffe per Auswahl, Vorschlag `matchMantisWeapon` (alle Wörter des Stammdaten-Namens im MantisX-Namen, meiste Wörter gewinnt).
  - Anzeige: Eintrag-Ansicht zusätzlich „Ø Ziehzeit“, „Fehlerbilder“ (Anteile, top 5, deutsch) und je Durchgang Ø Ziehzeit + häufigster Fehler; Editor je Durchgang Zeile „MantisX-Import · Ø Ziehzeit … · Fehlerbilder“ (nur lesen). Grafik (Canvas) unverändert.
  - Mit echtem Export geprüft (65 Sessions, 1232 Schüsse): 24 Aktivitäten (19 DryFire, 5 Training), zweiter Import ändert nichts; Screenshots Pixel 7 (Vorschau, Eintrag, Editor) geprüft.
- **Vorher (unverändert):** Tastenfeld ohne X bei Wertung „plus“ (#114); Stammdaten natürlich sortiert (#113); Scheiben über Stammdaten mit Maßen, Wertungsmodus wählt Scheibe, Aktivität speichert Kopie `target` (#110/#111); Scheibenfoto-KI über Claude-Projekt/Gemini-Gem → Treffer-Link (`docs/Scheibenfoto-KI.md`).
- **CI:** Test-Job fest auf `ubuntu-24.04` (Playwright-Deps scheitern auf 26.04).
- Verifiziert lokal: Lint, 456 Unit-Tests, Build, 140 E2E (desktop + pixel7).

## Relevante Dateien
- `src/js/core/mantisImport.js` (neu): `parseCsv`, `parseMantisCsv`, `parseMantisTime`, `localIsoDate`, `readMantisSessions`, `matchMantisWeapon`, `groupMantisSessions`, `planMantisImport`, `describeMantisPlan`.
- `src/js/ui/mantisImport.js` (neu): Dateien lesen, Waffen-Auswahl, Vorschau, Import; `renderMantisImport` aus `ui/backup.js` (`renderBackupView`) und `ui/storage.js` (`setMantisEnabled`); Binding in `main.js`.
- `src/views/backup.html`: `#mantisImportCard`, `#inputMantisCsv`, `#mantisImportPreview|Files|Weapons|Hint|Days`, `#btnMantisImport(Cancel)`.
- `src/js/core/sensor.js`: `createSensorRun` behält optional `mantisId`, `avgTime`, `problems` (nur wenn vorhanden → alte Läufe unverändert); `summarizeSensor` + `avgDraw`, `problems`; `describeSensorProblems`, `describeTopSensorProblem`, `sensorProblemLabel`. `core/constants.js`: `SENSOR_PROBLEM_LABELS`, `SENSOR_GOOD_PROBLEM`, `MAX_SENSOR_PROBLEMS`. `core/entry.js`: Zeilen Ø Ziehzeit/Fehlerbilder. `ui/sensor.js`: Zusatzzeile je Durchgang.
- Tests: `tests/mantisImport.test.js` (Auszug echter Export), `e2e/mantisImport.spec.js`. Doku: README (MantisX).
- Weiterhin zentral: `core/targets.js`, `core/shotLink.js`, `core/masterdata.js`, `core/model.js` (`cloneSessionToEditor`), `docs/Scheibenfoto-KI.md`.

## Entscheidungen & verworfene Ansätze
- **CSV direkt in der App statt KI-Projekt** (Nutzerentscheidung): CSV ist maschinenlesbar; KI-Zwischenschritt verworfen (Rechenfehler über >1000 Zeilen, kennt Waffen-IDs nicht, Formatfehler, Daten verlassen das Gerät). KI nur sinnvoll für Trainingsauswertung (nicht gebaut).
- **live fire → an Training des Tages anhängen** (Nutzerentscheidung), nur bei gleicher Waffe oder einer Seite ohne Waffe; MantisX-Schüsse ändern die abgegebenen Schuss eines bestehenden Trainings nicht.
- Session-Score der Liste nicht verwenden (s. o.); Split-Zeiten nicht übernommen (erster Schuss 0, Pausen bis 30+ s, Minimum 0,01 s → unbrauchbar).
- `time` bleibt beste Ziehzeit (Kennzahl „Beste Ziehzeit“ unverändert), Ø separat in `avgTime`. Händigkeit nicht gespeichert (steckt im Übungsnamen).
- Import überschreibt keine Benutzeränderungen: bestehende Durchgänge mit `mantisId` werden nicht aktualisiert.
- Bisherige gelten: Scheiben-Kopie je Aktivität; Sortierung nur in der Anzeige für Wertungsmodi/Scheiben; Foto → Claude/Gemini-App → Link (keine API/MCP/OpenCV); `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- MantisX-Import: Fehlerbilder-Übersetzungen nur für die 10 im Export gesehenen Codes + „BREAKING WRIST DOWN“, andere erscheinen im Original. Keine Auswertung der Fehlerbilder über mehrere Aktivitäten (Analyse/Trend). Grafik zeigt Fehlerbilder nicht. Auf echtem Handy (Android-Dateiauswahl, Mehrfachauswahl) nicht geprüft.
- Neue Trainings aus live fire haben keinen Wertungsmodus/Ablauf, keine Munition/Stand.
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- LP-Maße nicht nachgemessen; X-Statistik zählt bei Wertung „plus“ 11/12 nicht als Innenzehner; alte Einträge ohne `scoringProfileId` mit anderer Wild-Wertung finden keinen Wertungsmodus; Profil-Formular aktualisiert Scheiben-Auswahl nicht live.
- Praxistest Foto-KI (Claude/Gemini, Link in Android-App) fehlt.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud; Datensätze > 700.000 Zeichen; Papierkorb ohne „Rückgängig“; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App aktualisieren, MantisX in Einstellungen → Funktionen einschalten, Waffen „Titan 700“/„CZ Shadow 2“ in den Stammdaten prüfen, beide CSV wählen, Vorschau prüfen (vorhandene DryFire-Abende werden ergänzt), importieren.
- Danach optional: Fehlerbilder-Verlauf in der Analyse (je Monat/Übung), Ø Ziehzeit-Trend; KI-Auftrag nur für Trainingsauswertung.

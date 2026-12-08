# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-bc027e3d-6ler7v` (PR „DryFire mit MantisX“) | **Status:** `stabil`

## Aktueller Stand
- **DryFire mit MantisX** (dieser PR): Karte Wertung bei DryFire zeigt nur die Auswahl „Ohne Wertung“ (Standard) / „MantisX (Score & Zeit)“ (kein Wertungsmodus, keine Distanz, kein Ablauf).
  - MantisX: Liste „Durchgänge“ (max. 30), je Zeile Übung (Vorschläge + bisher eingetragene), Schuss, Ø Score 0–100 (1 Nachkommastelle), Zeit in s (2 Nachkommastellen) mit Art Dauer/Ziehzeit/Split. Erster Durchgang wird beim Wählen angelegt; Abwählen mit Daten nur nach Rückfrage.
  - Summen: Schuss gesamt; Ø Score nach Schusszahl gewichtet (fehlt bei einem bewerteten Durchgang die Schusszahl: einfacher Mittelwert); Zeit-Kennzahl = beste Ziehzeit, sonst bester Split, sonst Summe Dauer.
  - Grafik: Kasten „ERGEBNIS“ (Ø Score · Schuss · Zeit · Durchgänge), darunter Kasten „DURCHGÄNGE“ (Titel, Meta inkl. „MantisX“, Tabelle mit Score-Balken, Notiz darunter; zu viele Zeilen → „+ N weitere“).
  - Tagebuch-Karte: Hauptwert „Ø 84,4“, Zweitwert „26 Schuss“, „MantisX“ in den Angaben; Ansicht: Ø Score, Schuss „(trocken)“, Zeiten, „Durchgang n“-Zeilen. Editor-Kopf: „Ø Score 84,4“.
  - Trockenschüsse zählen **nicht** als abgegebene Schuss (Nachweis, Zähler, CSV unverändert); leere Durchgänge werden beim Speichern verworfen.
- Davor (stabil): Ablauf optional (PR #67), Nachweis-Spalte Schuss / Ergebnis (PR #68), Datum mit Wochentag, Terminzählung je Tag, Fallscheiben.
- Verifiziert: Lint, 294 Unit-Tests, 86 E2E-Tests (Desktop + Pixel 7; 6 übersprungen) lokal grün; Eingabe (Pixel 7) und Grafik per Screenshot geprüft.

## Relevante Dateien
- `src/js/core/dryfire.js` (neu): Normalisierung (`normalizeDryfireRuns`, Score/Zeit/Schuss), `hasDryfireSensor`, `summarizeDryfire`, `getDryfireKpis`, Texte.
- `src/js/core/constants.js`: `sensor: true` bei DryFire; `DRYFIRE_SENSORS`, `DRYFIRE_TIME_KINDS`, `MAX_DRYFIRE_*`, `DRYFIRE_DRILL_SUGGESTIONS`.
- `src/js/core/model.js`: Felder `dryfireSensor` ('' | 'mantisx'), `dryfireRuns`; `stripUnusedFields` leert beide außerhalb DryFire bzw. ohne Sensor.
- `src/js/ui/dryfire.js` (neu): Auswahl, Zeilen (DOM bleibt beim Tippen erhalten), Summen, Datalist, Events.
- `src/js/ui/discipline.js`: Sichtbarkeit `#dryfireBlock`/`#scoringProfileWrap`/`#scoringMasterBtn` über `cfg.sensor`; `pickDiscipline` übernimmt `dryfireSensor`.
- `src/views/editor.html`: `#dryfireBlock`, `#dryfireRuns`, `#btnAddDryfireRun`, `#dryfireSummary`.
- `src/js/core/canvas/activity.js`: `drawDryfireBox`, `drawDryfireRun`; `layoutActivityCard` liefert `runRows`, `moreRuns`, `notesTop`.
- `src/js/core/entry.js`, `src/js/ui/preview.js`, `src/js/ui/sessions.js` (leere Durchgänge raus).
- Tests: `tests/dryfire.test.js`, `e2e/sessionTypes.spec.js` („DryFire mit MantisX …“, DryFire-Teil des Arten-Tests angepasst).

## Entscheidungen & verworfene Ansätze
- Kein vierter Wertungsmodus „MantisX“: Wertungsmodi arbeiten Schuss für Schuss (Raster, Tastenfeld, Trefferquote); MantisX liefert Durchschnitte je Übung. Eigene Felder statt Sonderfällen in Raster/Statistik.
- Ein Eintrag pro Abend mit mehreren Durchgängen (statt ein Eintrag je Übung) → passt zur Terminzählung.
- Score ≠ Trefferquote (Ruhe beim Abziehen), daher eigene Bezeichnung „Ø Score“, nicht „%“.
- Trockenschüsse nicht im Nachweis/Schusszähler (kein Munitionsverbrauch).
- Mantis-„CSV“ vom Nutzer war die HTML-Anmeldeseite (Link ohne Login geöffnet) → kein Import gebaut.
- Bisherige gelten: wirksame Art (`getSessionTypeConfig`), leere Zelle statt „–“ im Nachweis, E2E vor `reload` per `expect.poll`, E2E braucht `npm run build`, `dist/` nicht committen, je Thema ein PR, Merge-Commit nur bei grüner CI, HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- MantisX-CSV-Import fehlt (wartet auf echten Export aus der App); Spaltenaufbau unbekannt.
- Sensor-Durchgänge nur bei DryFire; „Scharf“-Durchgänge (MantisX beim Training) noch nicht erfassbar.
- Analyse: kein DryFire-Bereich (Score-Verlauf, Trockenschüsse/Monat, Ziehzeit-Trend); CSV-Export enthält keine Durchgänge.
- Training ohne Ablauf: Grafik zeigt Notiz-Kasten „Keine Notiz eingetragen.“ (Training hat kein Notizfeld).
- Nachweis mit Unterschriftsspalte: lange Schießstand-/Bewerbs-/Waffennamen brechen um (Vorschläge A/B/C offen); Arten-Chips zählen Einträge, nicht Termine.
- Fallscheiben: keine Zeitnahme, Analyse-KPIs mit Dezimalwerten; Hit Factor von Hand in der Grafik nicht gekennzeichnet; `normalizeAwardResult` liest „1.200“ als 1,2.
- Unverändert offen: Siegerehrung nicht mit Cup-Runden verknüpft; Federal-SV Art.-Nr. „7141“ prüfen; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld, Nachweis-Layout visuell.

## Nächster Schritt
- Nutzer: DryFire-Abend mit MantisX-Werten erfassen, Grafik und Tagebuch prüfen; echten MantisX-Export (Datei aus der App, nicht Link) liefern.
- Optionen: MantisX-CSV-Import; Sensor-Durchgänge im Training („Scharf“); DryFire-Bereich in der Analyse.

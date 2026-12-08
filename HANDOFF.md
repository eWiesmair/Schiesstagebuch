# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-bc027e3d-6ler7v` (PR „Training mit MantisX“) | **Status:** `stabil`

## Aktueller Stand
- **Training (scharf) mit MantisX** (dieser PR): Karte Wertung beim Training (mit und ohne Ablauf) hat unten das Häkchen „MantisX-Daten (Score & Zeit)“ → gleiche Durchgänge-Liste wie DryFire, zusätzlich zu den Treffern. Abwählen mit Daten nur nach Rückfrage; Wechsel zu Bewerb/Weiterbildung/Siegerehrung nennt die entfallenden Durchgänge in der Rückfrage.
  - Grafik mit Ablauf: Gesamtstatistik bekommt 5. Spalte „MANTISX Ø SCORE“ (nur wenn ein Score eingetragen ist; Durchgänge selbst nicht in der Grafik). Ohne Ablauf: Kasten „MANTISX“ (4 Kennzahlen) + Kasten „DURCHGÄNGE“ wie bei DryFire.
  - Tagebuch-Karte: Ergebnis bleiben die Treffer, Angaben enthalten „MantisX Ø 89,9“; Ansicht: nach den Trefferzeilen „MantisX Ø Score“, „MantisX Schuss“, Zeiten, „Durchgang n“.
  - MantisX-Schuss ändern weder abgegebene Schuss noch Nachweis.
- **DryFire mit MantisX** (PR #69, in `main`): Auswahl „Ohne Wertung“ / „MantisX (Score & Zeit)“; Durchgänge (Übung, Schuss, Ø Score 0–100, Zeit mit Art Dauer/Ziehzeit/Split, max. 30); Summen Ø Score (nach Schuss gewichtet, sonst einfacher Mittelwert), Schuss, beste Ziehzeit → Split → Dauer; Grafik ERGEBNIS + DURCHGÄNGE; Karte „Ø 84,4“ / „26 Schuss“; Trockenschüsse zählen nicht.
- Felder heißen jetzt `sensor` / `sensorRuns`; Einträge aus PR #69 (`dryfireSensor` / `dryfireRuns`) werden beim Laden übernommen.
- Davor (stabil): Ablauf optional (PR #67), Nachweis-Spalte Schuss / Ergebnis (PR #68), Fallscheiben, Terminzählung je Tag.
- Verifiziert: Lint, 298 Unit-Tests, 88 E2E-Tests (Desktop + Pixel 7; 6 übersprungen) lokal grün; Eingabe (Pixel 7) und Grafiken (Training mit/ohne Ablauf, DryFire) per Screenshot geprüft.

## Relevante Dateien
- `src/js/core/sensor.js` (vorher `dryfire.js`): Normalisierung, `hasSensor` (Art mit `sensor`-Flag + Sensor gewählt), `isDryfire`, `summarizeSensor`, `getSensorKpis`, Texte.
- `src/js/core/constants.js`: `sensor: true` bei Training und DryFire; `SENSORS`, `SENSOR_TIME_KINDS`, `MAX_SENSOR_*`, `SENSOR_DRILL_SUGGESTIONS`.
- `src/js/core/model.js`: `sensor`, `sensorRuns` (Fallback auf alte Feldnamen); `stripUnusedFields` leert sie bei Arten ohne `sensor`.
- `src/js/ui/sensor.js` (vorher `ui/dryfire.js`): DryFire-Auswahl `#sensorButtons`, Training-Häkchen `#inputSensorTraining`, Zeilen, Summen, Hinweis je Art.
- `src/js/ui/discipline.js`: `setSessionType` mit Rückfrage für Treffer und/oder Durchgänge; `#sensorBlock` am Ende der Karte Wertung.
- `src/js/core/canvas/header.js`: Spalte „MANTISX Ø SCORE“ in `drawSummaryBox`; `canvas/activity.js`: `drawSensorBox` (Reiter ERGEBNIS bzw. MANTISX), `drawSensorRun`.
- `src/js/core/entry.js`: `sensorLabel`, `sensorRows`, `describeHitRows`.
- Tests: `tests/sensor.test.js`, `e2e/sessionTypes.spec.js` („DryFire mit MantisX …“, „Training mit MantisX (scharf) …“).

## Entscheidungen & verworfene Ansätze
- Training: MantisX als Zusatz per Häkchen, nicht als Wertung – Treffer bleiben das Ergebnis; in der Treffergrafik nur Ø Score (kein Platz für die Durchgänge).
- Bewerb ohne MantisX (Nutzerwunsch nur „scharfe Trainings“).
- Allgemeine Feldnamen `sensor`/`sensorRuns` statt `dryfire*`, alte Namen werden gelesen.
- Kein vierter Wertungsmodus „MantisX“: Wertungsmodi arbeiten Schuss für Schuss (Raster, Tastenfeld, Trefferquote); MantisX liefert Durchschnitte je Übung. Eigene Felder statt Sonderfällen in Raster/Statistik.
- Ein Eintrag pro Abend mit mehreren Durchgängen (statt ein Eintrag je Übung) → passt zur Terminzählung.
- Score ≠ Trefferquote (Ruhe beim Abziehen), daher eigene Bezeichnung „Ø Score“, nicht „%“.
- Trockenschüsse nicht im Nachweis/Schusszähler (kein Munitionsverbrauch).
- Mantis-„CSV“ vom Nutzer war die HTML-Anmeldeseite (Link ohne Login geöffnet) → kein Import gebaut.
- Bisherige gelten: wirksame Art (`getSessionTypeConfig`), leere Zelle statt „–“ im Nachweis, E2E vor `reload` per `expect.poll`, E2E braucht `npm run build`, `dist/` nicht committen, je Thema ein PR, Merge-Commit nur bei grüner CI, HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- MantisX-CSV-Import fehlt (wartet auf echten Export aus der App); Spaltenaufbau unbekannt.
- MantisX beim Bewerb nicht vorgesehen; Treffergrafik zeigt keine Durchgänge.
- Analyse: kein DryFire-Bereich (Score-Verlauf, Trockenschüsse/Monat, Ziehzeit-Trend); CSV-Export enthält keine Durchgänge.
- Training ohne Ablauf: Grafik zeigt Notiz-Kasten „Keine Notiz eingetragen.“ (Training hat kein Notizfeld).
- Nachweis mit Unterschriftsspalte: lange Schießstand-/Bewerbs-/Waffennamen brechen um (Vorschläge A/B/C offen); Arten-Chips zählen Einträge, nicht Termine.
- Fallscheiben: keine Zeitnahme, Analyse-KPIs mit Dezimalwerten; Hit Factor von Hand in der Grafik nicht gekennzeichnet; `normalizeAwardResult` liest „1.200“ als 1,2.
- Unverändert offen: Siegerehrung nicht mit Cup-Runden verknüpft; Federal-SV Art.-Nr. „7141“ prüfen; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld, Nachweis-Layout visuell.

## Nächster Schritt
- Nutzer: DryFire- und scharfes Training mit MantisX-Werten erfassen, Grafik und Tagebuch prüfen; echten MantisX-Export (Datei aus der App, nicht Link) liefern.
- Optionen: MantisX-CSV-Import; MantisX-Bereich in der Analyse (Score-Verlauf trocken vs. scharf).

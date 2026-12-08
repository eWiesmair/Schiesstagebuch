# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-f897aa76-wiv0uw` (PR gegen `main` = `82c827f`, inkl. PR #59) | **Status:** `stabil`

## Aktueller Stand
- **Wertungsmodus Fallscheiben** (neu, `scoringMode: 'plates'`): Runden × Fallscheiben je Runde (je 1–20), je Scheibe ein Feld: `S` = getroffen (1 Treffer), `M` = Fehler (0, **ohne Abzug**) – wie IPSC-Stahlziele.
  - Stammdaten: Wertung „Fallscheiben“ (4. Button) + Zielscheiben-Icon „Fallscheibe“ (`targetType: 'plate'`, Platte auf Steher); Icon folgt beim Wechsel der Wertung; Sortieren für Fallscheiben standardmäßig aus.
  - Standard-Wertungsmodus `sp_plates` „Fallscheiben“ nur für neue Installationen (bestehende: selbst anlegen).
  - Setup: kein Höchstwert, Label „Scheiben / Runde“, Distanz bleibt; Tastenfeld S/M; Tastatur S/T/1 = Treffer, M/F/0 = Fehler.
  - Grafik: Gesamttreffer „16 / 20“, Scheiben gesamt, Fehler, Trefferquote %; Zeilen „4 TREFFER“; Wasserzeichen Fallscheibe.
  - Tagebuch-Karte: Ergebnis + Trefferquote; Ansicht: Ergebnis „x / y Treffer“, Fehler, Trefferquote, Ø je Runde; Filter Tagebuch/Analyse „Fallscheiben“; CSV `Modus = plates`, `Hoechstwert` leer; Siegerehrung „48 / 50 Treffer“.
- Davor (stabil): Nachweis-Zusammenfassung (PR #59), einheitliche Tagebuch-Karten, Hit Factor von Hand, Siegerehrung-Höchstwert, Scheibenarten Präzision/Duell/LP, Arten DryFire/Weiterbildung/Siegerehrung.
- Verifiziert: Lint, 275 Unit-Tests, 80 E2E-Tests (Desktop + Pixel 7; 6 übersprungen) lokal grün; Screenshots Grafik, Formular, Treffer-Eingabe geprüft.

## Relevante Dateien
- `src/js/core/constants.js`: `SCORING_MODES`, `PLATE_HIT/PLATE_MISS/PLATE_POINTS`.
- `src/js/core/scoring.js`: `normalizeScoringMode`, `isPlates`, `isRingMode`, `PLATE_TOKENS`; Einheit „Treffer“, `describeScoring`/`describeFormatLong`.
- `src/js/core/stats.js`: Wert S=1/M=0, `maxPerShot` 1, `misses` auch bei Fallscheiben.
- `src/js/core/model.js`: `defaultTargetType`, `TARGET_TYPES` + `plate`; `core/masterdata.js`: Profil-Modus `plates`, `TARGET_TYPES` + Fallscheibe, `DEFAULT_SCORING_PROFILES` + `sp_plates`.
- `src/js/core/canvas/header.js` (Spalten Fallscheiben), `canvas/icons.js` (`drawPlateShape`), `core/entry.js`, `core/format.js` (`formatPercent`), `core/backup.js`.
- UI: `ui/hits.js`, `ui/discipline.js`, `ui/events.js`, `ui/master/profiles.js`, `ui/preview.js`, `ui/entryView.js`, `ui/editor.js`; Views `master.html`, `editor.html` (`shotsPerRoundLabel`), `logbook.html`, `stats.html`.
- Tests: `tests/plates.test.js`, `e2e/plates.spec.js`.

## Entscheidungen & verworfene Ansätze
- Fallscheiben als eigene Wertungsart statt Ringmodus mit Höchstwert 1 (klare Tasten S/M, Einheit „Treffer“, eigene Kennzahlen).
- Tokens `S`/`M` und Kachelfarben von IPSC-Stahl übernommen (Nutzerwunsch: „wie Stahlziele bei IPSC“); Fehler ohne Strafpunkte, keine Zeit/kein Hit Factor.
- Wechsel Ringe ↔ Fallscheiben leert Treffer und Ablauf (wie Ringe ↔ IPSC).
- Bisherige gelten: Platz Hauptwert vor Ergebnis; Name ist Titel; Nachweis-Ergebnis ohne Einheit; Scheibenart Unterart von `targetType: 'target'`; LP-Mitte = `X` (11); Analyse nur Training/Bewerb; E2E vor `reload` per `expect.poll` auf IndexedDB warten; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge, Merge nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Fallscheiben: keine Zeitnahme; bestehende Installationen erhalten den Standard-Wertungsmodus nicht automatisch; Analyse-KPIs „Ø je Serie/Schuss“ zeigen bei Fallscheiben Dezimalwerte statt Trefferquote.
- Kein E2E-Test prüft die Kartenzeilen im Detail (nur Unit-Tests auf `summarizeEntry`).
- Hit Factor von Hand: Grafik-Kopf zeigt bei fehlenden Treffern Punkte 0 / Zeit „–“; Grafik kennzeichnet „von Hand“ nicht.
- `normalizeAwardResult` liest „1.200“ als 1,2 (Punkt = Dezimaltrenner).
- Scheibenarten-Icons auf echten Geräten unverifiziert; Bearbeiten eines genutzten Modus übernimmt Scheibenart/Höchstwert ohne Rückfrage; Analyse-KPI „× Innenzehner (X)“ ohne Scheibenart.
- Unverändert offen: Siegerehrung nicht mit Cup-Runden verknüpft; Federal-SV Art.-Nr. „7141“ prüfen; Import-Duplikate bei Munition unter anderem Namen; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: in Stammdaten Wertungsmodus „Fallscheiben“ anlegen, auf dem Handy erfassen und Grafik prüfen.
- Optionen: Zeitnahme für Fallscheiben; Analyse-KPIs für Fallscheiben als Trefferquote; „1.200“ als Tausenderpunkt erkennen.

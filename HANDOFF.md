# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-6240f448-h5ynif` (PR gegen `main` = `0d0eb0b`) | **Status:** `stabil`

## Aktueller Stand
- **Nachweis – Siegerehrungszeile ohne Einheit** (neu): Ergebnis „1124,5 / 1200“ statt „… Ringe/Punkte“, wie bei Training; IPSC weiter „HF 5,5000“. Tagebuch, Eintrag, Grafik behalten die Einheit.
- **Siegerehrung – Höchstwert der Gesamtwertung** (neu, Feld `awardMax`, optional, nur ohne IPSC):
  - Setup: neben „Gesamtringe/-punkte“ Feld „von max. Ringe/Punkte (optional)“ (`#awardMaxField`, bei IPSC ausgeblendet).
  - Anzeige „1124,5 / 1200 Ringe“ in Tagebuch und Eintrag (Nachweis ohne Einheit); Grafik „1124,5 / 1200“ (Höchstwert als Suffix); CSV-Spalte `Maximum`.
- **IPSC-Bewerb – Hit Factor von Hand** (neu, Feld `manualHitFactor`, optional, nur Art Bewerb + IPSC):
  - Setup: Feld „Hit Factor von Hand (optional)“ (`#manualHitFactorWrap`); leer = berechnen.
  - `computeStatistics` nimmt ihn statt Punkte/Zeit (`hitFactorManual: true`) → Grafik, Liste, Sortierung, Analyse, gespeicherte `summary`; auch ohne Treffer/Zeit.
  - Treffer-Tab „(von Hand, im Setup)“, Eintrag-Details „(von Hand)“; ohne Treffer/Strafen keine Punkte-Angabe in Liste/Details.
- Davor (stabil): Arten der Zielscheibe Präzision/Duell/LP (PR #54/#55), Arten DryFire/Weiterbildung/Siegerehrung (PR #52/#53).
- Verifiziert: Lint, 262 Unit-Tests, 78 E2E-Tests (Desktop + Pixel 7; 6 übersprungen wie bisher) lokal grün; Screenshot Setup + Grafik der Siegerehrung geprüft.

## Relevante Dateien
- `src/js/core/record.js`: `buildRecordData` – Siegerehrung `formatAwardResult(ed, { withUnit: IPSC })`.
- `src/js/core/competition.js`: `normalizeCompetitionFields` (+ `awardMax`, `manualHitFactor`), `getAwardResultParts`, `formatAwardResult` (mit Höchstwert), `getManualHitFactor`.
- `src/js/core/model.js`: `stripUnusedFields` leert `awardMax` (nicht Siegerehrung/IPSC) und `manualHitFactor` (nicht IPSC-Bewerb).
- `src/js/core/stats.js`: Hit Factor von Hand geht der Berechnung vor.
- `src/js/core/canvas/activity.js` (`drawAwardBox`), `core/entry.js`, `core/backup.js` (CSV).
- UI: `views/editor.html`, `ui/discipline.js`, `ui/events.js`, `ui/hits.js` (`renderIpscScoreCard`).
- Tests: `tests/record.test.js` (Siegerehrung „1124“), `tests/competition.test.js`, `tests/stats.test.js`, `tests/backup.test.js`, `e2e/sessionTypes.spec.js` (Nachweis ohne „1200 Ringe“, Test IPSC-Bewerb).

## Entscheidungen & verworfene Ansätze
- Nachweis: Ergebnis-Spalte einheitlich ohne Einheit (Training „x / max“); Einheit steckt in der Spalte Disziplin/Wertung.
- Hit Factor von Hand als optionales Überschreib-Feld statt eigenem Modus ohne Treffererfassung (deckt beides ab; Treffer bleiben erfassbar).
- Eigenes Feld `manualHitFactor` statt Wiederverwendung von `awardResult` (das gehört zur Siegerehrung, Formatierung/Export getrennt).
- Höchstwert ohne Prüfung „Ergebnis ≤ Höchstwert“ (frei eintragbar).
- Bisherige gelten: Scheibenart als Unterart von `targetType: 'target'`; Höchstwert je Schuss = Feld `ringMax`; LP-Mitte = Token `X` (11); Analyse nur Training/Bewerb; E2E vor `reload` per `expect.poll` auf IndexedDB warten; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge, Merge nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Hit Factor von Hand: Grafik-Kopf zeigt bei fehlenden Treffern Punkte 0 / Zeit „–“; Grafik kennzeichnet „von Hand“ nicht.
- Normalisierung `normalizeAwardResult` liest „1.200“ als 1,2 (Punkt = Dezimaltrenner) – gilt für alle drei Felder.
- Scheibenarten-Icons auf echten Geräten unverifiziert; Bearbeiten eines genutzten Modus übernimmt Scheibenart/Höchstwert ohne Rückfrage; Analyse-KPI „× Innenzehner (X)“ ohne Scheibenart.
- Unverändert offen: Siegerehrung nicht mit Cup-Runden verknüpft; Federal-SV Art.-Nr. „7141“ prüfen; Import-Duplikate bei Munition unter anderem Namen; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Nachweis mit Siegerehrung prüfen; Siegerehrung mit Höchstwert und IPSC-Bewerb mit Hit Factor von Hand erfassen, Grafik prüfen.
- Optionen: „1.200“ als Tausenderpunkt erkennen; Grafik-Kopf bei Hit Factor von Hand ohne Treffer anpassen; Siegerehrung mit Cup-Runden verknüpfen.

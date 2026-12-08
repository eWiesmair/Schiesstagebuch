# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-82984cd7-drmw3e` (PR gegen `main` = `f598178`, inkl. PR #58) | **Status:** `stabil`

## Aktueller Stand
- **Nachweis – Zusammenfassung neu** (`summaryBlock`): links groß „Termine“ und „Schuss“, rechts Liste je gezählter Art („39 Training“ …), darunter Monatsleiste. Entfernt: „+ x Siegerehrungen“ unter Termine, KPI „Monate aktiv“ (Monatsleiste zeigt das). CSS `.tn-kpi`, `.tn-types`.
- **Nachweis – Siegerehrungszeile** ohne „zählt nicht als Termin“; Nr. „–“ und Summenzeile „zzgl. x Siegerehrungen (nicht gezählt)“ bleiben.
- **Tagebuch-Karten einheitlich für alle Arten** (neu, `summarizeEntry`):
  - Zeile 1: Datum · Art | Hauptwert = Platz („7. / 9“), sonst Ergebnis (HF / Ringe / Schuss).
  - Zeile 2: Titel = Name (Bewerb, Weiterbildung, Siegerehrung), sonst Waffe | Zweitwert = bei Platz das Ergebnis, sonst Ø bzw. IPSC-Punkte.
  - Zeile 3: Waffe (falls nicht Titel) · Distanz (nicht IPSC) · Wertung · Schießstand – feste Reihenfolge.
  - Bewerb sieht damit aus wie Siegerehrung; Training: Titel nur Waffe, Distanz/Wertung in Zeile 3.
- **Eintrag-Ansicht** (`describeEntryDetails`): eine Reihenfolge für alle Arten: Datum, Art, Platzierung, Waffe, Munition, Distanz, Wertung, Ablauf, Schießstand, danach Ergebniszeilen.
- **Hover nur mit Maus:** Tailwind `future.hoverOnlyWhenSupported` → kein hängender Goldrahmen nach Antippen auf dem Handy (app-weit).
- **Nachweis – Siegerehrungszeile ohne Einheit** (PR #57): „1124,5 / 1200“ wie Training; IPSC weiter „HF 5,5000“. Tagebuch, Eintrag, Grafik behalten die Einheit.
- **Siegerehrung – Höchstwert** (`awardMax`, optional, nicht IPSC): „1124,5 / 1200 Ringe“; CSV-Spalte `Maximum`.
- **IPSC-Bewerb – Hit Factor von Hand** (`manualHitFactor`, optional): geht in `computeStatistics` der Berechnung vor (`hitFactorManual: true`); ohne Treffer/Strafen keine Punkte-Angabe.
- Davor (stabil): Scheibenarten Präzision/Duell/LP (PR #54/#55), Arten DryFire/Weiterbildung/Siegerehrung (PR #52/#53).
- Verifiziert: Lint, 263 Unit-Tests, 78 E2E-Tests (Desktop + Pixel 7; 6 übersprungen) lokal grün; Screenshot Nachweis-Zusammenfassung geprüft.

## Relevante Dateien
- `src/js/core/entry.js`: `summarizeEntry` + `summarizeResult` (Karte), `describeEntryDetails` + `describeResultRows` (Ansicht) – vereinheitlicht.
- `src/js/ui/logbook.js`: rendert Karten aus `summarizeEntry`.
- `tailwind.config.js`: `hoverOnlyWhenSupported`.
- `src/js/core/record.js`: `summaryBlock` (Termine/Schuss + Artenliste), `listTable` (Siegerehrung ohne Hinweistext), `buildRecordData` – Siegerehrung `formatAwardResult(ed, { withUnit: IPSC })`.
- `src/styles.css`: `.tn-kpis`/`.tn-kpi`/`.tn-types` (Zusammenfassung).
- `src/js/core/competition.js`: Platz, `formatAwardResult`, `getManualHitFactor`; `core/model.js` `stripUnusedFields`; `core/stats.js`; `core/canvas/activity.js`.
- Tests: `tests/entry.test.js` (Bewerb = Siegerehrung, Reihenfolge Eckdaten), `tests/record.test.js`, `tests/competition.test.js`, `tests/stats.test.js`, `e2e/sessionTypes.spec.js`.

## Entscheidungen & verworfene Ansätze
- Platz ist Hauptwert vor dem Ergebnis (Bewerb wie Siegerehrung); ohne Platz Ergebnis als Hauptwert; „Platz x von y“ nicht zusätzlich in Zeile 3.
- Name ist immer Titel, wenn vorhanden; Waffe dann in Zeile 3. „Ohne Waffe“ nur bei Training/Bewerb.
- Nachweis: Ergebnis-Spalte ohne Einheit (Einheit steckt in Disziplin/Wertung).
- Nachweis-Zusammenfassung: kein „Monate aktiv“ (doppelt zur Monatsleiste), keine Siegerehrungszahl (steht in Summenzeile); `totals.activeMonths` bleibt in den Daten. Startseite/Nachweis-Seite (`proofRecordMonths`) unverändert.
- Hit Factor von Hand als optionales Überschreib-Feld, eigenes Feld statt `awardResult`; Höchstwert ohne Prüfung ≤.
- Bisherige gelten: Scheibenart als Unterart von `targetType: 'target'`; LP-Mitte = `X` (11); Analyse nur Training/Bewerb; E2E vor `reload` per `expect.poll` auf IndexedDB warten; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge, Merge nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Kein E2E-Test prüft die Kartenzeilen im Detail (nur Unit-Tests auf `summarizeEntry`).
- Hit Factor von Hand: Grafik-Kopf zeigt bei fehlenden Treffern Punkte 0 / Zeit „–“; Grafik kennzeichnet „von Hand“ nicht.
- `normalizeAwardResult` liest „1.200“ als 1,2 (Punkt = Dezimaltrenner).
- Scheibenarten-Icons auf echten Geräten unverifiziert; Bearbeiten eines genutzten Modus übernimmt Scheibenart/Höchstwert ohne Rückfrage; Analyse-KPI „× Innenzehner (X)“ ohne Scheibenart.
- Unverändert offen: Siegerehrung nicht mit Cup-Runden verknüpft; Federal-SV Art.-Nr. „7141“ prüfen; Import-Duplikate bei Munition unter anderem Namen; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Nachweis-Vorschau/PDF prüfen (Zusammenfassung, Siegerehrungszeilen); Tagebuch auf dem Handy prüfen.
- Optionen: „1.200“ als Tausenderpunkt erkennen; Grafik-Kopf bei Hit Factor von Hand ohne Treffer anpassen; Siegerehrung mit Cup-Runden verknüpfen.

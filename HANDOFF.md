# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-6bdf0f0f-pshdja` (PR gegen `main` = `0d0eb0b`) | **Status:** `stabil`

## Aktueller Stand
- **Tagebuch-Karten einheitlich für alle Arten** (neu, `summarizeEntry`):
  - Zeile 1: Datum · Art | Hauptwert = Platz („7. / 9“), sonst Ergebnis (HF / Ringe / Schuss).
  - Zeile 2: Titel = Name (Bewerb, Weiterbildung, Siegerehrung), sonst Waffe | Zweitwert = bei Platz das Ergebnis, sonst Ø bzw. IPSC-Punkte.
  - Zeile 3: Waffe (falls nicht Titel) · Distanz (nicht IPSC) · Wertung · Schießstand – feste Reihenfolge.
  - Bewerb sieht damit aus wie Siegerehrung; Training: Titel nur Waffe, Distanz/Wertung in Zeile 3.
- **Eintrag-Ansicht** (`describeEntryDetails`): eine Reihenfolge für alle Arten: Datum, Art, Platzierung, Waffe, Munition, Distanz, Wertung, Ablauf, Schießstand, danach Ergebniszeilen (Siegerehrung: Ergebnis; Weiterbildung: Schuss; Training/Bewerb: Ergebnis/Ø/X bzw. Punkte/Strafen/Zeit/HF).
- **Hover nur mit Maus:** Tailwind `future.hoverOnlyWhenSupported` → kein hängender Goldrahmen an der zuletzt angetippten Karte auf dem Handy (gilt app-weit).
- Davor (stabil): Siegerehrung-Höchstwert `awardMax`, IPSC-Bewerb Hit Factor von Hand `manualHitFactor` (PR #56), Scheibenarten (PR #54/#55), Arten DryFire/Weiterbildung/Siegerehrung (PR #52/#53).
- Verifiziert: Lint, 263 Unit-Tests, 78 E2E-Tests (Desktop + Pixel 7; 6 übersprungen wie bisher) lokal grün; Screenshot Tagebuch (Pixel 7) mit Siegerehrung, Bewerb mit/ohne Platz, Training geprüft.

## Relevante Dateien
- `src/js/core/entry.js`: `summarizeEntry` + `summarizeResult` (Karte), `describeEntryDetails` + `describeResultRows` (Ansicht) – zuletzt vereinheitlicht.
- `src/js/ui/logbook.js`: rendert die Karten aus `summarizeEntry` (unverändert).
- `tailwind.config.js`: `hoverOnlyWhenSupported`.
- `tests/entry.test.js`: neuer Test „Bewerb und Siegerehrung gleich aufgebaut“, Reihenfolge der Eckdaten.
- Weiterhin: `core/competition.js` (Platz, Siegerehrung-Ergebnis, HF von Hand), `core/stats.js`, `core/canvas/activity.js`.

## Entscheidungen & verworfene Ansätze
- Platz geht als Hauptwert vor dem Ergebnis (Bewerb wie Siegerehrung); ohne Platz Ergebnis als Hauptwert.
- Name ist immer Titel, wenn vorhanden; Waffe wandert dann in Zeile 3. „Ohne Waffe“ nur bei Training/Bewerb.
- Platz nicht mehr zusätzlich als „Platz 3 von 24“ in Zeile 3 (steht schon als Hauptwert).
- Bisherige gelten: Hit Factor von Hand als optionales Überschreib-Feld; eigenes Feld `manualHitFactor`; Höchstwert ohne Prüfung ≤; Scheibenart als Unterart von `targetType: 'target'`; LP-Mitte = `X` (11); Analyse nur Training/Bewerb; E2E vor `reload` per `expect.poll` auf IndexedDB warten; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge, Merge nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Kein E2E-Test prüft die Kartenzeilen im Detail (nur Unit-Tests auf `summarizeEntry`).
- Hit Factor von Hand: Grafik-Kopf zeigt bei fehlenden Treffern Punkte 0 / Zeit „–“; Grafik kennzeichnet „von Hand“ nicht.
- `normalizeAwardResult` liest „1.200“ als 1,2 (Punkt = Dezimaltrenner) – gilt für alle drei Felder.
- Scheibenarten-Icons auf echten Geräten unverifiziert; Bearbeiten eines genutzten Modus übernimmt Scheibenart/Höchstwert ohne Rückfrage; Analyse-KPI „× Innenzehner (X)“ ohne Scheibenart.
- Unverändert offen: Siegerehrung nicht mit Cup-Runden verknüpft; Federal-SV Art.-Nr. „7141“ prüfen; Import-Duplikate bei Munition unter anderem Namen; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Tagebuch auf dem Handy prüfen (alle Arten gleich aufgebaut?).
- Optionen: „1.200“ als Tausenderpunkt erkennen; Grafik-Kopf bei Hit Factor von Hand ohne Treffer anpassen; Siegerehrung mit Cup-Runden verknüpfen.

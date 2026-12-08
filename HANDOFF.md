# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-b38b5727-m4swal` (PR gegen `main` = `3cd88c2`) | **Status:** `stabil` (lokal alle Tests grün; Merge nach grüner CI)

## Aktueller Stand
- **Arten der Zielscheibe im Wertungsmodus** (neu, Feld `targetFace`, nur bei Icon „Zielscheibe“; Wild/IPSC: `''`):
  - `precision` „Präzision 26×26“ (Spiegel 7–10, kleiner 10er, X = Innenzehner, Höchstwert 10) – Standard für alte Daten.
  - `duel` „Duell 26×26“ (großer 10er = 1,25 Ringbreiten, Innenzehner, Höchstwert 10).
  - `lp` „Luftpistole“ (Ringe bis 11 + weiße Mitte, Höchstwert 11, X heißt „Mitte“, zählt wie 11).
  - Stammdaten-Formular: Auswahl „Art der Zielscheibe“ (3 Buttons mit SVG, Hinweis Höchstwert/X); `describeProfile` nennt Art + Hinweis.
  - Wählen des Modus im Setup übernimmt den Höchstwert nur bei Wechsel der Scheibenart (von Hand geänderter Höchstwert bleibt sonst); Treffer über dem neuen Höchstwert erst nach Rückfrage „Zielscheibe wechseln?“ entfernt.
  - `findProfileForState` unterscheidet nach Art; Grafik: eigenes Kopf-Icon und Wasserzeichen je Art; „× MITTE“ statt „× X“ in Kennzahlen, Eintrag-Details („Mitte“), Vorschau.
- Davor (stabil): Arten DryFire/Weiterbildung/Siegerehrung (PR #52/#53), Munition erweitert (PR #51), Stammdaten teilen (PR #50).
- Verifiziert lokal: Lint, 259 Unit-Tests, 76 E2E-Tests (Desktop + Pixel 7; 6 übersprungen wie bisher); Screenshot Icons/Wasserzeichen der 3 Arten geprüft.

## Relevante Dateien
- `src/js/core/constants.js`: `TARGET_FACES` (label, hint, ringMax, xLabel, xShort), `TARGET_FACE_IDS`, `DEFAULT_TARGET_FACE`.
- `src/js/core/scoring.js`: `normalizeTargetFace`, `getTargetFace`, `getXLabel`.
- `src/js/core/masterdata.js`: `targetFace` in Profil + `profileKey`; `ringMaxForProfile(state, profile)` → `{ ringMax, lost }`; `applyProfileToState` setzt Art/Höchstwert.
- `src/js/core/model.js`: `targetFace` in `cloneSessionToEditor`.
- `src/js/core/canvas/icons.js`: `WATERMARK_FACES`/`drawRingFaceWatermark`, `ICON_FACES`/`drawFaceIcon`; `drawTargetIcon(…, targetFace)`.
- UI: `ui/master/profiles.js`, `views/master.html` (`#profileFormFaceWrap`), `ui/editor.js` (Rückfrage), `ui/discipline.js` (`pickDiscipline` + `targetFace`), `ui/preview.js`, `core/entry.js`, `canvas/header.js`.
- Tests: `tests/masterdata.test.js` (4 neue), `e2e/master.spec.js` (LP-Modus → Höchstwert 11).

## Entscheidungen & verworfene Ansätze
- Scheibenart als Unterart von `targetType: 'target'` statt neuer Icon-Typen (Wild/IPSC unverändert, keine Migration; fehlend → Präzision).
- Höchstwert bleibt Feld der Aktivität (`ringMax`), Scheibenart gibt ihn nur beim Wechsel vor.
- Mitte der LP-Scheibe = Token `X` (zählt wie Höchstwert 11, wird gezählt); Tasten/Kacheln zeigen weiter „X“. Annahme – falls Mitte 12 zählt: Höchstwert von Hand auf 12.
- Bezeichnungen „Präzision/Duell 26×26“ aus Ringgeometrie der Nutzerfotos abgeleitet (10er = Ringbreite bzw. 1,25 Ringbreiten), Namen in `TARGET_FACES` änderbar.
- Bisherige gelten: Felder `competitionName`/`competitionReport` für alle Arten; Analyse nur Training/Bewerb; E2E vor `reload` per `expect.poll` auf IndexedDB warten; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge, Merge nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Nutzer prüfen: Namen der Scheibenarten, Wertung der LP-Mitte (11 + Zählung vs. 12), Icons auf echten Geräten.
- Bearbeiten eines gerade genutzten Modus in den Stammdaten übernimmt neue Scheibenart/Höchstwert ohne Rückfrage (wie bisher beim Wertungsart-Wechsel).
- Analyse-KPI „× Innenzehner (X)“ unterscheidet nicht nach Scheibenart; CSV-Spalte bleibt `Innenzehner_X`.
- Unverändert offen: Siegerehrung nicht mit Cup-Runden verknüpft; Federal-SV Art.-Nr. „7141“ prüfen; Import-Duplikate bei Munition unter anderem Namen; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: nach Deploy in Stammdaten je Scheibe einen Wertungsmodus anlegen (z. B. „LP 11 + Mitte“), Aktivität erfassen, Grafik prüfen.
- Optionen: X-Taste bei LP als „Mitte“ beschriften; Analyse nach Scheibenart filtern; Siegerehrung mit Cup-Runden verknüpfen.

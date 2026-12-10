# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/intelligent-turing-dqt95u` (PR „Trefferbild für die Luftpistolenscheibe 1–11 + Mitte“, Basis main nach #107) | **Status:** `stabil`

## Aktueller Stand
- **Trefferbild** (#105): Dialog im Treffer-Tab bei **Training und Bewerb mit Ablauf** (per E2E verifiziert, auch Bewerb bleibt beim Link-Import Bewerb). Treffer auf maßstabsgetreuer ISSF-Scheibe antippen, ziehen, auswählen, löschen. Ring = Lage − halbes Kaliber (Linienberührung). Grenzfälle < 2 mm gelb mit Auswahl. Arbeitet auf einer Kopie, erst „Übernehmen“ schreibt. Eintrag-Ansicht: Karte „Trefferbild“.
- **Höchstwert 11** (#107): Präzision/Duell auch mit 0–11 (Innenzehner zählt 11). Innenzehner/Mitte bleibt Token „X“ und zählt den Höchstwert (`getShotValueForMode`); Ringsumme und Kachelfarben im Dialog nach Höchstwert.
- **Neu – Luftpistolenscheibe** (`lp`, Nutzer-Scheibe Scheibendruck Schmid 1020 SN, 12-kreisig 13×14 cm): Ringe 1–11 + Mitte, alle 5 mm breit (Mitte r 5, 11 r 10, 10 r 15 = Spiegelrand, 1 r 60). Höchstwert 11 (Mitte = 11) oder 12 (Mitte = 12). Grenzfall < 0,5 mm, Standardkaliber 4,5 mm. Link `scheibe=lp` (auch `luftpistole`, `lupi`), KI-Auftrag enthält Maße. Screenshot Pixel 7 geprüft.
- **Treffer-Link** `Schiesstagebuch.html#treffer?v=1&scheibe=praezision|duell&kal=9&serie=2&t=x,y;x,y` (mm, x rechts, y oben). Wirkt beim Start und bei offener App (`hashchange`); Hash wird danach entfernt. Offene heutige passende Aktivität wird fortgesetzt, sonst neue mit gleicher Art (Training/Bewerb).
- **Trefferbild als PNG** (1920 × 1320, #106): Scheibe, Treffpunkt, Streuung, Legende mit Ringsumme; PNG-Dialog-Block und Eintrag-Karte „Als PNG“.
- **Foto-KI:** neutraler Auftrag für Claude-Projekt und Gemini-Gem (Einstellungen → Funktionen); Rückfallweg Einfügefeld (`extractShotLink`).
- Verifiziert lokal: Lint, 419 Unit-Tests, Build, 132 E2E (desktop + pixel7).

## Relevante Dateien
- `src/js/core/shotPlot.js`: `PLOT_FACES` jetzt `{ top, rTop, step, rX, blackFrom, border, caliber }` (vorher `r10`, globales `BORDERLINE_MM` entfernt), `getPlotRingMax(face)` = [top, top+1], `getPlotFace`, `ringRadius`, `scoreShot`, `getPlotCaliberMm` (Rückfall Scheiben-Kaliber).
- `src/js/ui/shotPlot.js`: Dialog (`work.ringMax`), `importShotLink`, `prepareStateForImport` (setzt beim Scheibenwechsel passenden Höchstwert), Auftrag/Einfügefeld.
- `src/js/ui/targetSvg.js`, `core/canvas/plot.js`: Ringe 1…`face.top`, Ziffern 1…top−1; Linienbreite/Kreuz nach `face.step`.
- `src/js/core/canvas/plot.js`: Trefferbild-PNG. `src/js/ui/export.js`: PNG-Dialog/Zoom.
- `src/js/core/shotLink.js`: `FACE_ALIASES`/`FACE_LINK_NAMES` (+ lp), `buildPhotoInstructions` (+ LP-Maße), `extractShotLink`, `parseShotLink`, `buildShotLink`.
- `src/js/core/constants.js`: `TARGET_FACES` (precision/duel ringMax 10, `lp` ringMax 11 + „Mitte“).
- Views: `dialogs.html`, `entry.html`, `backup.html` (`photoEvalCard`, Text 0–10/0–11), `editor.html` (`btnOpenShotPlot`).
- Doku: `docs/Scheibenfoto-KI.md` (Tabelle Scheiben/Höchstwerte/Maße), README, `backup.html`-Hinweis.
- Tests: `tests/shotPlot.test.js` (+ LP-Geometrie, Grenzfall, Kaliber, Link), `e2e/shotPlot.spec.js` (+ Bewerb 0–11, LP per Link).

## Entscheidungen & verworfene Ansätze
- **Foto → Claude-/Gemini-App (Abo) → Link → App** statt API (Abo deckt keine API ab). Verworfen: MCP-Server + Firestore-Posteingang, eigene Bilderkennung (OpenCV.js), direkter API-Aufruf.
- **KI liefert Lagen in mm, die App rechnet die Ringe** – keine Ringwerte aus dem LLM übernehmen.
- Innenzehner/Mitte = „X“ (zählt Höchstwert); Höchstwert top+1 setzt die Geometrie nie als Zahl. Andere Höchstwerte ohne Trefferbild (keine Zuordnung Kreis ↔ Wert).
- LP-Maße aus Nutzerfoto (gleichmäßiges Raster, Ø 1er ≈ 22 Ringbreiten, Format 13×14 cm → 5 mm); Herstellerseite nennt keine Ringmaße, aus der Sitzung nicht erreichbar. ISSF-10-m-LP-Scheibe (10er Ø 11,5 mm) ist eine andere Scheibe und nicht unterstützt.
- Trefferbild als eigenes PNG; Wert im Raster maßgeblich, Lage Zusatz; Lagen flach `{r,s,x,y}`; Schema 5.
- Nutzer nutzt Android; iPhone-Weg bewusst nicht gelöst.
- Bisherige gelten: `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; Firebase je Nutzer, Verschlüsselung Pflicht; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- **LP-Maße nicht nachgemessen:** 5-mm-Raster nur aus Foto; Nutzer soll Ø Spiegel (erwartet 30 mm) und Ø 1er (120 mm) mit Lineal prüfen → ggf. `PLOT_FACES.lp` + KI-Auftrag anpassen.
- **Echter Praxistest fehlt:** Genauigkeit Claude/Gemini auf echten Fotos, Link-Öffnen in der installierten Android-App ungeprüft.
- KI-Auftrag nennt geschätzte Ringe ohne Höchstwert-Bezug (App rechnet ohnehin nach).
- Trefferbild nicht in Analyse; Ziehen ohne Lupe; Treffer-Link bei offener App erzeugt zusätzlichen Verlaufseintrag.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud; Datensätze > 700.000 Zeichen; Papierkorb ohne „Rückgängig“; MantisX-CSV-Import; 320-px-Displays; Zurück-Taste/Dialog auf Startseite; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; Import-Duplikate Munition; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: LP-Scheibe nachmessen; im Gem/Projekt den Auftrag neu kopieren (enthält jetzt LP), Foto mit „LP“ testen.
- Sonst: Praxistest mit echten Fotos, Abweichungen → Auftrag in `core/shotLink.js` nachschärfen.

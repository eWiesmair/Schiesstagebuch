# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/intelligent-turing-dqt95u` (PR „Trefferbild auch bei Ringwertung 0–11“, Basis main nach #106) | **Status:** `stabil`

## Aktueller Stand
- **Trefferbild** (#105): Dialog im Treffer-Tab bei **Training und Bewerb mit Ablauf** (per E2E verifiziert, auch Bewerb bleibt beim Link-Import Bewerb). Treffer auf maßstabsgetreuer ISSF-Scheibe antippen, ziehen, auswählen, löschen. Ring = Lage − halbes Kaliber (Linienberührung). Grenzfälle < 2 mm gelb mit Auswahl. Arbeitet auf einer Kopie, erst „Übernehmen“ schreibt. Eintrag-Ansicht: Karte „Trefferbild“.
- **Neu – Höchstwert 11:** Trefferbild/Foto-Link auch bei Ringwertung 0–11 (Bewerbe, in denen der Innenzehner 11 zählt) auf Präzisions- und Duellscheibe. Innenzehner bleibt Token „X“ und zählt den Höchstwert (`getShotValueForMode`); Ringsumme und Kachelfarben im Dialog nach Höchstwert.
- **Treffer-Link** `Schiesstagebuch.html#treffer?v=1&scheibe=praezision|duell&kal=9&serie=2&t=x,y;x,y` (mm, x rechts, y oben). Wirkt beim Start und bei offener App (`hashchange`); Hash wird danach entfernt. Offene heutige passende Aktivität wird fortgesetzt, sonst neue mit gleicher Art (Training/Bewerb).
- **Trefferbild als PNG** (1920 × 1320, #106): Scheibe, Treffpunkt, Streuung, Legende mit Ringsumme; PNG-Dialog-Block und Eintrag-Karte „Als PNG“.
- **Foto-KI:** neutraler Auftrag für Claude-Projekt und Gemini-Gem (Einstellungen → Funktionen); Rückfallweg Einfügefeld (`extractShotLink`).
- Verifiziert lokal: Lint, 417 Unit-Tests, Build, 130 E2E (desktop + pixel7).

## Relevante Dateien
- `src/js/core/shotPlot.js`: `PLOT_FACES`, neu `PLOT_RING_MAX = [10, 11]`, `getPlotFace`, `scoreShot`, Kaliber, `normalizeShotPlots`, `computeGroupStats`, `getViewRadius`.
- `src/js/ui/shotPlot.js`: Dialog (`work.ringMax` neu; Summe über `getShotValueForMode`, `getTileStyle` mit Höchstwert), `importShotLink`, `prepareStateForImport`, Auftrag/Einfügefeld.
- `src/js/core/canvas/plot.js`: Trefferbild-PNG. `src/js/ui/export.js`: PNG-Dialog/Zoom.
- `src/js/core/shotLink.js`: `buildPhotoInstructions`, `extractShotLink`, `parseShotLink`, `buildShotLink`.
- `src/js/core/constants.js`: `TARGET_FACES` (precision/duel ringMax 10, `lp` ringMax 11 + „Mitte“).
- Views: `dialogs.html`, `entry.html`, `backup.html` (`photoEvalCard`, Text 0–10/0–11), `editor.html` (`btnOpenShotPlot`).
- Doku: `docs/Scheibenfoto-KI.md`, README (Voraussetzungen aktualisiert).
- Tests: `tests/shotPlot.test.js` (getPlotFace 11 ja, 9/12 nein), `e2e/shotPlot.spec.js` (+ Bewerb 0–11: X zählt 11, Art bleibt Bewerb).

## Entscheidungen & verworfene Ansätze
- **Foto → Claude-/Gemini-App (Abo) → Link → App** statt API (Abo deckt keine API ab). Verworfen: MCP-Server + Firestore-Posteingang, eigene Bilderkennung (OpenCV.js), direkter API-Aufruf.
- **KI liefert Lagen in mm, die App rechnet die Ringe** – keine Ringwerte aus dem LLM übernehmen.
- Höchstwert 11: Geometrie bleibt Ringe 1–10 + Innenzehner; Innenzehner = „X“ (zählt Höchstwert), Token „11“ wird von der Geometrie nie gesetzt. Andere Höchstwerte ohne Trefferbild (keine Zuordnung Kreis ↔ Wert).
- Trefferbild als eigenes PNG; Wert im Raster maßgeblich, Lage Zusatz; Lagen flach `{r,s,x,y}`; Schema 5.
- Nutzer nutzt Android; iPhone-Weg bewusst nicht gelöst.
- Bisherige gelten: `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; Firebase je Nutzer, Verschlüsselung Pflicht; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- **Luftpistole ohne Trefferbild:** Nutzer-Scheibe hat Ringe **1–11 + unbeschriftete „Mitte“** (teils als 12 gewertet) – nicht die ISSF-10-m-Scheibe. Maße fehlen (Ø 11er, Ø Mitte, Ringabstand bzw. Ø 1er); erst mit Maßen in `PLOT_FACES` ergänzen, dazu Wert der Mitte (11 oder 12) klären.
- **Echter Praxistest fehlt:** Genauigkeit Claude/Gemini auf echten Fotos, Link-Öffnen in der installierten Android-App ungeprüft.
- KI-Auftrag nennt geschätzte Ringe ohne Höchstwert-Bezug (App rechnet ohnehin nach).
- Trefferbild nicht in Analyse; Ziehen ohne Lupe; Treffer-Link bei offener App erzeugt zusätzlichen Verlaufseintrag.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud; Datensätze > 700.000 Zeichen; Papierkorb ohne „Rückgängig“; MantisX-CSV-Import; 320-px-Displays; Zurück-Taste/Dialog auf Startseite; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; Import-Duplikate Munition; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer liefert Maße der LP-Scheibe (1–11 + Mitte) → `PLOT_FACES.lp` + `getPlotFace` + KI-Auftrag (`buildPhotoInstructions`) erweitern.
- Sonst: Praxistest mit echten Fotos, Abweichungen → Auftrag in `core/shotLink.js` nachschärfen.

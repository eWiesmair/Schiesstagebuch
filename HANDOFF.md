# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/intelligent-turing-dqt95u` (PR „Wertung der Scheibe wählbar“, Basis main nach #108) | **Status:** `stabil`

## Aktueller Stand
- **Trefferbild** bei **Training und Bewerb mit Ablauf**, Ringwertung, drei Scheiben (gleiche Kreise, Wertung wählbar):
  - Präzision 26×26 / Duell 26×26: „1–10 + X“ (Höchstwert 10, Innenzehner = „X“) oder „1–11“ (11, Innenzehner = „11“).
  - Luftpistole (`lp`, Scheibendruck Schmid 1020 SN, 12-kreisig): „1–11 + Mitte“ (11, Mitte = „X“) oder „1–12“ (12, Mitte = „12“). Ringe 5 mm breit (Mitte r 5, 11 r 10, 10 r 15 = Spiegelrand, 1 r 60), Grenzfall < 0,5 mm, Standardkaliber 4,5 mm.
  - Andere Höchstwerte/Scheiben (ISSF-10-m-LP, Wild, IPSC, Fallscheiben): kein Trefferbild.
- **Neu – Setup → Ablauf → „Wertung der Scheibe“**: zwei Knöpfe je Scheibe (setzen den Höchstwert über `applyRingMax`), Hinweis bei Höchstwert ohne Trefferbild.
- Dialog: Treffer antippen/ziehen/löschen, Ring = Lage − halbes Kaliber, Grenzfälle gelb mit Auswahl, Kopie bis „Übernehmen“. Summe/Kachelfarben nach Höchstwert. „X“ und Zahl des Innenzehners gelten beim Abgleich als gleich (`isSamePlotValue`).
- **Treffer-Link** `#treffer?v=1&scheibe=praezision|duell|lp&max=11&kal=9&serie=2&t=x,y;…` (mm, x rechts, y oben). `max` optional: übernommen, solange die Aktivität keine Treffer hat (sonst Hinweis); neue Aktivität bekommt gleiche Art (Training/Bewerb), Scheibe und Wertung.
- **KI-Auftrag** (Einstellungen → Funktionen): KI erkennt die Scheibe am Foto, Wertung nur aus der Nachricht („bis 11“, „Mitte 12“ → `max`). Antwort mit Link + Codeblock; Einfügefeld als Rückfallweg.
- Trefferbild-PNG (1920 × 1320), Eintrag-Karte „Trefferbild“.
- Verifiziert lokal: Lint, 420 Unit-Tests, Build, 134 E2E (desktop + pixel7); Screenshots Setup-Auswahl und LP-Scheibe (Pixel 7) geprüft.

## Relevante Dateien
- `src/js/core/shotPlot.js`: `PLOT_FACES` `{ top, rTop, step, rX, blackFrom, border, caliber }`, `getPlotRingMax`, neu `getPlotScorings`, `getInnerToken`, `isSamePlotValue`; `scoreShot(face, x, y, kal, ringMax)`; `getPlotFace`, `getPlotCaliberMm`.
- `src/js/ui/discipline.js`: neu `renderPlotScoring` (Knöpfe `#plotScoringButtons [data-plot-scoring]`, `#plotScoringHint`); View `editor.html` `#plotScoringWrap`.
- `src/js/ui/shotPlot.js`: Dialog (`work.ringMax`), `applyImport` (Hinweis bei abweichendem `max`), `prepareStateForImport(faceId, ringMax)`, `importShotLink`.
- `src/js/core/shotLink.js`: `parseShotLink` (+ `ringMax`), `buildShotLink` (+ `ringMax`), `buildPhotoInstructions` (Scheibenerkennung, Wertung).
- `src/js/ui/targetSvg.js`, `core/canvas/plot.js`: Ringe 1…`face.top`, Linienbreite nach `face.step`.
- Doku: `docs/Scheibenfoto-KI.md` (Tabelle Scheiben/Wertungen/Maße), README, `backup.html`.
- Tests: `tests/shotPlot.test.js`, `e2e/shotPlot.spec.js` (Setup-Auswahl im Bewerb, LP per Link, LP `max=12`).

## Entscheidungen & verworfene Ansätze
- **Wertung = Höchstwert der Aktivität** (kein eigenes Feld): top → Innenzehner/Mitte „X“ (zählt top), top + 1 → Zahl. Wertungsmodi speichern keinen Höchstwert; Auswahl pro Aktivität im Setup.
- KI erkennt nur die Scheibe (sichtbar), nicht die Wertung (Foto zeigt sie nicht).
- **Foto → Claude-/Gemini-App (Abo) → Link → App** statt API; KI liefert Lagen in mm, die App rechnet die Ringe. Verworfen: MCP-Server + Firestore-Posteingang, OpenCV.js, API-Aufruf.
- LP-Maße aus Nutzerfoto (gleichmäßiges Raster, Format 13 × 14 cm → 5 mm); Herstellerseite nennt keine Ringmaße.
- Bisherige gelten: `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; Firebase je Nutzer, Verschlüsselung Pflicht; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- **LP-Maße nicht nachgemessen** (Spiegel Ø 30 mm, 1er Ø 120 mm erwartet) → ggf. `PLOT_FACES.lp` + KI-Auftrag anpassen.
- Bei „1–11“/„1–12“ zählt die Innenzehner-Statistik (X-Anzahl) die Zahl 11/12 nicht als Innenzehner.
- Echter Praxistest fehlt: Genauigkeit Claude/Gemini, Scheibenerkennung am Foto, Link-Öffnen in der Android-App.
- Trefferbild nicht in Analyse; Ziehen ohne Lupe; Treffer-Link bei offener App erzeugt zusätzlichen Verlaufseintrag.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud; Datensätze > 700.000 Zeichen; Papierkorb ohne „Rückgängig“; MantisX-CSV-Import; 320-px-Displays; Zurück-Taste/Dialog auf Startseite; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; Import-Duplikate Munition; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App aktualisieren, Auftrag neu kopieren (Claude-Projekt/Gemini-Gem ersetzen), LP-Scheibe nachmessen, je Scheibe ein Foto testen.
- Danach optional: Innenzehner-Zählung bei „1–11“, Treffpunkt-Verlauf in der Analyse.

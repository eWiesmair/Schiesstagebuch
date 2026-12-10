# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/epic-brown-00sup9` (PR „Trefferbild als PNG, Scheibenfoto auch mit Gemini“, Basis main nach #105) | **Status:** `stabil`

## Aktueller Stand
- **Trefferbild** (#105): Dialog im Treffer-Tab (nur Ringwertung 0–10 mit Präzisions- oder Duellscheibe, Training/Bewerb mit Ablauf). Treffer auf maßstabsgetreuer ISSF-Scheibe antippen, ziehen, auswählen, löschen. Ring = Lage − halbes Kaliber (Linienberührung). Grenzfälle < 2 mm gelb mit Auswahl. Arbeitet auf einer Kopie, erst „Übernehmen“ schreibt. Eintrag-Ansicht: Karte „Trefferbild“.
- **Treffer-Link** `Schiesstagebuch.html#treffer?v=1&scheibe=praezision|duell&kal=9&serie=2&t=x,y;x,y` (mm, x rechts, y oben). Wirkt beim Start und bei offener App (`hashchange`); Hash wird danach entfernt.
- **Neu – Trefferbild als PNG** (1920 × 1320): Kopf + Kennzahlen wie Ergebnisgrafik, Scheibe mit Treffern (Farbe je Runde), roter mittlerer Treffpunkt, Treffpunkt-Lage, Streuung, Ø Abstand, „x von y Treffern mit Lage“, Scheibe/Kaliber, Legende R01… mit Ringsumme. PNG-Dialog: Block „Trefferbild“ (Speichern/Ansehen, nur wenn Lagen vorhanden); Eintrag-Karte: Knopf „Als PNG“ → Vollbild (Speichern dort lädt das Trefferbild). Datei `JJJJ-MM-TT_Trefferbild_<Waffe>.png`.
- **Neu – Gemini:** Auftrag neutral für Claude-Projekt **und** Gemini-Gem („Auftrag kopieren/Anzeigen“ in Einstellungen → Funktionen, Karte „Scheibenfoto mit KI auswerten“). Antwort enthält Markdown-Link und die Adresse zusätzlich als Codeblock.
- **Neu – Rückfallweg:** Feld „Antwort oder Link hier einfügen“ + „Übernehmen“ (Enter geht auch) → `extractShotLink` findet `#treffer?…`/`treffer?…` mitten in Text, mit `&amp;`, URL-kodiert in Weiterleitungen.
- Verifiziert lokal: Lint, 417 Unit-Tests, Build, 128 E2E (desktop + pixel7). PNG und Pixel-7-Screenshots (Funktionen-Karte, PNG-Dialog, Eintrag-Karte) manuell geprüft.

## Relevante Dateien
- `src/js/core/canvas/plot.js` (neu): `PLOT_PNG`, `hasShotPlotImage`, `describeShotPlotImage` (Farben, Legende, Kennzahlen; testbar), `drawTargetFace`, `renderShotPlotTo`. Re-Export in `core/canvas.js`.
- `src/js/core/format.js`: `buildPlotFilename`.
- `src/js/ui/export.js`: `buildPlot`, `prepared.plot`, `withPlot`, `downloadPlotPng`, `openPlotView`, Zoom-Art `plot` in `downloadZoom`/`setZoomImage`; `openPngModal` schaltet `#pngPlotBlock`.
- `src/js/core/shotLink.js`: `buildPhotoInstructions(appUrl)` (vorher `buildClaudeInstructions`), `extractShotLink(text)`, `parseShotLink`, `buildShotLink`, `isShotLink`.
- `src/js/ui/shotPlot.js`: Dialog, `importShotLink`, Bindung Auftrag (`btnCopyPhotoInstructions`, `btnShowPhotoInstructions`, `photoInstructionsText`) und Einfügefeld (`inputShotLink`, `btnOpenShotLink`).
- `src/js/core/shotPlot.js`: Geometrie, `scoreShot`, Kaliber, `normalizeShotPlots`, `computeGroupStats`, `describeOffset`, `getViewRadius`.
- Views: `dialogs.html` (`shotPlotModal`, `pngPlotBlock`), `entry.html` (`entryPlot`, `btnEntryPlotPng`), `backup.html` (`photoEvalCard`), `editor.html` (`btnOpenShotPlot`). Verdrahtung `ui/events.js`, `ui/entryView.js`.
- Doku: `docs/Scheibenfoto-KI.md` (umbenannt von `Scheibenfoto-Claude.md`), README.
- Tests: `tests/shotPlot.test.js` (+ extractShotLink, PNG-Beschreibung, Dateiname), `e2e/shotPlot.spec.js` (+ PNG aus Karte/Dialog, Einfügefeld).

## Entscheidungen & verworfene Ansätze
- **Foto → Claude-/Gemini-App (Abo) → Link → App** statt API: Claude Pro/Google AI Pro decken keine API ab. Kein Schlüssel, kein Server. Verworfen: MCP-Server + Firestore-„Posteingang“ (Server, OAuth, bricht E2E-Verschlüsselung), eigene Bilderkennung (OpenCV.js), direkter API-Aufruf (Kosten, Schlüssel; ggf. später).
- Ein gemeinsamer Auftrag für beide KIs statt zwei Varianten; Codeblock + Einfügefeld, weil Links in KI-Apps evtl. nicht antippbar sind oder über Weiterleitungen laufen.
- **KI liefert Lagen in mm, die App rechnet die Ringe** – keine Ringwerte aus dem LLM übernehmen.
- Trefferbild als **eigenes PNG** (wie Bewerbsbericht), nicht in die 1920×1080-Ergebnisgrafik gequetscht.
- Wert im Raster bleibt maßgeblich, Lage ist Zusatz; Lagen als flache Liste `{r,s,x,y}`; Schema 5 (`newerApp`-Schutz).
- Nutzer nutzt Android; iPhone-Weg (Safari ≠ Home-Bildschirm-App) bewusst nicht gelöst.
- Bisherige gelten: `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; Firebase je Nutzer, Verschlüsselung Pflicht; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- **Echter Praxistest fehlt:** Genauigkeit von Claude und Gemini auf echten Fotos (Pflaster, Schräge, Linienschüsse) und Link-Öffnen aus beiden Apps in der installierten Android-App ungeprüft. Ziel ca. 20 Fotos mit bekanntem Ergebnis vergleichen, ggf. Auftrag nachschärfen.
- Gem-Anlage nur am Browser beschrieben (gemini.google.com); ob die Gemini-App Links antippbar darstellt, ungeprüft.
- Trefferbild nicht in Analyse (Treffpunkt-Verlauf über Trainings); Luftpistole/IPSC ohne Trefferbild.
- Ziehen mit dem Finger verdeckt den Treffer (keine Lupe).
- Bei offener App erzeugt ein Treffer-Link einen zusätzlichen Verlaufseintrag; auf echtem Android ungeprüft.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud; Datensätze > 700.000 Zeichen; Papierkorb ohne „Rückgängig“; MantisX-CSV-Import; 320-px-Displays; Zurück-Taste/Dialog auf Startseite; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; Import-Duplikate Munition; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App aktualisieren, Auftrag kopieren, Claude-Projekt und/oder Gemini-Gem anlegen, beim nächsten Training je Serie fotografieren, Link (bzw. Einfügefeld) testen; Abweichungen zurückmelden → Auftrag in `core/shotLink.js` `buildPhotoInstructions` anpassen.
- Danach optional: Treffpunkt-Verlauf in der Analyse.

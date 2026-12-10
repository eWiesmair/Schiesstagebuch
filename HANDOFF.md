# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/epic-brown-00sup9` (PR „Trefferbild & Scheibenfoto-Import per Link“, Basis main nach #104) | **Status:** `stabil`

## Aktueller Stand
- **Neu – Trefferbild:** Dialog im Treffer-Tab (Knopf „Trefferbild“, nur Ringwertung 0–10 mit Präzisions- oder Duellscheibe, Training/Bewerb mit Ablauf). Treffer auf einer maßstabsgetreuen ISSF-Scheibe antippen, ziehen, auswählen, löschen. Ring = Lage − halbes Kaliber (Linienberührung). Grenzfälle < 2 mm gelb mit Auswahl beider Werte. Runden blättern, andere Runden blass, Treffpunkt/Streuung, „Ganze Scheibe“. Arbeitet auf einer Kopie, erst „Übernehmen“ schreibt.
- **Neu – Treffer-Link** `Schiesstagebuch.html#treffer?v=1&scheibe=praezision|duell&kal=9&serie=2&t=x,y;x,y` (mm, x rechts, y oben). Wirkt beim Start und bei offener App (`hashchange`). Übernimmt in die heutige passende Aktivität im Editor, sonst in eine neue mit `pickDiscipline`; Serie bzw. nächste freie Runde; Hinweise bei Überzahl, Ersetzen, Fehlern. Der Hash wird danach aus der Adresse entfernt.
- **Neu – Claude-Auftrag:** Einstellungen → Funktionen: „Auftrag für Claude kopieren/Anzeigen“ (Projekt-Anweisung mit Scheibenmaßen, Regeln für Pflaster und Link-Format). Nutzer-Doku: `docs/Scheibenfoto-Claude.md`.
- **Eintrag-Ansicht:** Karte „Trefferbild“ (alle Treffer mit Lage, Treffpunkt, Streuung, „x ohne Lage“).
- Verifiziert lokal: Lint, 410 Unit-Tests, Build, 128 E2E (inkl. 10 neue in `e2e/shotPlot.spec.js`, desktop + pixel7). Pixel-7-Screenshots manuell geprüft (Dialog, Ziehen, Eintrag). Firebase-Emulator- und Laufzeit-Test in diesem PR nicht lokal gelaufen (CI).
- Bisheriger Stand (#93–#104): Tausenderpunkt, Cloud-Lesezeiger, DB v2 (Journal/Papierkorb-Stores), Kennzahlen je Eintrag, Jahresmittel-Verlauf, Laufzeit-Test 5000 Einträge – unverändert.

## Relevante Dateien
- `src/js/core/shotPlot.js`: `PLOT_FACES` (precision r10 25/step 25/rX 12,5/blackFrom 7; duel 50/40/25/5), `getPlotFace`, `scoreShot(face,x,y,cal)` → `{token, borderline}`, `parseCaliberMm`, `getPlotCaliberMm`, `normalizeShotPlots`, `computeGroupStats`, `describeOffset`, `getViewRadius`, `BORDERLINE_MM` 2.
- `src/js/core/shotLink.js`: `parseShotLink`, `buildShotLink`, `isShotLink`, `buildClaudeInstructions(appUrl)`.
- `src/js/core/model.js`: `cloneSessionToEditor` setzt `shotPlots` (nur bei Plot-Scheibe, nur Felder mit Wert) und `plotCaliberMm`. `constants.js`: `SESSION_SCHEMA_VERSION` 5.
- `src/js/ui/shotPlot.js`: Dialog, Zeiger-Ereignisse (am Wrapper, nicht am neu gezeichneten SVG), `importShotLink`, `renderShotPlotButton`, `getAppUrl`. `ui/targetSvg.js`: `renderTargetSvg`.
- Verdrahtung: `main.js` (Hash beim Start + `hashchange`), `ui/navHistory.js` (popstate ignoriert Treffer-Links), `ui/hits.js` (Feld leeren → Lage weg; Button), `ui/events.js` (Escape, Tasten gesperrt bei offenem Dialog), `ui/backButton.js`, `ui/entryView.js`.
- Views: `dialogs.html` (`shotPlotModal`), `editor.html` (`btnOpenShotPlot`), `entry.html` (`entryPlot`), `backup.html` (`photoEvalCard`).
- Tests: `tests/shotPlot.test.js`, `e2e/shotPlot.spec.js`.

## Entscheidungen & verworfene Ansätze
- **Foto → Claude-App (Abo) → Link → App** statt API: Claude Pro/Google AI Pro decken keine API ab. Kein Schlüssel, kein Server, Foto bleibt bei Claude. Verworfen: MCP-Server + unverschlüsselter Firestore-„Posteingang“ (Server, OAuth, bricht E2E-Verschlüsselung), eigene Bilderkennung (OpenCV.js, fragil bei Pflastern), direkter API-Aufruf (Kosten, Schlüssel; ggf. später).
- **Claude liefert Lagen in mm, die App rechnet die Ringe** (Kaliber, Linienberührung) – keine Ringwerte aus dem LLM übernehmen.
- Wert im Raster bleibt maßgeblich, die Lage ist Zusatz. Von Hand geänderter Wert (Tastenfeld/Grenzfall) behält die Lage und gilt im Dialog als „manuell“ (wird nicht neu berechnet). Feld leeren entfernt die Lage.
- Lagen als flache Liste `{r,s,x,y}` (nicht parallel zu `rounds`): übersteht Änderungen am Ablauf, ungültige werden beim Normalisieren verworfen.
- Schema 5, damit ältere App-Versionen Einträge mit Lagen nicht annehmen und beim Speichern verlieren (`newerApp`).
- Nutzer nutzt Android; iPhone-Weg (Safari ≠ Home-Bildschirm-App) bewusst nicht gelöst.
- Bisherige gelten: `SUMMARY_VERSION` bei Änderung der Kennzahlen erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; Firebase je Nutzer, Verschlüsselung Pflicht; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- **Echter Praxistest fehlt:** Genauigkeit von Claude auf echten Fotos (Pflaster, Schräge, Linienschüsse) und Link-Öffnen aus der Claude-App in der installierten Android-App ungeprüft. Ziel ca. 20 Fotos mit bekanntem Ergebnis vergleichen, ggf. Auftrag nachschärfen.
- Trefferbild nicht in PNG-Grafik und Analyse (Treffpunkt-Verlauf über Trainings); Luftpistole/IPSC ohne Trefferbild.
- Ziehen mit dem Finger verdeckt den Treffer (keine Lupe); Feinjustage nur grob.
- Bei offener App erzeugt ein Treffer-Link einen zusätzlichen Verlaufseintrag (wird beim Zurück übersprungen); Verhalten auf echtem Android ungeprüft.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud; Datensätze > 700.000 Zeichen; Papierkorb ohne „Rückgängig“; MantisX-CSV-Import; 320-px-Displays; Zurück-Taste/Dialog auf Startseite; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; Import-Duplikate Munition; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App aktualisieren, Claude-Projekt mit kopiertem Auftrag anlegen, beim nächsten Training je Serie fotografieren und Link testen; Ergebnisse (falsche Treffer, Grenzfälle) zurückmelden → Auftrag in `core/shotLink.js` `buildClaudeInstructions` anpassen.
- Danach optional: Trefferbild in PNG-Grafik (`core/canvas/`) und Analyse (Treffpunkt je Training).

# HANDOFF
- **Datum:** 2026-12-23 | **Branch/Tag:** `claude/inspiring-davinci-yb3n9n` (PR #234 „Grafiken K3: Trefferbild-Dialog“, Basis main nach #233) | **Status:** `stabil`

## Aktueller Stand
- **Code-Analyse 2 abgeschlossen:** alle 6 Bereiche analysiert, entschieden und umgesetzt (#204–#234); Details in `docs/Code-Analyse-2.md`.
- **Neu (dieser PR #234, Bereich 6 K3):**
  - `core/plotEdit.js` (neu): Arbeitsstand des Trefferbild-Dialogs; `core/shotLink.js`: `acceptsLinkShots`, `prepareStateForLink`; `ui/shotLink.js` (neu): Treffer per Link, Auftrag für die KI-App; `ui/shotPlot.js` nur noch Dialog (462 → 210 Zeilen).
  - Sichtbar nur ein Tippfehler: „2 Grenzfallfälle“ → „2 Grenzfälle“. `madge` 5 → 3.
  - Verifiziert: Lint, Build, 903 Unit-Tests, volle E2E (258), 114 Schritte (Dialog, Link, gespeicherte Daten) vorher/nachher gleich.
- **#233 K2:** `ui/export.js` mit Tabelle `IMAGES`; `ui/download.js` (`shareOrDownload`, `canvasToBlob`, `canvasToBlobSync`, `enableRepeatDownloads`). Vorbereitete Bilder werden im Antippen ohne Warten verwendet (iPhone), per E2E abgesichert.
- **#232 K1:** `core/canvas/` `textBox.js`, `frame.js`, `summary.js`, Maße `PAGE` in `style.js`; `describeTargetFace`/`TARGET_COLORS` in `core/shotPlot.js` für PNG und Bildschirm; `tests/canvasLayout.test.js`.
- **#231 K4:** `core/canvas/text.js` (auch Schusstafel), `weaponIcon.js` + `targetIcons.js`, `drawRoundRow`.
- **#230 K5 (sichtbar):** Laser ohne Ringtreffer „– Ø Ring“ statt „– Ø Score“ (`getSensorKpis`); Vorlage aus Laser-Eintrag ohne Sensor-Häkchen (`pickTemplateFields`).
- **Bereich 5 Sensor/Import (#224–#228):**
  - Laser Academy und MantisX beim Bearbeiten getrennt (eigene Karte, `isLaserEntry`, `getSensorPrefix`); Verschieben nur innerhalb desselben Programms (`core/moveRun.js`).
  - `createCsvImport` (`ui/mantisImport.js`) mit Angaben je Programm; `core/sensorCsv.js`, `core/sensorImportPlan.js`; `filledRuns`, `rebuildSession`, `ui/masterRefresh.js`, `ui/laserSheet.js`.
- **Bereich 4 Ballistik (#220–#223):** `core/ballistics/text.js` (alle Texte), `calcState.js` (`compute`, `update`, `shotConditions`), `ui/comboStore.js`; Teilmodule binden ihre Knöpfe selbst.
- **Bereich 3 Einstellungen/Daten/Sync (#216–#219):** `ui/router.js` (`switchView`, `registerView`, `refreshView`), `core/settings.js` `SHARED_SETTINGS`, `ui/storeLoad.js`, `ui/masterShare.js`, `ui/dbView.js`; nur die offene Einstellungsseite wird gezeichnet.
- **Bereich 2 Einträge (#210–#215)** und **Bereich 1 Stammdaten (#204–#209)** erledigt.
- Früher: #201–#203 Datensatz-Seite; #181–#203 Code-Analyse 1; #192–#200 Dialoge/Abgleich; Ballistik Phase 0–3.

## Relevante Dateien
- `docs/Code-Analyse-2.md`: Analyse je Bereich, Status ✅/⏳/❓/➖, Entscheidungstabellen, Stand der Umsetzung.
- Trefferbild/Grafiken: `core/plotEdit.js`, `core/shotPlot.js`, `core/shotLink.js`, `ui/shotPlot.js`, `ui/shotLink.js`, `ui/targetSvg.js`, `core/canvas.js`, `core/canvas/*`, `ui/export.js`, `ui/download.js`.
- Navigation: `ui/router.js`, `ui/navHistory.js`, `ui/backButton.js`, `ui/events.js` (Startseite, Escape).
- Einstellungen: `ui/settingsNav.js`, `ui/backup.js`, `ui/masterShare.js`, `ui/dbView.js`, `ui/cloudSync.js`, `ui/storage.js`, `core/settings.js`, `ui/storeLoad.js`.
- Editor/Tagebuch: `ui/editor.js` (Status, Tabs, `renderAllEditorUI`), `ui/editorEvents.js`, `ui/editorSetup.js`, `ui/editorChange.js`, `ui/editorSession.js`, `ui/sessionStore.js`, `ui/draft.js`, `ui/export.js` (inkl. Zoom).
- Sensor/Import: `core/sensor.js`, `core/sensorCsv.js`, `core/mantisImport.js`, `core/laserImport.js`, `core/sensorImportPlan.js`, `core/moveRun.js`, `ui/sensor.js`, `ui/mantisImport.js`, `ui/moveRun.js`, `ui/laserView.js`, `ui/laserSheet.js`, `ui/masterRefresh.js`.
- Ballistik: `ui/ballistics.js`, `ui/ballistics/*` (`calcState.js` = Grundlage der Teilmodule), `core/ballistics/*` (`text.js`).

## Entscheidungen & verworfene Ansätze
- Code-Analyse 2 (Nutzer 2026-12-20 bis 2026-12-23): alle Entscheide nach Empfehlung A; bewusst Gelassenes (➖) steht mit Grund in `docs/Code-Analyse-2.md`.
- Trefferbild: Rechnen und Texte in `core/plotEdit.js` (Unit-Tests), der Dialog zeichnet nur und meldet Eingaben.
- Grafiken: Umbauten lokal per Bildvergleich vorher/nachher prüfen; keine Bildvergleiche in der CI (Schriftglättung je Rechner verschieden).
- Neue Ansicht = Name/Titel in `router.js` `VIEW_TITLES` + `registerView` im `bind…Events` des Moduls. „Wenn offen, neu zeichnen“ immer über `refreshView`, nie über Import der Ansicht.
- Ballistik-Texte gehören nach `core/ballistics/text.js` (mit Unit-Test), nicht ins UI. Teilmodule importieren nie `view.js`; neu zeichnen über `refreshView('ballistics')`.
- Laser Academy und MantisX sind zwei verschiedene Programme (Nutzer 2026-12-23): Importe und Einträge getrennt halten, nicht vermischen. Schon vermischte Einträge bleiben stehen (2 A), nicht automatisch trennen.
- Eingetragene Durchgänge immer über `filledRuns`; Datensätze nach einer Änderung im Kern über `rebuildSession`.
- `shotConditions` statt geplantem `computeFor`: Abgleich-Vorschau rechnet mit zwei eigenen Grundlagen.
- Zoom liegt in `export.js` statt eigenem `zoom.js` (Empfehlung „z. B. zoom.js“): `openZoomModal` braucht die Export-Ziele, die übrige Vorschau lag schon dort.
- `cloudSync.js` → `dbView.js` nur über Anmeldung (`onCompareChange`), damit kein neuer Kreis entsteht.
- Einstellungsseiten zeichnen nur offen; E2E prüft Werte dort, wo sie sichtbar sind. Neue Stammdaten-Liste braucht `data-db-count` in `backup.html` (Test).
- Neue geteilte Einstellung = Zeile in `SHARED_SETTINGS` + Startwert in `store.js` (Test).
- Gelten weiter: `editorChange.js` getrennt von `editorSession.js`; Filter/Kennzahlen in `core/analysis.js`; `importShotLink` eigener Ablauf; neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Rest-Import-Kreise (`madge` 3): Erfassen (`editor.js` … `editorChange.js`), Eintrag (`editorSession.js` ↔ `entryView.js`), Cloud (`cloud.js` ↔ `cloudSync.js`).
- „Scheibe wechseln“ (Wertungsmodus mit kleinerem Höchstwert) ohne eigenen E2E-Test (gleicher Baustein `confirmHitLoss`).
- ESLint erkennt fehlende Exporte nicht (nur der Build); nach Export-Änderungen immer `npm run build`.
- UI-Module ohne Unit-Tests; nur über E2E abgesichert.
- Kombination: Auswahlfeld Waffe bei 360 px halb breit, lange Namen gekürzt. Lange Platzhalter können abgeschnitten werden.
- Am echten Handy nicht geprüft: Detailseite/Zurück-Taste, Vorschlagsliste, Feld-Anordnung, Abgleich-Dialoge, PNG-Teilen, „Wetter holen“. Cloud nur gegen Emulator getestet.
- Cloud: ältere App-Versionen „neuester gewinnt“; kein Rückgängig für übernommene Cloud-Stände; Kombinationen im Cloud-Dialog ganz ersetzt.
- Ballistik: Abgleich nur Höhe; Seite/Wind, Turm-Faktor, Chrono fehlen (Phase 4). Maße VPA-2, VEP-CDR, Constantine genähert.
- `e2e-perf` scheitert in der Claude-Cloud-Umgebung (CI grün). MantisX `rw`/`mr`/„Angle“ ungeprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2 (inkl. Chip-Stile in 8 Dateien), Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Kein Schritt aus der Code-Analyse 2 offen. Neues Thema vom Nutzer abwarten; Kandidaten stehen unter „Offene Punkte“.

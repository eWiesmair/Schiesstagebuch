# HANDOFF
- **Datum:** 2026-12-23 | **Branch/Tag:** `claude/youthful-volta-bojblu` (PR „Verwendet in“ bei Wertungsmodi, Basis main nach #235) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): „Verwendet in“ bei Wertungsmodi** und die Rückfrage beim Löschen zählen Einträge wie das Tagebuch zugeordnet (`countSessionsWithProfile` in `core/profiles.js`); vorher nur bei gleicher ID, also 0 nach Löschen + Neuanlegen eines Modus. Keine Änderung an gespeicherten Daten.
- **Scheibenkarten (#235)** – gedruckte Karte (Kürzel + QR-Code) steht für Stand + Waffe + Kaliber + Distanz + Scheibe (optional Munition).
  - Foto mit Karte: KI gibt das Kürzel als `karte=` im Treffer-Link weiter; die App setzt die Serie in den passenden Eintrag des Tages oder legt einen neuen an. Der offene, ungespeicherte Eintrag wird vorher gespeichert.
  - QR-Code (`#start?karte=…`): bereitet den Eintrag ohne Foto vor. `datum=` im Treffer-Link für Fotos von einem früheren Tag (auch ohne Karte).
  - Stammdaten → Scheibenkarten mit Vorschau und Druckbogen (A4-PNG, 10 Karten); neue Liste `targetCards`, Art `card` in Sync, Backup, Löschsperre.
  - Behoben: Nach mehreren Links bei offener App führte „Home“ zurück in den Editor (`leaveLinkEntry` in `ui/navHistory.js`).
- **Code-Analyse 2 abgeschlossen** (#204–#234, alle 6 Bereiche); Details in `docs/Code-Analyse-2.md`. Bereich 6 Grafiken: #230–#234 (`core/plotEdit.js`, `ui/export.js` Tabelle `IMAGES`, `ui/download.js`, `core/canvas/*`).
- **Bereich 5 Sensor/Import (#224–#228):**
  - Laser Academy und MantisX beim Bearbeiten getrennt (eigene Karte, `isLaserEntry`, `getSensorPrefix`); Verschieben nur innerhalb desselben Programms (`core/moveRun.js`).
  - `createCsvImport` (`ui/mantisImport.js`) mit Angaben je Programm; `core/sensorCsv.js`, `core/sensorImportPlan.js`; `filledRuns`, `rebuildSession`, `ui/masterRefresh.js`, `ui/laserSheet.js`.
- **Bereich 4 Ballistik (#220–#223):** `core/ballistics/text.js` (alle Texte), `calcState.js` (`compute`, `update`, `shotConditions`), `ui/comboStore.js`; Teilmodule binden ihre Knöpfe selbst.
- **Bereich 3 Einstellungen/Daten/Sync (#216–#219):** `ui/router.js` (`switchView`, `registerView`, `refreshView`), `core/settings.js` `SHARED_SETTINGS`, `ui/storeLoad.js`, `ui/masterShare.js`, `ui/dbView.js`; nur die offene Einstellungsseite wird gezeichnet.
- **Bereich 2 Einträge (#210–#215)** und **Bereich 1 Stammdaten (#204–#209)** erledigt.
- Früher: #201–#203 Datensatz-Seite; #181–#203 Code-Analyse 1; #192–#200 Dialoge/Abgleich; Ballistik Phase 0–3.

## Relevante Dateien
- Scheibenkarten: `core/cards.js` (Kürzel, passender/neuer Eintrag, QR-Link), `ui/cardLink.js` (Ablauf, Karte wählen), `ui/master/cards.js`, `core/canvas/cardSheet.js`, `views/forms/card.html`, Regeln in `docs/Scheibenfoto-KI.md`.
- `docs/Code-Analyse-2.md`: Analyse je Bereich, Status ✅/⏳/❓/➖, Entscheidungstabellen, Stand der Umsetzung.
- Trefferbild/Grafiken: `core/plotEdit.js`, `core/shotPlot.js`, `core/shotLink.js`, `ui/shotPlot.js`, `ui/shotLink.js`, `ui/targetSvg.js`, `core/canvas.js`, `core/canvas/*`, `ui/export.js`, `ui/download.js`.
- Navigation: `ui/router.js`, `ui/navHistory.js`, `ui/backButton.js`, `ui/events.js` (Startseite, Escape).
- Einstellungen: `ui/settingsNav.js`, `ui/backup.js`, `ui/masterShare.js`, `ui/dbView.js`, `ui/cloudSync.js`, `ui/storage.js`, `core/settings.js`, `ui/storeLoad.js`.
- Editor/Tagebuch: `ui/editor.js` (Status, Tabs, `renderAllEditorUI`), `ui/editorEvents.js`, `ui/editorSetup.js`, `ui/editorChange.js`, `ui/editorSession.js`, `ui/sessionStore.js`, `ui/draft.js`, `ui/export.js` (inkl. Zoom).
- Sensor/Import: `core/sensor.js`, `core/sensorCsv.js`, `core/mantisImport.js`, `core/laserImport.js`, `core/sensorImportPlan.js`, `core/moveRun.js`, `ui/sensor.js`, `ui/mantisImport.js`, `ui/moveRun.js`, `ui/laserView.js`, `ui/laserSheet.js`, `ui/masterRefresh.js`.
- Ballistik: `ui/ballistics.js`, `ui/ballistics/*` (`calcState.js` = Grundlage der Teilmodule), `core/ballistics/*` (`text.js`).

## Entscheidungen & verworfene Ansätze
- Wertungsmodus-ID der Einträge wird nicht nachgeführt (anders als Waffe/Munition/Schießstand in `core/refs.js`): Zuordnung immer über `findProfileForState`; Zählen nur über `countSessionsWithProfile`. DryFire/Weiterbildung zählen nur bei gleicher ID (zeigen keine Wertung).
- Scheibenkarten (Nutzer 2026-12-23): eine Karte = eine fertige Kombination; gleicher Eintrag = gleicher Tag, Stand, Waffe, **Kaliber**, Distanz, Scheibe. **Munition zählt nicht.** Zweites Training am selben Tag: vorhandener Eintrag, Knopf „Stattdessen neuer Eintrag“.
- Die KI liest das gedruckte Kürzel, nicht den QR-Code (Chat-KIs lesen QR-Codes nicht verlässlich). Der KI-Auftrag nennt nur Kürzel und Scheibe, nie Waffe oder Stand.
- Neue Runde bei vollem Eintrag und „Stattdessen neuer Eintrag“ nur mit Karte; ohne Karte bleibt der Link-Ablauf wie bisher. Karten werden nicht geteilt (Stammdaten-Datei), weil persönlich.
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
- Scheibenkarten: Kürzel-Erkennung durch Claude/Gemini mit echten Fotos nicht geprüft; QR-Scan und Druck am echten Handy nicht geprüft. Nach jeder neuen Karte muss der KI-Auftrag neu kopiert werden.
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
- Nutzer testet Scheibenkarten am Stand (Druck, Kürzel am Foto, QR-Scan); danach Rückmeldungen einarbeiten.

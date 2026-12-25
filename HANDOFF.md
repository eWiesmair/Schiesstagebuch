# HANDOFF
- **Datum:** 2026-12-25 | **Branch/Tag:** `claude/nice-tesla-rtmqvx` (Basis main nach #246) | **Status:** `stabil`, Stand inkl. #247

## Aktueller Stand
- **Demo-Daten (#246, Nutzer 2026-12-25):** Einstellungen → Sicherung → Importieren → „Demo-Daten laden“; 50 erfundene Einträge samt Stammdaten, Datum ab heute zurück, Zusatzfunktionen werden eingeschaltet.
  - Nur in leerer App ohne Cloud (`demoBlockedReason`; Vorlage stört nicht), sonst Knopf grau mit Grund. Hinweis auf der Startseite und unter Importieren. Meta `demoData` (gerätebezogen) sperrt das Verbinden mit der Cloud (`adoptConfig`, Geräte-Link).
  - „Entfernen“ = `dbClearAll` + Neustart: alles weg, auch Eigenes, ohne Rückgängig.
- **Startseite (#245, Nutzer 2026-12-25):** Reihenfolge Erfassen (+ Ballistik) · Tagebuch · Analyse · Nachweis · Auswerten · Verwalten. Drei Blöcke mit gleich aufgebauten Zeilen (links Datum/Kurve/Balken, Mitte Text, rechts Zahl) und „Alle ›“.
  - Tagebuch: neueste Einträge (früher „Zuletzt“). Analyse: zuletzt geschossene Disziplinen ab 6 Einträgen (`recentTrends`), Tippen öffnet die Disziplin. Hat noch keine 6 Einträge mit Treffern: Hinweis „Einschätzung ab 6 gleichen Einträgen“ (#247), Tippen öffnet die Übersicht; ohne Training/Bewerb kein Block.
  - Nachweis · 12 Monate: Einträge, Schuss, Termine mit Balken je Kalendermonat, Ø im Monat, gesamt (`summarizeActivity`); Tippen öffnet den Nachweis.
  - Einstellungen → Startseite: Zeilen für Tagebuch und Analyse je Aus/1/3/5, Standard 3 (geteilte Einstellung `homeOptions`, in Sync und Backup).
  - Ballistik aus: Erfassen über die ganze Breite (`data-wide`).
- **Analyse je Disziplin (#243, Nutzer 2026-12-25, 1–5 je A):** Disziplin = Waffe + Kaliber + Distanz + Scheibe, beim Anzeigen aus dem Eintrag gebildet; keine neuen Datenfelder.
  - Übersicht: Einträge, Schüsse, Disziplinen (zuletzt geschossene zuerst) mit Treffpunkt, Ø, besser/gleich/schwächer; Schüsse je Waffe.
  - Detailseite (`stats:detail`): Einschätzung in Worten, Trefferlage (letzte/davor/alle, Training/Bewerb), Verlauf, Ø je Serie, Munition im Vergleich, Visierkorrektur bei Langwaffen.
  - Fallscheiben: Trefferquote; IPSC: Hit Factor je Waffe + Kaliber + Faktor ohne Distanz.
- **Einheitlicher Stil „gewählt / nicht gewählt“ (Nutzer 2026-12-25, E1–E3 je A):** `.chip`/`.chip-on` und `.check-tile` in `styles.css`, gesetzt mit `setChipOn` (`ui/dom.js`, setzt auch `aria-pressed` bzw. `aria-selected`). Gilt für Distanz, Kaliber, Nachweis, Stammdaten-Auswahl, Ballistik, Absehen-Ansicht (vorher blau), Import-Bereiche, Trefferwert, Auswahl der Analyse, Häkchen-Kacheln.
- **Am Handy geprüft (Nutzer 2026-12-25, Android), in Ordnung:** „Wetter holen“, PNG teilen, Zurück-Taste, Datensatz-Seite, Vorschlagsliste, Feld-Anordnung, Abgleich-Dialog beim Backup, Scheibenkarten (Kürzel am Foto, Lage der Treffer, richtiger Eintrag, QR-Code).
- **„Verwendet in“ bei Wertungsmodi (#236)** und die Rückfrage beim Löschen zählen Einträge wie das Tagebuch zugeordnet (`countSessionsWithProfile` in `core/profiles.js`); vorher nur bei gleicher ID, also 0 nach Löschen + Neuanlegen eines Modus. Keine Änderung an gespeicherten Daten.
- **Scheibenkarten (#235)** – gedruckte Karte (Kürzel + QR-Code) steht für Stand + Waffe + Kaliber + Distanz + Scheibe (optional Munition).
  - Foto mit Karte: KI gibt das Kürzel als `karte=` im Treffer-Link weiter; die App setzt die Serie in den passenden Eintrag des Tages oder legt einen neuen an. Der offene, ungespeicherte Eintrag wird vorher gespeichert.
  - QR-Code (`#start?karte=…`): bereitet den Eintrag ohne Foto vor. `datum=` im Treffer-Link für Fotos von einem früheren Tag (auch ohne Karte).
  - Stammdaten → Scheibenkarten mit Vorschau und Druckbogen (A4-PNG, 10 Karten); neue Liste `targetCards`, Art `card` in Sync, Backup, Löschsperre.
  - Bedienung: Stammdaten → Scheibenkarten → „+ Neue Karte“ → „Druckbogen speichern (A4, PNG)“ → KI-Auftrag neu kopieren (Einstellungen → Funktionen → KI-Scheibenfoto).
- **Code-Analyse 2 abgeschlossen** (#204–#234, alle 6 Bereiche); Details in `docs/Code-Analyse-2.md`. Bereich 6 Grafiken: #230–#234 (`core/plotEdit.js`, `ui/export.js` Tabelle `IMAGES`, `ui/download.js`, `core/canvas/*`).
- **Bereich 5 Sensor/Import (#224–#228):**
  - Laser Academy und MantisX beim Bearbeiten getrennt (eigene Karte, `isLaserEntry`, `getSensorPrefix`); Verschieben nur innerhalb desselben Programms (`core/moveRun.js`).
  - `createCsvImport` (`ui/mantisImport.js`) mit Angaben je Programm; `core/sensorCsv.js`, `core/sensorImportPlan.js`; `filledRuns`, `rebuildSession`, `ui/masterRefresh.js`, `ui/laserSheet.js`.
- **Bereich 4 Ballistik (#220–#223):** `core/ballistics/text.js` (alle Texte), `calcState.js` (`compute`, `update`, `shotConditions`), `ui/comboStore.js`; Teilmodule binden ihre Knöpfe selbst.
- **Bereich 3 Einstellungen/Daten/Sync (#216–#219):** `ui/router.js` (`switchView`, `registerView`, `refreshView`), `core/settings.js` `SHARED_SETTINGS`, `ui/storeLoad.js`, `ui/masterShare.js`, `ui/dbView.js`; nur die offene Einstellungsseite wird gezeichnet.

## Relevante Dateien
- Demo-Daten: `scripts/demo.mjs` (`npm run demo`) → `public/vorlagen/demo.json`, `core/demo.js`, `ui/demo.js`; Tests `tests/demo.test.js`, `e2e/demo.spec.js`, `e2e-firebase/cloud.spec.js`.
- Startseite: `views/home.html`, `ui/home.js` (`renderBlock`, `addRow`), `ui/events.js`, `core/homeOptions.js`, `ui/homeOptions.js`; Tests `e2e/session.spec.js`, `e2e/stats.spec.js`, `e2e/ballistics.spec.js`.
- Analyse: `core/disciplines.js` (Gruppieren, Trend, Trefferlage, Serien, Munition, Texte), `core/trend.js`, `core/analysis.js` (Tagebuch-Filter, Waffen-Tabelle), `ui/statsView.js`, `ui/lineChart.js`, `views/stats.html`; Tests `tests/disciplines.test.js`, `e2e/stats.spec.js`.
- `docs/Offene-Themen.md` (#238): offene Themen mit Einzelheiten (am Gerät prüfen, mögliche nächste Themen, Kleinigkeiten, Umbauten prüfen).
- Scheibenkarten: `core/cards.js` (Kürzel, passender/neuer Eintrag, QR-Link), `ui/cardLink.js` (Ablauf, Karte wählen), `ui/master/cards.js`, `core/canvas/cardSheet.js`, `views/forms/card.html`, Regeln in `docs/Scheibenfoto-KI.md`.
- `docs/Code-Analyse-2.md`: Analyse je Bereich, Status ✅/⏳/❓/➖, Entscheidungstabellen, Stand der Umsetzung.
- Trefferbild/Grafiken: `core/plotEdit.js`, `core/shotPlot.js`, `core/shotLink.js`, `ui/shotPlot.js`, `ui/shotLink.js`, `ui/targetSvg.js`, `core/canvas.js`, `core/canvas/*`, `ui/export.js`, `ui/download.js`.
- Navigation: `ui/router.js`, `ui/navHistory.js`, `ui/backButton.js`, `ui/events.js` (Startseite, Escape).
- Einstellungen: `ui/settingsNav.js`, `ui/backup.js`, `ui/masterShare.js`, `ui/dbView.js`, `ui/cloudSync.js`, `ui/storage.js`, `core/settings.js`, `ui/storeLoad.js`.
- Editor/Tagebuch: `ui/editor.js` (Status, Tabs, `renderAllEditorUI`), `ui/editorEvents.js`, `ui/editorSetup.js`, `ui/editorChange.js`, `ui/editorSession.js`, `ui/sessionStore.js`, `ui/draft.js`, `ui/export.js` (inkl. Zoom).
- Sensor/Import: `core/sensor.js`, `core/sensorCsv.js`, `core/mantisImport.js`, `core/laserImport.js`, `core/sensorImportPlan.js`, `core/moveRun.js`, `ui/sensor.js`, `ui/mantisImport.js`, `ui/moveRun.js`, `ui/laserView.js`, `ui/laserSheet.js`, `ui/masterRefresh.js`.
- Ballistik: `ui/ballistics.js`, `ui/ballistics/*` (`calcState.js` = Grundlage der Teilmodule), `core/ballistics/*` (`text.js`).

## Entscheidungen & verworfene Ansätze
- Startseite ohne Einschätzung (Nutzer 2026-12-25): nur der Hinweis; einzelne Waffe mit „noch x Einträge“ (verwirrte), „Am weitesten: … 2 von 6“ und Ausblenden verworfen.
- Demo-Daten (Nutzer 2026-12-25): Knopf nur unter Importieren, nicht auf der Startseite; Importieren bleibt während der Demo erlaubt; Entfernen löscht alles („nur Demo-Daten löschen“ und Nachfrage verworfen). Ändert sich das Format der Einträge: `npm run demo` und Datei committen.
- Startseite (Nutzer 2026-12-25): Erfassen zuerst, Kennzahlen als Zeilen statt Spalten und unter der Analyse. Einstieg Tagebuch unter „Auswerten“, nie als Kachel oben. Titel der Einträge einzeilig (zweizeilig abgelehnt).
- Startseite, Analyse: neueste mit genug Daten statt „meiste Daten“; Kurve statt kleiner Scheibe; Analysen nicht selbst wählbar (bei Bedarf später in `homeOptions` ergänzen).
- Analyse (Nutzer 2026-12-25): kein Gesamt-% über Waffen oder Disziplinen; Munition sowie Training und Bewerb zählen zur selben Disziplin (Vergleichstabelle bzw. Umschalter); Vergleich letzte 5 gegen 5 davor (6–9 Einträge: je die Hälfte).
- Analyse, Trefferlage: mittlerer Abstand statt Streukreis (wächst mit der Schusszahl). „Gewandert“ und „mittig gesetzt“ erst ab 15 Treffern und über dem Zufallsbereich (2,5 Standardfehler inkl. Schwankung zwischen Einträgen). Keine Ursachen nennen (z. B. „verrissen“). Einträge mit anderen Scheibenmaßen bleiben in der Trefferlage außen vor.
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
- Neuer Auswahl-Knopf = Klasse `chip` + `setChipOn`, Kachel mit Häkchen = `check-tile`; keine eigenen Farben. Volles Gold nur für Aktionen. Ausgenommen: Status-Farben, Reiter „Treffer/Setup“, Eintragsart, Wind-Uhr, Tabellenzeilen.
- Wiederherstellungs-Link gestrichen (Nutzer 2026-12-25): Der Link aus „Weiteres Gerät verbinden“ reicht dafür.
- Gelten weiter: `editorChange.js` getrennt von `editorSession.js`; `importShotLink` eigener Ablauf; neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit; `dist/` nicht committen.
- Neue Stammdaten-Liste, alle Stellen (Vorlage: `targetCards`, #235): `store.js`, `journal.js`, `masterLists.js`, `cloudSync.js` (Art + Beschriftung), `backup.js`, `backupPlan.js`, `importPlan.js` (Feldnamen), `cloudPlan.js` (`buildRefs`), `masterRemoval.js`, `ui/master.js`, `ui/master/common.js` (`DEPENDENTS`), `views/master.html`, `item.html`, `backup.html`; Doku laut `CLAUDE.md`; Tests `journal`, `masterRemoval`, `dataConsistency`, `e2e/record.spec.js` (Reihenfolge der Abschnitte).

## Offene Punkte & bekannte Bugs
- Scheibenkarten: Druckgröße (85 × 55 mm) nicht bestätigt. Nach jeder neuen oder geänderten Karte muss der KI-Auftrag neu kopiert werden.
- Scheibenkarten, bekanntes Verhalten: Vor dem Wechsel wird auch ein geänderter Eintrag ohne Treffer gespeichert. `datum=` ohne Karte sucht nicht im Tagebuch, sondern legt einen neuen Eintrag an, wenn der offene nicht von diesem Tag ist. Ältere App-Versionen kennen die Karten nicht (alle Geräte aktualisieren).
- Rest-Import-Kreise (`madge` 3): Erfassen (`editor.js` … `editorChange.js`), Eintrag (`editorSession.js` ↔ `entryView.js`), Cloud (`cloud.js` ↔ `cloudSync.js`).
- „Scheibe wechseln“ (Wertungsmodus mit kleinerem Höchstwert) ohne eigenen E2E-Test (gleicher Baustein `confirmHitLoss`).
- ESLint erkennt fehlende Exporte nicht (nur der Build); nach Export-Änderungen immer `npm run build`.
- UI-Module ohne Unit-Tests; nur über E2E abgesichert. Diagramm der Analyse behält beim Drehen seine Breite bis zum nächsten Zeichnen.
- Kombination: Auswahlfeld Waffe bei 360 px halb breit, lange Namen gekürzt. Lange Platzhalter können abgeschnitten werden.
- Noch nicht am echten Gerät geprüft: Cloud-Abgleich (nur gegen Emulator getestet; verschoben, bis der Nutzer ein zweites Gerät einsetzt), Ballistik-Abgleich mit echten Treffern.
- Cloud: ältere App-Versionen „neuester gewinnt“; kein Rückgängig für übernommene Cloud-Stände; Kombinationen im Cloud-Dialog ganz ersetzt.
- Ballistik: Abgleich nur Höhe; Seite/Wind, Turm-Faktor, Chrono fehlen (Phase 4). Maße VPA-2, VEP-CDR, Constantine genähert.
- Claude-Cloud-Umgebung: volle E2E mit `npx playwright test --workers=4 --trace off` rund 3 Minuten; `dist/` währenddessen nicht neu bauen. Firebase-Emulatoren laufen dort (einzelne Tests mit `-g`), voller Lauf in der CI. `ewiesmair.github.io` ist gesperrt: Veröffentlichung über den CI-Lauf auf `main` prüfen. `e2e-perf` lief dort am 2026-12-25 durch.
- MantisX `rw`/`mr`/„Angle“ ungeprüft.
- Unverändert offen: Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer probiert die Demo-Daten im Inkognito-Fenster aus; Rückmeldung abwarten.
- Nutzer trägt fehlende Treffer nach; die Einschätzung erscheint ab 6 gleichen Einträgen von selbst. Rückmeldung zu Startseite und Analyse abwarten.
- Vorschlag an den Nutzer, offen: „Auswerten“ kürzen, weil Tagebuch, Analyse und Nachweis jetzt auch über „Alle ›“ erreichbar sind (Frist-Abzeichen und ausgeblendete Blöcke beachten).
- Nur Idee, nicht beauftragt: Ballistik-Angaben bei Long Range in der Analyse (`docs/Offene-Themen.md`).
- Nutzer prüft am Stand den Ballistik-Abgleich mit echten Treffern (Treffer bestätigen → Abgleichen). Rückmeldung abwarten; danach Ballistik Phase 4 möglich (`docs/Offene-Themen.md`, vorher Konzept-Karte).
- Cloud-Abgleich mit zwei Geräten, sobald ein zweites Gerät im Einsatz ist: Verbindung, Änderung Handy → PC, derselbe Datensatz auf beiden Geräten geändert.
- Scheibenkarten, falls doch Fehler auftauchen: Kürzel falsch gelesen → `describeCardsForPhoto` (`core/shotLink.js`), `core/canvas/cardSheet.js`, `codeKey` (`core/cards.js`); falscher Eintrag → `matchesCard`/`findSessionForCard` (`core/cards.js`), `openEntryForCard` (`ui/cardLink.js`).

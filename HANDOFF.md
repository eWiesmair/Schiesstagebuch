# HANDOFF
- **Datum:** 2026-12-23 | **Branch/Tag:** `claude/inspiring-davinci-yb3n9n` (PR #224 „Code-Analyse 2: Bereich 5 Sensor/Import“, Basis main nach #223) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR #224, nur Doku):** Bereich 5 Sensor/Import analysiert, Befunde M1–M8, Entscheide N1–N5 offen (`docs/Code-Analyse-2.md` Abschnitt 5).
- **#223 L2 (ohne sichtbare Änderung):**
  - `core/ballistics/text.js`: alle Formatierer und Texte des Rechners (Klicks/Haltewerte mit Richtung, Schilder am X, Ergebnis-Kästen, Messpunkt, Abgleich-Werte), 21 Unit-Tests.
  - `core/ballistics/dopeCard.js` `dopeTableRow(row, optic)`: eine Zeile für Bildschirm und Bild/Druck. `calcState.js` `shotConditions(combo, ranges, wind)` für alle Rechnungen. `core/optics.js` `mradToUnit`.
  - `ui/ballistics/view.js` 478 → 335 Zeilen (`resultBox` statt drei Kasten-Funktionen).
  - Verifiziert: Lint, Build, 854 Unit-Tests, volle E2E, 2.305 Rechner-Zustände mit gleichem HTML, 10 Bilder gleich.
- **Bereich 4 Ballistik damit abgeschlossen (#220–#223).**
- **#222 L3:** Teilmodule in `ui/ballistics/` binden ihre Knöpfe selbst; `ui/comboStore.js` (`comboRefs`, `saveCombo`); `opticUnit`, `unitMrad` in `core/optics.js`; `weatherText`.
- **#221 L1:** `compute`/`update` in `calcState.js`, Neuzeichnen über `refreshView('ballistics')`; `addLine` in `ui/dom.js`; `core/ballistics/text.js` (`holdTag`); `madge` 13 → 9.
- **#220:** Analyse B1–B6; Entscheide L1–L5 am 2026-12-23 alle A; B6 (Kern) ➖.
- **#219 R1 (ohne sichtbare Änderung, Bildvergleich von 8 Ansichten: 0 Pixel):**
  - `ui/router.js`: `switchView`, `registerView(name, { render, open, page })`, `refreshView(...names)`; Namen und Titel stehen fest im Router. Jede der 10 Ansichten meldet sich in ihrem `bind…Events` an (Startseite in `events.js`, Einstellungen in `bindSettingsNav`, jetzt in `main.js` `BIND_EVENTS`).
  - 13 Stellen „wenn offen, neu zeichnen“ → `refreshView` (`sessionStore`, `storage`, `masterShare`, `cloudSync`, `backup`).
  - Zoom (`openZoomModal`, `showZoomModal`, `closeZoomModal`) aus `ui/dialogs.js` nach `ui/export.js`; `dialogs.js` hängt nur an `store`/`dom`/`modal`.
  - `ui/draft.js` `onDirtyChange` (Status-Pille, angemeldet in `editorEvents.js`) statt Import von `editor.js`.
  - `madge` 64 → 13 Kreise; der Knäuel (53 Dateien) zerfällt in Gruppen je Bereich (10/4/3/3).
  - Verifiziert: Lint, Build, 832 Unit-Tests, volle E2E 251 + 1 übersprungen, `npm run test:firebase` lokal grün.
- **Code-Analyse 2, Bereich 3 damit abgeschlossen (#216–#219):**
  - #218 R4: `settingsNav.js` zeichnet nur die offene Einstellungsseite (`SETTINGS_PAGES[].render`, `HUB_RENDER`); `ui/masterShare.js` (Stammdaten-Datei, Vorlage) und `ui/dbView.js` (Gespeicherte Daten, Vergleich) abgeteilt; Zähler über `data-db-count`; E2E prüft Werte auf ihrer Seite (`expectDbCounts`).
  - #217 R3+R2: `core/settings.js` `SHARED_SETTINGS`, `ui/storeLoad.js` `loadStoreFromDb()`, Schalter-Tabelle `FEATURE_TOGGLES`.
  - #216 Analyse U1–U6; U6 (`core/db.js`) ➖.
- **Bereich 2 Einträge (#210–#215)** und **Bereich 1 Stammdaten (#204–#209)** erledigt (Details in `docs/Code-Analyse-2.md`).
- Früher: #201–#203 Datensatz-Seite; #181–#203 Code-Analyse 1; #192–#200 Dialoge/Abgleich; Ballistik Phase 0–3.

## Relevante Dateien
- `docs/Code-Analyse-2.md`: Analyse je Bereich, Status ✅/⏳/❓/➖, Entscheidungstabellen, Stand der Umsetzung.
- Navigation: `ui/router.js` (neu), `ui/navHistory.js`, `ui/backButton.js`, `ui/events.js` (Startseite, Escape).
- Einstellungen: `ui/settingsNav.js`, `ui/backup.js`, `ui/masterShare.js`, `ui/dbView.js`, `ui/cloudSync.js`, `ui/storage.js`, `core/settings.js`, `ui/storeLoad.js`.
- Editor/Tagebuch: `ui/editor.js` (Status, Tabs, `renderAllEditorUI`), `ui/editorEvents.js`, `ui/editorSetup.js`, `ui/editorChange.js`, `ui/editorSession.js`, `ui/sessionStore.js`, `ui/draft.js`, `ui/export.js` (inkl. Zoom).
- Ballistik: `ui/ballistics.js`, `ui/ballistics/*` (`calcState.js` = Grundlage der Teilmodule), `core/ballistics/*` (`text.js` neu).

## Entscheidungen & verworfene Ansätze
- Code-Analyse 2 (Nutzer 2026-12-20, „alles A“): Bereiche Stammdaten → Einträge → Einstellungen/Daten/Sync → Ballistik → Sensor/Import → Grafiken; nach jeder Analyse anhalten und entscheiden lassen; `docs/Code-Analyse-2.md` nach jeder Analyse und jedem PR aktualisieren. Umsetzung je PR, ohne Konzept-Karte wenn nichts sichtbar, selbst mergen bei grüner CI.
- Neue Ansicht = Name/Titel in `router.js` `VIEW_TITLES` + `registerView` im `bind…Events` des Moduls. „Wenn offen, neu zeichnen“ immer über `refreshView`, nie über Import der Ansicht.
- Ballistik-Texte gehören nach `core/ballistics/text.js` (mit Unit-Test), nicht ins UI. Teilmodule importieren nie `view.js`; neu zeichnen über `refreshView('ballistics')`.
- `shotConditions` statt geplantem `computeFor`: Abgleich-Vorschau rechnet mit zwei eigenen Grundlagen.
- Zoom liegt in `export.js` statt eigenem `zoom.js` (Empfehlung „z. B. zoom.js“): `openZoomModal` braucht die Export-Ziele, die übrige Vorschau lag schon dort.
- `cloudSync.js` → `dbView.js` nur über Anmeldung (`onCompareChange`), damit kein neuer Kreis entsteht.
- Einstellungsseiten zeichnen nur offen; E2E prüft Werte dort, wo sie sichtbar sind. Neue Stammdaten-Liste braucht `data-db-count` in `backup.html` (Test).
- Neue geteilte Einstellung = Zeile in `SHARED_SETTINGS` + Startwert in `store.js` (Test).
- Gelten weiter: `editorChange.js` getrennt von `editorSession.js`; Filter/Kennzahlen in `core/analysis.js`; `importShotLink` eigener Ablauf; neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Code-Analyse 2: Bereich 5 wartet auf die Entscheide N1–N5; Bereich 6 nicht analysiert. Rest-Kreise (`madge` 9): Erfassen, Eintrag/Export, Cloud.
- Laser-Academy-Einträge heißen beim Bearbeiten „MantisX“ (Titel, Häkchen, Hinweis, Rückfragen); der Kartenkopf zählt leere Durchgänge mit (Befund M7, Entscheid N4).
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
- Entscheide N1–N5 einholen (Empfehlung je A), dann umsetzen: N3 → N1 → N2 → N4, je eigener PR; N4 erst nach Freigabe eines Bilds (Konzept-Karte).
- Danach Bereich 6 (Grafiken) analysieren.

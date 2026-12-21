# HANDOFF
- **Datum:** 2026-12-21 | **Branch/Tag:** `claude/inspiring-davinci-yb3n9n` (PR #220 „Code-Analyse 2: Bereich 4 analysiert“, nur Doku, Basis main nach #219) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR #220, nur Doku):** `docs/Code-Analyse-2.md` Abschnitt „4. Ballistik“, Entscheide L1–L5 offen (❓):
  - B1 Kreis `view.js` ↔ `dope`/`truing`/`reticle`/`weatherDialog` (4 der 13 `madge`-Kreise) → `compute`/`update` nach `calcState.js`, `refreshView`, `addLine` nach `dom.js`.
  - B2 Ergebnis-Texte im UI ohne Tests, Richtungs-Formatierer ~15× (auch wortgleich in `core/ballistics/dopeCard.js`) → `core/ballistics/text.js`.
  - B3 Schusstafel 2× gebaut (`view.js` `renderTable`, `dopeCard.js` `buildDopeCard`), Rechnung mit Rechner-Wetter 3× → Zeilenfunktion im Kern, `computeFor`.
  - B4 `bindBallisticsEvents` bindet alle Dialoge, 5 tote Weiterleitungen, Rückrufe statt Router → Teilmodule binden selbst.
  - B5 Kleinkram (Einheit 5×, `refs` 3×, Kombination ersetzen+speichern 4× …). B6 Kern ➖ lassen.
- **Vorher (#219):** Bereich 3 R1 umgesetzt (Router), siehe unten.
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
- Ballistik (nächster Bereich): `ui/ballistics.js`, `ui/ballistics/*`, `core/ballistics*.js`.

## Entscheidungen & verworfene Ansätze
- Code-Analyse 2 (Nutzer 2026-12-20, „alles A“): Bereiche Stammdaten → Einträge → Einstellungen/Daten/Sync → Ballistik → Sensor/Import → Grafiken; nach jeder Analyse anhalten und entscheiden lassen; `docs/Code-Analyse-2.md` nach jeder Analyse und jedem PR aktualisieren. Umsetzung je PR, ohne Konzept-Karte wenn nichts sichtbar, selbst mergen bei grüner CI.
- Neue Ansicht = Name/Titel in `router.js` `VIEW_TITLES` + `registerView` im `bind…Events` des Moduls. „Wenn offen, neu zeichnen“ immer über `refreshView`, nie über Import der Ansicht.
- Zoom liegt in `export.js` statt eigenem `zoom.js` (Empfehlung „z. B. zoom.js“): `openZoomModal` braucht die Export-Ziele, die übrige Vorschau lag schon dort.
- `cloudSync.js` → `dbView.js` nur über Anmeldung (`onCompareChange`), damit kein neuer Kreis entsteht.
- Einstellungsseiten zeichnen nur offen; E2E prüft Werte dort, wo sie sichtbar sind. Neue Stammdaten-Liste braucht `data-db-count` in `backup.html` (Test).
- Neue geteilte Einstellung = Zeile in `SHARED_SETTINGS` + Startwert in `store.js` (Test).
- Gelten weiter: `editorChange.js` getrennt von `editorSession.js`; Filter/Kennzahlen in `core/analysis.js`; `importShotLink` eigener Ablauf; neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Code-Analyse 2: Bereich 4 analysiert, wartet auf Entscheide L1–L5; Bereiche 5–6 nicht analysiert. Rest-Kreise (`madge` 13) je Bereich: Erfassen (10 Dateien), Ballistik (4), Eintrag/Export (3), Cloud (3).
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
- Nutzer entscheidet L1–L5 (Bereich 4). Empfehlung je A: L1 Kreis lösen · L2 `core/ballistics/text.js` + eine Tafel-Zeilenfunktion + `computeFor` · L3 Teilmodule binden selbst + Kleinkram · L4 Kern lassen · L5 Reihenfolge L1 → L3 → L2, je PR, Bildvergleich, selbst mergen.
- Danach Bereich 4 umsetzen; `docs/Code-Analyse-2.md` nach jedem PR aktualisieren.

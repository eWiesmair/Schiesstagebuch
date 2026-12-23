# HANDOFF
- **Datum:** 2026-12-23 | **Branch/Tag:** `claude/inspiring-davinci-yb3n9n` (PR #221 „Ballistik L1: Import-Kreis gelöst“, Basis main nach #220) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR #221, Bereich 4 L1, ohne sichtbare Änderung):**
  - `compute`/`update` aus `ui/ballistics/view.js` nach `calcState.js`; Neuzeichnen über `refreshView('ballistics')`. Kein Teilmodul importiert mehr `view.js`.
  - `addLine(parent, text, cls)` in `ui/dom.js` (auch in `weatherDialog`, `master/combos`, `itemPage`, `entryView`, `proof` genutzt).
  - `core/ballistics/text.js` neu (`holdTag`), Unit-Test `tests/ballisticsText.test.js`.
  - `madge` 13 → 9 Kreise. Verifiziert: Lint, Build, 833 Unit-Tests, volle E2E, 2.305 Rechner-Zustände mit gleichem HTML, 10 Bilder gleich.
- **#220:** Analyse Bereich 4 (B1–B6); Entscheide L1–L5 am 2026-12-23 alle A.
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
- Zoom liegt in `export.js` statt eigenem `zoom.js` (Empfehlung „z. B. zoom.js“): `openZoomModal` braucht die Export-Ziele, die übrige Vorschau lag schon dort.
- `cloudSync.js` → `dbView.js` nur über Anmeldung (`onCompareChange`), damit kein neuer Kreis entsteht.
- Einstellungsseiten zeichnen nur offen; E2E prüft Werte dort, wo sie sichtbar sind. Neue Stammdaten-Liste braucht `data-db-count` in `backup.html` (Test).
- Neue geteilte Einstellung = Zeile in `SHARED_SETTINGS` + Startwert in `store.js` (Test).
- Gelten weiter: `editorChange.js` getrennt von `editorSession.js`; Filter/Kennzahlen in `core/analysis.js`; `importShotLink` eigener Ablauf; neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Code-Analyse 2: Bereich 4 L3 und L2 offen; Bereiche 5–6 nicht analysiert. Rest-Kreise (`madge` 9): Erfassen, Eintrag/Export, Cloud.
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
- L3 (B4 + B5): Teilmodule in `ui/ballistics/` binden ihre Knöpfe selbst, tote Weiterleitungen und Rückrufe weg, `opticUnit`/`unitMrad` nach `core/optics.js`, `refs` und `saveCombo` an einer Stelle.
- Danach L2 (B2 + B3): Texte nach `core/ballistics/text.js`, eine Tafel-Zeilenfunktion, `computeFor`; mit Unit-Tests.
- Danach Bereich 5 (Sensor/Import) analysieren und für die Entscheide anhalten.

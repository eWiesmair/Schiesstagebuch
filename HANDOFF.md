# HANDOFF
- **Datum:** 2026-12-21 | **Branch/Tag:** `claude/inspiring-davinci-yb3n9n` (PR #218 „Code-Analyse 2 Bereich 3: R4“, Basis main nach #217) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR #218, ohne sichtbare Änderung, Bildvergleich aller Einstellungsseiten 0 Pixel):**
  - `ui/settingsNav.js`: `SETTINGS_PAGES` mit `render` je Seite; `renderBackupView` zeichnet nur die offene Seite, die Übersicht nur ihre Kurzinfos (`HUB_RENDER`); Unterseiten-Knöpfe `bindSettingsNav`.
  - `ui/backup.js` 346 → 187 Zeilen (JSON-Backup, `renderBackupStatus`, Bereinigung); neu `ui/masterShare.js` (Stammdaten-Datei, Vorlage, `refreshAfterMasterImport`).
  - Neu `ui/dbView.js` (Gespeicherte Daten, Vergleich lokal ↔ Cloud); `cloudSync.js` 698 → 625, liefert `getCompareState`, meldet über `onCompareChange` (importiert `dbView.js` nicht).
  - Zähler über `MASTER_LIST_KEYS` + `data-db-count` in `backup.html`; `tests/masterLists.test.js` prüft je Liste einen Zähler.
  - E2E: Zähler werden auf ihrer Seite geprüft (`expectDbCounts` in `e2e/helpers.js`, 5 Testdateien); `e2e-firebase/cloud.spec.js` prüft Papierkorb-Kurzinfo und MantisX-Vorschau auf ihrer Seite. Erwartete Werte unverändert.
  - Verifiziert: Lint, Build, 832 Unit-Tests, volle E2E 251 + 1 übersprungen, `npm run test:firebase` lokal grün (14 + 15). `madge` 54 → 64 Kreise (Knäuel 50 → 53 Dateien: `settingsNav`, `masterShare`, `dbView`) → R1.
- **Bereich 3 R3 + R2 (#217):** `core/settings.js` `SHARED_SETTINGS` (Sync/Backup leiten ab), `ui/storeLoad.js` `loadStoreFromDb()` (Start + nach Cloud-Abgleich), Schalter-Tabelle `FEATURE_TOGGLES` in `ui/storage.js`.
- **Code-Analyse 2, Bereich 3:** Analyse #216; Entscheide R1–R6 alle A (Nutzer 2026-12-21). U2/U3 ✅ (#217), U4/U5 ✅ (#218); offen U1 (R1); U6 ➖.
- **Bereich 2 Einträge erledigt (#210–#215):** `ui/sessionStore.js` + `ui/editorSession.js` + `ui/editorSetup.js` (T7); `core/analysis.js` (T6); `ui/editorChange.js` `openInEditor`/`confirmDiscard`/`confirmHitLoss`/`commitEditorChange` (T2/T3/T9); `ui/roundsGrid.js` (T1); `getKeypadTokens`/`tokenForKey` u. a. (T8/T4/T5); T10 ➖.
- **Bereich 1 Stammdaten erledigt (#204–#209):** `registerMasterKind`, `saveMasterRecord`, `DEPENDENTS`/`rerenderMaster`; Formulare in `src/views/forms/*.html`; `core/weapons.js`, `core/profiles.js`, `core/contact.js`.
- Früher: #201–#203 Datensatz-Seite; #181–#203 Code-Analyse 1; #192–#200 Dialoge/Abgleich; Ballistik Phase 0–3.

## Relevante Dateien
- `docs/Code-Analyse-2.md`: Analyse je Bereich, Status ✅/⏳/❓/➖, Entscheidungstabellen, Stand der Umsetzung.
- Einstellungen/Daten: `ui/settingsNav.js` (Seiten, Zeichnen), `ui/backup.js`, `ui/masterShare.js`, `ui/dbView.js`, `ui/cloudSync.js` (Abgleich), `core/settings.js`, `ui/storeLoad.js`, `ui/storage.js` (Schalter), `core/journal.js`, `core/backup.js`, `core/cloudSync.js`.
- Router/Kreise: `ui/editor.js` (`switchView`), `ui/dialogs.js` (Zoom aus `ui/export.js`), `ui/draft.js` (Status-Pille); direkte `renderBackupView`-Aufrufe in `storage.js`, `sessionStore.js`, `cloudSync.js`, `backup.js`, `masterShare.js`.
- Editor/Tagebuch: `ui/editorSetup.js`, `ui/discipline.js`, `ui/hits.js`, `ui/roundsGrid.js`, `ui/editorChange.js`, `ui/sessionStore.js`, `ui/editorSession.js`, `ui/logbook.js`, `ui/statsView.js`, `core/analysis.js`.

## Entscheidungen & verworfene Ansätze
- Code-Analyse 2 (Nutzer 2026-12-20, „alles A“): Bereiche Stammdaten → Einträge → Einstellungen/Daten/Sync → Ballistik → Sensor/Import → Grafiken; nach jeder Analyse anhalten und entscheiden lassen; `docs/Code-Analyse-2.md` nach jeder Analyse und jedem PR aktualisieren. Umsetzung je PR, ohne Konzept-Karte wenn nichts sichtbar, selbst mergen bei grüner CI.
- Bereich 3 R1–R6 je A: R1 `ui/router.js` mit `registerView` + Zoom nach `ui/zoom.js` + Status-Pille per Anmeldung (`onDirtyChange`), `madge` vorher/nachher; R2 Tabelle im Kern; R3 ein Ladebaustein; R4 nur offene Einstellungsseite zeichnen, Zähler aus `MASTER_LISTS`, `ui/masterShare.js` + `ui/dbView.js` abteilen; R5 `core/db.js` lassen; R6 Reihenfolge R3+R2 → R4 → R1.
- Beim Start räumt weiter `loadTrash()` den Papierkorb gegen das Tagebuch auf; `loadStoreFromDb` nutzt `sanitizeTrash` (wie vorher der Cloud-Abgleich), weil das Aufräumen die geladenen Einträge braucht.
- Neue geteilte Einstellung = eine Zeile in `SHARED_SETTINGS` + Startwert in `store.js` (Test prüft beides).
- Neue Stammdaten-Liste braucht zusätzlich einen Zähler `data-db-count` in `backup.html` (Test). Einstellungsseiten zeichnen nur offen; E2E prüft Werte dort, wo sie sichtbar sind, nicht versteckt.
- Gelten weiter: `editorChange.js` getrennt von `editorSession.js`; Filter/Kennzahlen in `core/analysis.js`; `importShotLink` eigener Ablauf; neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Code-Analyse 2: Bereich 3 R1 offen; Bereiche 4–6 nicht analysiert.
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
- R1 als eigener PR: `ui/router.js` mit `registerView` (Ansichten melden Zeichnen an, `switchView` und „wenn offen, neu zeichnen“ ohne Import der Ansichten), Zoom aus `ui/dialogs.js` → `ui/zoom.js`, Status-Pille in `ui/draft.js` per `onDirtyChange`; `madge` vorher 64 Kreise / Knäuel 53 Dateien, nachher messen.
- Danach Bereich 4 Ballistik analysieren und anhalten (Entscheide).

# HANDOFF
- **Datum:** 2026-12-21 | **Branch/Tag:** `claude/inspiring-davinci-yb3n9n` (PR #217 „Code-Analyse 2 Bereich 3: R3 + R2“, Basis main nach #216) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR #217, ohne sichtbare Änderung, gespeicherte Daten unverändert):**
  - `core/settings.js` `SHARED_SETTINGS` (Schlüssel, Typ, Standard, Bezeichnung, Prüfung) + `readSharedSetting`; `journal.js` `SYNC_SETTINGS` und `backup.js` `BACKUP_SETTING_DEFAULTS/LABELS`/`sanitizeBackupSettings` leiten daraus ab.
  - `ui/storeLoad.js` `loadStoreFromDb()` (Stammdaten, geteilte Einstellungen, MantisX-Löschliste, Papierkorb) für `main.js` `init` und `ui/cloudSync.js` `reloadFromDb`; `loadSettingsFromDb` entfällt.
  - `ui/storage.js`: Schalter MantisX/Laser/Ballistik als Tabelle `FEATURE_TOGGLES`, `setFeatureEnabled`, `renderFeatureToggles` (statt 3× `set…Enabled`).
  - Tests: `tests/settings.test.js`; `dataConsistency` prüft je Einstellung Typ, Standard, Bezeichnung, Startwert in `store.js`.
  - Verifiziert: Lint, Build, 831 Unit-Tests, volle E2E 251 + 1 übersprungen, `madge` core ohne Kreise.
- **Code-Analyse 2, Bereich 3:** Analyse #216; Entscheide R1–R6 alle A (Nutzer 2026-12-21). U2/U3 ✅ (#217); offen U4/U5 (R4), U1 (R1); U6 ➖.
- **Bereich 2 Einträge erledigt (#210–#215):** `ui/sessionStore.js` + `ui/editorSession.js` + `ui/editorSetup.js` (T7); `core/analysis.js` (T6); `ui/editorChange.js` `openInEditor`/`confirmDiscard`/`confirmHitLoss`/`commitEditorChange` (T2/T3/T9); `ui/roundsGrid.js` (T1); `getKeypadTokens`/`tokenForKey` u. a. (T8/T4/T5); T10 ➖.
- **Bereich 1 Stammdaten erledigt (#204–#209):** `registerMasterKind`, `saveMasterRecord`, `DEPENDENTS`/`rerenderMaster`; Formulare in `src/views/forms/*.html`; `core/weapons.js`, `core/profiles.js`, `core/contact.js`.
- Früher: #201–#203 Datensatz-Seite; #181–#203 Code-Analyse 1; #192–#200 Dialoge/Abgleich; Ballistik Phase 0–3.

## Relevante Dateien
- `docs/Code-Analyse-2.md`: Analyse je Bereich, Status ✅/⏳/❓/➖, Entscheidungstabellen, Stand der Umsetzung.
- Einstellungen/Daten: `core/settings.js` (neu), `ui/storeLoad.js` (neu), `ui/storage.js` (Schalter), `ui/backup.js` (`renderBackupView`, alle Unterseiten), `ui/settingsNav.js` (`SETTINGS_PAGES`), `ui/cloudSync.js` (Abgleich + Datenbank-Seite), `core/journal.js`, `core/backup.js`, `core/cloudSync.js`.
- Router/Kreise: `ui/editor.js` (`switchView`), `ui/dialogs.js` (Zoom aus `ui/export.js`), `ui/draft.js` (Status-Pille).
- Editor/Tagebuch: `ui/editorSetup.js`, `ui/discipline.js`, `ui/hits.js`, `ui/roundsGrid.js`, `ui/editorChange.js`, `ui/sessionStore.js`, `ui/editorSession.js`, `ui/logbook.js`, `ui/statsView.js`, `core/analysis.js`.

## Entscheidungen & verworfene Ansätze
- Code-Analyse 2 (Nutzer 2026-12-20, „alles A“): Bereiche Stammdaten → Einträge → Einstellungen/Daten/Sync → Ballistik → Sensor/Import → Grafiken; nach jeder Analyse anhalten und entscheiden lassen; `docs/Code-Analyse-2.md` nach jeder Analyse und jedem PR aktualisieren. Umsetzung je PR, ohne Konzept-Karte wenn nichts sichtbar, selbst mergen bei grüner CI.
- Bereich 3 R1–R6 je A: R1 `ui/router.js` mit `registerView` + Zoom nach `ui/zoom.js` + Status-Pille per Anmeldung (`onDirtyChange`), `madge` vorher/nachher; R2 Tabelle im Kern; R3 ein Ladebaustein; R4 nur offene Einstellungsseite zeichnen, Zähler aus `MASTER_LISTS`, `ui/masterShare.js` + `ui/dbView.js` abteilen; R5 `core/db.js` lassen; R6 Reihenfolge R3+R2 → R4 → R1.
- Beim Start räumt weiter `loadTrash()` den Papierkorb gegen das Tagebuch auf; `loadStoreFromDb` nutzt `sanitizeTrash` (wie vorher der Cloud-Abgleich), weil das Aufräumen die geladenen Einträge braucht.
- Neue geteilte Einstellung = eine Zeile in `SHARED_SETTINGS` + Startwert in `store.js` (Test prüft beides).
- Gelten weiter: `editorChange.js` getrennt von `editorSession.js`; Filter/Kennzahlen in `core/analysis.js`; `importShotLink` eigener Ablauf; neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Code-Analyse 2: Bereich 3 R4 und R1 offen; Bereiche 4–6 nicht analysiert.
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
- R4 als eigener PR: `SETTINGS_PAGES` (`ui/settingsNav.js`) bekommt je Seite eine Zeichenfunktion, `renderBackupView` zeichnet nur die offene Seite; Zähler aus `MASTER_LISTS`; `ui/backup.js` → `ui/masterShare.js` (Stammdaten-Datei, Vorlage); Datenbank-Seite aus `ui/cloudSync.js` → `ui/dbView.js`.
- Danach R1 (Router, Zoom, Status-Pille; `madge` vorher 54 Kreise), dann Bereich 4 Ballistik analysieren und anhalten.

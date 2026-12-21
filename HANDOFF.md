# HANDOFF
- **Datum:** 2026-12-21 | **Branch/Tag:** `claude/inspiring-davinci-yb3n9n` (PR #216 „Code-Analyse 2: Bereich 3 analysiert“, nur Doku, Basis main nach #215) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR #216, nur Doku):** `docs/Code-Analyse-2.md` Abschnitt „3. Einstellungen, Daten und Sync“, Entscheide R1–R6 offen (❓):
  - U1 Router/Import-Kreise: `madge` 54 Kreise (vorher 68), 50 UI-Dateien in einem Knäuel; Ursachen `switchView` in `ui/editor.js` (importiert alle Ansichten), `ui/dialogs.js` → `ui/export.js` (Zoom), `ui/draft.js` → `editor.js` (Status-Pille) → `ui/router.js` mit `registerView`, `ui/zoom.js`, `onDirtyChange`.
  - U2 Laden aus der DB 2× (`main.js` `init`, `ui/cloudSync.js` `reloadFromDb`) → `loadStoreFromDb()`.
  - U3 geteilte Einstellungen an 4 Stellen (`SYNC_SETTINGS`, `BACKUP_SETTING_DEFAULTS/LABELS`, `loadSettingsFromDb` + 3× `set…Enabled`, Schalter in `renderBackupView`) → Tabelle `SETTINGS` im Kern.
  - U4 `renderBackupView` zeichnet alle Unterseiten (7 Aufrufer), Zähler von Hand neben `MASTER_LISTS` → nur offene Seite. U5 `ui/backup.js` (3 Themen), Datenbank-Seite in `ui/cloudSync.js` → `masterShare.js`, `dbView.js`. U6 `core/db.js` ➖ lassen.
- **Code-Analyse 2, Bereich 2 Einträge abgeschlossen (#210–#215, alles ohne sichtbare Änderung):**
  - **#215 T7:** `ui/sessions.js` entfällt → `ui/sessionStore.js` (Tagebuch im Speicher: laden, verknüpfen, `upsert`/`remove`, `applyMasterDataChange`, `renderSessionViews`) + `ui/editorSession.js` (speichern, laden, Vorlage, neu, zurück, löschen). Setup aus `ui/editor.js` (302 → 120 Zeilen) → `ui/editorSetup.js`. `pickDiscipline` → `pickTemplateFields(source, { sensor })` in `core/model.js` (Test). Verifiziert: Lint, Build, 827 Unit-Tests, volle E2E 251 + 1 übersprungen.
  - **#214 T6:** `core/analysis.js` (Tests): `matchesEntryFilter` (Tagebuch + Analyse), `getEntryFilterOptions`, `summarizeAnalysis`, `aggregateByWeapon`, `scoreRatio`; `logbook.js`/`statsView.js` zeigen nur an. Bildvergleich 0 Pixel.
  - **#213 T2+T3+T9:** `ui/editorChange.js`: `openInEditor`, `confirmDiscard` (4 Rückfragen „ungespeichert“, Texte unverändert), `confirmHitLoss` (6 Rückfragen „Treffer gehen verloren“), `commitEditorChange` (statt 13× `markDirty(); renderAllEditorUI();`). Tastenfeld einmal je Zeichnen, IPSC-Karte bekommt Kennzahlen. Neuer E2E-Test `e2e/hitLoss.spec.js`.
  - **#212 T1:** `ui/roundsGrid.js` (`buildRoundRow`, `applyTileStyle`) für Editor und Eintrag-Ansicht; `getSlotColumns` (Test). Bildvergleich 0 Pixel.
  - **#211 T8+T4+T5:** `getKeypadTokens`/`tokenForKey` in `core/scoring.js`; `countHits`, `clearRows`, `normalizeRow`; `isIsoDate`; Weiterleitung `getSessionType` aus `scoring.js` weg; `fillDatalist`/`fillSelect` im Editor; `formatPlain`/`formatFixed`; `MAX_IPSC_PENALTY_COUNT`.
  - **#210:** Analyse T1–T10, Entscheide D1–D5 alle A; T10 (`core/record.js` teilen) ➖ bewusst gelassen.
- **Bereich 1 Stammdaten erledigt (#204–#209):** `registerMasterKind`, `saveMasterRecord`, `currentRecordId`, `DEPENDENTS`/`rerenderMaster`; Formulare in `src/views/forms/*.html` (`@include` rekursiv); `core/weapons.js`, `core/profiles.js`, `core/contact.js`; Enter speichert zentral.
- Früher: #201–#203 Datensatz-Seite; #181–#203 Code-Analyse 1; #192–#200 Dialoge/Abgleich; Ballistik Phase 0–3.

## Relevante Dateien
- `docs/Code-Analyse-2.md`: Analyse je Bereich, Status ✅/⏳/❓/➖, Entscheidungstabellen, Stand der Umsetzung.
- Editor: `ui/editor.js` (Router `switchView`, Status, Tabs, `renderAllEditorUI`), `ui/editorSetup.js` (Waffe, Stand, Distanz, Wertungsmodus), `ui/discipline.js` (Art, Ablauf, Ergebnis), `ui/hits.js` + `ui/roundsGrid.js` (Raster, Tastenfeld), `ui/editorEvents.js`, `ui/editorChange.js` (Bausteine).
- Tagebuch: `ui/sessionStore.js` (Daten), `ui/editorSession.js` (Abläufe), `ui/logbook.js`, `ui/entryView.js`, `ui/statsView.js`.
- Kern: `core/model.js` (`pickTemplateFields`, `getSlotColumns`, `clearRows`), `core/scoring.js` (`getKeypadTokens`, `tokenForKey`), `core/analysis.js`, `core/format.js` (`isIsoDate`).
- Stammdaten: `ui/itemPage.js`, `ui/master/common.js`, `ui/master.js`, `src/views/forms/*.html`.

## Entscheidungen & verworfene Ansätze
- Code-Analyse 2 (Nutzer 2026-12-20, „alles A“): Bereiche Stammdaten → Einträge → Einstellungen/Daten/Sync → Ballistik → Sensor/Import → Grafiken; nach jeder Analyse anhalten und entscheiden lassen; `docs/Code-Analyse-2.md` nach jeder Analyse und jedem PR aktualisieren. Umsetzung je PR, ohne Konzept-Karte wenn nichts sichtbar, selbst mergen bei grüner CI.
- Bereich 2 D1–D5 je A (Teilung wie T7; Rückfrage-Baustein mit Texten je Stelle; Analyse-Logik in den Kern; `core/record.js` lassen; Reihenfolge der PRs).
- `editorChange.js` bleibt ein eigenes kleines Modul neben `editorSession.js`, weil Setup/Ablauf (`discipline`, `editorSetup`) nur die Bausteine brauchen, nicht die Speicher-Abläufe.
- Filter und Kennzahlen liegen zusammen in `core/analysis.js`; die Empfehlung war `core/entry.js`, aber `entry.js` bleibt die Kurzfassung je Eintrag.
- `importShotLink` behält seinen eigenen Ablauf, weil er den offenen Eintrag oft fortsetzt und im Editor nicht nach oben springt; er nutzt `confirmDiscard`.
- Tastenfeld und Tastatur-Zuordnung liegen beide im Kern, damit sie nicht auseinanderlaufen.
- Gelten weiter: neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Escape = Zurück-Taste; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Code-Analyse 2: Bereich 3 analysiert, wartet auf Entscheide R1–R6; Bereiche 4–6 nicht analysiert.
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
- Nutzer entscheidet R1–R6 (Bereich 3). Empfehlung je A: R1 Router mit Anmeldung + Zoom lösen + Status per Anmeldung · R2 Tabelle `SETTINGS` · R3 `loadStoreFromDb()` · R4 nur offene Seite zeichnen + `backup.js`/`cloudSync.js` teilen · R5 `core/db.js` lassen · R6 Reihenfolge R3+R2 → R4 → R1, je PR, selbst mergen.
- Danach Bereich 3 umsetzen; `docs/Code-Analyse-2.md` nach jedem PR aktualisieren.

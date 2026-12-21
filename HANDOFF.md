# HANDOFF
- **Datum:** 2026-12-20 | **Branch/Tag:** `claude/inspiring-davinci-yb3n9n` (PR #214 „Bereich 2: T6 Analyse-Logik im Kern“, Basis main nach #213) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR #214, Bereich 2 T6, nichts Sichtbares):**
  - Neu `core/analysis.js` (Tests `tests/analysis.test.js`): `matchesEntryFilter` (Tagebuch + Analyse), `getEntryFilterOptions`, `entryYear`, `scoreRatio`, `summarizeAnalysis` (Einträge, Schuss, Bestleistung, Ø, X), `aggregateByWeapon` (Waffen-Tabelle).
  - `ui/logbook.js` und `ui/statsView.js` zeigen nur noch an. README-Struktur ergänzt (`analysis.js`, `editorChange.js`, `roundsGrid.js`). Verifiziert: Lint, Build, 825 Unit-Tests, volle E2E 251 + 1 übersprungen, Bildvergleich Analyse/Tagebuch 0 Pixel.
- **#213 (Bereich 2 T2 + T3 + T9):**
  - Neu `ui/editorChange.js`:
    - `openInEditor(state, { tab, toast })` für Laden/Vorlage/Neu/Erfassen (`sessions.js`).
    - `confirmDiscard(action, { title, message, … })` für alle 4 Rückfragen „ungespeichert“ (`sessions.js` 3×, `shotPlot.js` `importShotLink`); Texte unverändert.
    - `confirmHitLoss({ lost, title, message, okLabel, revert }, apply)` an allen 6 Stellen (`discipline.js` 4, `editor.js` `selectScoringProfileById` 2).
    - `commitEditorChange(toast)` statt 13× `markDirty(); renderAllEditorUI();`.
  - T9: Tastenfeld je `renderAllEditorUI` einmal statt 2×; `renderIpscScoreCard(stats)` bekommt die Kennzahlen aus `renderRoundsUI`.
  - Neuer E2E-Test `e2e/hitLoss.spec.js`: Ablauf verkleinern, Wertungsart wechseln, Ziele verringern (Abbrechen setzt zurück, OK übernimmt).
- **#212 (Bereich 2 T1):**
  - `ui/roundsGrid.js`: `buildRoundRow({ index, tokens, rowStats, target, mode, ringMax, cols, onSelect, current, selectedShot })` baut eine Zeile des Treffer-Rasters für Editor (`hits.js` `renderRoundsUI`, mit `onSelect`) und Eintrag-Ansicht (`entryView.js`, ohne). `applyTileStyle(el, style, borderWidth)` statt 5× Kachel-Farbe von Hand (`hits.js` 3×, `entryView.js`, `shotPlot.js`).
  - `getSlotColumns(rounds)` in `core/model.js` (Test). Bildvergleich Editor/Tastenfeld/Ansicht 0 Pixel.
- **#211 (Bereich 2 T8 + T4 + T5):**
  - T5: `getKeypadTokens(state, rowKind)` und `tokenForKey(key, state, rowKind)` in `core/scoring.js` (Unit-Tests). `ui/hits.js` nutzt beide (`keyToken(key)`); `keydown` in `editorEvents.js` übersetzt nur noch (3 statt 19 Zeilen). Verhalten gleich: `handleHitInput` nimmt nur angebotene Tasten an.
  - T4: `countHits` statt 4× `reduce` von Hand (`discipline`, `entryView`, `canvas/plot`); `clearRows(rows)` in `core/model.js` (3 Stellen, Test); `normalizeRow` gemeinsam für `normalizeRounds`/`normalizeRows`.
  - T8: `isIsoDate` in `core/format.js` (Test) statt eigener Regex in `model.js`, `record.js`, `format.js`; Weiterleitung `getSessionType`/`getSessionTypeLabel` aus `scoring.js` entfernt (8 Importe direkt auf `sessionType.js`); `renderDatalists` → `fillDatalist` (Doppelte jetzt ohne Groß-/Kleinschreibung), `renderProfileSelect` → `fillSelect`; Komma per `formatPlain`/`formatFixed` (`discipline`, `shotPlot`, `canvas/plot`, `ammo`); `MAX_IPSC_PENALTY_COUNT` statt `99`.
- **#210:** `docs/Code-Analyse-2.md` Abschnitt „2. Einträge“ (T1–T10). Entscheide D1–D5 (Nutzer 2026-12-20): alle A.
- **Bereich 1 Stammdaten erledigt (#205–#209):**
  - #209 S5: 10 Formulare in `src/views/forms/<art>.html`, eingebunden in `#itemFormHost` (`views/item.html`); `@include` rekursiv (`scripts/build.mjs`, Test `build.test.js`).
  - #208 S2+S6: `registerMasterKind`, `saveMasterRecord`, `currentRecordId()`, `DEPENDENTS`/`rerenderMaster`/`renderMasterLists` (`ui/master/common.js`); `store.…EditId` entfernt.
  - #207 S3: Enter speichert zentral, `renderChoiceButtons`, `isValidEmail`/`isValidHomepage`, `fillDatalist`/`fillSelect`, `formatPlain`, `reticlePreviewSvg`, `unitShort`.
  - #206 S4: `core/weapons.js` + `core/profiles.js` + `core/contact.js`; `cleanIsoDate`. #205 S1: Kleinkram, Liste klappt zentral auf.
- Früher: #201–#203 Datensatz-Seite; #181–#204 Code-Analyse 1 + Start Code-Analyse 2; #192–#200 Dialoge/Abgleich; Ballistik Phase 0–3.

## Relevante Dateien
- `docs/Code-Analyse-2.md`: Analyse je Bereich, Status ✅/⏳/❓/➖, Entscheidungstabellen, Stand der Umsetzung.
- `src/js/core/scoring.js`: Wertungsregeln, jetzt auch Tastenfeld/Tastatur (`getKeypadTokens`, `tokenForKey`).
- `src/js/core/model.js`: Raster/Eintrag (`clearRows`, `normalizeRow`, `countHits`); `core/format.js`: `isIsoDate`, `cleanIsoDate`, `formatPlain`/`formatFixed`.
- `src/js/core/analysis.js`: Tagebuch-Filter und Kennzahlen der Analyse.
- `src/js/ui/editorChange.js`: `openInEditor`, `confirmDiscard`, `confirmHitLoss`, `commitEditorChange`.
- `src/js/ui/roundsGrid.js`: Zeile des Treffer-Rasters, `applyTileStyle`.
- `src/js/ui/hits.js`, `ui/editorEvents.js`, `ui/discipline.js`, `ui/editor.js`, `ui/entryView.js`: Editor/Treffer.
- `src/js/ui/itemPage.js`, `ui/master/common.js`, `ui/master.js`: Datensatz-Seite und Stammdaten-Infrastruktur.

## Entscheidungen & verworfene Ansätze
- Code-Analyse 2 (Nutzer 2026-12-20, „alles A“): Bereiche Stammdaten → Einträge → Einstellungen/Daten/Sync → Ballistik → Sensor/Import → Grafiken; nach jedem Bereich anhalten und entscheiden lassen; `docs/Code-Analyse-2.md` nach jeder Analyse und jedem PR aktualisieren.
- Bereich 2 D1–D5 je A: D1 `sessions.js` → `sessionStore.js` + `editorSession.js`, Setup → `editorSetup.js`; D2 gemeinsamer Baustein, Texte bleiben; D3 Analyse-Logik (Filter, Kennzahlen, Waffen-Tabelle) in den Kern; D4 `core/record.js` lassen (ein Thema, getestet); D5 Reihenfolge T8+T4+T5 → T1 → T2+T3+T9 → T6 → T7, je PR, ohne Konzept-Karte, selbst mergen bei grüner CI.
- Tastenfeld-Tasten und Tastatur-Zuordnung liegen beide im Kern, damit sie nicht auseinanderlaufen; das UI übergibt nur die Art der aktiven Zeile.
- `DEPENDENTS` liegt in `common.js`; Editor meldet sich per `registerRenderer` an (kein Import von `editor.js` in `common.js`).
- Gelten weiter: neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Escape = Zurück-Taste; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Code-Analyse 2 Bereich 2 offen: T7 (Teilung). Bereiche 3–6 nicht analysiert; 68 Import-Kreise in `ui/` (Router `ui/editor.js`) → Bereich 3.
- ESLint erkennt fehlende Exporte nicht (nur der Build); nach Export-Änderungen immer `npm run build`.
- UI-Module ohne Unit-Tests; `registerMasterKind`/`saveMasterRecord` nur über E2E abgesichert.
- Kombination: Auswahlfeld Waffe bei 360 px halb breit, lange Namen gekürzt. Lange Platzhalter können abgeschnitten werden.
- Am echten Handy nicht geprüft: Detailseite/Zurück-Taste, Vorschlagsliste, Feld-Anordnung, Abgleich-Dialoge, PNG-Teilen, „Wetter holen“. Cloud nur gegen Emulator getestet.
- Cloud: ältere App-Versionen „neuester gewinnt“; kein Rückgängig für übernommene Cloud-Stände; Kombinationen im Cloud-Dialog ganz ersetzt.
- Ballistik: Abgleich nur Höhe; Seite/Wind, Turm-Faktor, Chrono fehlen (Phase 4). Maße VPA-2, VEP-CDR, Constantine genähert.
- `e2e-perf` scheitert in der Claude-Cloud-Umgebung (CI grün). MantisX `rw`/`mr`/„Angle“ ungeprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2 (inkl. Chip-Stile in 8 Dateien), Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Bereich 2 T7 (letzter PR des Bereichs): `ui/sessions.js` → `ui/sessionStore.js` (Daten, `applyMasterDataChange`, Neuzeichnen) + `ui/editorSession.js` (Abläufe; `ui/editorChange.js` passt dazu); Setup aus `ui/editor.js` → `ui/editorSetup.js`; `pickDiscipline` → `pickTemplateFields(state, { sensor })` in `core/model.js` mit Test. Danach Bereich 3 analysieren und anhalten.

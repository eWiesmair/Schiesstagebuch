# HANDOFF
- **Datum:** 2026-12-20 | **Branch/Tag:** `claude/inspiring-davinci-yb3n9n` (PR #210 „Code-Analyse 2: Bereich 2 Einträge“, nur Doku, Basis main nach #209) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR #210, nur Doku):** `docs/Code-Analyse-2.md` Abschnitt „2. Einträge“ – Befunde T1–T10, Entscheide D1–D5 offen (❓):
  - T1 Treffer-Raster doppelt (`hits.js` ↔ `entryView.js`, Kachel-Stil 5×) → `ui/roundsGrid.js`.
  - T2 Eintrag in den Editor laden 5× + 4 Rückfragen „ungespeichert“ → `openInEditor`, `confirmDiscard`.
  - T3 Rückfrage „Treffer gehen verloren“ 6× → `confirmHitLoss`, `commitEditorChange`.
  - T4 `countHits` 4× von Hand, Treffer leeren 3× → `clearRows`. T5 Tastatur → Treffer in `editorEvents.js` → `tokenForKey` im Kern.
  - T6 Filter Tagebuch/Analyse doppelt, Kennzahlen/Waffen-Tabelle im UI → Kern + Tests. T7 `sessions.js`/`editor.js` teilen (`sessionStore`, `editorSession`, `editorSetup`), `pickDiscipline` → Kern.
  - T8 Kleinkram (ISO-Datum-Regex 7× neben `cleanIsoDate`, Weiterleitung in `scoring.js`, `fillDatalist`/`fillSelect`, Komma, `99`). T9 doppeltes Zeichnen im Editor. T10 `core/record.js` ➖ lassen.
  - Querschnitt: Chip-Stile in 8 Dateien (→ „Stil-Standard Teil 2“, sichtbar).
- **#209 (S5, Bereich 1 abgeschlossen):**
  - 10 Formulare in `src/views/forms/<art>.html` (weapon, ammo, optic, combo, range, target, profile, shooter, club, authority), eingebunden in `#itemFormHost` (`views/item.html`); `master.html` 793 → 183, `proof.html` 92 → 45 Zeilen. IDs unverändert.
  - `scripts/build.mjs`: `@include` rekursiv (`resolveIncludes`, max. 5 Ebenen). Test `tests/build.test.js`: jedes Formular genau einmal eingebunden.
  - `itemPage.js`: kein Umhängen/Ausblenden mehr; `setCurrent(kind, id)` schließt ein noch offenes Formular.
  - Verifiziert: Lint, Build, 814 Unit-Tests, volle E2E 249 + 1 übersprungen, Bildvergleich 8 Formulare 0 Pixel.
- **#208 (S2 + S6):**
  - `registerMasterKind({ storeKey, name, render, removeNote, canRemove, … })` (`ui/master/common.js`): `find`/`remove` aus `storeKey`, ruft `registerRecordKind`; die 9 `confirmRemoveX` entfallen. Schütze bleibt `registerRecordKind` (kein Löschen).
  - `saveMasterRecord({ storeKey, rec, label, errorId, sanitizeList, uniqueName, createdText, updatedText, duplicateText, beforeStore, relink, persistList })`: einheitlicher Speichern-Ablauf; Hinweistexte unverändert.
  - `currentRecordId()` (`ui/itemPage.js`, ID der Detailseite) statt 8× `store.…EditId` (aus `store.js` entfernt) und `editId` in `proof.js`.
  - Neuzeichnen: `DEPENDENTS` + `rerenderMaster(storeKey)` + `renderMasterLists(keys?)` in `common.js`; Editor über `registerRenderer('editor', renderAllEditorUI)` in `ui/master.js`. Listen rufen `renderComboList` nicht mehr; `renderMasterView` zeichnet jede Liste einmal.
  - `renderBallisticsUI` von `master/optics.js` nach `ui/master.js` (Importe `backup.js`, `storage.js`); `renderWeaponBarrels` exportiert, `closeOpticForm` exportiert.
  - Löschen zeichnet jetzt dieselben Abhängigen wie Speichern (z. B. Kombinationen nach Löschen einer Optik).
- **#207 (S3):** Enter speichert zentral (`def.save`, `onFormEnter` in `itemPage.js`; Kaliber-Feld der Waffe fügt hinzu); `renderChoiceButtons`; `isValidEmail`/`isValidHomepage` (`core/contact.js`); `fillDatalist`/`fillSelect`; `formatPlain`; `reticlePreviewSvg`; `unitShort`; `sortByName` für Optiken/Kombinationen.
- **#206 (S4):** `core/masterdata.js` → `core/weapons.js` + `core/profiles.js`; `core/contact.js`; `toNumberOrNull`/`MS_PER_FPS`/`createId` aus `util.js`; `cleanIsoDate` (`core/format.js`).
- **#205 (S1):** Formular-Titel, `scrollIntoView`, unnötige `export` entfernt; E1 A: `registerRecordKind({ section })` klappt die Liste zentral auf.
- **#204:** `docs/Code-Analyse-2.md` angelegt (Wartbarkeit je Bereich). Bereich 1 Stammdaten: Befunde S1–S6, Entscheide E1–E4 je A.
- **#201–#203:** eigene Datensatz-Seite (`views/item.html`, `ui/itemPage.js`) für 8 Stammdaten-Listen, Schütze und Behördenkontakte; Code-Analyse 1 erledigt.
- Früher: #199/#200 Vorschlagsliste, Feld-Anordnung; #192–#197 Abgleich-Dialoge, Dialoge; #181–#191 Code-Analyse 1; Ballistik Phase 0–3.

## Relevante Dateien
- `docs/Code-Analyse-2.md`: Analyse je Bereich, Status ✅/⏳/❓/➖, Entscheidungstabelle, „Stand der Umsetzung“.
- `src/js/ui/itemPage.js`: `registerRecordKind(def)`, `currentRecordId`, `setCurrent`, `recordSaved`/`recordRemoved`, Enter speichert.
- `src/js/ui/master/common.js`: `registerMasterKind`, `saveMasterRecord`, `rerenderMaster`/`DEPENDENTS`/`renderMasterLists`, privat `confirmRemoveMaster`; `createMasterRow`, `contactLinks`, `renderChoiceButtons`.
- `src/js/ui/master.js`: `renderMasterView`, `renderBallisticsUI`, `gotoMaster`, `bindMasterEvents` (meldet Editor an).
- `src/js/ui/master/*.js`, `src/js/ui/proof.js`: je Art Liste, Formular lesen/prüfen, `…Facts()`.
- `src/views/forms/*.html` (Formulare), `src/views/item.html` (Datensatz-Seite), `src/views/master.html` (nur Listen), `scripts/build.mjs` (`@include` rekursiv).

## Entscheidungen & verworfene Ansätze
- Code-Analyse 2 (Nutzer 2026-12-20, „alles A“): Bereiche Stammdaten → Einträge → Einstellungen/Daten/Sync → Ballistik → Sensor/Import → Grafiken; nach jedem Bereich anhalten und entscheiden lassen; `docs/Code-Analyse-2.md` nach jedem Abschluss aktualisieren. Stammdaten E1–E4 je A: Liste aufklappen zentral; Formulare in eigene HTML-Dateien; keine Konzept-Karte; Reihenfolge S1 → S4 → S3 → S2 + S6 → S5, je PR, selbst mergen bei grüner CI.
- `DEPENDENTS` liegt in `common.js` (nicht `ui/master.js`), weil Speichern/Löschen dort stehen; Editor meldet sich per `registerRenderer` an (vermeidet Import von `editor.js` in `common.js`).
- Gemeinsam ist nur der Ablauf; Lesen/Füllen/Prüfen der Felder bleibt je Formular (Waffen/Optiken passen nicht in eine Feldtabelle).
- Umbau Stammdaten (Nutzer 2026-12-19): F1–F4 A, G1–G4 A. IDs der Detailseite `item*` (verworfen: `record*`, kollidiert mit Trainingsnachweis). Entwurf (privat): https://claude.ai/artifact/U5WozX4WpqnmYah7xv7rRi
- Gelten weiter: neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Escape = Zurück-Taste; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Code-Analyse 2: Bereich 1 erledigt; Bereich 2 analysiert, wartet auf Entscheide D1–D5; Bereiche 3–6 noch nicht analysiert. Für Bereich 2 notiert: `core/model.js` prüft das Eintragsdatum eigens (→ `cleanIsoDate`); 68 Import-Kreise in `ui/` (Ursache `ui/editor.js` als Router) → Bereich 3.
- ESLint erkennt fehlende Exporte nicht (nur der Build); nach Export-Änderungen immer `npm run build`.
- UI-Module ohne Unit-Tests; `registerMasterKind`/`saveMasterRecord` nur über E2E abgesichert.
- Kombination: Auswahlfeld Waffe bei 360 px halb breit, lange Namen gekürzt. Lange Platzhalter können abgeschnitten werden.
- Am echten Handy nicht geprüft: Detailseite/Zurück-Taste, Vorschlagsliste, Feld-Anordnung, Abgleich-Dialoge, PNG-Teilen, „Wetter holen“. Cloud nur gegen Emulator getestet.
- Cloud: ältere App-Versionen „neuester gewinnt“; kein Rückgängig für übernommene Cloud-Stände; Kombinationen im Cloud-Dialog ganz ersetzt.
- Ballistik: Abgleich nur Höhe; Seite/Wind, Turm-Faktor, Chrono fehlen (Phase 4). Maße VPA-2, VEP-CDR, Constantine genähert.
- `e2e-perf` scheitert in der Claude-Cloud-Umgebung (CI grün). MantisX `rw`/`mr`/„Angle“ ungeprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer entscheidet D1–D5 (Bereich 2). Empfehlung je A: D1 teilen wie T7 · D2 Texte bleiben · D3 Analyse-Logik in den Kern · D4 `record.js` lassen · D5 Reihenfolge T8+T4+T5 → T1 → T2+T3+T9 → T6 → T7, je PR, selbst mergen.
- Danach Bereich 2 umsetzen; `docs/Code-Analyse-2.md` nach jedem PR aktualisieren.

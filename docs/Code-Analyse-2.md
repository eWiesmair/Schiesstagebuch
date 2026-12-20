# Code-Analyse 2: Wartbarkeit je Bereich

Zweite Runde nach [Code-Analyse.md](Code-Analyse.md). Die erste Runde ist vollständig erledigt und hat Doppelungen quer über den ganzen Code
zusammengelegt. Diese Runde prüft je Bereich, ob Dateien zu viel auf einmal machen, wie eng die Teile zusammenhängen, wo ein
gemeinsamer Baustein fehlt und wo Sonderlösungen für Kleinigkeiten stehen.

Vorgehen (Nutzer, 2026-12-20, „alles A“):
- Ein Bereich nach dem anderen: Stammdaten → Einträge → Einstellungen/Daten/Sync → Ballistik → Sensor/Import → Grafiken.
- Nach jedem Bereich anhalten. Der Nutzer entscheidet über die Befunde, dann wird umgesetzt, dann folgt der nächste Bereich.
- Nach jedem Abschluss (Analyse wie Umsetzung) wird diese Datei auf den aktuellen Stand gebracht und gemergt.

Status: ✅ erledigt · ⏳ offen · ❓ Entscheidung nötig · ➖ bewusst so gelassen

Zeilenangaben beziehen sich auf den Stand der Analyse und können sich verschoben haben.

## Übersicht der Bereiche

| # | Bereich | Umfang (ca. Zeilen) | Stand |
|---|---|---|---|
| 1 | Stammdaten (Listen, Formulare, Detailseite, Behördenkontakte) | 5.100 | ✅ Analyse (2026-12-20), Entscheide E1–E4 und Umsetzung S1–S6 (#205–#209) |
| 2 | Einträge (Editor, Tagebuch, Treffer, Statistik, Nachweis) | 5.800 | noch nicht analysiert |
| 3 | Einstellungen, Daten und Sync (DB, Backup, Cloud, Papierkorb, Teilen, Navigation) | 5.700 | noch nicht analysiert |
| 4 | Ballistik | 3.700 | noch nicht analysiert |
| 5 | Sensor und Import (MantisX, Laser) | 2.200 | noch nicht analysiert |
| 6 | Grafiken (Canvas) | 1.500 | noch nicht analysiert |

Gesamt: 141 JS-Module, ca. 28.000 Zeilen. Größte JS-Datei `ui/cloudSync.js` (703), größte HTML-Ansicht `views/master.html` (801, nach S5: 183).

---

## 1. Stammdaten

Geprüft: `ui/master.js`, `ui/master/*.js` (10 Module), `ui/itemPage.js`, `ui/proof.js` (Behördenkontakte), `ui/suggest.js`,
`core/{masterdata,masterLists,masterRemoval,ammo,combos,optics,targets,ranges,people,authority,refs,suggest}.js`,
`views/master.html`, `views/item.html`, die Unit-Tests dazu (12 Dateien) und die E2E-Tests (`master`, `ammo`, `masterRefs`, `record`, `trash`).

**Gesamturteil: gut wartbar.** Die Module sind klein (20–290 Zeilen) und klar nach Art getrennt. Löschen, Detailseite,
Listenzeile und Prüfen der Listen (`sanitizeList`) sind schon gemeinsam gelöst. Der Kern (`core/`) hat keine Kreis-Abhängigkeiten
und ist gut durch Unit-Tests abgedeckt.

Der größte Hebel: Jedes der 10 Formulare (8 Stammdaten-Listen, Schützendaten, Behördenkontakte) baut **Speichern, Löschen und Anmelden** noch einmal selbst. Dazu kommen Reste aus der
Zeit vor der Detailseite und eine Sammeldatei `core/masterdata.js`, in der vier Themen gemischt liegen.

### S1 Tote Reste seit der Detailseite (#201) – ✅ PR #205

Klein, ohne sichtbare Änderung.

| Rest | Stelle | Empfehlung |
|---|---|---|
| Formular-Titel wird noch gesetzt, ist aber per CSS ausgeblendet (die Detailseite zeigt den Titel im Kopf) | 9× `…FormTitle.textContent = …` in `ui/master/*.js` + `ui/proof.js`, 9 `<div id="…FormTitle">` in `views/master.html`/`proof.html`, 2 CSS-Regeln `#itemFormHost [id$="FormTitle"]` in `styles.css` | alles entfernen |
| `scrollIntoView` beim Öffnen des Formulars (es steht jetzt oben auf der Detailseite) | `openAmmoForm`, `openRangeForm`, `openShooterForm`, `openClubForm`, `openAuthorityForm` | entfernen |
| `export` ohne Nutzer außerhalb der Datei | 8× `close…Form` (`closeComboForm` braucht Optik weiter), `openComboForm`, `contactLink` (`common.js`), `isRecordDirty` (`itemPage.js`), `closeSuggestions` (`suggest.js`) | `export` streichen |
| Verwaister Kommentar „Zusatz im Lösch-Dialog …“ ohne Code | `ui/master/combos.js:43` | entfernen |
| Leer-Hinweis Munition von Hand gebaut statt `emptyHint()` | `ui/master/ammo.js:211` | `emptyHint()` nutzen |
| `expandMasterSection(…)` beim Öffnen jedes Formulars. Wirkt nur noch nebenbei: Die Liste im Hintergrund ist beim Zurückkommen aufgeklappt | 9× in `open…Form` | E1 A: bleibt, aber einmal in `itemPage.js` (`section` in `registerRecordKind`) |

### S2 Gemeinsamer Ablauf für Speichern, Löschen und Anmelden – ✅ PR #208

Mittel, der größte Gewinn in diesem Bereich. Ohne sichtbare Änderung.

Heute wiederholt jedes Formular denselben Ablauf mit kleinen Abweichungen:
- **Speichern** (10×):
  1. Datensatz über `store.…EditId` suchen.
  2. Pflichtfeld prüfen.
  3. Doppelten Namen prüfen. Diese Prüfung steht 7× wörtlich gleich da: `… .toLowerCase() === rec.name.toLowerCase()` → „„X“ ist bereits vorhanden.“
  4. Datensatz ersetzen oder anhängen, dann `sanitize…List`.
  5. `recordSaved`, Liste neu zeichnen, Hinweis („X aktualisiert“ / „Name angelegt“).
  6. `persist`, bei Waffe/Munition/Stand dazu `applyMasterDataChange`.
- **Löschen** (9×): `confirmRemoveX(id)` sucht den Datensatz und ruft `confirmRemoveMaster` mit Art, Schlüssel, Bezeichnung und Name auf. Das sind immer dieselben 6 Zeilen.
- **Anmelden** (10×): `registerRecordKind({ find: (id) => store.X.find(x => x.id === id) || null, remove: confirmRemoveX, … })`.
- **Bearbeitungs-ID** an zwei Orten: 8 Felder `store.weaponEditId` … `store.ammoEditId` (nur in der eigenen Datei genutzt) und eine eigene Variable `editId` in `ui/proof.js`. Die Detailseite kennt die offene ID ohnehin (`current.id` in `itemPage.js`).

Empfehlung:
- `registerRecordKind` bekommt `storeKey` (z. B. `'customWeapons'`) und `name(rec)`. Daraus ergeben sich `find` und `remove`; `confirmRemoveX` entfällt. Abweichungen wie „letzte Scheibe bleibt“ oder der Zusatztext bei Kombinationen bleiben als Option möglich.
- Ein gemeinsamer Baustein `saveMasterRecord({ kind, rec, existing, toast, after })` in `ui/master/common.js` übernimmt die Schritte 3–6. Jedes Formular liest und prüft nur noch seine eigenen Felder.
- Die Bearbeitungs-ID kommt aus `itemPage.js` (`currentRecordId()`); die 8 `store`-Felder entfallen.
- Geschätzt 150–200 Zeilen weniger. Abgesichert durch die E2E-Tests der Stammdaten.

Umgesetzt (#208, zusammen mit S6):
- `registerMasterKind({ storeKey, name, render, removeNote, canRemove, … })` in `ui/master/common.js` baut `find` und `remove` und ruft `registerRecordKind`. Die 9 `confirmRemoveX` entfallen. Der Schütze bleibt bei `registerRecordKind`: Er ist ein Einzeldatensatz ohne Löschen.
- `saveMasterRecord({ storeKey, rec, label, errorId, … })` übernimmt die Schritte 3–6. Abweichungen sind Optionen:
  - `uniqueName: false` bei Kombination und Behördenkontakt.
  - eigene Hinweistexte (`createdText`, `updatedText`, `duplicateText`).
  - `beforeStore(existing)`: offenen Eintrag anpassen (Waffe: Kaliber, Scheibe, Wertungsmodus).
  - `relink`: Einträge nachführen (Waffe, Munition, Stand).
  - `persistList`: Munition, damit auch die Vorschlagslisten aufgefrischt werden.
- `currentRecordId()` aus `itemPage.js` ersetzt die 8 `store.…EditId` und `editId` in `proof.js`.
- Ergebnis: 15 Dateien, rund 155 Zeilen weniger.

### S3 Kleine Sonderlösungen in den Formularen – ✅ PR #207

Klein, ohne sichtbare Änderung.

| Sonderlösung | Stellen | Empfehlung |
|---|---|---|
| „Enter speichert“ in allen 10 Formularen einzeln verdrahtet, jedes Mal anders ausgewählt (`.x-form-input`, einzelne ID, `#targetForm input:not([type="checkbox"])`) | alle `bind…Events` | einmal in `itemPage.js`: Enter in einem Textfeld des offenen Formulars → `def.save()`. Ausnahme Kaliber-Feld der Waffe (Enter fügt hinzu) bleibt eigen |
| Auswahl-Knöpfe ein/aus (`CHOICE_BASE/ON/OFF`) 4× gleich umgeschaltet | `weapons.js` (Waffenart), `targets.js` (Innenzone), `profiles.js` (Wertung, Icon) | `renderChoiceButtons(selector, attr, value)` in `common.js` |
| E-Mail-Prüfung mit derselben Regex 2×, Homepage-Prüfung 2× | `ranges.js:186`, `people.js:23` | `isValidEmail()` in den Kern, Fehlertexte gemeinsam |
| Auswahllisten von Hand gebaut, obwohl `fillSelect()` existiert | Länder (`ranges.js`, `people.js`), Vorlagen (`targets.js`), Geschwindigkeitsklasse (`ammo.js`) | `fillSelect()` |
| Zahl mit Komma von Hand (`String(v).replace('.', ',')`), obwohl `formatPlain()` existiert | UI: `ammo.js` 2×, `combos.js`, `targets.js`; Kern: `ammo.js` 3×, `masterdata.js`, `targets.js` | `formatPlain()` (gleiches Ergebnis prüfen) |
| Absehen-Vorschau mit derselben Größen-Formel (`vpa2 ? 11 : cdr ? 48 : 7`) 2× | `optics.js:88`, `optics.js:224` | eine Funktion `reticlePreviewSvg(reticleId, id)` |
| Einheit-Beschriftung doppelt: `unitLabel` (UI) = `unitShort` (Kern) | `ui/master/optics.js:20` | `unitShort` nutzen |
| Sortieren nach Name doppelt: eigenes `byName` bzw. `localeCompare` neben `sortByName` | `combos.js:17`, `core/optics.js:82` | `sortByName` |

Umgesetzt (#207), dazu nachgezogen:
- Die Vorschlagslisten bei Munition und Behördenkontakt werden über das neue `fillDatalist` in `ui/dom.js` gefüllt.
- Ungenutzte Klassen `*-form-input` sind aus dem HTML entfernt.
- Enter speichert jetzt in jedem Eingabefeld; Ausnahmen sind Häkchen, Auswahlfelder und mehrzeilige Felder. Vorher speicherte Enter bei der Munition auch in Auswahlfeldern, bei der Waffe dafür nicht in den Lauf-Feldern.

### S4 Kern ordnen: `core/masterdata.js` aufteilen, Hilfen an ihren Platz – ✅ PR #206

Mittel, ohne sichtbare Änderung. Es ändern sich nur Importe und Testdateien.

`core/masterdata.js` (303 Zeilen) mischt vier Themen. Allgemeine Hilfen liegen bei einer einzelnen Art:

| Heute | Empfehlung |
|---|---|
| `masterdata.js`: Waffen + Läufe (`sanitizeWeapon`, `parseTwist`, `getBarrel` …) | neu `core/weapons.js` |
| `masterdata.js`: Wertungsmodi (`sanitizeScoringProfile`, `findProfileForState`, `resolveStartupMasterData` …) | neu `core/profiles.js` |
| `masterdata.js`: `sortAmmo`, `getAmmoForWeapon` | nach `core/ammo.js` |
| `masterdata.js`: `countHits` (Treffer zählen, nur im Editor gebraucht) | nach `core/scoring.js` bzw. `model.js` (bei Bereich 2 entscheiden) |
| `toNumberOrNull` in `core/optics.js`, genutzt von 8 Modulen (Munition, Kombination, Ballistik, Editor) | nach `core/util.js` |
| `MS_PER_FPS = 0.3048` 4× eigens definiert (`ammo.js`, `combos.js`, `ballistics/shots.js`, `ballistics/stability.js`) | einmal (`core/util.js` oder `core/ammo.js`) |
| Adresse/Kontakt in `core/ranges.js` (`normalizeHomepage`, `displayHomepage`, `phoneHref`, `formatRangeAddress`, `buildMapsRouteUrl`, `RANGE_COUNTRIES`), auch für Schütze und Vereine genutzt | neu `core/contact.js` |
| Prüfung „ISO-Datum“ 3× (`people.js` `isoDate`, `authority.js` `isoDate`, `combos.js` `ISO_DAY`) | eine Funktion in `core/format.js` |

Umgesetzt (#206): `masterdata.js` entfällt, Importe direkt umgestellt. `countHits` liegt in `core/model.js` neben `countHitsOutside`. In `core/contact.js` heißen die Namen jetzt allgemein: `COUNTRIES`, `DEFAULT_COUNTRY`, `formatAddress`. `cleanIsoDate` steht in `core/format.js`. Dazu kommt: `createId` wird direkt aus `util.js` importiert; die Weiterleitung in `model.js` ist entfernt. Noch offen für Bereich 2: Das Datum des Eintrags (`core/model.js`) hat eine eigene Prüfung.

### S5 Formulare aus der Liste lösen: eigene HTML-Dateien – ✅ PR #209

Mittel, ohne sichtbare Änderung.
- Rund 600 der 801 Zeilen in `views/master.html` sind die 9 Formulare. Sie stehen in den Listen-Abschnitten, werden dort aber nie gezeigt: Beim ersten „Bearbeiten“ hängt `itemPage.js` (`startForm`) sie in `#itemFormHost` um. Beim Behördenkontakt (`views/proof.html`) ist es genauso.
- Empfehlung:
  - Jedes Formular bekommt eine eigene Datei `views/forms/<art>.html` und wird direkt in `views/item.html` eingebunden.
  - Dafür muss `@include` auch in eingebundenen Dateien funktionieren; das ist eine kleine Änderung in `scripts/build.mjs`.
  - Danach entfallen das Umhängen und das Ausblenden der übrigen Formulare im Halter.
  - `master.html` schrumpft auf rund 200 Zeilen (nur Listen).
- IDs bleiben gleich, die E2E-Tests sollten also unverändert laufen.

Umgesetzt (#209):
- 10 Dateien in `views/forms/`: `weapon`, `ammo`, `optic`, `combo`, `range`, `target`, `profile`, `shooter`, `club`, `authority`. Alle stehen in `#itemFormHost` in `views/item.html`.
- `master.html` hat jetzt 183 statt 793 Zeilen, `proof.html` 45 statt 92.
- `scripts/build.mjs`: `@include` wirkt jetzt auch in eingebundenen Dateien, höchstens 5 Ebenen tief.
- Neuer Test in `tests/build.test.js`: Jedes Formular ist genau einmal eingebunden, und seine ID kommt genau einmal vor.
- `itemPage.js` hängt nichts mehr um und blendet nichts mehr aus. Stattdessen schließt `setCurrent` beim Öffnen eines anderen Datensatzes ein noch offenes Formular, damit immer nur eines sichtbar ist.
- Bildvergleich der 8 Formulare vorher/nachher bei 412 px: 0 Pixel verschieden.

### S6 Neuzeichnen entwirren – ✅ PR #208

Mittel, ohne sichtbare Änderung.
- `renderWeaponList`, `renderOpticList` und `renderAmmoList` rufen je `renderComboList` auf. `renderBallisticsUI` zeichnet zusätzlich Optiken, Waffen und Munition.
- Ein Aufruf von `renderMasterView` zeichnet deshalb Waffen 2×, Munition 2× und Kombinationen 5×.
- Der Schalter „Funktion Ballistik“ (`renderBallisticsUI`) liegt in `ui/master/optics.js`. Deshalb importiert Optik die Module Waffen, Munition und Kombination.
- Nach dem Speichern zeichnet jede Art etwas anderes neu: Waffe, Stand, Scheibe und Wertungsmodus rufen `renderAllEditorUI`, Munition `renderAmmoPresetsUI`, Optik, Kombination und Verein gar nichts. Das stimmt heute, ist aber nirgends festgehalten.
- Empfehlung:
  - Eine Tabelle in `ui/master.js`, wer von wem abhängt (Waffe → Kombinationen, Editor; Scheibe → Wertungsmodi, Editor; …), und eine Funktion `rerenderMaster(storeKey)`.
  - Der Ballistik-Schalter zieht nach `ui/master.js`.
  - Passt gut zu S2: Der gemeinsame Speichern-Baustein ruft `rerenderMaster`.

Umgesetzt (#208):
- Die Tabelle `DEPENDENTS` liegt in `ui/master/common.js` neben `rerenderMaster(storeKey)`, weil Speichern und Löschen dort stehen:
  - Waffe und Munition → Kombinationen, Editor
  - Optik → Kombinationen
  - Scheibe → Wertungsmodi, Editor
  - Wertungsmodus und Stand → Editor
- Jede Liste meldet ihr Zeichnen über `registerMasterKind` an, der Editor über `registerRenderer('editor', renderAllEditorUI)` in `ui/master.js`.
- Die Listen rufen `renderComboList` nicht mehr selbst. `renderMasterView` zeichnet jede Liste genau einmal (`renderMasterLists()`).
- Der Ballistik-Schalter `renderBallisticsUI` liegt jetzt in `ui/master.js`. `optics.js` importiert Waffen, Munition und Kombination nicht mehr.
- Abweichungen von vorher, alle nur zusätzliches Neuzeichnen:
  - Löschen von Munition, Scheibe oder Optik zeichnet jetzt dieselben abhängigen Listen wie Speichern, also z. B. „fehlt“ in den Kombinationen.
  - Nach Munition wird der ganze Editor neu gezeichnet, nicht nur die Munitionsauswahl.

### Tests

- Der Kern ist gut abgedeckt: 12 Unit-Test-Dateien, unter anderem `masterdata`, `ammo`, `optics`, `targets`, `ranges`, `people`, `authority`, `masterRemoval` und `refs`.
- UI-Module haben keine Unit-Tests; abgesichert sind sie über die E2E-Tests der Stammdaten. Das reicht für S1–S6, weil sich das Verhalten nicht ändern soll.
- Bei S4 ziehen die Unit-Tests mit um (z. B. `masterdata.test.js` → `weapons.test.js` + `profiles.test.js`).

### Bereichsübergreifend (nur festgehalten, wird später behandelt)

- **Kreis-Abhängigkeiten im UI:** `madge` findet 68 Import-Kreise in `ui/` (im Kern keinen).
  - Ursache: `ui/editor.js` ist zugleich Router (`switchView`, `renderAllEditorUI`) und importiert alle Ansichten. Alle Ansichten importieren wiederum `editor.js`.
  - Die Stammdaten hängen über `editor.js` und `sessions.js` mit drin.
  - Das funktioniert, weil die Aufrufe erst zur Laufzeit passieren, ist aber anfällig (Reihenfolge beim Laden, schwer zu testen).
  - Gehört zu Bereich 3 (Navigation/Einstellungen) und wird dort bewertet.
- Die Zahl-mit-Komma-Sonderlösungen (S3) gibt es auch außerhalb der Stammdaten (`mantisShotsView.js`, `discipline.js`, `storage.js`, `shotPlot.js`, `sensor.js` u. a.). Die werden im jeweiligen Bereich nachgezogen.

### Entscheidungen – ✅ (Nutzer 2026-12-20, „alles A“)

| # | Frage | Entscheid |
|---|---|---|
| E1 | Liste im Hintergrund beim Bearbeiten aufklappen (`expandMasterSection`) | A: bleibt, einmal zentral in `itemPage.js` (B weglassen verworfen) |
| E2 | Formulare in eigene HTML-Dateien (S5) | A: ja, direkt in die Detailseite eingebunden |
| E3 | Konzept-Karte für S1–S6 (ohne sichtbare Änderung) | A: keine Karte, Fragen nur bei Unklarheit |
| E4 | Reihenfolge der PRs | A: S1 → S4 → S3 → S2 + S6 → S5, je eigener PR |

### Stand der Umsetzung

| Paket | Stand |
|---|---|
| S1 Reste | ✅ PR #205: Formular-Titel samt CSS, `scrollIntoView`, unnötige `export`, verwaister Kommentar entfernt; `emptyHint()` bei Munition; Aufklappen der Liste über `section` (E1). Bildvergleich der Formulare vorher/nachher: gleich |
| S4 Kern ordnen | ✅ PR #206: `core/weapons.js`, `core/profiles.js`, `core/contact.js`; `toNumberOrNull`/`MS_PER_FPS` in `util.js`; `cleanIsoDate`; Tests `weapons`/`profiles`. Volle E2E-Suite unverändert grün |
| S3 Sonderlösungen | ✅ PR #207: Enter speichert zentral (`def.save`), `renderChoiceButtons`, `isValidEmail`/`isValidHomepage`, `fillSelect`/`fillDatalist`, `formatPlain`, `reticlePreviewSvg`, `unitShort`, `sortByName` für Optiken/Kombinationen (Namen mit Zahlen jetzt natürlich sortiert). Neue Tests: `contact.test.js`, `cleanIsoDate`, E2E Enter |
| S2 + S6 gemeinsamer Ablauf, Neuzeichnen | ✅ PR #208: `registerMasterKind`, `saveMasterRecord`, `currentRecordId`, `rerenderMaster` mit Abhängigkeits-Tabelle, Ballistik-Schalter in `ui/master.js`. Volle E2E-Suite unverändert grün |
| S5 Formulare in eigene HTML-Dateien | ✅ PR #209: `views/forms/*.html` in `views/item.html`, rekursives `@include`, Umhängen/Ausblenden in `itemPage.js` entfällt. Bildvergleich gleich, volle E2E-Suite unverändert grün |

Bereich 1 ist damit abgeschlossen. Als Nächstes folgt die Analyse von Bereich 2 (Einträge).

# Code-Analyse 2: Wartbarkeit je Bereich

Zweite Runde. Die erste Runde (#181–#202) ist vollständig erledigt und hat Doppelungen quer über den ganzen Code
zusammengelegt; was dort bewusst so gelassen wurde, steht [am Ende](#aus-der-ersten-runde-bewusst-so-gelassen--). Diese Runde prüft je Bereich, ob Dateien zu viel auf einmal machen, wie eng die Teile zusammenhängen, wo ein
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
| 2 | Einträge (Editor, Tagebuch, Treffer, Statistik, Nachweis) | 5.800 | ✅ Analyse (2026-12-20), Entscheide D1–D5 (alle A) und Umsetzung T1–T9 (#211–#215); T10 ➖ |
| 3 | Einstellungen, Daten und Sync (DB, Backup, Cloud, Papierkorb, Teilen, Navigation) | 5.700 | Analyse ✅ (2026-12-21), Entscheide R1–R6 ✅ (alle A) · Umsetzung: R3+R2 ✅ (#217), R4 ✅ (#218), R1 ✅ (#219) |
| 4 | Ballistik (Rechner, Messpunkte, Abgleich, Absehen, Schusstafel) | 3.700 | Analyse ✅ (2026-12-21), Entscheide L1–L5 ✅ (alle A) · Umsetzung: L1 ✅ (#221), L3 ✅ (#222), L2 ✅ (#223); B6 ➖ |
| 5 | Sensor und Import (MantisX, Laser) | 2.700 | Analyse ✅ (2026-12-23), Entscheide N1–N5 ✅ (alle A) · Umsetzung: N3 ✅ (#225), N1 ✅ (#226), N2 ✅ (#227), N4 ✅ (#228) |
| 6 | Grafiken (Canvas, PNG-Export, Trefferbild) | 2.500 | Analyse ✅ (2026-12-23), Entscheide K1–K6 ✅ (alle A) · Umsetzung: K5 ✅ (#230), K4 ✅ (#231), K1 ✅ (#232), K2 ✅ (#233), K3 ✅ (#234) |

Gesamt: 141 JS-Module, ca. 28.000 Zeilen. Größte JS-Datei `ui/cloudSync.js` (703, nach #218: 625), größte HTML-Ansicht `views/master.html` (801, nach S5: 183).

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
- Die Zahl-mit-Komma-Sonderlösungen (S3) gibt es auch außerhalb der Stammdaten (`mantisShotsView.js`, `discipline.js`, `storage.js`, `shotPlot.js`, `sensor.js` u. a.). Die werden im jeweiligen Bereich nachgezogen (Bereich 2: T8).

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

---

## 2. Einträge

Umfang: Editor (`ui/editor.js` 302, `editorEvents.js` 197, `discipline.js` 357, `hits.js` 254, `setupCards.js` 89, `ammo.js` 109, `draft.js`, `preview.js`), Tagebuch und Eintrag (`sessions.js` 319, `logbook.js` 197, `entryView.js` 188, `entryDope.js` 141, `home.js` 137), Trefferbild (`ui/shotPlot.js` 463), Analyse (`statsView.js` 371), Trainingsnachweis (`ui/record.js` 265), Export (`export.js` 285). Kern: `model.js` 263, `record.js` 436, `entry.js` 185, `scoring.js` 158, `stats.js` 116, `session.js` 96, `sessionType.js`, `competition.js`, `trend.js`, `shotPlot.js` 246. HTML: `views/editor.html` 390 und kleinere Ansichten.

**Gesamturteil:** Der Kern ist sauber getrennt und gut getestet; keine Datei ist zu groß. Die Schwächen liegen im UI:
- Gleiche Abläufe stehen mehrfach von Hand da: Eintrag in den Editor laden 5× (dazu 2× teilweise), Rückfrage „Treffer gehen verloren“ 6×, Treffer-Raster 2×.
- `sessions.js` und `editor.js` mischen je zwei Themen.
- Rechen-Logik der Analyse steht im UI und hat deshalb keine Unit-Tests.

Alle Befunde ändern nichts Sichtbares.

### T1 Treffer-Raster doppelt gebaut – ✅ (#212)

Mittel.
- Editor (`hits.js` `renderRoundsUI`) und Eintrag-Ansicht (`entryView.js` `renderRounds`) bauen dieselbe Zeile. Gleich sind:
  - Hintergrund „über dem Schnitt“ (grün), Beschriftung der Runde bzw. des Ziels.
  - Spalten des Rasters nach derselben Formel (`maxSlots <= 10 ? maxSlots : Math.ceil(maxSlots / 2)`).
  - Kachel je Treffer, Summe rechts mit ▲.
  - Unterschied: Der Editor ist anklickbar und markiert das aktive Feld; die Ansicht ist kleiner und blendet leere Runden aus.
- Die Kachel-Farbe (`linear-gradient(180deg, top, bottom)`, Schrift, Rand) wird 5× von Hand gesetzt: `hits.js` 3×, `entryView.js`, `ui/shotPlot.js`.
- Empfehlung: neues Modul `ui/roundsGrid.js` mit `buildRoundRow({ label, tokens, stats, ringMax, mode, size, selected, onSlot })` und `applyTileStyle(el, style)`. Editor und Ansicht nutzen beide den Baustein.
- Umgesetzt: `ui/roundsGrid.js` mit `buildRoundRow({ index, tokens, rowStats, target, mode, ringMax, cols, onSelect, current, selectedShot })` (mit `onSelect` = Editor, ohne = Ansicht) und `applyTileStyle(el, style, borderWidth)` (alle 5 Stellen). Spalten-Formel als `getSlotColumns(rounds)` in `core/model.js` (Test).
- Bildvergleich Editor-Raster, Tastenfeld, Eintrag-Ansicht: 0 Pixel Unterschied.

### T2 Eintrag in den Editor laden – 5 Varianten – ✅ (#213)

Mittel.
- Diese Stellen setzen alle denselben Ablauf von Hand:
  - `loadSessionIntoEditor`, `duplicateSessionAsTemplate`, `startNewSession`, `openCaptureFromHome` (`sessions.js`).
  - `importShotLink` / `prepareStateForImport` (`ui/shotPlot.js`).
  - teilweise `returnFromEditorToEntry` und Rückgängig in `confirmDeleteSession`.
- Der Ablauf: `store.state = …` → `openAllSetupCards()` → `isDirty = false` → aktive Runde/Schuss auf 0 → `saveDraftToLocal()` → `switchView('editor')` → `activeTab` → `renderTabsUI()` → `renderAllEditorUI()` → Hinweis.
  - `renderTabsUI()` ist doppelt, weil `renderAllEditorUI()` es ohnehin aufruft.
- Rückfrage bei ungespeicherten Änderungen gibt es 4× mit eigenem Text und eigener Logik: `guardUnsavedChanges`, `openCaptureFromHome`, `returnFromEditorToEntry`, `importShotLink`.
- Empfehlung:
  - Ein Baustein `openInEditor(state, { tab, toast, returnEntryId })` für den Ablauf.
  - Ein Baustein `confirmDiscard({ title, message, okLabel, cancelLabel, onCancel }, action)` für die Rückfrage.
  - Die Texte bleiben je Stelle, weil sie Unterschiedliches sagen (D2).
- Umgesetzt in neuem Modul `ui/editorChange.js`:
  - `openInEditor(state, { tab, toast })`: genutzt von `loadSessionIntoEditor`, `duplicateSessionAsTemplate`, `startNewSession`, `openCaptureFromHome`. Doppeltes `renderTabsUI()` entfällt.
  - `confirmDiscard(action, { title, message, okLabel, cancelLabel, onCancel })`: alle 4 Rückfragen (`guardUnsavedChanges` entfällt). Texte unverändert.
  - `importShotLink` behält seinen eigenen Ablauf: Er setzt oft den offenen Eintrag fort, statt einen neuen zu laden, und springt im Editor nicht nach oben. Er nutzt `confirmDiscard`.

### T3 Rückfrage „Treffer gehen verloren“ und „Änderung übernehmen“ – ✅ (#213)

Mittel.
- 6 Stellen folgen demselben Muster: Verlust berechnen; wenn etwas verloren geht, Anzeige zurücksetzen und `openConfirm(…, { okLabel: 'Treffer entfernen' })`; sonst gleich übernehmen.
  - `selectScoringProfileById` (2 Fälle, `editor.js`)
  - `setSessionType`, `setWithFormat`, `applyFormat`, `applyIpscFormat` (`discipline.js`)
- Das Übernehmen endet jedes Mal mit `markDirty(); renderAllEditorUI(); showToast(…)`. `markDirty()` mit anschließendem Neuzeichnen steht im Editor 26× (`editor`, `editorEvents`, `discipline`, `hits`, `ammo`, `sensor`, `shotPlot`).
- Empfehlung:
  - `confirmHitLoss({ lost, title, message, revert, apply })`.
  - `commitEditorChange({ render, toast })`. Neu zeichnen und Hinweis sind dann an einer Stelle.
- Umgesetzt (`ui/editorChange.js`):
  - `confirmHitLoss({ lost, title, message, okLabel, revert }, apply)` an allen 6 Stellen.
  - `commitEditorChange(toast)` ersetzt `markDirty(); renderAllEditorUI();` 13× (`discipline` 4, `editor` 4, `editorEvents` 5).
  - Die übrigen `markDirty()` zeichnen bewusst nur Teile neu (Treffer-Eingabe, IPSC-Strafen, MantisX, Trefferbild) und bleiben so.
  - Neuer E2E-Test `e2e/hitLoss.spec.js` für die bisher ungetesteten Rückfragen (Ablauf verkleinern, Wertungsart wechseln, Ziele verringern).

### T4 Treffer zählen und leeren von Hand – ✅ (#211)

Klein.
- `countHits` steht in `core/model.js`, wird aber 4× von Hand nachgebaut (`rows.reduce((a, row) => a + row.filter(Boolean).length, 0)`):
  - `discipline.js` 2×, `entryView.js`, `core/canvas/plot.js`.
- „Alle Treffer leeren“ (`rows.map(row => row.map(() => ''))`) steht 3× da: `discipline.js` 2×, `model.js` `stripUnusedFields`.
- `normalizeRounds` und `normalizeRows` (`model.js`) haben dieselbe Zell-Bereinigung.
- Empfehlung: `countHits` nutzen; `clearRows(rows)` und eine gemeinsame Zell-Funktion in `model.js` (mit Tests).
- Umgesetzt: `countHits` an allen 4 Stellen, `clearRows` (3 Stellen, Test), `normalizeRow` gemeinsam für `normalizeRounds`/`normalizeRows`.

### T5 Tastatur → Treffer im UI, ohne Test – ✅ (#211)

Klein.
- Welche Taste welchen Treffer gibt, steht in `editorEvents.js` im `keydown`-Handler:
  - Fallscheiben S/T/1 bzw. M/F/0.
  - IPSC N → N/A.
  - Ringe T/+/* = 10, E = 11, X, nur bis zum Höchstwert.
- Die Tasten des Tastenfelds kommen dagegen aus dem Kern (`getRingTokens`, `PLATE_TOKENS`).
- Empfehlung: `tokenForKey(key, state, rowKind)` in `core/scoring.js` mit Unit-Tests. Der Handler fragt nur noch ab.
- Umgesetzt: `getKeypadTokens(state, rowKind)` und `tokenForKey` in `core/scoring.js` (Tests); `hits.js` nutzt beide, der `keydown`-Handler hat 3 Zeilen statt 19.
- Verhalten gleich: `handleHitInput` nimmt ohnehin nur angebotene Tasten an; der Handler übersetzt jetzt nur noch.

### T6 Filter und Kennzahlen der Analyse im UI – ✅ (#214)

Mittel.
- Tagebuch (`logbook.js`) und Analyse (`statsView.js`) filtern mit derselben Bedingung (Waffe + Kaliber, Distanz, Wertung, Art), je von Hand.
- Die Analyse rechnet im UI:
  - Summen, bester Eintrag und Ø (`renderStatsView`).
  - Die Waffen-Tabelle (`renderWeaponStatsTable`): Gruppieren, bester Anteil, letzter Termin.
  - Das ist reine Logik ohne Unit-Test.
- Empfehlung:
  - `matchesEntryFilter(session, filter)` in `core/entry.js`.
  - `summarizeAnalysis(items)` und `aggregateByWeapon(sessions)` in den Kern (z. B. neu `core/analysis.js`), mit Tests.
  - Das UI zeigt nur noch an.
- Umgesetzt: Alles in einem neuen Modul `core/analysis.js` statt `core/entry.js`, weil Filter und Kennzahlen ein Thema sind. Mit Tests (`tests/analysis.test.js`).
  - `matchesEntryFilter(session, { year, weapon, distance, mode, type, query })` für Tagebuch und Analyse.
  - `getEntryFilterOptions(sessions)`: Auswahlwerte Jahr, Waffe, Distanz.
  - `summarizeAnalysis(items, { modeFiltered })`, `aggregateByWeapon(sessions)`, `scoreRatio`.
  - Bildvergleich Analyse und Tagebuch: 0 Pixel Unterschied.

### T7 `sessions.js` und `editor.js` machen je zwei Dinge – ✅ (#215)

Mittel.
- `sessions.js` (319) enthält:
  - Tagebuch-Daten: laden, verknüpfen, Kennzahlen nachführen, `upsert`/`remove`, `renderSessionViews`, `applyMasterDataChange`.
  - Editor-Abläufe: speichern, laden, neu, Vorlage, löschen.
  - Die Stammdaten brauchen nur `applyMasterDataChange`, ziehen über diese Datei aber den ganzen Editor mit.
- `editor.js` (302) enthält:
  - Router (`switchView`), Status-Pille, Tabs.
  - Das Setup: Auswahl von Waffe, Stand und Wertungsmodus, Distanz-Chips, rund 150 Zeilen.
  - Das Setup gehört fachlich zu `discipline.js` (Art, Ablauf, Ergebnis).
- `pickDiscipline` (`discipline.js`) ist reine Logik, eine Liste der Felder einer Vorlage, und hat keinen Test.
- Empfehlung:
  - `sessions.js` teilen in `ui/sessionStore.js` (Daten, Neuzeichnen der Ansichten) und `ui/editorSession.js` (Abläufe, inkl. T2).
  - Das Setup aus `editor.js` nach `ui/editorSetup.js`.
  - `pickDiscipline` als `pickTemplateFields(state, { sensor })` nach `core/model.js`, mit Test.
  - Der Router bleibt vorerst in `editor.js`; er wird mit den Import-Kreisen in Bereich 3 gelöst.
- Umgesetzt:
  - `ui/sessions.js` entfällt und ist geteilt in `ui/sessionStore.js` (107 Zeilen: laden, verknüpfen, `upsert`/`remove`, `applyMasterDataChange`, `renderSessionViews`) und `ui/editorSession.js` (167 Zeilen: speichern, laden, Vorlage, neu, zurück, löschen).
  - Die Stammdaten, Backup, Import, Papierkorb und `main.js` importieren nur noch `sessionStore.js`.
  - `ui/editor.js` 302 → 120 Zeilen (Router, Status, Tabs, `renderAllEditorUI`); das Setup steht in `ui/editorSetup.js` (160).
  - `pickDiscipline` heißt jetzt `pickTemplateFields(source, { sensor })` in `core/model.js`, mit Test. Genutzt von „Neu“, „Als Vorlage“ und dem Treffer-Link.

### T8 Kleine Sonderlösungen – ✅ (#211)

Klein.

| Sonderlösung | Stellen | Empfehlung |
|---|---|---|
| ISO-Datum mit eigener Regex `/^\d{4}-\d{2}-\d{2}$/` | `model.js` (`isoDate`), `record.js` (`ISO`), `format.js` 5× (neben `cleanIsoDate` selbst) | `isIsoDate()` / `cleanIsoDate()` aus `format.js` |
| `scoring.js` reicht `getSessionType`/`getSessionTypeLabel` aus `sessionType.js` weiter | 3 Importe (`logbook`, `statsView`, `preview`) | direkt aus `sessionType.js`, Weiterleitung weg (wie `createId` in S4) |
| Vorschlagsliste Bewerbsname von Hand (`renderDatalists`) | `editor.js` | `fillDatalist` |
| Auswahl Wertungsmodus von Hand (`renderProfileSelect`) | `editor.js` | `fillSelect` |
| Zahl mit Komma von Hand | `discipline.js` (`decimal`), `core/shotPlot.js` (`deFixed`), `core/canvas/plot.js`; aus Bereich 1 übrig: `core/ammo.js` (`deNumber`) | `formatPlain` bzw. `formatFixed` |
| Strafen-Obergrenze `99` fest im Code | `hits.js` (`stepIpscPenalty`) | `MAX_IPSC_PENALTY_COUNT` |

- Umgesetzt wie empfohlen. `isIsoDate` neu in `format.js` (Test). Die Weiterleitung stand in 8 Importen (auch `discipline`, `backupPlan`, `entry`, `canvas/header`, Test).
- Kleine Änderung: Die Vorschlagsliste Bewerbsname entfernt Doppelte jetzt ohne Groß-/Kleinschreibung (`fillDatalist`).

### T9 Doppeltes Zeichnen im Editor – ✅ (#213)

Klein, ähnlich wie S6.
- Ein `renderAllEditorUI()` zeichnet das Tastenfeld 2×, weil `renderRoundsUI` `renderKeypadUI` schon aufruft.
- `computeStatistics` rechnet je Treffer-Eingabe 3×: Raster, IPSC-Karte, Vorschau.
- Empfehlung: Das Tastenfeld nur einmal zeichnen. Die Kennzahlen einmal je Zeichnen berechnen und weitergeben.
- Passt zu T3: `commitEditorChange` legt fest, was neu gezeichnet wird.
- Umgesetzt:
  - `renderAllEditorUI` ruft `renderKeypadUI` nicht mehr; das macht `renderRoundsUI`.
  - `renderRoundsUI` gibt seine Kennzahlen an `renderIpscScoreCard(stats)` weiter.
  - Die Vorschau (`core/canvas`) rechnet weiter selbst. Ein Durchreichen ginge quer durch den Kern und brächte wenig. Je Treffer-Eingabe: 2× statt 3×.

### T10 `core/record.js` mischt Daten und HTML – ➖ Empfehlung: lassen

- 436 Zeilen: Zeitraum, Filter und Daten des Trainingsnachweises, dazu das HTML des A4-Blatts (`buildRecordHtml` mit Blöcken, rund 130 Zeilen).
- Beides gehört zum selben Thema, ist getestet und ändert sich meist gemeinsam. Eine Teilung (`core/recordHtml.js`) brächte wenig.

### Tests

- Der Kern ist gut abgedeckt: `model`, `entry`, `scoring`, `stats`, `record`, `competition`, `trend`, `shotPlot`, `setupCards` und weitere.
- E2E deckt den Bereich breit ab: `session`, `sessionTypes`, `logbook`, `shotPlot`, `record`, `plates`, `export`.
- Lücken, die T5–T7 schließen: Tastatur-Zuordnung, Filter und Kennzahlen der Analyse, Felder der Vorlage.

### Bereichsübergreifend (festgehalten)

- **Chip an/aus:** Die Klassen für gewählt/nicht gewählt stehen in 8 Dateien von Hand, mit leicht unterschiedlichen Farben:
  - `bg-gold-500/15` bzw. `/20`, Hintergrund `tactical-800/900/950`.
  - Dateien: Editor, Trainingsnachweis, Stammdaten 2 (`common`, `ranges`), Ballistik 3 (`dope`, `reticle`, `view`), Import.
  - Ein gemeinsamer Stil (`.chip`/`.chip-on` in `styles.css`) ist seit 2026-12-25 umgesetzt (dazu `.check-tile` für Kacheln mit Häkchen und `setChipOn` in `ui/dom.js`).
- **Router:** siehe Bereich 1 (68 Import-Kreise), wird in Bereich 3 behandelt.

### Entscheidungen – ✅ (Nutzer 2026-12-20: alle A)

| # | Frage | Optionen | Empfehlung |
|---|---|---|---|
| D1 | Aufteilen (T7) | A: `sessions.js` → `sessionStore.js` + `editorSession.js`, Setup aus `editor.js` → `editorSetup.js` · B: nur `sessions.js` teilen · C: lassen | A |
| D2 | Rückfrage bei ungespeicherten Änderungen (T2) | A: gemeinsamer Baustein, Texte bleiben je Stelle · B: auch die Texte vereinheitlichen (sichtbar, mit Konzept-Karte) | A |
| D3 | Analyse-Logik in den Kern (T6) | A: Filter, Kennzahlen und Waffen-Tabelle in den Kern, mit Tests · B: nur den gemeinsamen Filter | A |
| D4 | `core/record.js` (T10) | A: lassen · B: HTML in `core/recordHtml.js` | A |
| D5 | Reihenfolge der PRs | A: T8 + T4 + T5 (klein) → T1 → T2 + T3 + T9 → T6 → T7, je eigener PR, ohne Konzept-Karte (nichts Sichtbares), selbst mergen bei grüner CI · B: alles in einem PR | A |

Entschieden: D1–D5 jeweils **A**.

Bereich 2 ist damit abgeschlossen (#211–#215). Als Nächstes folgt die Analyse von Bereich 3.

---

## 3. Einstellungen, Daten und Sync

Umfang:
- Einstellungen: `ui/backup.js` 347, `ui/storage.js` 131, `ui/settingsNav.js` 62, `ui/about.js` 240, `ui/sharedImport.js` 183, `views/backup.html` 755.
- Cloud: `ui/cloud.js` 327, `ui/cloudSync.js` 703, `ui/deviceLink.js` 98.
- Papierkorb und Import rückgängig: `ui/trash.js` 164, `ui/importUndo.js` 154.
- Navigation: `ui/editor.js` (Router `switchView`), `ui/events.js`, `ui/backButton.js`, `ui/navHistory.js` 110, `ui/modal.js`, `ui/dialogs.js` 112.
- Start: `main.js` 166, `store.js`, `ui/draft.js`, `ui/persist.js`.
- Kern: `db.js` 505, `journal.js` 371, `cloudSync.js` 489, `cloudPlan.js` 241, `backupPlan.js` 406, `importPlan.js` 111, `backup.js` 104, `share.js` 179, `crypto.js` 163, `importUndo.js` 161, `trash.js`, `storage.js`, `appinfo.js`, `cloudSetup.js`, `cloudRules.js`, `firebaseConfig.js`, `deviceLink.js`, `navStack.js`.

**Gesamturteil:** Der Kern ist gut aufgeteilt und dicht getestet. Die Vergleichslogik für Backup, Stammdaten-Datei und Cloud ist seit #192–#197 gemeinsam (`importPlan`, `sharedImport`). Die Schwächen liegen in der Verdrahtung:
- **Ein großer Import-Kreis:** `madge` findet 54 Kreise (vor Bereich 2: 68). 50 UI-Dateien hängen in einem einzigen Knäuel.
- **Dieselbe Information an mehreren Stellen:** die geteilten Einstellungen 4×, das Laden aus der Datenbank 2×. Das ist ein Risiko für die Datenkonsistenz: Neues wird an einer Stelle vergessen.
- **Die Einstellungen-Ansicht zeichnet immer alles**, und `ui/backup.js` mischt drei Themen.

Alle Befunde ändern nichts Sichtbares.

### U1 Router und Import-Kreise – ✅ (#219)

Groß.
- Woher der Knäuel kommt:
  - `ui/editor.js` ist Router (`switchView`). Es importiert alle 10 Ansichten (`renderHomeView`, `renderLogbookView`, `renderMasterView` …), und 12 Dateien importieren `switchView` zurück.
  - `ui/dialogs.js` (`showToast`, `openConfirm`; 23 bzw. 8 Importe) importiert `ui/export.js` wegen der Bild-Vorschau (Zoom). Darüber hängt jede Datei mit einem Hinweis am Export und damit am Editor.
  - `ui/draft.js` (`markDirty`) importiert `editor.js` für die Status-Pille.
- Das funktioniert, weil die Aufrufe erst zur Laufzeit passieren. Es ist aber anfällig: Die Reihenfolge beim Laden zählt, und ein Modul lässt sich nicht allein laden oder testen.
- Empfehlung:
  - Neues `ui/router.js` mit `registerView(name, { title, render })` und `switchView`. Jede Ansicht meldet sich selbst an, wie die Datensatz-Arten in `itemPage.js`. Der Router importiert keine Ansicht mehr.
  - Bild-Vorschau aus `dialogs.js` in ein eigenes Modul (z. B. `ui/zoom.js`). Dann sind Hinweis und Rückfrage Blätter ohne Abhängigkeiten nach oben.
  - Status-Pille über eine Anmeldung statt über einen Import (`onDirtyChange`).
  - Vorher und nachher mit `madge` messen. Ziel: kein Knäuel über die Ansichten hinweg.
- Umgesetzt:
  - `ui/router.js`: `switchView`, `registerView(name, { render, open, page })` und `refreshView(...names)`. Namen und Titel der Ansichten stehen fest im Router, damit eine Ansicht auch ohne Anmeldung ein- und ausgeblendet wird.
  - Jede der 10 Ansichten meldet sich in ihrem `bind…Events` an. Startseite: `events.js`; Einstellungen: `bindSettingsNav` (jetzt in `main.js` `BIND_EVENTS`).
  - Die 13 Stellen „wenn offen, neu zeichnen“ (`if (store.activeView === …) render…()`) in `sessionStore.js`, `storage.js`, `masterShare.js`, `cloudSync.js` und `backup.js` rufen jetzt `refreshView`. Die Einstellungen in `markBackupDone` werden jetzt nur noch gezeichnet, wenn sie offen sind; beim Öffnen werden sie ohnehin gezeichnet.
  - Zoom: `openZoomModal`, `showZoomModal` und `closeZoomModal` stehen jetzt in `ui/export.js` (dort lag die übrige Vorschau schon) statt in einem eigenen `zoom.js`. `ui/dialogs.js` hängt nur noch an `store`, `dom` und `modal`.
  - Status-Pille: `draft.js` `onDirtyChange`, angemeldet in `editorEvents.js`.
  - `madge`: 64 → 13 Kreise (vor Bereich 3: 54). Der Knäuel aus 53 Dateien zerfällt in 4 kleine Gruppen innerhalb je eines Bereichs:
    - Erfassen, 10 Dateien: `editor`, `editorSetup`, `discipline`, `editorChange`, `ammo`, `hits`, `shotPlot`, `sensor`, `moveRun`, `sessionStore`.
    - Ballistik, 4: `ballistics/view`, `dope`, `truing`, `reticle` (→ Bereich 4).
    - Eintrag/Export, 3: `entryView`, `export`, `editorSession`.
    - Cloud, 3: `cloud`, `cloudSync`, `dbView`.

### U2 Laden aus der Datenbank 2× – ✅ (#217)

Klein.
- `main.js` (`init`) und `ui/cloudSync.js` (`reloadFromDb` nach einem Abgleich) laden den Speicher je von Hand aus der Datenbank:
  - Stammdaten, Einstellungen, MantisX-Löschliste, Papierkorb.
  - Der Start liest zusätzlich `lastBackupAt`, die Ballistik-Eingaben und den Import-Schnappschuss.
- Kommt etwas Neues dazu, muss es an beiden Stellen nachgetragen werden. Fehlt es nach dem Cloud-Abgleich, zeigt die App bis zum Neuladen einen alten Stand.
- Empfehlung: ein Baustein `loadStoreFromDb()` für beide (z. B. in `ui/sessionStore.js` oder einem neuen `ui/storeLoad.js`). Der Start ruft danach nur noch, was nur beim Start nötig ist.
- Umgesetzt: `ui/storeLoad.js` `loadStoreFromDb()` lädt Stammdaten, geteilte Einstellungen, MantisX-Löschliste und Papierkorb.
  - Der Start ruft danach nur noch Gerätebezogenes (`lastBackupAt`, Ballistik-Eingaben, Import-Schnappschuss) und räumt den Papierkorb gegen das Tagebuch auf (`loadTrash`).
  - `loadSettingsFromDb` (`ui/storage.js`) entfällt.

### U3 Geteilte Einstellungen an 4 Stellen beschrieben – ✅ (#217)

Mittel.
- MantisX, Laser Academy, Ballistik und die Optionen des Trainingsnachweises stehen in:
  - `core/journal.js` `SYNC_SETTINGS` (Typ, für den Cloud-Abgleich),
  - `core/backup.js` `BACKUP_SETTING_DEFAULTS` + `BACKUP_SETTING_LABELS` (Backup und Abgleich-Dialog),
  - `ui/storage.js` `loadSettingsFromDb` (4 Zeilen von Hand) und `setMantisEnabled`/`setLaserEnabled`/`setBallisticsEnabled` (3× derselbe Ablauf),
  - `ui/backup.js` `renderBackupView` (Schalter von Hand).
- Empfehlung:
  - Eine Tabelle `SETTINGS` im Kern (z. B. `core/settings.js`, wie `MASTER_LISTS` für die Stammdaten) mit Schlüssel, Typ, Standardwert, Bezeichnung und Prüfung.
  - Journal, Backup und UI leiten daraus ab. Laden, Schalter und Speichern laufen als Schleife.
  - `tests/dataConsistency.test.js` prüft die Tabelle mit.
- An den gespeicherten Daten ändert sich nichts (gleiche Schlüssel). Die Pflicht-Checkliste Datenkonsistenz wird trotzdem abgehakt.
- Umgesetzt:
  - `core/settings.js` `SHARED_SETTINGS` (Schlüssel, Typ, Standard, Bezeichnung, Prüfung) und `readSharedSetting`.
  - `journal.js` `SYNC_SETTINGS` sowie `backup.js` `BACKUP_SETTING_DEFAULTS`/`BACKUP_SETTING_LABELS`/`sanitizeBackupSettings` leiten daraus ab.
  - `ui/storage.js`: Schalter als Tabelle `FEATURE_TOGGLES` mit einem `setFeatureEnabled` und `renderFeatureToggles` statt 3× von Hand.
  - Tests: `tests/settings.test.js`; `dataConsistency` prüft Typ, Standard, Bezeichnung und Startwert in `store.js`.

### U4 Einstellungen-Ansicht zeichnet immer alle Seiten – ✅ (#218)

Mittel.
- Die Einstellungen zeigen seit der Übersicht immer nur eine Unterseite (`settingsNav.js`).
- `renderBackupView()` zeichnet trotzdem bei jedem Aufruf alle Seiten neu: Zähler, Schalter, MantisX/Laser, Speicher, Über die App, Stammdaten-Datei, Import rückgängig, Papierkorb, Cloud und Datenbank.
  - Aufgerufen wird es an 7 Stellen, u. a. nach jedem Speichern eines Eintrags, solange die Einstellungen offen sind.
- Die 10 Zähler der gespeicherten Daten stehen als eigene Liste von Hand neben `MASTER_LISTS`.
- Empfehlung:
  - Jede Unterseite bekommt in `SETTINGS_PAGES` ihre eigene Zeichenfunktion. Gezeichnet wird nur die offene Seite.
  - Die Zähler kommen aus `MASTER_LISTS`, mit einer Element-ID je Liste.
- Umgesetzt:
  - `SETTINGS_PAGES` (`ui/settingsNav.js`) hat je Seite `render`. `renderBackupView` zeichnet nur die offene Seite; die Übersicht zeichnet nur ihre Kurzinfos (Sicherung, Cloud, Bereinigung, Über die App).
  - Beim Öffnen einer Seite zeichnet `switchView` sie wie bisher neu.
  - Zähler: `renderDbCounts` (`ui/dbView.js`) über `MASTER_LIST_KEYS`. Jede Liste hat in `backup.html` ein Feld `data-db-count`; die IDs bleiben für die E2E-Tests. `tests/masterLists.test.js` prüft, dass zu jeder Liste genau ein Zähler existiert.
  - E2E: Fünf Testdateien lasen die Zähler versteckt aus der Übersicht bzw. der Seite Sicherung. Sie prüfen sie jetzt dort, wo der Nutzer sie sieht: `expectDbCounts` (`e2e/helpers.js`) öffnet Cloud & Datenbank und kehrt zurück. Die erwarteten Werte sind unverändert. Ebenso `e2e-firebase/cloud.spec.js` an 2 Stellen: Kurzinfo „Papierkorb“ auf der Seite Bereinigung, MantisX-Vorschau nach dem Abgleich beim Öffnen der Funktionen.

### U5 `ui/backup.js` und `ui/cloudSync.js` mischen Themen – ✅ (#218)

Mittel.
- `ui/backup.js` (347) enthält drei Themen:
  - die Einstellungen-Ansicht als Ganzes (`renderBackupView`),
  - JSON-Backup (Export, Import, Abgleich),
  - Stammdaten-Datei und Vorlage (Auswahl, Export, Import, `loadMasterTemplate`).
- `ui/cloudSync.js` (703) enthält den Abgleich selbst und dazu die Seite „Datenbank“: Zähler, Vergleich lokal ↔ Cloud, `renderDbSections`, rund 90 Zeilen.
- `ui/storage.js` mischt Speicherschutz, Speicherort und Backup-Erinnerung mit den Funktions-Schaltern (→ U3).
- Empfehlung:
  - `ui/backup.js` → `ui/backup.js` (JSON-Backup) + `ui/masterShare.js` (Stammdaten-Datei, Vorlage). Die Seiten-Steuerung kommt zu `settingsNav.js` (→ U4).
  - Die Datenbank-Seite → `ui/dbView.js`.
  - Die Funktions-Schalter → Schleife über die Tabelle aus U3.
- Umgesetzt:
  - `ui/backup.js` (346 → 187 Zeilen): JSON-Backup, Stand des Backups (`renderBackupStatus`), Bereinigung.
  - `ui/masterShare.js` (130): Stammdaten-Datei, Vorlage, `refreshAfterMasterImport`.
  - Unterseiten-Knöpfe: `bindSettingsNav` in `settingsNav.js`.
  - `ui/dbView.js` (114): Gespeicherte Daten und Vergleich lokal ↔ Cloud. `cloudSync.js` (698 → 625) behält den Stand und „Cloud-Stand prüfen“; es liefert `getCompareState` und meldet Änderungen über `onCompareChange`, ohne `dbView.js` zu importieren.
  - Funktions-Schalter: bereits mit #217 (U3).
  - `madge`: 54 → 64 Kreise. Der Knäuel wächst von 50 auf 53 Dateien, weil `settingsNav.js` (jetzt Zeichnen der Seiten), `masterShare.js` und `dbView.js` hinzukommen. Ursache bleibt der direkte Aufruf `renderBackupView` aus Speichern/Abgleich, der mit R1 (Anmeldung beim Router) entfällt.

### U6 `core/db.js`: Boilerplate je Zugriff – ➖ Empfehlung: lassen

- 19× derselbe Aufbau: `new Promise` + Transaktion + `onerror`.
- Ist die Datenbank nicht offen, verhalten sich die Zugriffe unterschiedlich: Schreiben eines Eintrags meldet einen Fehler, Schreiben einer Einstellung geht still verloren, Lesen liefert den Standardwert.
  - Der Start meldet eine blockierte Datenbank aber ohnehin sichtbar („nur Sitzungsspeicher aktiv“).
- Die Schicht ist stabil, klar gegliedert (Einträge, Papierkorb, Meta, Journal) und über E2E und die Firebase-Tests breit abgesichert. Ein Umbau brächte wenig und hätte ein hohes Risiko.

### Tests

- Der Kern ist dicht abgedeckt: `backup`, `backupPlan`, `cloudSync`, `cloudPlan`, `journal`, `share`, `trash`, `importUndo`, `storage`, `crypto`, `deviceLink`, `firebaseConfig`, `navStack`, `appinfo`, `dataConsistency`.
- E2E: `backup`, `backupReminder`, `trash`, `importUndo`, `share`, `navigation`, `about`, `emptyApp`, dazu `e2e-firebase/` (Abgleich gegen Emulatoren) und `e2e-perf`.
- Lücke: Die Einstellungen-Tabelle aus U3 bekommt Unit-Tests; der Router (U1) ist nur über E2E (`navigation`) abgesichert.

### Entscheidungen – ✅ (Nutzer 2026-12-21: „setze um lt deiner Empfehlung“, alle A)

| # | Frage | Optionen | Empfehlung |
|---|---|---|---|
| R1 | Router und Import-Kreise (U1) | A: `ui/router.js` mit Anmeldung der Ansichten, Bild-Vorschau aus `dialogs.js` lösen, Status-Pille per Anmeldung; vorher/nachher messen · B: nur den Router · C: lassen | A |
| R2 | Geteilte Einstellungen (U3) | A: eine Tabelle `SETTINGS` im Kern, alles leitet ab, Datenkonsistenz-Test prüft mit · B: lassen | A |
| R3 | Laden aus der Datenbank (U2) | A: ein Baustein `loadStoreFromDb()` für Start und Cloud-Abgleich · B: lassen | A |
| R4 | Einstellungen-Ansicht (U4 + U5) | A: nur die offene Seite zeichnen, Zähler aus `MASTER_LISTS`, `backup.js`/`cloudSync.js` teilen (`masterShare.js`, `dbView.js`) · B: nur teilen, weiter alles zeichnen · C: lassen | A |
| R5 | `core/db.js` (U6) | A: lassen · B: Hilfsfunktion je Transaktion, gleiches Verhalten ohne offene Datenbank | A |
| R6 | Reihenfolge der PRs | A: R3 + R2 (Daten, klein) → R4 → R1 (berührt fast alles, daher zuletzt), je eigener PR, ohne Konzept-Karte (nichts Sichtbares), selbst mergen bei grüner CI · B: R1 zuerst | A |

---

## 4. Ballistik

Umfang:
- Ansicht: `ui/ballistics.js` 204 (Bedienung, Startseiten-Info) und `ui/ballistics/` mit `view.js` 478 (Rechner, Ergebnis, Schusstafel), `reticle.js` 339 (Absehen, Vollbild), `truing.js` 233 (Abgleich), `dope.js` 212 (Messpunkte), `weatherDialog.js` 136, `dopeCardExport.js` 111, `calcState.js` 86 (gemerkte Eingaben).
- Eintrag → „Für die Ballistik“: `ui/entryDope.js` 141. HTML: `views/ballistics.html` 180.
- Kern: `core/ballistics/` mit 11 Modulen, zusammen 1.700 Zeilen (`reticleDraw.js` 465, `hold.js` 312, `dopeCard.js` 194, `shots.js` 185, `trajectory.js` 126, `truing.js` 114 …), dazu `core/combos.js`, `core/optics.js`, `core/reticles.js`.
- Tests: 7 Unit-Testdateien `ballistics*.test.js` sowie `combosDope`, `optics`; E2E `e2e/ballistics.spec.js` (16 Tests).

**Gesamturteil: gut wartbar, mit drei Schwächen in der Ansicht.**
- Der Kern ist sauber nach Themen getrennt (Flugbahn, Atmosphäre, Halten, Absehen, Abgleich, Wetter, Tafel), hat keine Kreise und ist dicht getestet.
- Die Ansicht ist schon nach Themen in Module geteilt. Es bleiben:
  - ein Import-Kreis, weil die Teilmodule zurück in `view.js` greifen;
  - viel Text-Logik (Richtung, Klicks, Haltewerte) im UI statt im Kern, dadurch ohne Unit-Tests und mehrfach vorhanden;
  - die Schusstafel wird zweimal gebaut, einmal am Bildschirm und einmal für Bild/Druck.

Alle Befunde ändern nichts Sichtbares.

### B1 Import-Kreis `view.js` ↔ Teilmodule – ✅ (#221)

Klein.
- `view.js` importiert `dope.js`, `truing.js` und `reticle.js`, um sie zu zeichnen.
- Diese greifen zurück in `view.js`:
  - `renderBallisticsView` bzw. `update` zum Neuzeichnen, auch aus `weatherDialog.js`;
  - `compute`, die Rechnung mit dem Wetter des Rechners;
  - `addLine` und `holdTag`.
- `madge` zählt dafür 4 der 13 Kreise.
- Empfehlung:
  - `compute` und `update` nach `calcState.js`, das Neuzeichnen über `refreshView('ballistics')` (Router, #219).
  - `addLine` als allgemeiner Baustein nach `ui/dom.js`.
  - `holdTag` in den Kern (→ B2).
  - Danach importiert kein Teilmodul mehr `view.js`.
- Umgesetzt (#221):
  - `compute` und `update` stehen in `calcState.js`; Neuzeichnen überall über `refreshView('ballistics')`.
  - `addLine(parent, text, cls)` steht in `ui/dom.js` und ersetzt dieselben vier Zeilen auch in `weatherDialog.js`, `master/combos.js`, `itemPage.js` (2×), `entryView.js` und `proof.js`.
  - `holdTag` steht im neuen `core/ballistics/text.js` (mit Unit-Test); L2 baut darauf auf.
  - `madge`: 13 → 9 Kreise, in der Ballistik keiner mehr.
  - Geprüft: 2.305 Zustände des Rechners und seiner Dialoge (alle Katalog-Optiken und drei eigene, Ausgaben, Wind, Winkel, Druckblatt, Abgleich) mit gleichem HTML vor und nach dem Umbau, 10 Bilder ohne Unterschied.

### B2 Ergebnis-Texte im UI, gleiche Formatierer mehrfach – ✅ (#223)

Mittel.
- Die Texte der Ergebnis-Kästen werden im UI zusammengesetzt, ohne Unit-Test:
  - `holdBox`, `outBox`, `holdOnlyBox` in `view.js`: „▲ 30 Kl. + Marke 2,1“, „Klicks hoch · 0,8 mrad · 8 cm“, „X 4,2 MOA tief · 3,3 L“;
  - Zeilen der Messpunkte und der Abgleich-Vorschau.
- Dieselben kleinen Formatierer stehen mehrfach:
  - Richtung mit Pfeil bzw. Seite (`▲/▼`, `R/L`) an rund 15 Stellen in 5 Dateien: `view.js`, `reticle.js`, `dope.js`, `truing.js`, `dopeCard.js`;
  - `holdText` und `clk` in `view.js` sind wortgleich mit `hold` und `clk` in `core/ballistics/dopeCard.js`;
  - die BDC-Zeile („…, Ziel 0,3 unter den Punkt“) steht 2× in `view.js`;
  - Vorzeichen-Text `signed` steht nur in `truing.js`.
- Empfehlung: `core/ballistics/text.js` mit den Formatierern (`clickText`, `holdText`, `holdTag`, `signed`, `bdcText`) und den Texten der Ergebnis-Kästen als reine Funktionen, dazu Unit-Tests.
  - Das UI baut nur noch die Elemente.
  - `dopeCard.js` nutzt dieselben Formatierer.
- Umgesetzt (#223):
  - `core/ballistics/text.js` (175 Zeilen) enthält die Formatierer (`dirMark`, `clickText`, `holdText`, `signed`, `magText`, `turretClicksText`, `bdcText`), die Schilder am X (`holdTag`, `markTag`, `turretTag`), die Ergebnis-Kästen (`holdBoxText`, `holdOnlyText`, `turretBoxText`) sowie Messpunkt- und Abgleich-Texte.
  - `view.js` baut alle Kästen mit einer Funktion `resultBox` (vorher drei) und hat 335 statt 478 Zeilen.
  - 21 Unit-Tests in `tests/ballisticsText.test.js`.
  - Die Sätze der Abgleich-Vorschau (`renderTrueResult`) bleiben im UI: Sie stehen nur dort und enthalten außer den gemeinsamen Formatierern keine Logik zur Anzeige.
  - Die Kontrolltabelle im Kombinations-Formular schreibt Klicks weiter als „24 ↑“ (eigene Darstellung, sichtbar, deshalb nicht angeglichen).

### B3 Schusstafel zweimal gebaut, Rechnung mit Rechner-Wetter 3× – ✅ (#223)

Mittel.
- Die Zeilen der Schusstafel entstehen zweimal mit derselben Logik:
  - am Bildschirm: `renderTable` in `view.js`;
  - für Bild und Druck: `buildDopeCard` in `core/ballistics/dopeCard.js`.
  - Gleich sind Haltewerte aus `holdOutput`, Zero-Stop „+“, Klicks mit Richtung, m/s und J. Verschieden sind nur die Spalten: Reihenfolge und die Zusatzspalte „je 1 m/s“.
  - Eine Änderung an der Tafel muss deshalb an zwei Stellen gleich gemacht werden.
- Die Rechnung mit Wetter und Winkel des Rechners steht 3× (`view.js` `compute`, `dopeCardExport.js`, `truing.js` Vorschau-Tafel), jeweils mit eigener Umsetzung von `weatherOf` auf `{ tempC, pressureHpa, humidity }`.
- Empfehlung:
  - Eine Zeilenfunktion im Kern (z. B. `dopeTableRow(row, optic)`) für Bildschirm und Bild/Druck; die Spalten wählt jeder Aufrufer.
  - Ein `computeFor(combo, ranges, { wind })` in `calcState.js` für alle drei.
- Umgesetzt (#223):
  - `dopeTableRow(row, optic)` in `core/ballistics/dopeCard.js` liefert alle Texte einer Zeile; Bildschirm und Bild/Druck wählen nur noch die Spalten.
  - Statt `computeFor`: `shotConditions(combo, ranges, wind)` in `calcState.js` für alle drei Rechnungen. Grund: Die Vorschau des Abgleichs rechnet mit zwei eigenen Grundlagen (vorher/nachher), gleich sind nur die Bedingungen.
  - `mradToUnit` steht in `core/optics.js` (vorher je eine Kopie in `hold.js` und `dopeCard.js`).

### B4 Bedienung zentral, tote Weiterleitungen – ✅ (#222)

Klein.
- `bindBallisticsEvents` (130 Zeilen) bindet nicht nur den Rechner, sondern auch die Dialoge Messpunkt, Abgleich, Wetter und das Absehen-Vollbild.
  - Dafür exportieren diese Module ihre Innereien, z. B. `dp`, `switchDopeUnit`, `renderDopeDialog`, `toggleTruePoint`, `weatherDialogOk`.
  - Sonst bindet in der App jeder Bereich seine Knöpfe selbst.
- `ui/ballistics.js` reicht `closeDopeDialog`, `closeReticleModal`, `closeTrueDialog` und `closeWeatherDialog` weiter. Seit `ui/modal.js` (Zurück-Taste/Escape zentral) nutzt das niemand mehr; dasselbe gilt seit #219 für `renderBallisticsView`.
- `bindBallisticsEvents(goToCombos, goToFeatures)` bekommt zwei Rückrufe, nur um den Router nicht zu importieren. Das ist seit `ui/router.js` unnötig.
- Empfehlung:
  - Jedes Teilmodul bindet seine Knöpfe selbst (`bindDopeEvents`, `bindTruingEvents`, `bindWeatherEvents`, `bindReticleEvents`); `ballistics.js` ruft sie auf.
  - Die Weiterleitungen und Rückrufe entfallen.
- Umgesetzt (#222):
  - `bindDopeEvents`, `bindTruingEvents`, `bindWeatherEvents`, `bindReticleEvents` und `bindDopeCardEvents` stehen in ihren Teilmodulen; deren übrige Bedien-Funktionen sind nicht mehr exportiert.
  - `bindBallisticsEvents()` ohne Rückrufe steht in der Liste in `main.js`. Der Rechner öffnet Kombination und Funktions-Seite selbst über `itemPage.js` und den Router.
  - Die 5 Weiterleitungen in `ui/ballistics.js` sind weg.

### B5 Kleinkram – ✅ (#222)

Klein.
- Einheit der Optik `optic && optic.unit === 'moa' ? 'moa' : 'mrad'` an 5 Stellen. Die Umrechnung `unitMrad` steht 2× (`dope.js`, `entryDope.js`).
- `refs()` (Waffen, Optiken, Munition aus dem Store) steht 3×: `calcState.js`, `master/combos.js`, `entryDope.js`.
- „Kombination im Store ersetzen und speichern“ steht 4× (`dope.js` 2×, `truing.js`, `entryDope.js`).
- Der Alias `clickOf = usableClick` in `dope.js` wird von `truing.js` mitbenutzt.
- Der Kommentar über `refs` in `calcState.js` gehört zu einer früheren Funktion.
- `weatherLine(w)` liest `state.humidity` statt aus `w`.
- Empfehlung:
  - `opticUnit(optic)` und `unitMrad(unit)` nach `core/optics.js`.
  - `refs` an einer Stelle.
  - `saveCombo(next)` (ersetzen und speichern) an einer Stelle.
  - Alias und Kommentar weg; `weatherOf` liefert, ob die Feuchte gesetzt ist.
- Umgesetzt (#222):
  - `opticUnit` und `unitMrad` in `core/optics.js` (mit Unit-Test).
  - Neues Modul `ui/comboStore.js`: `comboRefs()` und `saveCombo(next)` für Stammdaten, Rechner und Eintrag.
  - `weatherOf` liefert `humiditySet`; `weatherText(w)` ersetzt die doppelte Angabe „(Fleck)“/„(online 14:30)“.
  - Alias `clickOf` und der falsche Kommentar sind weg.
- Nicht hier: Die Klassen der Umschalt-Knöpfe (gold = aktiv) sind seit 2026-12-25 vereinheitlicht (`.chip`/`.chip-on`).

### B6 Kern `core/ballistics/` – ➖ bleibt so (L4 A)

- `reticleDraw.js` (465) und `hold.js` (312) sind die größten Kern-Module.
- Beide sind fachlich zusammenhängend: Absehen zeichnen bzw. Haltewerte. Beide sind dicht getestet (`ballisticsReticle`, `ballisticsHold`).
- Eine Teilung brächte nur mehr Dateien.

### Entscheidungen – ✅ (Nutzer 2026-12-23: „mach das nach deiner Empfehlung“, L1–L5 je A)

| # | Frage | Optionen | Empfehlung |
|---|---|---|---|
| L1 | Import-Kreis (B1) | A: `compute`/`update` nach `calcState.js`, Neuzeichnen über `refreshView`, `addLine` nach `dom.js`, `holdTag` in den Kern · B: lassen | A |
| L2 | Texte und Schusstafel (B2 + B3) | A: `core/ballistics/text.js` (Formatierer + Texte der Ergebnis-Kästen) und eine Zeilenfunktion für die Tafel (Bildschirm + Bild/Druck), `computeFor` für die Rechnung, mit Unit-Tests · B: nur die Formatierer zusammenlegen · C: lassen | A |
| L3 | Bedienung und Kleinkram (B4 + B5) | A: jedes Teilmodul bindet seine Knöpfe selbst, Weiterleitungen und Rückrufe weg, Kleinkram zusammenlegen · B: nur Kleinkram · C: lassen | A |
| L4 | Kern (B6) | A: lassen · B: `hold.js` und `reticleDraw.js` teilen | A |
| L5 | Reihenfolge der PRs | A: L1 → L3 → L2 (Texte zuletzt, sie setzen auf den bereinigten Modulen auf), je eigener PR, ohne Konzept-Karte (nichts Sichtbares), Bildvergleich der Ballistik-Ansicht, selbst mergen bei grüner CI · B: alles in einem PR | A |

---

## 5. Sensor und Import (MantisX, Laser)

Umfang:
- Kern: `mantisImport.js` 414, `laserWall.js` 289, `sensor.js` 278, `importUndo.js` 161, `laser.js` 145, `laserImport.js` 124, `moveRun.js` 106, `mantisShots.js` 92, `laserCatalog.js` 35 (nur Daten).
- Ansicht: `sensor.js` 323 (Karte „MantisX“ im Erfassen), `mantisImport.js` 245 (beide CSV-Karten), `importUndo.js` 154, `laserView.js` 141, `moveRun.js` 113, `mantisShotsView.js` 81, `master/laserTargets.js`.
- Tests: 7 Unit-Testdateien (`sensor`, `mantisImport`, `mantisShots`, `laserImport`, `laserWall`, `moveRun`, `importUndo`), 4 E2E-Dateien (`mantisImport`, `laserImport`, `laserTargets`, `importUndo`).

**Gesamturteil: gut wartbar.**
- Lesen, Planen und Schreiben sind getrennt: Der Kern plant nur, das UI schreibt. Beide Importe teilen sich Planung, Karte und „Rückgängig“.
- Die Regeln (schon importiert, gelöscht, von Hand eingetragen, im Editor offen) sind dicht getestet.
- Schwächen:
  - `core/mantisImport.js` ist mit dem zweiten Import (Laser) zur Sammeldatei geworden.
  - Die Import-Texte je Tag stehen im UI, ohne Unit-Test.
  - Die Karte im Erfassen hängt an 2 der 9 verbliebenen Import-Kreise.

M1–M6 ändern nichts Sichtbares. Nur M7 ist sichtbar.

Vergleichslauf für die Umbauten: 145 Zustände der Importe, der Karte im Erfassen, der Eintragsansicht, des Verschiebens und von „Rückgängig“ (HTML, Eingaben und Datenbankinhalt) sowie 15 Bilder, jeweils vor und nach dem Umbau.

### M1 `core/mantisImport.js` mischt fünf Themen – ✅ (#226)

Mittel.
- In der Datei stehen:
  - CSV lesen und den Export erkennen (MantisX und Laser),
  - Zeit und Datum,
  - MantisX-Sessions → Durchgänge,
  - Import planen (für beide Quellen) samt Merkliste gelöschter IDs,
  - Texte, Waffen-Zuordnung und das einmalige Nachtragen der Namen (`fillImportName`).
- Folge: `laserImport.js` importiert aus dem MantisX-Import, `trash.js` und `sessionStore.js` ebenso, obwohl sie mit CSV nichts zu tun haben. `MANTIS_DELETED_META_KEY` wird nur weitergereicht (steht in `journal.js`).
- Empfehlung, drei Dateien:
  - `core/sensorCsv.js`: CSV, Export erkennen, Zeit/Datum, Zeilen je Session (→ M2).
  - `core/mantisImport.js`: nur noch MantisX-Sessions → Durchgänge, gleich aufgebaut wie `laserImport.js`.
  - `core/sensorImportPlan.js`: bekannte und gelöschte IDs, Waffe zuordnen, planen, Texte, `fillImportName`.
- Die Funktionen bleiben unverändert.
- Umgesetzt (#226): `sensorCsv.js` 119, `mantisImport.js` 53, `sensorImportPlan.js` 258 Zeilen (vorher zusammen 410 in einer Datei).
  - `trash.js` nimmt `MANTIS_DELETED_META_KEY` direkt aus `journal.js`, die Weiterleitung ist weg.
  - Die Unit-Tests bleiben in `mantisImport.test.js`: Sie prüfen die Kette CSV → Durchgang → Plan mit gemeinsamen Testdaten. Geändert sind dort nur die Importe, keine Erwartung.

### M2 Sessions einlesen: gleicher Ablauf 2× – ✅ (#226)

Klein.
- `readMantisSessions` und `readLaserSessions` enthalten denselben Rahmen: Schüsse je Session-ID sammeln, ID und Startzeit prüfen, doppelte IDs überspringen, Datum bestimmen, nach Startzeit sortieren.
- Verschieden sind nur die Spalte der Startzeit, das ID-Präfix und der Bau des Durchgangs.
- Empfehlung: `readExportSessions(sessionRows, shotRows, { startColumn, build })` in `core/sensorCsv.js`; beide Leser liefern nur noch `build`.
- Umgesetzt (#226) wie empfohlen; `laserImport.js` hängt nicht mehr am MantisX-Import.

### M3 Import-Karte: Abfragen auf „Laser“ und Texte im UI – ✅ (#227)

Mittel.
- `createCsvImport` in `ui/mantisImport.js` ist gemeinsam, fragt aber innen an 7 Stellen nach der Quelle: Pflichtdatei, Leser, Tutorials, unbekannte Scheiben, Bedienung.
- `describeDay` („neu, 3 Durchgänge, 2 schon importiert …“) hat rund 10 Fälle, steht im UI und ist nur über E2E geprüft. Die Höchstzahl „30“ steht dort fest im Text statt aus `MAX_SENSOR_RUNS`.
- Empfehlung:
  - Die Unterschiede als Angaben je Quelle übergeben (`read`, `needsShots`, `extras`), wie bei den Funktions-Schaltern. Der gemeinsame Teil kennt dann keine Quelle mehr.
  - `describeImportDay(day)` neben `describeMantisPlan` in den Kern, mit Unit-Tests und `MAX_SENSOR_RUNS`.
- Umgesetzt (#227):
  - `createCsvImport` bekommt je Programm `read`, `needsShots` bzw. `withoutShots` und `extras`; keine Abfrage auf „laser“ mehr. Tutorials und neue Scheiben stehen gesammelt in `createLaserExtras`.
  - `describeImportDay(day)` in `core/sensorImportPlan.js`, 4 Unit-Tests, Höchstwert aus `MAX_SENSOR_RUNS`.

### M4 Kleine Doppelungen – ✅ (#225)

Klein.

| Was | Stelle | Empfehlung |
|---|---|---|
| „Eingetragene Durchgänge“ (`filter(r => !isEmptySensorRun(…))`) | 10× in 7 Dateien, teils mit und teils ohne `createSensorRun` | `filledRuns(list)` in `core/sensor.js` |
| Geänderten Eintrag speicherfertig machen (`meta` + `toStoredSession(cloneSessionToEditor(…))`) | 2× gleich: `mantisImport.js`, `moveRun.js` | eine Funktion in `core/session.js` |
| Fehlerbild-Code prüfen (gleiche Regel) | `normalizeSensorProblems` und `normalizeMantisProblemCode` | die zweite in der ersten nutzen |
| Zahl mit höchstens n Stellen und Komma | `plain` in `mantisShotsView.js`, `formatSensorSeconds`, `formatMm1` | eine Funktion in `core/format.js` (offen aus Bereich 1) |
| Texte aus dem Import („MantisX-Import · Ø Ziehzeit …“) | `describeImportExtras`, `describeLaserExtras` in `ui/sensor.js` | neben `describeSensorRun` in den Kern, mit Unit-Test |
| Kommentar an falscher Stelle | „Vorschläge für den Namen …“ über `SENSOR_PROBLEM_LABELS` in `constants.js` | verschieben |

- Umgesetzt (#225):
  - `filledRuns(list)` in `core/sensor.js` an allen 10 Stellen; `isEmptySensorRun` prüft jetzt auch ungeprüfte Angaben, das Normalisieren davor entfällt.
  - `rebuildSession(original, state, nowIso)` in `core/session.js` für Import und Verschieben.
  - `formatUpTo(v, digits)` in `core/format.js`; `formatMm1` und `formatSensorSeconds` nutzen es.
  - `describeImportExtras` steht in `core/sensor.js`, mit Unit-Test.
  - Fehlerbild-Code nur noch in `normalizeMantisProblemCode`; Kommentar in `constants.js` verschoben.

### M5 Import-Kreise und Rückruf – ✅ (#225)

Klein.
- `ui/moveRun.js` importiert `editor.js`, um nach dem Verschieben neu zu zeichnen. `sensor.js` öffnet `moveRun.js` und wird selbst von `editor.js` gezeichnet.
- `sessionStore.js` und `ammo.js` importieren `editor.js` nur wegen `renderDatalists` (Vorschläge für den Bewerbsnamen). In `ammo.js` ist der Aufruf wirkungslos: Die Liste hängt nur an den Einträgen, nicht an der Munition.
- `ui/importUndo.js` bekommt `refreshAfterMasterImport` über einen Rückruf (`setImportUndoRefresh`), um einen Kreis mit `masterShare.js` zu vermeiden.
- Empfehlung:
  - „Erfassen“ meldet sein Zeichnen beim Router an; `moveRun.js` ruft `refreshView('editor')`.
  - `renderDatalists` nach `sessionStore.js`, der Aufruf in `ammo.js` entfällt.
  - `refreshAfterMasterImport` in ein eigenes kleines Modul. Backup, Cloud, Stammdaten-Datei und „Rückgängig“ rufen es direkt, der Rückruf entfällt.
- An einer Kopie gemessen: `madge` 9 → 6 Kreise, das neue Modul erzeugt keinen neuen.
- Umgesetzt (#225):
  - „Erfassen“ meldet sein Zeichnen beim Router an, `moveRun.js` ruft `refreshView('editor')`. Der nie genutzte Rückruf `onMoved` ist weg.
  - Die Vorschläge für den Bewerbsnamen füllt `renderSessionViews` in `sessionStore.js`.
  - `refreshAfterMasterImport` steht in `ui/masterRefresh.js`; Backup, Cloud, Stammdaten-Datei und „Rückgängig“ importieren es direkt.
  - `madge`: 9 → 6 Kreise (Erfassen 3, Eintrag/Export 2, Cloud 1).

### M6 Zeichnung der Laser-Scheiben in der Eintragsansicht – ✅ (#225)

Klein.
- `ui/laserView.js` enthält den Laser-Bereich des Eintrags (Wand, Legende, Zeiten) und dazu rund 75 Zeilen reine Scheiben-Zeichnung. Die Stammdaten-Übersicht der Laser-Scheiben importiert deshalb aus der Eintragsansicht.
- Empfehlung: Zeichnung nach `ui/laserSheet.js`, wie `ui/targetSvg.js` für die Ringscheiben.

### M7 Laser Academy und MantisX beim Bearbeiten nicht getrennt – ✅ (#228, sichtbar)

Mittel.
- Laser Academy und MantisX sind zwei verschiedene Programme mit eigenen Exporten. Beim Import trennt die App sie (eigene Funktion, eigene Karte, eigene Einträge), beim Bearbeiten nicht: Beide benutzen dieselbe Karte.
- Folgen (in der App bzw. am Kern nachgestellt):
  - Karte, Häkchen, Hinweistext und Rückfragen sagen auch bei Laser-Einträgen „MantisX“. Tagebuch, Ansicht und Grafik sagen richtig „Laser Academy“.
  - „Durchgang verschieben …“ bietet Einträge der jeweils anderen Software an. Ein gemischter Eintrag heißt danach „MantisX“.
  - „+ Durchgang hinzufügen“ legt im Laser-Eintrag einen MantisX-Durchgang an.
  - Laser-Durchgänge zeigen das Feld „Ø Score 0–100“, das es nur bei MantisX gibt.
- Die zugeklappte Karte zählt leere Durchgänge mit: Direkt nach dem Setzen des Häkchens steht dort „1 Durchgang“.
- Empfehlung: Laser-Einträge bekommen beim Bearbeiten eine Karte „Laser Academy“ ohne Score-Feld und ohne „+ Durchgang hinzufügen“. Verschieben nur innerhalb derselben Software. Im Kartenkopf zählen nur eingetragene Durchgänge. Vor dem Bau ein Bild (Konzept-Karte).
- Freigabe (Nutzer 2026-12-23, Konzept-Bild): 1 A Felder Übung, Schuss, Dauer · 2 A schon vermischte Einträge stehen lassen.
- Umgesetzt (#228):
  - `isLaserEntry` und `getSensorPrefix` in `core/sensor.js`; Karte, Häkchen, Hinweis und Rückfragen richten sich danach.
  - Laser-Durchgang ohne „Ø Score“ und „Zeit ist“. Ausnahme: Wurde dort früher von Hand etwas eingetragen, bleiben alle Felder sichtbar, damit der Wert änderbar ist.
  - `core/moveRun.js` lässt als Ziel nur Einträge ohne Durchgänge des anderen Programms zu. Vermischte Einträge sind kein Ziel, lassen sich aber je Durchgang trennen.
  - Kartenkopf zählt über `filledRuns`.
- Dabei aufgefallen, nicht geändert (→ G8 in Bereich 6):
  - „Neuer Eintrag“/„Als Vorlage“ aus einem Laser-Eintrag übernimmt das Häkchen. Der neue Eintrag hat dann leere „MantisX-Daten“ (nur bei eingeschaltetem MantisX).
  - Laser-Einträge ohne Ringtreffer zeigen als erste Kennzahl „– Ø Score“ statt „– Ø Ring“ (Karte, Grafik).

### M8 Bewusst so gelassen – ➖

- `planMantisImport` (rund 120 Zeilen): lang, aber ein durchgehender Ablauf mit gemeinsamem Zwischenstand, dicht getestet. Zerlegen hieße, diesen Stand durch viele Funktionen zu reichen.
- `core/laserWall.js` und `core/sensor.js`: je ein Thema, dicht getestet.
- Die zwei Import-Karten in `backup.html` (je rund 45 Zeilen HTML) sind ähnlich, unterscheiden sich aber in Texten und Zusatzfeldern. Eine Vorlage dafür wäre mehr Aufwand als Nutzen.
- Rechenzeit gemessen (Node, Cloud-Umgebung): Summen eines Eintrags mit 30 Durchgängen zu 60 Schuss 2 ms, Zielliste „Durchgang verschieben“ bei 300 Einträgen 80 ms. Kein Zwischenspeicher nötig.

### Entscheidungen – ✅ (Nutzer 2026-12-23: „mach alles so wie du es für korrekt und richtig empfindest“, N1–N5 je A)

| # | Frage | Optionen | Empfehlung |
|---|---|---|---|
| N1 | Import-Kern (M1 + M2) | A: teilen in `sensorCsv.js`, `mantisImport.js`, `sensorImportPlan.js`, gemeinsamer Einlese-Rahmen · B: nur den Einlese-Rahmen zusammenlegen · C: lassen | A |
| N2 | Import-Karte (M3) | A: Unterschiede als Angaben je Quelle, Tages-Texte in den Kern mit Unit-Tests · B: nur die Texte · C: lassen | A |
| N3 | Kleinkram, Kreise, Laser-Zeichnung (M4 + M5 + M6) | A: alles · B: nur Kleinkram · C: lassen | A |
| N4 | Laser Academy beim Bearbeiten (M7, sichtbar) | A: sauber trennen (eigene Karte ohne Score-Feld und ohne „+ Durchgang hinzufügen“, Verschieben nur innerhalb derselben Software), leere Durchgänge nicht zählen; vorher Bild zur Freigabe · B: nur die Bezeichnung · C: lassen | A |
| N5 | Reihenfolge der PRs | A: N3 → N1 → N2 → N4, je eigener PR; N1–N3 ohne Konzept-Karte (nichts Sichtbares), selbst mergen bei grüner CI · B: N1–N3 in einem PR | A |

---

## 6. Grafiken

Umfang: `core/canvas.js` (28) und `core/canvas/` (`icons` 383, `grid` 220, `plot` 200, `activity` 195, `header` 184, `style` 114, `report` 91, `shapes` 50), dazu `ui/export.js` 301, `ui/shotPlot.js` 462, `ui/targetSvg.js` 70, `ui/preview.js` 36 und die Schusstafel (`core/ballistics/dopeCard.js` 199). Zusammen rund 2.500 Zeilen.

**Fazit:** Gut wartbar. Die Bausteine sind klein, Schriften, Farben und Kasten liegen seit der ersten Runde in `style.js`. Es bleiben drei Doppelungen (Textkasten, Scheibe, PNG-Wege), eine lange Fallunterscheidung (Kennzahlen) und eine Datei mit mehreren Themen (`ui/shotPlot.js`). Die Grafiken haben kaum automatische Prüfungen.

### G1 Textkasten und Rahmen doppelt – ✅ (#232)

Mittel.
- `activity.js` (Eckdaten) und `report.js` (Bewerbsbericht) legen denselben Kasten an: Titel, Eckdaten-Zeile, Trennlinie, Fließtext. Zeilenhöhen (70/44/52), Ränder und Farben sind gleich, stehen aber 2× (Aufteilung und Zeichnen, je rund 45 Zeilen).
- Hintergrund, Wasserzeichen, Kopf und Kennzahlen folgen in 4 Grafiken von Hand aufeinander.
- Die Maße des Rasters (`x 50`, Breite `1820`, Kennzahlen ab `192`, Kasten ab `432`) stehen in 4 Dateien als Zahlen.
- Empfehlung: `canvas/textBox.js` (`layoutTextBox`, `drawTextBox`), `drawFrame(c, state, …)` und die Maße einmal in `style.js`.
- Umgesetzt: `textBox.js` (`layoutTextBox`, `drawTextBox`, `textBoxHeight`, `linesThatFit`), `frame.js` (`drawFrame`), Maße als `PAGE` in `style.js`. `report.js` 91 → 43 Zeilen, `activity.js` 192 → 110.

### G2 Kennzahlen-Zeile als lange Fallunterscheidung – ✅ (#232)

Klein.
- `drawSummaryBox` entscheidet je Wertungsart (Ringe, IPSC, Fallscheiben) und zeichnet im selben Zug, jede Spalte mit eigener Position (`colW * 1.5`, `2.5`, … `4.5`).
- Empfehlung: `getSummaryColumns(stats, state)` liefert die Spalten als Liste, das Zeichnen ist eine Schleife. Die Liste lässt sich ohne Grafik testen, das Zeichnen in `activity.js` nutzt dieselbe Schleife.
- Umgesetzt: `summary.js` mit `getSummaryColumns`, `getAwardColumns`, `getSensorColumns` und einer Zeichen-Schleife. `header.js` enthält nur noch den Kopf.

### G3 Ringscheibe an zwei Stellen gezeichnet – ✅ (#232)

Klein.
- `canvas/plot.js` (PNG) und `ui/targetSvg.js` (Bildschirm) enthalten dieselben Regeln: welcher Ring hell oder dunkel ist, wo Ringzahlen stehen, Papier- und Spiegelfarbe.
- Empfehlung: `describeTargetFace(face, R)` in `core/shotPlot.js` liefert Ringe, Zahlen und Farben; PNG und SVG zeichnen sie nur noch. Strichstärken und Treffergröße bleiben je Ausgabe eigen, damit sich kein Bild ändert.
- Die Laser-Ringscheibe (`ui/laserSheet.js`) bleibt eigen: anderes Maß (Bildpunkte), keine Ringzahlen.
- Umgesetzt wie empfohlen (`describeTargetFace`, `TARGET_COLORS`).

### G4 PNG-Wege dreifach – ✅ (#233)

Mittel.
- Grafik, Bewerbsbericht und Trefferbild haben in `ui/export.js` je eigene Fassungen von Erzeugen, Vorbereiten, Speichern und Ansehen (`withGraphic`/`withReport`/`withPlot`, `buildReport`/`buildPlot`, `downloadZoom`). Das Laden der Schriften steht 2×.
- `saveItem` erkennt die Grafik am Anzeigetext „PNG“.
- Empfehlung: Eine Tabelle der drei Bilder (`label`, `available`, `missing`, `build`), dazu je eine Funktion zum Vorbereiten, Speichern und Ansehen.
- Vorsicht: Das Teilen-Menü am iPhone öffnet nur direkt im Antippen. Vorbereitete Bilder müssen deshalb weiter ohne Warten verwendet werden.
- Umgesetzt:
  - Tabelle `IMAGES` in `ui/export.js` (301 → 213 Zeilen), dazu `withImage`, `saveImage`, `viewImage`.
  - `ui/download.js` (neu): Teilen, Download, Zeichenfläche → PNG. Backup, Stammdaten-Datei und Schusstafel brauchen `export.js` nicht mehr.
  - Die Knöpfe der Eintrag-Ansicht meldet `export.js` selbst an, der Import-Kreis mit `entryView.js` ist weg (`madge` 6 → 5).
  - Ein Bild, das noch entsteht, wird beim Antippen nicht ein zweites Mal erzeugt.
  - Geprüft: 112 Schritte (Handy und PC, auch mit Fehlern) vorher/nachher gleich, zwei neue E2E-Tests.

### G5 `ui/shotPlot.js` mischt vier Themen – ✅ (#234)

Mittel.
- 462 Zeilen: Dialog mit Bedienung per Finger, Rechnen am Arbeitsstand (Treffer setzen, neu werten, aus dem Link einsetzen, übernehmen), Import per Link, Auftrag für die KI-App in den Einstellungen.
- Das Rechnen steht im UI und ist nur über E2E geprüft, z. B. Serie aus dem Link, volle Runde, Grenzfälle von Hand.
- Empfehlung: Arbeitsstand nach `core/plotEdit.js` mit Unit-Tests, Link-Import und KI-Auftrag nach `ui/shotLink.js`. Der Dialog bleibt in `ui/shotPlot.js`.
- Umgesetzt:
  - `core/plotEdit.js` (neu): Arbeitsstand mit Setzen, Verschieben, Werten, Einsetzen aus dem Link, Anzeige-Texten und Ergebnis für den Eintrag. Jeder Treffer trägt Runde, Schuss, Lage und „von Hand“ selbst, das Zerlegen der Schlüssel `r:s` entfällt.
  - `core/shotLink.js`: `prepareStateForLink` (offener Eintrag oder neuer, passende Scheibe) und `acceptsLinkShots` statt zweimal derselben Prüfung.
  - `ui/shotLink.js` (neu): Link übernehmen (auch aus der Adresse, vorher in `main.js`), Text einfügen, Auftrag für die KI-App. `ui/shotPlot.js` 462 → 210 Zeilen.
  - Tippfehler behoben: „2 Grenzfallfälle“ → „2 Grenzfälle“.
  - 21 neue Unit-Tests. Geprüft: 114 Schritte im Dialog und beim Link vorher/nachher gleich (bis auf den Tippfehler), auch die gespeicherten Daten.
  - `madge`: 5 → 3 Kreise (Erfassen, Eintrag, Cloud je einer).

### G6 Kleinkram – ✅ (#231)

Klein.
- `wrapText` und `fitText` stehen in `core/competition.js`, gebraucht werden sie nur von den Grafiken. Die Schusstafel hat einen eigenen Umbruch (`wrap` in `dopeCard.js`). Empfehlung: `canvas/text.js`; `wrap` durch `wrapText` ersetzen, wenn der Bildvergleich gleich bleibt.
- `layoutActivityCard` wird über `core/canvas.js` weitergereicht, aber nirgends importiert. Das Feld `truncated` liest niemand.
- `icons.js`: Formen als lange `if`-Ketten je Waffe und Scheibe. Empfehlung: Teilen in `weaponIcon.js` und `targetIcons.js`, je Form eine Funktion in einer Tabelle, Umrisse als Punktlisten.
- `drawRoundsGrid` zeichnet eine Zeile in einer Schleife mit rund 90 Zeilen. Empfehlung: `drawRoundRow` herausziehen.
- Umgesetzt wie empfohlen:
  - `core/canvas/text.js` (`measureWith`, `wrapText`, `fitText`) mit eigenem Test. Die Schusstafel nutzt denselben Umbruch: gleiches Bild, nur ein überlanges einzelnes Wort läuft nicht mehr über den Rand.
  - `icons.js` (383) → `weaponIcon.js` (86) und `targetIcons.js` (231), je Form eine Zeile in einer Tabelle. Die Präzisionsscheibe ist keine Sonderlösung mehr. `outlinePath` und `circlePath` in `shapes.js`.
  - Weiterleitungen von `layoutActivityCard` und `computeGridLayout` sowie `truncated` entfernt.
  - Geprüft mit 365 Grafiken (alle Eintragsarten, Symbole, Scheiben, Raster, Berichte, Trefferbilder): pixelgleich.

### G7 Kaum automatische Prüfungen – ✅ (#232)

Mittel.
- Geprüft sind das Raster (`computeGridLayout`), der Zeilenumbruch, die Distanz im Kopf, die Angaben zum Trefferbild, die PNG-Dateinamen und dass die Vorschau überhaupt gezeichnet wird. Nicht geprüft sind Textkasten, Kürzen langer Notizen, „+ N weitere“ und die Kennzahlen je Wertungsart.
- Empfehlung: Unit-Tests für Aufteilung (G1) und Spalten (G2) mit fester Textbreite. Keine Bildvergleiche in der CI: Schriftglättung unterscheidet sich je Rechner. Für die Umbauten vergleiche ich Bilder vorher/nachher lokal.
- Umgesetzt: `tests/canvasLayout.test.js` (Textkasten, Bericht, Durchgänge und Notiz, Kennzahlen je Wertungsart) und die Scheibe in `tests/shotPlot.test.js`. K1 lokal mit 365 Grafiken verglichen: pixelgleich.

### G8 Aus Bereich 5 offen – ✅ (#230, sichtbar)

Klein.
- Laser-Einträge ohne Ringtreffer zeigen als erste Kennzahl „– Ø Score“. Den Score gibt es bei Laser Academy nicht. Empfehlung: „– Ø Ring“. Betroffen sind die Karte im Erfassen und die Grafik; Tagebuch und Ansicht lassen den leeren Wert schon weg.
- „Neuer Eintrag“ und „Als Vorlage“ aus einem Laser-Eintrag übernehmen das Häkchen, der neue Eintrag hat dann leere „MantisX-Daten“. Empfehlung: Häkchen bei Laser-Einträgen nicht übernehmen.
- Umgesetzt (#230): `getSensorKpis` und `pickTemplateFields`, mit Unit-Tests und E2E.

### G9 Bewusst so gelassen – ➖

- Schusstafel (`dopeCard.js`): eigenes helles Druck-Design, darum eigene Farben und Schrift.
- Schriften: Beim ersten Öffnen eines Eintrags sind alle benötigten Schriften geladen, erste und zweite Zeichnung sind gleich (nachgemessen).
- Rechenzeit einer Grafik (Cloud-Umgebung ohne Grafikkarte): 35–50 ms, auch mit 30 Durchgängen und langer Notiz. Nur ein einziges Wort mit 3.000 Zeichen braucht 230 ms. Kein Zwischenspeicher nötig.

### Entscheidungen – ✅ (Nutzer 2026-12-23: „ok“ zu K1–K6 je A, K5 ohne Bild vorab)

| # | Frage | Optionen | Empfehlung |
|---|---|---|---|
| K1 | Grafik-Bausteine (G1 + G2 + G3) mit Unit-Tests (G7) | A: Textkasten, Rahmen, Kennzahlen-Liste und Ringscheibe je einmal · B: nur Textkasten und Rahmen · C: lassen | A |
| K2 | PNG-Wege (G4) | A: eine Tabelle für die drei Bilder · B: lassen | A |
| K3 | Trefferbild-Dialog (G5) | A: Rechnen in den Kern mit Unit-Tests, Link-Import eigene Datei · B: nur den Link-Import trennen · C: lassen | A |
| K4 | Kleinkram (G6) | A: alles · B: ohne `icons.js` · C: lassen | A |
| K5 | Laser-Kennzahl und Vorlage (G8, sichtbar) | A: beides ändern · B: nur die Kennzahl · C: lassen | A |
| K6 | Reihenfolge der PRs | A: K5 → K4 → K1 → K2 → K3, je eigener PR; K1–K4 ohne Konzept-Karte (nichts Sichtbares), Bildvergleich vorher/nachher, selbst mergen bei grüner CI · B: alles in einem PR | A |

K1–K4 ändern nichts Sichtbares. Nur K5 ist sichtbar.

---

## Aus der ersten Runde: bewusst so gelassen – ➖

Übernommen aus der ersten Code-Analyse (2026-12-18/19, Datei entfernt, in der Git-Historie abrufbar).

- **Zahlen einlesen:** Parser mit eigener Vorverarbeitung bleiben neben `parseDecimal` (Gewicht „gr“, Geschwindigkeit mit Tausendertrennung, Bewerbsergebnis mit Tausenderpunkt, Kaliber-Text).
- **Runden:** `toFixed` in `combos.js`/`truing.js` statt `roundTo`, weil es bei ,5 anders rundet.
- **Mehrzahl-Texte:** Fälle wie „bleibt/bleiben“ laufen nicht über `plural()`.
- **Stammdaten-Tabelle `MASTER_LISTS`:** ohne Schützendaten (ein Datensatz, eigener Meta-Schlüssel) und ohne Teilen-Kategorien (`share.js`, eigene Auswahl und private Felder).
- **Stammdaten-Formulare:** Lesen, Füllen und Prüfen der Felder bleibt je Formular (Kaliber-Chips/Läufe der Waffen und Winkel der Optiken passen nicht in eine einfache Feldtabelle), ebenso die Bearbeitungs-ID je Art im `store`.
- **Eingabefelder:** seltene Varianten (andere Schrift oder Platzhalterfarbe) behalten eigene Klassen.
- **Grafik-Farben:** Canvas-Werte in `COLOR`, nicht die Tailwind-Palette (Canvas kann Tailwind-Klassen nicht lesen, die Werte stimmen nicht 1:1 überein). Einmalige Farben bleiben bei ihrem Bild. Schusstafel: siehe G9.
- **Löschen ohne „Rückgängig“:** endgültig löschen, Papierkorb leeren, Cloud-Daten löschen, Abmelden, Projekt entfernen.

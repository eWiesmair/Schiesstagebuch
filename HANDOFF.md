# HANDOFF
- **Datum:** 2026-12-18 | **Branch/Tag:** `claude/fervent-heisenberg-getjna` (PR #191 „Scheiben-Kaliber“, Basis main nach #190) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Scheiben-Kaliber (#191):** `core/targets.js` `sanitizeTarget`: fehlendes/leeres Kaliber = 9 mm (`DEFAULT_TARGET_CALIBER`), vorher Untergrenze 4 mm; gültig 4–13 mm; gespeicherte Werte (auch 4 mm) bleiben.
  - Verifiziert: Lint, 775 Unit-Tests (neu: Kaliber-Regeln in `tests/targets.test.js`), E2E 231 + 1 übersprungen.
- **#190 Exporte aufgeräumt:** 151 Funktionen/Konstanten in 65 Dateien ohne `export` (nur in der eigenen Datei gebraucht, auch nicht in Tests/E2E/Skripten); `isAuthorityFormOpen`, `isAmmoFormOpen` entfernt (unbenutzt).
  - Verifiziert: Lint (keine unbenutzten Funktionen), 774 Unit-Tests, E2E 231 + 1 übersprungen, `npm run test:firebase` lokal 14+14.
- **#189 3.7 Grafiken teilen:** PNG-„Speichern“ (Ergebnisgrafik, Bewerbsbericht, Trefferbild; PNG-Dialog und Vollbild) über `shareOrDownload` wie Backup/Schusstafel: Handy Teilen-Menü, PC Download-Ordner (Nutzerentscheid). Bilder werden beim Öffnen vorbereitet → Teilen-Menü startet im Antippen (iPhone).
  - Verifiziert: Lint, 774 Unit-Tests, E2E 231 + 1 übersprungen (neuer Test Teilen-Menü nur auf Touch), Screenshot vorher/nachher Pixel 7.
- **#188 3.6 Ereignisse verbinden:** Regel „jeder Bereich verbindet seine Bedienelemente selbst“ (`bind<Bereich>Events()` im Modul des Bereichs); `main.js` ruft alle aus `BIND_EVENTS` auf, Unterbereiche ruft ihr Bereich auf. `events.js` aufgeteilt: `ui/editorEvents.js` (Editor, Tastatur, Warnung beim Schließen), `bindExportEvents`, `bindDialogEvents`, `bindLogbookEvents`, `bindStatsEvents`, `bindBackupEvents`; `events.js` = `bindNavigationEvents` (Navigation, Escape). Verhalten gleich.
  - Verifiziert: Lint, 774 Unit-Tests, E2E 230/230, `npm run test:firebase` lokal 14+14.
- **#187 Paket D Grafik-Bausteine:** `core/canvas/style.js` – `FONT`, `font(weight, size, family)`, `COLOR` (wiederkehrende Farben mit Bedeutung), `drawPanel(c, { x, y, w, h, label, tabWidth })` (Kasten mit Reiter im Stil der Kopf-Grafik: Glanzkante, Rahmen am Reiter; Nutzerentscheid), `drawValue` (Kennzahl-Spalte). Alle vier Kästen (`header.js`, `report.js`, `activity.js`, `plot.js`) darüber; keine Schrift mehr als Text in `core/canvas/`.
  - Verifiziert: Lint, 774 Unit-Tests, E2E 230/230, Pixelvergleich aller 7 Grafik-Arten: Ergebnisgrafik Training/Bewerb gleich, übrige nur Reiter-Streifen geändert.
- **#186 Paket E Begriffe + Stilbausteine:** Texte sagen überall „Eintrag“ statt „Aktivität“ (Nutzerentscheid; MantisX-„Sessions“ bleiben, Code-Kommentare/Testnamen unverändert). `src/styles.css` `@layer components`: `.field-label` (116×), `.field-input` (101×, Hintergrund je Feld `bg-tactical-900`/`-950`), `.collapse-head`, `.collapse-row`. Klapp-Haken umbenannt `master-toggle/-chevron/-summary` → `collapse-toggle/-chevron/-summary` (src, e2e, css).
  - Verifiziert: Lint, 774 Unit-Tests, E2E 230/230, `npm run test:firebase` lokal 14+14 (Haken auch in `e2e-firebase/`), Pixelvergleich vorher/nachher (Stammdaten/Funktionen 0 Abweichung, sonst nur Textänderungen).
- **#185 Paket C Stammdaten-Listen an einer Stelle:** `core/masterLists.js` `MASTER_LISTS` (Meta-Schlüssel = store-Feld → `sanitize`, optional `merge`), `readMasterData(getMeta)` (Start `main.js`, `ui/cloudSync.js` `reloadFromDb`), `mergeBackupMasterList` (Backup-Import `ui/backup.js` `applyImport`, Schleife über `MASTER_LIST_KEYS`). `core/util.js` `sanitizeList` für alle 7 `sanitize…List`.
  - Verifiziert: Lint, Build, 774 Unit-Tests (neu `tests/masterLists.test.js`; `tests/dataConsistency.test.js` prüft Tabelle ↔ `SYNC_LIST_KINDS` und Backup-Import je Liste mit echtem Datensatz), E2E 230/230, `npm run test:firebase` lokal 14+14 grün.
- **#184 Paket B Hilfsfunktionen** (Nutzer: Reihenfolge B → C → E → D, ohne Konzept-Karte):
  - `core/util.js` (neu: `createId`, `parseDecimal`, `csvNumber`, `roundTo`, `mean`, `clampInt`); `core/format.js` + `cleanText`, `plural`, `toIsoDate`, `formatDayMonth`; `model.js` re-exportiert `createId`, `getTodayIso` = `toIsoDate(new Date())`.
  - `ui/dom.js` `addOption`/`fillSelect`/`addCurrentOption`/`CURRENT_OPTION`; `ui/persist.js` `persist(key, value)` für alle Meta-Speicherungen (Fehler → Hinweis); `ui/export.js` `shareOrDownload`.
  - Munition-Liste/Formular in `ui/master/ammo.js`, Editor-Auswahl in `ui/ammo.js`. 11 tote Exporte entfernt.
- **Code-Analyse mit Status:** `docs/Code-Analyse.md` (Fehler, Doppelungen, verschieden gelöste Abläufe, Schönheitsfehler, Pakete A–E). Nach jedem Paket Status-Spalte pflegen.
- **#183 Löschen überall gleich** – `ui/dialogs.js` `deleteWithUndo({ title, message, okLabel, remove, undo, done, undone })`: Rückfrage (Knopf nennt Aktion, Text endet „Danach kurz rückgängig machbar.“), danach Toast mit „Rückgängig“ (10 s); ohne `title` keine Rückfrage. `remove`/`undo` geben `false` zurück → kein Toast.
  - Eintrag löschen (Ansicht + Editor) und „Tagebuch leeren“: Rückgängig über `ui/trash.js` `restoreSessionsFromTrash(ids)` (`db.js` `dbRestoreFromTrash` nimmt jetzt auch eine Liste, eine Transaktion). War der Eintrag unverändert im Editor offen, steht er danach wieder im Editor.
  - Messpunkt (`ui/ballistics/dope.js`, `saveCombos` = `persist`), „Alle Treffer leeren“ (nur solange dieselbe Aktivität/Wertungsart offen), MantisX-Durchgang ✕ (ohne Rückfrage, nur Rückgängig, inkl. `mantisSkipped`).
  - Editor-Rückfragen (Wertungsart/Scheibe wechseln, Ablauf verkleinern, Ziele verringern) mit Knopf „Treffer entfernen“.
  - Bewusst anders: endgültig löschen/Papierkorb leeren, Cloud-Daten löschen, Abmelden, Projekt entfernen.
- **#182 Stammdaten löschen einheitlich:** `core/masterRemoval.js` (`REMOVAL_RULES`, `planMasterRemoval`, Sperre nur bei abhängigen Stammdaten: Waffe/Optik/Munition in Kombination, Scheibe in Ring-Wertungsmodus); `ui/master/common.js` `confirmRemoveMaster` für alle 9 Arten. Wiederherstellen = neue Journal-Änderung (kein Datenmodell geändert).
- **#181 F1–F5:** Escape nur über `closeTopOverlay()` (`ui/backButton.js` `OVERLAYS`), sonst `VIEW_FORMS`; `formatCount` (Tausenderpunkt); `escapeHtml(0)` → „0“.
- **#180 V4** Abgleich beim Backup-Import von Hand wählen (`planComboTruing`, `mergeComboDope`, Vorschau `ui/sharedImport.js`).
- **#179 E4** Schnappschuss vor jedem Import (`core/importUndo.js`, `ui/importUndo.js`, Meta `importUndo` gerätebezogen, 30 Tage).
- **#178** Zahlenformat in `core/format.js`; **#177** `ui/ballistics/` in 7 Module; **#176** Kontowechsel-Rückfrage u. a.
- **Ballistik Phase 0–3 fertig** (#160–#175): Rechenkern, Tafel, Absehen (VPA-2, VCO-1, 4A-I, VEP-CDR), Wetter, Messpunkte `dope`, Abgleich.

## Relevante Dateien
- `src/js/main.js` (`BIND_EVENTS`), `src/js/ui/editorEvents.js`, `src/js/ui/events.js`.
- `src/js/core/canvas/style.js` (Grafik-Bausteine), `src/js/core/canvas/*.js`.
- `src/styles.css` (Bausteine), `src/js/ui/collapsible.js`, `src/js/ui/setupCards.js` (`collapse-*`), `src/views/*.html`.
- `src/js/core/masterLists.js`, `tests/masterLists.test.js`, `tests/dataConsistency.test.js`.
- `src/js/core/util.js`, `src/js/core/format.js`, `src/js/ui/dom.js`, `src/js/ui/persist.js`, `src/js/ui/export.js` (`shareOrDownload`), `src/js/ui/master/ammo.js`, `tests/util.test.js`.
- `src/js/ui/dialogs.js` (`deleteWithUndo`, `openConfirm`, `showToast` mit `action`), `src/js/ui/trash.js` (`restoreSessionsFromTrash`), `src/js/core/db.js` (`dbRestoreFromTrash`).
- `src/js/ui/sessions.js` (`confirmDeleteSession`), `src/js/ui/events.js` (Tagebuch leeren, Alle Treffer leeren, Escape), `src/js/ui/sensor.js` (`removeSensorRun`), `src/js/ui/ballistics/dope.js` (`confirmDeleteDope`), `src/js/ui/editor.js`, `src/js/ui/discipline.js`.
- `src/js/core/masterRemoval.js`, `src/js/ui/master/common.js` (`confirmRemoveMaster`, `persist` → true/false), `tests/masterRemoval.test.js`.
- `docs/Code-Analyse.md`, README (Abschnitt „Löschen – überall gleich“, Doku-Tabelle).
- Import/Backup: `src/js/core/importUndo.js`, `src/js/ui/importUndo.js`, `src/js/ui/backup.js`, `src/js/core/combos.js`, `src/js/ui/sharedImport.js`.
- Ballistik: `src/js/ui/ballistics.js` + `ui/ballistics/*.js`, `src/js/core/ballistics/*.js`, `src/js/core/optics.js`, `src/js/core/reticles.js`.

## Entscheidungen & verworfene Ansätze
- **Kaliber:** keine Migration gespeicherter 4 mm (nicht von bewusst eingetragener 4 unterscheidbar).
- **Exporte:** `export` nur für Namen, die eine andere Datei (inkl. Tests) braucht. Ausnahme bleibt: Konstanten, die `tests/dataConsistency.test.js` über `import * as` durchsucht (`STORE_*` in `constants.js`).
- **3.7:** kein eigener „Teilen“-Knopf; „Speichern“ entscheidet nach Gerät (wie Backup). Vorher war „Teilen“ im PNG-Dialog per Test ausgeschlossen.
- **3.6:** neue Bedienelemente im Modul ihres Bereichs verbinden; neuer Bereich → `bind…Events` in `BIND_EVENTS` (`main.js`) eintragen.
- **Paket D:** Canvas-Farben bleiben eigene Werte in `COLOR` (Canvas liest keine Tailwind-Klassen); Schusstafel (`dopeCard.js`) bewusst eigene Gestaltung (Druckvorlage). Neue Grafik-Kästen: `drawPanel` + `FONT`/`COLOR`.
- **Paket E:** Stilbausteine nur für oft wiederholte Klassen; seltene Eingabe-Varianten bleiben inline. Neue Felder: `field-label`/`field-input` + Hintergrundklasse verwenden.
- **Paket C:** neue Stammdaten-Liste = Eintrag in `MASTER_LISTS` + `SYNC_LIST_KINDS` (Test erzwingt Gleichstand). Schützendaten, Teilen-Kategorien (`share.js`) und Import-Rückgängig bewusst nicht über die Tabelle (Sonderregeln bzw. generisch). Wertungsmodi/Scheiben werden beim Start jetzt mit den übrigen Stammdaten vor den Einträgen gelesen.
- **Paket B:** reine Umbauten ohne Verhaltensänderung; gespeicherte Daten bleiben gleich (`targets.js` `num`: leere Maße = Untergrenze; Kaliber seit #191 eigene Regel). Parser mit eigener Vorverarbeitung und `toFixed`-Rundung (`combos`/`truing`) bewusst nicht vereinheitlicht.
- **Löschen:** ein Helfer für alle Lösch-Abläufe (Nutzer: „vereinheitlichen auf eine saubere Lösung“, Toast-Rückgängig, „sperren, wenn sonst etwas kaputtgeht“). Einträge behalten zusätzlich den Papierkorb (30 Tage) als zweites Netz. Stammdaten ohne Papierkorb (kein DB/Backup/Sync-Umbau). Neue Stammdaten-Art: Regel in `REMOVAL_RULES`.
- MantisX-Durchgang ohne Rückfrage (häufige, kleine Aktion), nur Rückgängig. Rückgängig im Editor nur, solange dieselbe Aktivität offen ist (sonst würde es in eine andere schreiben).
- Escape = Zurück-Taste (eine Fenster-Liste, nur oberstes Fenster). Tausenderpunkt eigene Umsetzung (unabhängig von Sprachdaten).
- E4: nur betroffene Datensätze statt Vollkopie; V4: Abgleich immer von Hand wählen (Nutzerwunsch); vorhandene Dialoge wiederverwenden statt neue.
- Kontowechsel-Rückfrage nur bei anderem Konto/Projekt; Prisma: gemeinsame Regel `usableClick`; Messpunkt aus gelöschtem Eintrag bleibt (gekennzeichnet).
- Git-Historie mit alten echten Werten bleibt (F5 A); keine Besitzangaben ins HANDOFF, nur erfundene Testdaten.
- Phase 3: nur ein Wert wird abgeglichen (V0/BC auf Stand-Entfernungen nicht trennbar). VCO-1-Werte nur aus Herstellerunterlagen.
- Bisherige gelten: X = Ziel aufs X; `ballisticsCalc` gerätebezogen; + = hoch/rechts; Wind 3 Uhr = von rechts; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- **Code-Analyse offen** (Details `docs/Code-Analyse.md`, Abschnitt „Offene Punkte“): 3.4 Dialoge, 3.5 Formulare (besprechen); Rest: Code-Kommentare/Testnamen sagen teils noch „Aktivität“.
- **Nutzerentscheidung offen (3.1):** geänderte Stammdaten im Backup werden nicht übernommen (Gerät gewinnt), Einträge schon – X so lassen / Y neuerer gewinnt / Z Vorschau mit Häkchen.
- PNG-Teilen-Menü, Toast-Rückgängig, V4-Auswahl, Messpunkte/Abgleich, Tafel teilen/drucken, „Wetter holen“, Kontowechsel-Dialog nicht am echten Handy geprüft.
- E4: kein Schnappschuss vor Cloud-Einspielen. V4: übrige Kombinationsfelder bleiben beim Import wie auf dem Gerät.
- Abgleich nur Höhe; Seite/Wind, Turm-Faktor, Chrono-Serien fehlen (Phase 4). GEE/Jagd-Funktionen nicht gebaut.
- VPA-2-Maße aus Nutzer-Vorlage, VEP-CDR genähert, Sehfeld Constantine geschätzt. „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung, in der CI grün. MantisX-Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Code-Analyse-Aufträge abgeschlossen (Stand `docs/Code-Analyse.md`, Abschnitt „Offene Punkte“). Mit Nutzer besprechen: 3.4 Dialoge, 3.5 Formulare, Entscheidung 3.1 (X/Y/Z, Empfehlung Z).

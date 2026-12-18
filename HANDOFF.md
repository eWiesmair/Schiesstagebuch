# HANDOFF
- **Datum:** 2026-12-18 | **Branch/Tag:** `claude/fervent-heisenberg-getjna` (PR „Paket C: Stammdaten-Listen“, Basis main nach #184) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Paket C Stammdaten-Listen an einer Stelle:** `core/masterLists.js` `MASTER_LISTS` (Meta-Schlüssel = store-Feld → `sanitize`, optional `merge`), `readMasterData(getMeta)` (Start `main.js`, `ui/cloudSync.js` `reloadFromDb`), `mergeBackupMasterList` (Backup-Import `ui/backup.js` `applyImport`, Schleife über `MASTER_LIST_KEYS`). `core/util.js` `sanitizeList` für alle 7 `sanitize…List`.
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
- `src/js/core/masterLists.js`, `tests/masterLists.test.js`, `tests/dataConsistency.test.js`.
- `src/js/core/util.js`, `src/js/core/format.js`, `src/js/ui/dom.js`, `src/js/ui/persist.js`, `src/js/ui/export.js` (`shareOrDownload`), `src/js/ui/master/ammo.js`, `tests/util.test.js`.
- `src/js/ui/dialogs.js` (`deleteWithUndo`, `openConfirm`, `showToast` mit `action`), `src/js/ui/trash.js` (`restoreSessionsFromTrash`), `src/js/core/db.js` (`dbRestoreFromTrash`).
- `src/js/ui/sessions.js` (`confirmDeleteSession`), `src/js/ui/events.js` (Tagebuch leeren, Alle Treffer leeren, Escape), `src/js/ui/sensor.js` (`removeSensorRun`), `src/js/ui/ballistics/dope.js` (`confirmDeleteDope`), `src/js/ui/editor.js`, `src/js/ui/discipline.js`.
- `src/js/core/masterRemoval.js`, `src/js/ui/master/common.js` (`confirmRemoveMaster`, `persist` → true/false), `tests/masterRemoval.test.js`.
- `docs/Code-Analyse.md`, README (Abschnitt „Löschen – überall gleich“, Doku-Tabelle).
- Import/Backup: `src/js/core/importUndo.js`, `src/js/ui/importUndo.js`, `src/js/ui/backup.js`, `src/js/core/combos.js`, `src/js/ui/sharedImport.js`.
- Ballistik: `src/js/ui/ballistics.js` + `ui/ballistics/*.js`, `src/js/core/ballistics/*.js`, `src/js/core/optics.js`, `src/js/core/reticles.js`.

## Entscheidungen & verworfene Ansätze
- **Paket C:** neue Stammdaten-Liste = Eintrag in `MASTER_LISTS` + `SYNC_LIST_KINDS` (Test erzwingt Gleichstand). Schützendaten, Teilen-Kategorien (`share.js`) und Import-Rückgängig bewusst nicht über die Tabelle (Sonderregeln bzw. generisch). Wertungsmodi/Scheiben werden beim Start jetzt mit den übrigen Stammdaten vor den Einträgen gelesen.
- **Paket B:** reine Umbauten ohne Verhaltensänderung; gespeicherte Daten bleiben gleich (`targets.js` `num`: leer weiter = Untergrenze, obwohl fehlendes Kaliber so 4 mm wird). Parser mit eigener Vorverarbeitung und `toFixed`-Rundung (`combos`/`truing`) bewusst nicht vereinheitlicht. Nutzer-Entscheide für später: E = „Eintrag“ überall, D = Box im Stil der Kopf-Grafik.
- **Löschen:** ein Helfer für alle Lösch-Abläufe (Nutzer: „vereinheitlichen auf eine saubere Lösung“, Toast-Rückgängig, „sperren, wenn sonst etwas kaputtgeht“). Einträge behalten zusätzlich den Papierkorb (30 Tage) als zweites Netz. Stammdaten ohne Papierkorb (kein DB/Backup/Sync-Umbau). Neue Stammdaten-Art: Regel in `REMOVAL_RULES`.
- MantisX-Durchgang ohne Rückfrage (häufige, kleine Aktion), nur Rückgängig. Rückgängig im Editor nur, solange dieselbe Aktivität offen ist (sonst würde es in eine andere schreiben).
- Escape = Zurück-Taste (eine Fenster-Liste, nur oberstes Fenster). Tausenderpunkt eigene Umsetzung (unabhängig von Sprachdaten).
- E4: nur betroffene Datensätze statt Vollkopie; V4: Abgleich immer von Hand wählen (Nutzerwunsch); vorhandene Dialoge wiederverwenden statt neue.
- Kontowechsel-Rückfrage nur bei anderem Konto/Projekt; Prisma: gemeinsame Regel `usableClick`; Messpunkt aus gelöschtem Eintrag bleibt (gekennzeichnet).
- Git-Historie mit alten echten Werten bleibt (F5 A); keine Besitzangaben ins HANDOFF, nur erfundene Testdaten.
- Phase 3: nur ein Wert wird abgeglichen (V0/BC auf Stand-Entfernungen nicht trennbar). VCO-1-Werte nur aus Herstellerunterlagen.
- Bisherige gelten: X = Ziel aufs X; `ballisticsCalc` gerätebezogen; + = hoch/rechts; Wind 3 Uhr = von rechts; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- **Code-Analyse offen** (Details `docs/Code-Analyse.md`): E Tailwind-Klassen + „Eintrag“ überall; D Canvas-Box (Kopf-Grafik-Stil)/`FONT`; Abläufe 3.4–3.7 (Dialoge, Formulare, Ereignisse, Grafiken teilen) nach D besprechen.
- Fehlendes Scheiben-Kaliber wird beim Prüfen zu 4 mm (Untergrenze) statt 9 mm – nicht geändert (würde gespeicherte Scheiben ändern).
- **Nutzerentscheidung offen (3.1):** geänderte Stammdaten im Backup werden nicht übernommen (Gerät gewinnt), Einträge schon – X so lassen / Y neuerer gewinnt / Z Vorschau mit Häkchen.
- Toast-Rückgängig, V4-Auswahl, Messpunkte/Abgleich, Tafel teilen/drucken, „Wetter holen“, Kontowechsel-Dialog nicht am echten Handy geprüft.
- E4: kein Schnappschuss vor Cloud-Einspielen. V4: übrige Kombinationsfelder bleiben beim Import wie auf dem Gerät.
- Abgleich nur Höhe; Seite/Wind, Turm-Faktor, Chrono-Serien fehlen (Phase 4). GEE/Jagd-Funktionen nicht gebaut.
- VPA-2-Maße aus Nutzer-Vorlage, VEP-CDR genähert, Sehfeld Constantine geschätzt. „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung, in der CI grün. MantisX-Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Paket E: Begriff „Eintrag“ überall statt „Aktivität“/„Session“ in Texten (Nutzerentscheid), Tailwind-Klassen zusammenfassen (Feldbeschriftung 116×, Eingabefeld 7×, zwei Klapp-Kopf-Stile, `master-toggle` für Editor-Karten); Screenshots vorher/nachher. Danach D (Box im Stil der Kopf-Grafik, `FONT`). Entscheidung 3.1 (X/Y/Z) weiter offen.

# HANDOFF
- **Datum:** 2026-12-18 | **Branch/Tag:** `claude/fervent-heisenberg-getjna` (PR „Stammdaten löschen einheitlich“, Basis main nach #181) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Stammdaten löschen einheitlich** (Nutzer: Toast-Rückgängig + „sperren, wenn sonst etwas kaputtgeht“):
  - `core/masterRemoval.js` `planMasterRemoval(kind, id, store)`: Sperre, wenn Waffe/Optik/Munition in einer Kombination bzw. Scheibe in einem Ring-Wertungsmodus steckt (Hinweis nennt sie); gespeicherte Einträge sperren nie, Rückfrage nennt Anzahl (Waffe, Munition, Stand, Wertungsmodus). `describeRemovalBlock`/`describeRemovalQuestion`/`restoreRemoved`.
  - `ui/master/common.js` `confirmRemoveMaster({ kind, id, storeKey, label, name, note, isEditing, closeForm, rerender })` für alle 9 Arten (inkl. Verein, Behördenkontakt); Toast „X gelöscht“ mit „Rückgängig“ (10 s) → an alter Stelle wieder einfügen + speichern. Letzte Scheibe/letzter Wertungsmodus weiter nicht löschbar (Knopf ausgeblendet).
  - Cloud: Wiederherstellen ist eine neue Änderung (Journal-Eintrag ohne `d`, neuer als die Löschung) – kein Datenmodell geändert.
  - Verifiziert: Lint, Build, 761 Unit-Tests (`tests/masterRemoval.test.js`), E2E 226/226, Screenshots vorher/nachher (Rückfrage, Hinweis mit Rückgängig).
- **#181 F1–F5 aus der Code-Analyse** (Nutzer: ohne Konzept-Karte):
  - F1–F3 Escape: `ui/events.js` ruft `closeTopOverlay()` aus `ui/backButton.js` (gleiche Fenster-Liste `OVERLAYS` wie die Zurück-Taste, oberstes zuerst); ist keines offen → `VIEW_FORMS` der aktiven Ansicht (Stammdaten: alle 9 Formulare inkl. Scheibe/Optik/Kombination/Munition; Nachweis: Behördenkontakt). Stammdaten-Vorschau `sharedImportModal` schließt jetzt auch. Eigener Escape-Handler in `ui/record.js` entfernt. Munitionsformular schließt nur noch in den Stammdaten.
  - F4: `core/format.js` `formatCount` (Tausenderpunkt, ohne Browser-Sprachdaten) für Startseite, Backup-Anzahlen, Trainingsnachweis (vorher de-DE „12.345“ vs. de-AT „12 345“).
  - F5: `escapeHtml` mit `??` (0 → „0“); `core/ballistics/dopeCard.js` nutzt es statt eigener `esc`-Kopie.
- **#180 V4 Abgleich beim Backup-Import von Hand wählen** (Nutzer: 6B + 7A): `core/combos.js` `planComboTruing(local, incoming)` listet Kombinationen, deren `truing` oder `use`-Häkchen gemeinsamer Messpunkte abweichen (mind. eine Seite mit Abgleich; `newer` = file/local nach `truing.at`); `mergeComboDope(local, incoming, takeTruing)` übernimmt für gewählte IDs `truing` (inkl. `prev`) + `use`-Häkchen aus der Datei.
  - Auswahl in `ui/backup.js` `openTruingChoice` vor der Import-Frage über die vorhandene Vorschau `ui/sharedImport.js` (neu: Optionen `title`/`hint`/`okLabel`/`allowEmpty`, `item.statusLabel`; `share.js` `defaultShareSelection` beachtet `preselect`). Zeilen „dieses Gerät → Backup“: Abgleich, Abgeglichen am, Messpunkte verwendet; vorbelegt nur bei „Backup neuer“.
  - „Nichts Neues“ zählt abweichende Abgleiche mit; leere Auswahl + nichts sonst → „Nichts übernommen“. Import-Frage endet mit „„Rückgängig“ ist danach möglich.“ (E4 greift auch hier).
  - Verifiziert: Lint, Build, 755 Unit-Tests (neu in `tests/backup.test.js`), E2E 220/220 (2 neue V4-Fälle in `e2e/importUndo.spec.js`), Screenshots vorher/nachher.
- **#179 E4 Schnappschuss vor jedem Import:** `core/importUndo.js` (`buildImportUndo`, `planImportUndo` …, Fingerabdruck `journal.hashRecord`), `ui/importUndo.js` (`runImportWithUndo(label, work, {trashNew})`, `showImportToast`, `confirmImportUndo`). Alle Import-Wege (JSON-Backup, Stammdaten-Datei/Vorlage, MantisX/Laser). Meta `importUndo` (gerätebezogen, letzter Import, 30 Tage). Toast mit Aktion (`showToast(msg, {action})`) + Box `#importUndoBox`. Nur unveränderte Datensätze zurück; neue → Papierkorb, MantisX/Laser (`trashNew: false`) → entfernt. Abbruch mittendrin → automatisch zurück.
- **#178 Zahlenformat an einer Stelle** (V2): `core/format.js` `formatFixed` (nie „−0,0“), `formatPlain`, `formatMm1` ersetzen alle lokalen `de`/`fmt`/`fmtMm`; `unitShort` nur in `core/optics.js`. Eigenes Format bleibt: `core/shotPlot.js` `fmtMm`, Import-Parser `num`.
- **#177 `ui/ballistics.js` aufgeteilt** (V1): `ui/ballistics.js` = Einstieg (`bindBallisticsEvents`, `ballisticsHomeInfo`, Re-Exporte); `ui/ballistics/`: `calcState.js` (`state` als Live-Binding), `view.js`, `reticle.js`, `dopeCardExport.js`, `dope.js`, `truing.js`, `weatherDialog.js`. Zyklische Importe nur in Funktionen genutzt.
- **#176 Fixes F1–F4:** Kontowechsel-Rückfrage vor dem Abgleich (`isAccountSwitch`, `confirmAccountSwitch`), Prisma ohne Klicks (`usableClick`), Messpunkt „aus gelöschtem Eintrag“ (`dopeSourceLabel`), Scheibennamen „… + X“ wie Vorlage.
- **#175** Stammdaten: Munition zuerst (auch „Gespeicherte Daten“).
- **#174** Prisma Paragon 1x18 (SCPS-M10) mit VEP-CDR (`holdOnly`: nur Absehen, Tafel/Bild ohne Klick-Spalten, `drawCdr`).
- **#171–#173** VCO-1 nach Maßzeichnung + FFP-Ansicht; VPA-2-Nachbesserung (Kombiniert mit `turretClicks`, Schilder, SFP-Schnellwahl, Nacht, Ansichten); Beschriftung folgt dem Zahlen-Schalter (`markScale`).
- **#170** Startseite: Ballistik-Kachel neben Erfassen, Tagebuch als Zeile.
- **Ballistik Phase 0–3 fertig** (#160–#169): Trefferkorrektur, Stammdaten, Rechenkern (gegen py-ballisticcalc geprüft), Rechner + Tafel, Absehen-Grafik, Wetter per Knopf, Tafel als Bild/Druck, Messpunkte `dope` (Schema 7), Abgleich (wirksame V0 bzw. BC-Faktor), Messpunkt aus dem Trefferbild.

## Relevante Dateien
- `src/js/core/masterRemoval.js`, `src/js/ui/master/common.js` (`confirmRemoveMaster`), `confirmRemove…` in `ui/master/*.js`, `ui/ammo.js`, `ui/proof.js`; `tests/masterRemoval.test.js`, `e2e/master.spec.js`, `e2e/ballistics.spec.js`.
- `src/js/ui/events.js` (Escape → `closeTopOverlay`/`VIEW_FORMS`), `src/js/ui/backButton.js` (`OVERLAYS`, `closeTopOverlay` exportiert), `src/js/core/format.js` (`formatCount`, `escapeHtml`), `tests/format.test.js`, `e2e/master.spec.js`, `e2e/ballistics.spec.js`, `e2e/emptyApp.spec.js`.
- `src/js/core/cloudSync.js` (`isAccountSwitch`), `src/js/ui/cloudSync.js` (Rückfrage, `autoFullSync`, `startCloudSync`), `e2e-firebase/cloud.spec.js` (Test „Kontowechsel“).
- `src/js/core/combos.js` (`planComboTruing`, `mergeComboDope`), `src/js/ui/backup.js` (`openTruingChoice`, `confirmImport`), `src/js/ui/sharedImport.js` (Optionen), `tests/backup.test.js`.
- `src/js/core/importUndo.js`, `src/js/ui/importUndo.js`, `src/views/backup.html` (`#importUndoBox`), `src/views/dialogs.html` (Toast mit Aktion), `src/js/ui/dialogs.js` (`showToast` mit `action`), `tests/importUndo.test.js`, `e2e/importUndo.spec.js`.
- `src/js/core/format.js` (`formatFixed`, `formatPlain`, `formatMm1`, `formatGermanDecimal`).
- `src/js/ui/ballistics.js` (Einstieg) + `src/js/ui/ballistics/*.js` (siehe oben; Messpunkte in `dope.js`, Abgleich in `truing.js`).
- `src/js/core/ballistics/hold.js` (`usableClick`, `turretPart`, `combinedElevation`, `sfpTable`), `src/views/dialogs.html` (`#balDopeValueName`).
- `src/js/core/ballistics/entryDope.js` (`dopeSourceLabel`, `entryGroup`, `entryDopePoint`), `src/js/ui/entryDope.js`.
- `src/js/core/targets.js` (`TARGET_TEMPLATES`, `describeTargetScoring`), `public/vorlagen/stammdaten.json` (gleiche Namen).
- `src/js/core/ballistics/reticleDraw.js` (`drawVpa2`, `drawCdr`, `markScale`), `src/js/core/reticles.js`, `src/js/core/optics.js` (Katalog), `src/js/core/ballistics/truing.js`, `shots.js`, `dopeCard.js`, `src/js/core/combos.js`.
- Tests: `tests/cloudSync.test.js`, `tests/ballisticsHold.test.js`, `tests/ballisticsEntryDope.test.js`, `tests/targets.test.js`, `e2e/ballistics.spec.js` (Prisma-Dialog, gelöschter Eintrag), `e2e/master.spec.js` (Scheiben-Sortierung).
- Doku: `docs/Speicherkonzept.md` (Ebene 2 Schnappschuss, Ebene 4 Abbruch), `docs/Firebase-Sync-Konzept.md` („Nicht abgeglichen“: `importUndo`; 8.1 Kontowechsel), README (Import rückgängig, „Abgleich im Backup anders“, Dateibaum); `docs/Speicherkonzept.md` (customCombos-Zeile).

## Entscheidungen & verworfene Ansätze
- **Löschen:** Toast-Rückgängig statt Papierkorb für Stammdaten (kein DB/Backup/Sync-Umbau); sperren nur bei abhängigen Stammdaten, Einträge behalten ihre Angaben (ID + Name). Neue Stammdaten-Art: Regel in `REMOVAL_RULES` ergänzen.
- **F1–F3:** eine Fenster-Liste für Zurück-Taste und Escape (neues Fenster nur in `OVERLAYS` eintragen); Escape schließt nur das oberste Fenster, nicht alle. **F4:** Tausenderpunkt (wie bisher Startseite/Backup) statt de-AT-Leerzeichen; eigene Umsetzung, damit es nicht von den Sprachdaten abhängt.
- **F1 A:** Rückfrage nur, wenn der letzte Abgleich (Meta `cloudSync` uid/projectId) zu einem anderen Konto/Projekt gehörte; früher als „unbedeutend“ verworfen, jetzt Nutzerentscheid (neues leeres Konto bekam sonst still alle Daten).
- **F2 A:** gemeinsame Regel statt Sonderfall „Klicks = 0“ (weniger Code, neue Prisma-Optiken ohne Code).
- **F3 A:** Punkt behalten und kennzeichnen statt mitlöschen/nachfragen (Messung bleibt gültig, kein Datenmodell-Eingriff).
- **F4 B:** Name und Wertungszeile „+ X“ (Nutzerwunsch), Begriff „Mitte“ für den Mittelkreis bleibt intern (`innerLabel`).
- **V1 E1 A:** 7 Module nach Themen + Einstieg (statt 3 großer Teile); Zahlenformat als eigener PR (V2).
- **V2 E1 A:** alle Kopien in `core/format.js`; **E2 A:** „0,0“ statt „−0,0“.
- **E4:** nur betroffene Datensätze statt Vollkopie (1A, Speicher am Handy); alle Import-Wege (2A); Hinweis + Zeile, 30 Tage (3A); Bearbeitetes bleibt (4A); Papierkorb (5A) außer MantisX/Laser (Abweichung, siehe oben). Kein neuer Dialog/Store: `openConfirm`, Papierkorb, `dbPutSessions`/`dbSetMeta` (Journal/Sync automatisch) wiederverwendet.
- **V4 6B + 7A:** immer von Hand wählen statt „neuerer gewinnt“ (Nutzerwunsch); Backup-Wahl bringt `truing` + `use`-Häkchen (sonst passt der Abgleich nicht zu den Punkten). Kein neuer Dialog: vorhandene Vergleichs-Vorschau `ui/sharedImport.js` und `mergeComboDope` erweitert (Nutzer: Code nicht doppelt).
- **F5 A:** Git-Historie (alte echte Werte; Repo öffentlich, 0 Forks) bleibt unverändert; Besitzangaben nicht mehr ins HANDOFF schreiben.
- Phase 3: nur ein Wert wird abgeglichen (V0 und BC auf Stand-Entfernungen nicht trennbar); Messpunkt speichert die nötige Höhe.
- VCO-1-Werte nur aus Herstellerunterlagen (Werbebild 1×/8× nicht maßstäblich); FFP-Ansicht ändert nur den Ausschnitt.
- Nutzer-Optiken (für Katalog/Tests relevant): Paragon 3-15x50 (VPA-2, SFP, kal. 10×), Constantine 1-8x24 (VCO-1, FFP), Steiner Ranger 6 (4A-I), Paragon 1x18 Prism (VEP-CDR).
- Bisherige gelten: X = Ziel aufs X; `ballisticsCalc` gerätebezogen; + = hoch/rechts; Wind 3 Uhr = von rechts; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.

## Offene Punkte & bekannte Bugs
- Aus der Code-Analyse (2026-12-18) offen, Pakete laut Nutzer-Auswahl: **B** Hilfsfunktionen zusammenlegen (`clean` 7×, Datum 4×, Komma-Zahl 14×, `num` 3×, `fillSelect` 4× mit verschiedenen Parametern, `plural`, Speichern-mit-Toast 4×, Teilen/Download 2×, 11 tote Exporte); **C** Tabelle Meta-Schlüssel ↔ Store ↔ Prüffunktion (Start `main.js` = `ui/cloudSync.js` `reloadFromDb`, Backup-Import, Rückgängig) + gemeinsame `sanitize…List`; **D** Canvas-Box/Reiter 4× + `FONT`; **E** Tailwind-Klassen, Begriff „Aktivität“ vs. „Eintrag“.
- Offene Nutzerentscheidung: geänderte Stammdaten im Backup werden nicht übernommen (Gerät gewinnt), Einträge schon (neuerer gewinnt) – so lassen (X), neuerer gewinnt (Y) oder Vorschau mit Häkchen (Z)?
- Git-Historie enthält weiter alte echte Werte (Verein/Ort, Geburtsdatum, MantisX-Export) – Nutzer: so lassen (F5 A).
- V4: übrige Kombinationsfelder (Visierhöhe, Fleck, V0 …) einer vorhandenen Kombination bleiben beim Backup-Import wie auf dem Gerät; Messpunkte nur ergänzt (nicht gelöscht). Auswahl nicht am echten Handy geprüft.
- E4: kein Schnappschuss vor „Tagebuch leeren“ (dort Papierkorb) und vor Cloud-Einspielen; Toast-Aktion nicht am echten Handy geprüft.
- Abgleich nur der Höhe; Seite/Wind, Turm-Faktor, Chrono-Serien fehlen (Phase 4). Messpunkt aus dem Eintrag nutzt Fleck-Wetter (Vorschlag: Wetter am Eintrag nachträglich holen).
- Nicht am echten Handy/Stand geprüft: Messpunkte/Abgleich, Tafel teilen/drucken, „Wetter holen“, neue Rechner-Ansicht, Kontowechsel-Dialog. Schilder können sich bei sehr kleinen Ausschnitten überlappen.
- VPA-2-Maße aus Nutzer-Vorlage, VEP-CDR aus Herstellerbild (Pfeilform genähert); Sehfeld der Constantine geschätzt; VCO-1-Wind-Punkte nur gezeichnet.
- „Ringwertung“ aus der Vorlage ohne Scheibe → „Scheibe fehlt“. GEE/Jagd-Funktionen aus dem Konzept noch nicht gebaut.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer fragen: Paket B (Hilfsfunktionen) oder Entscheidung X/Y/Z zum Backup-Import; danach Phase 4 (Chrono-Serien, Turm-Faktor, Seitenabgleich, Coriolis) mit Konzept-Karte.

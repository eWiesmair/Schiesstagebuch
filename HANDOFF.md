# HANDOFF
- **Datum:** 2026-12-18 | **Branch/Tag:** `claude/practical-heisenberg-215v12` (PR „E4: Schnappschuss vor jedem Import mit Rückgängig“, Basis main nach #178) | **Status:** `stabil`

## Aktueller Stand
- **Neu: E4 Schnappschuss vor jedem Import** (Konzept-Karte klickbar, Nutzer: 1A–5A): `core/importUndo.js` (`buildImportUndo`, `diffRecords`, `planImportUndo`, `sanitizeImportUndo`, `isImportUndoExpired`, `describeImportUndo`; Fingerabdruck = `journal.hashRecord`, Listen-Arten = `SYNC_LIST_KINDS`), `ui/importUndo.js` (`runImportWithUndo(label, work, {trashNew})`, `showImportToast`, `confirmImportUndo`, `renderImportUndo`, `loadImportUndo`).
  - Alle 5 Wege laufen darüber: JSON-Backup (`applyImport`), Stammdaten-Datei/Vorlage (`applySharedImport`), MantisX/Laser (`ui/mantisImport.js` `runImport`).
  - Gemerkt nur geänderte Datensätze (Stand davor, Fingerabdruck danach); Meta `importUndo` (Konstante `IMPORT_UNDO_META_KEY`), nur letzter Import, 30 Tage, gerätebezogen.
  - Rückgängig: Hinweis (`showToast(msg, {action})`, neu `#toastText`/`#toastAction`, 10 s) + Box `#importUndoBox` unter Daten & Sicherung → Importieren (Chip „Rückgängig möglich“). Nur seit dem Import unveränderte Datensätze zurück, bearbeitete bleiben (Anzahl in der Rückfrage). Neue Einträge → Papierkorb; MantisX/Laser (`trashNew: false`) → entfernt, weil Papierkorb-Einträge als gelöscht gelten und dieselbe CSV sonst gesperrt wäre. `moveSessionsToTrash(ids, {rememberMantis, toTrash})`.
  - Abbruch mittendrin → automatisches Zurücksetzen (ohne Papierkorb); Meldung „es wurde nichts geändert“ stimmt jetzt.
  - Rückgängig = normale Änderung → Cloud-Abgleich überträgt sie (Hinweis in der Rückfrage bei `cloudActive`).
  - Verifiziert: Lint, Build, 754 Unit-Tests (neu `tests/importUndo.test.js`), E2E 216/216 (neu `e2e/importUndo.spec.js`, MantisX-Test „rückgängig“), Screenshots vorher/nachher.
- **#178 Zahlenformat an einer Stelle** (V2): `core/format.js` `formatFixed` (nie „−0,0“), `formatPlain`, `formatMm1` ersetzen alle lokalen `de`/`fmt`/`fmtMm`; `unitShort` nur in `core/optics.js`. Eigenes Format bleibt: `core/shotPlot.js` `fmtMm`, Import-Parser `num`.
- **#177 `ui/ballistics.js` aufgeteilt** (V1): `ui/ballistics.js` = Einstieg (`bindBallisticsEvents`, `ballisticsHomeInfo`, Re-Exporte); `ui/ballistics/`: `calcState.js` (`state` als Live-Binding), `view.js`, `reticle.js`, `dopeCardExport.js`, `dope.js`, `truing.js`, `weatherDialog.js`. Zyklische Importe nur in Funktionen genutzt.
- **#176 Fixes F1–F4:** Kontowechsel-Rückfrage vor dem Abgleich (`isAccountSwitch`, `confirmAccountSwitch`), Prisma ohne Klicks (`usableClick`), Messpunkt „aus gelöschtem Eintrag“ (`dopeSourceLabel`), Scheibennamen „… + X“ wie Vorlage.
- **#175** Stammdaten: Munition zuerst (auch „Gespeicherte Daten“).
- **#174** Prisma Paragon 1x18 (SCPS-M10) mit VEP-CDR (`holdOnly`: nur Absehen, Tafel/Bild ohne Klick-Spalten, `drawCdr`).
- **#171–#173** VCO-1 nach Maßzeichnung + FFP-Ansicht; VPA-2-Nachbesserung (Kombiniert mit `turretClicks`, Schilder, SFP-Schnellwahl, Nacht, Ansichten); Beschriftung folgt dem Zahlen-Schalter (`markScale`).
- **#170** Startseite: Ballistik-Kachel neben Erfassen, Tagebuch als Zeile.
- **Ballistik Phase 0–3 fertig** (#160–#169): Trefferkorrektur, Stammdaten, Rechenkern (gegen py-ballisticcalc geprüft), Rechner + Tafel, Absehen-Grafik, Wetter per Knopf, Tafel als Bild/Druck, Messpunkte `dope` (Schema 7), Abgleich (wirksame V0 bzw. BC-Faktor), Messpunkt aus dem Trefferbild.

## Relevante Dateien
- `src/js/core/cloudSync.js` (`isAccountSwitch`), `src/js/ui/cloudSync.js` (Rückfrage, `autoFullSync`, `startCloudSync`), `e2e-firebase/cloud.spec.js` (Test „Kontowechsel“).
- `src/js/core/importUndo.js`, `src/js/ui/importUndo.js`, `src/views/backup.html` (`#importUndoBox`), `src/views/dialogs.html` (Toast mit Aktion), `src/js/ui/dialogs.js` (`showToast` mit `action`), `tests/importUndo.test.js`, `e2e/importUndo.spec.js`.
- `src/js/core/format.js` (`formatFixed`, `formatPlain`, `formatMm1`, `formatGermanDecimal`).
- `src/js/ui/ballistics.js` (Einstieg) + `src/js/ui/ballistics/*.js` (siehe oben; Messpunkte in `dope.js`, Abgleich in `truing.js`).
- `src/js/core/ballistics/hold.js` (`usableClick`, `turretPart`, `combinedElevation`, `sfpTable`), `src/views/dialogs.html` (`#balDopeValueName`).
- `src/js/core/ballistics/entryDope.js` (`dopeSourceLabel`, `entryGroup`, `entryDopePoint`), `src/js/ui/entryDope.js`.
- `src/js/core/targets.js` (`TARGET_TEMPLATES`, `describeTargetScoring`), `public/vorlagen/stammdaten.json` (gleiche Namen).
- `src/js/core/ballistics/reticleDraw.js` (`drawVpa2`, `drawCdr`, `markScale`), `src/js/core/reticles.js`, `src/js/core/optics.js` (Katalog), `src/js/core/ballistics/truing.js`, `shots.js`, `dopeCard.js`, `src/js/core/combos.js`.
- Tests: `tests/cloudSync.test.js`, `tests/ballisticsHold.test.js`, `tests/ballisticsEntryDope.test.js`, `tests/targets.test.js`, `e2e/ballistics.spec.js` (Prisma-Dialog, gelöschter Eintrag), `e2e/master.spec.js` (Scheiben-Sortierung).
- Doku: `docs/Speicherkonzept.md` (Ebene 2 Schnappschuss, Ebene 4 Abbruch), `docs/Firebase-Sync-Konzept.md` („Nicht abgeglichen“: `importUndo`; 8.1 Kontowechsel), README (Import rückgängig, Dateibaum).

## Entscheidungen & verworfene Ansätze
- **F1 A:** Rückfrage nur, wenn der letzte Abgleich (Meta `cloudSync` uid/projectId) zu einem anderen Konto/Projekt gehörte; früher als „unbedeutend“ verworfen, jetzt Nutzerentscheid (neues leeres Konto bekam sonst still alle Daten).
- **F2 A:** gemeinsame Regel statt Sonderfall „Klicks = 0“ (weniger Code, neue Prisma-Optiken ohne Code).
- **F3 A:** Punkt behalten und kennzeichnen statt mitlöschen/nachfragen (Messung bleibt gültig, kein Datenmodell-Eingriff).
- **F4 B:** Name und Wertungszeile „+ X“ (Nutzerwunsch), Begriff „Mitte“ für den Mittelkreis bleibt intern (`innerLabel`).
- **V1 E1 A:** 7 Module nach Themen + Einstieg (statt 3 großer Teile); Zahlenformat als eigener PR (V2).
- **V2 E1 A:** alle Kopien in `core/format.js`; **E2 A:** „0,0“ statt „−0,0“.
- **E4:** nur betroffene Datensätze statt Vollkopie (1A, Speicher am Handy); alle Import-Wege (2A); Hinweis + Zeile, 30 Tage (3A); Bearbeitetes bleibt (4A); Papierkorb (5A) außer MantisX/Laser (Abweichung, siehe oben). Kein neuer Dialog/Store: `openConfirm`, Papierkorb, `dbPutSessions`/`dbSetMeta` (Journal/Sync automatisch) wiederverwendet.
- **V4 (nächster PR, Nutzer: 6B + 7A):** bei abweichendem Abgleich einer Kombination von Hand wählen; Backup-Wahl bringt `truing` + `use`-Häkchen. Umsetzung über die vorhandene Vergleichs-Vorschau `ui/sharedImport.js` (alt → neu, Häkchen = aus Datei übernehmen) statt neuem Dialog.
- **F5 A:** Git-Historie (alte echte Werte; Repo öffentlich, 0 Forks) bleibt unverändert; Besitzangaben nicht mehr ins HANDOFF schreiben.
- Phase 3: nur ein Wert wird abgeglichen (V0 und BC auf Stand-Entfernungen nicht trennbar); Messpunkt speichert die nötige Höhe.
- VCO-1-Werte nur aus Herstellerunterlagen (Werbebild 1×/8× nicht maßstäblich); FFP-Ansicht ändert nur den Ausschnitt.
- Nutzer-Optiken (für Katalog/Tests relevant): Paragon 3-15x50 (VPA-2, SFP, kal. 10×), Constantine 1-8x24 (VCO-1, FFP), Steiner Ranger 6 (4A-I), Paragon 1x18 Prism (VEP-CDR).
- Bisherige gelten: X = Ziel aufs X; `ballisticsCalc` gerätebezogen; + = hoch/rechts; Wind 3 Uhr = von rechts; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.

## Offene Punkte & bekannte Bugs
- Git-Historie enthält weiter alte echte Werte (Verein/Ort, Geburtsdatum, MantisX-Export) – Nutzer: so lassen (F5 A).
- Backup-Import: bei vorhandener Kombination gewinnt noch deren `truing`/`use`; nur fehlende Messpunkte kommen dazu → V4 (nächster PR).
- E4: kein Schnappschuss vor „Tagebuch leeren“ (dort Papierkorb) und vor Cloud-Einspielen; Toast-Aktion nicht am echten Handy geprüft.
- Abgleich nur der Höhe; Seite/Wind, Turm-Faktor, Chrono-Serien fehlen (Phase 4). Messpunkt aus dem Eintrag nutzt Fleck-Wetter (Vorschlag: Wetter am Eintrag nachträglich holen).
- Nicht am echten Handy/Stand geprüft: Messpunkte/Abgleich, Tafel teilen/drucken, „Wetter holen“, neue Rechner-Ansicht, Kontowechsel-Dialog. Schilder können sich bei sehr kleinen Ausschnitten überlappen.
- VPA-2-Maße aus Nutzer-Vorlage, VEP-CDR aus Herstellerbild (Pfeilform genähert); Sehfeld der Constantine geschätzt; VCO-1-Wind-Punkte nur gezeichnet.
- „Ringwertung“ aus der Vorlage ohne Scheibe → „Scheibe fehlt“. GEE/Jagd-Funktionen aus dem Konzept noch nicht gebaut.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, „Rückgängig“ im Lösch-Hinweis (jetzt mit `showToast`-Aktion einfach machbar), Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- V4 bauen (freigegeben: 6B manueller Vergleich, 7A Häkchen mit): `core/combos.js` `mergeComboDope` + Plan der abweichenden Abgleiche, Auswahl über `openSharedImportModal` vor der Import-Frage in `ui/backup.js` `importJsonBackup`. Danach Phase 4 (Chrono-Serien, Turm-Faktor, Seitenabgleich, Coriolis) – erst Konzept-Karte.

# HANDOFF
- **Datum:** 2026-12-18 | **Branch/Tag:** `claude/practical-heisenberg-215v12` (PR „Zahlenformat an einer Stelle“, Basis main nach #177) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Zahlenformat an einer Stelle** (V2; Konzept-Karte PNG, Nutzer: E1 A alle Kopien zusammenführen, E2 A Kontrolltabelle „0,0“): `core/format.js` `formatFixed(n, digits=1)` (Komma, „−“, nie „−0,0“), `formatPlain(n)` (leer bei null/'', sonst Punkt→Komma), `formatMm1(v)` (mm auf 0,1). Ersetzt lokale `de`/`fmt`/`fmtMm` in `core/ballistics/hold.js`, `reticleDraw.js`, `dopeCard.js`, `shots.js`, `core/combos.js`, `optics.js`, `shotLink.js`, `ui/shotPlot.js`, `ui/entryDope.js`, `ui/master/{combos,optics,weapons,targets}.js`, `ui/ballistics/*`; `unitShort` nur noch in `core/optics.js`. Sichtbar geändert: Kontrolltabelle im Kombinations-Formular nie „−0,0“.
  - Bewusst eigenes Format behalten: `core/shotPlot.js` `fmtMm` („12 mm“), Import-Parser `num` (MantisX/Laser).
  - Verifiziert: Lint, Build, 742 Unit-Tests (neu: `tests/format.test.js`), E2E 208/208 (Kontrolltabelle prüft „0,0“), Screenshot vorher/nachher.
- **#177 `ui/ballistics.js` aufgeteilt** (V1): `ui/ballistics.js` = Einstieg (`bindBallisticsEvents`, `ballisticsHomeInfo`, Re-Exporte); `ui/ballistics/`: `calcState.js` (`state` als Live-Binding), `view.js`, `reticle.js`, `dopeCardExport.js`, `dope.js`, `truing.js`, `weatherDialog.js`. Zyklische Importe nur in Funktionen genutzt.
- **#176 Fixes F1–F4** (Prüfung offener Punkte; Konzept-Karte PNG; Nutzer: F1 A, F2 A, F3 A, F4 B, F5 A):
  - **F1 Kontowechsel:** `core/cloudSync.js` `isAccountSwitch(last, {projectId, uid})`; `ui/cloudSync.js` `switchedAccount`, `confirmAccountSwitch`, `accountGate` (automatisch je Sitzung/Konto einmal fragen, „Jetzt abgleichen“ fragt immer). Dialog „Anderes Konto angemeldet“ (Ja, abgleichen / Nicht abgleichen); bis dahin kein Hoch-/Runterladen, auch nicht nach dem Speichern; Anzeige „Abgleich angehalten – anderes Konto …“. Erste Einrichtung = kein Wechsel.
  - **F2 Prisma ohne Klicks:** `hold.js` `usableClick(optic)` (null bei fehlendem Klickwert oder Absehen `holdOnly`) ersetzt 3 doppelte Klick-Abfragen (`turretPart`, `ui/ballistics.js` `clickOf`, `ui/entryDope.js`). „Treffer bestätigen“: ohne Klicks keine Umschaltung (`#balDopeUnit` aus), Label `#balDopeValueName` „Korrektur in MOA (gedreht + gehalten)“, Rechner-Zeile „▲ 4,0 MOA“; Trefferbild-Block analog. Neue Prisma-Optik = nur Katalog-Merkmal.
  - **F3 Messpunkt gelöschter Eintrag:** `entryDope.js` `dopeSourceLabel` → Liste „aus gelöschtem Eintrag“ (Punkt bleibt, zählt weiter); Papierkorb-Wiederherstellung (gleiche id) → wieder „aus dem Tagebuch“.
  - **F4 Scheibennamen wie Vorlage:** eingebaut „Schnellfeuer 1–10 + X“, „Schnellfeuer 1–11“, „Luftpistole 1–11 + X“; Wertungszeile `describeTargetScoring` immer „+ X“ (auch LP). `innerLabel` „Mitte“ bleibt (Chips/KI-Text). Gespeicherte Scheiben behalten ihren Namen.
  - Keine neuen Felder/Stores/Meta-Schlüssel → DB, Backup, Sync-Format unverändert.
  - Verifiziert: Lint, 739 Unit-Tests, E2E 208/208, Firebase-E2E (Emulator), CI grün.
- **#175** Stammdaten: Munition zuerst (auch „Gespeicherte Daten“).
- **#174** Prisma Paragon 1x18 (SCPS-M10) mit VEP-CDR (`holdOnly`: nur Absehen, Tafel/Bild ohne Klick-Spalten, `drawCdr`).
- **#171–#173** VCO-1 nach Maßzeichnung + FFP-Ansicht; VPA-2-Nachbesserung (Kombiniert mit `turretClicks`, Schilder, SFP-Schnellwahl, Nacht, Ansichten); Beschriftung folgt dem Zahlen-Schalter (`markScale`).
- **#170** Startseite: Ballistik-Kachel neben Erfassen, Tagebuch als Zeile.
- **Ballistik Phase 0–3 fertig** (#160–#169): Trefferkorrektur, Stammdaten, Rechenkern (gegen py-ballisticcalc geprüft), Rechner + Tafel, Absehen-Grafik, Wetter per Knopf, Tafel als Bild/Druck, Messpunkte `dope` (Schema 7), Abgleich (wirksame V0 bzw. BC-Faktor), Messpunkt aus dem Trefferbild.

## Relevante Dateien
- `src/js/core/cloudSync.js` (`isAccountSwitch`), `src/js/ui/cloudSync.js` (Rückfrage, `autoFullSync`, `startCloudSync`), `e2e-firebase/cloud.spec.js` (Test „Kontowechsel“).
- `src/js/core/format.js` (`formatFixed`, `formatPlain`, `formatMm1`, `formatGermanDecimal`), `tests/format.test.js`.
- `src/js/ui/ballistics.js` (Einstieg) + `src/js/ui/ballistics/*.js` (siehe oben; Messpunkte in `dope.js`, Abgleich in `truing.js`).
- `src/js/core/ballistics/hold.js` (`usableClick`, `turretPart`, `combinedElevation`, `sfpTable`), `src/views/dialogs.html` (`#balDopeValueName`).
- `src/js/core/ballistics/entryDope.js` (`dopeSourceLabel`, `entryGroup`, `entryDopePoint`), `src/js/ui/entryDope.js`.
- `src/js/core/targets.js` (`TARGET_TEMPLATES`, `describeTargetScoring`), `public/vorlagen/stammdaten.json` (gleiche Namen).
- `src/js/core/ballistics/reticleDraw.js` (`drawVpa2`, `drawCdr`, `markScale`), `src/js/core/reticles.js`, `src/js/core/optics.js` (Katalog), `src/js/core/ballistics/truing.js`, `shots.js`, `dopeCard.js`, `src/js/core/combos.js`.
- Tests: `tests/cloudSync.test.js`, `tests/ballisticsHold.test.js`, `tests/ballisticsEntryDope.test.js`, `tests/targets.test.js`, `e2e/ballistics.spec.js` (Prisma-Dialog, gelöschter Eintrag), `e2e/master.spec.js` (Scheiben-Sortierung).
- Doku: `docs/Firebase-Sync-Konzept.md` (8.1 Rückfrage bei Kontowechsel), `docs/Firebase-Einrichtung.md` (Meldung „Abgleich angehalten“), `docs/Scheibenfoto-KI.md`, README.

## Entscheidungen & verworfene Ansätze
- **F1 A:** Rückfrage nur, wenn der letzte Abgleich (Meta `cloudSync` uid/projectId) zu einem anderen Konto/Projekt gehörte; früher als „unbedeutend“ verworfen, jetzt Nutzerentscheid (neues leeres Konto bekam sonst still alle Daten).
- **F2 A:** gemeinsame Regel statt Sonderfall „Klicks = 0“ (weniger Code, neue Prisma-Optiken ohne Code).
- **F3 A:** Punkt behalten und kennzeichnen statt mitlöschen/nachfragen (Messung bleibt gültig, kein Datenmodell-Eingriff).
- **F4 B:** Name und Wertungszeile „+ X“ (Nutzerwunsch), Begriff „Mitte“ für den Mittelkreis bleibt intern (`innerLabel`).
- **V1 E1 A:** 7 Module nach Themen + Einstieg (statt 3 großer Teile); Zahlenformat als eigener PR (V2).
- **V2 E1 A:** alle Kopien in `core/format.js` (statt nur Ballistik); **E2 A:** „0,0“ statt „−0,0“ (Rundung auf 0 verliert das Vorzeichen).
- **F5 A:** Git-Historie (alte echte Werte; Repo öffentlich, 0 Forks) bleibt unverändert; Besitzangaben nicht mehr ins HANDOFF schreiben.
- Phase 3: nur ein Wert wird abgeglichen (V0 und BC auf Stand-Entfernungen nicht trennbar); Messpunkt speichert die nötige Höhe.
- VCO-1-Werte nur aus Herstellerunterlagen (Werbebild 1×/8× nicht maßstäblich); FFP-Ansicht ändert nur den Ausschnitt.
- Nutzer-Optiken (für Katalog/Tests relevant): Paragon 3-15x50 (VPA-2, SFP, kal. 10×), Constantine 1-8x24 (VCO-1, FFP), Steiner Ranger 6 (4A-I), Paragon 1x18 Prism (VEP-CDR).
- Bisherige gelten: X = Ziel aufs X; `ballisticsCalc` gerätebezogen; + = hoch/rechts; Wind 3 Uhr = von rechts; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.

## Offene Punkte & bekannte Bugs
- Git-Historie enthält weiter alte echte Werte (Verein/Ort, Geburtsdatum, MantisX-Export) – Nutzer: so lassen (F5 A).
- Backup-Import: bei vorhandener Kombination gewinnt deren `truing`/`use`; nur fehlende Messpunkte kommen dazu (Vorschlag V4: neuerer gewinnt).
- Abgleich nur der Höhe; Seite/Wind, Turm-Faktor, Chrono-Serien fehlen (Phase 4). Messpunkt aus dem Eintrag nutzt Fleck-Wetter (Vorschlag: Wetter am Eintrag nachträglich holen).
- Nicht am echten Handy/Stand geprüft: Messpunkte/Abgleich, Tafel teilen/drucken, „Wetter holen“, neue Rechner-Ansicht, Kontowechsel-Dialog. Schilder können sich bei sehr kleinen Ausschnitten überlappen.
- VPA-2-Maße aus Nutzer-Vorlage, VEP-CDR aus Herstellerbild (Pfeilform genähert); Sehfeld der Constantine geschätzt; VCO-1-Wind-Punkte nur gezeichnet.
- „Ringwertung“ aus der Vorlage ohne Scheibe → „Scheibe fehlt“. GEE/Jagd-Funktionen aus dem Konzept noch nicht gebaut.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: Fixes aus #176 am Handy prüfen (Prisma-Dialog, Scheibennamen, ggf. Kontowechsel). Danach Phase 4 (Chrono-Serien, Turm-Faktor, Seitenabgleich, Coriolis) – je erst Konzept-Karte, Bau nach Freigabe.

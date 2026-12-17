# HANDOFF
- **Datum:** 2026-12-17 | **Branch/Tag:** `claude/nifty-cerf-3xzl4x` (PR „Ballistik Phase 1 · Kombination + Rechenkern“, Basis main nach #161) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Ballistik Phase 1, PR 2 – Kombination + Rechenkern.**
  - **Kombinationen** (Stammdaten, nur mit Funktion „Ballistik“; Meta `customCombos`, Sync-Art `combo`, Schema bleibt 6): `weaponId`, `caliber`, `opticId`, `ammoId` (Verweise per ID), `sightHeightMm`, `zeroDistanceM`, `zeroTempC`, `zeroPressureHpa` (am Ort), `measuredV0` (m/s; Eingabe auch fps), `name` (leer = Waffe · Optik · Munition), `remark`. Munition-Auswahl nach Kaliber gefiltert.
  - **Kontrolltabelle** im Formular (Standardwetter, kein Wind): Fleck ≤ 75 m → 25/50/100 m, sonst 100/200/300 m; Höhe in mrad/MOA, Klicks ↑/↓, V. Hinweise: Drallstabilität (Miller), Schallgrenze, KK = G1, „V0 messen“ bei Lauf > 25 mm kürzer als Testlauf, fehlende Angaben.
  - Löschen von Waffe/Optik/Munition nennt „In n Kombinationen verwendet“; Liste zeigt „Optik fehlt“ usw.
  - **Rechenkern `core/ballistics/`:** G1/G7-Normtabellen (79/84 Punkte, gegen py-ballisticcalc 2.1.0 Tabellen geprüft: identisch), Luftdichte (Temperatur, Druck, Feuchte) und Schall, Punktmasse mit RK4 (Schritt 0,5 ms), Wind als Uhrzeit, Schusswinkel, Fleck-Suche, Drall-Abdrift (Litz, auf Fleck genullt), Energie, Unterschall-Entfernung (5-m-Raster).
  - Verifiziert lokal: Lint, 646 Unit-Tests (u. a. Wurfparabel ohne Widerstand, Fleck, Schrittweite, Wind-Symmetrie, Schusswinkel), E2E 186/186; Screenshots vorher/nachher (Pixel 7). `e2e-firebase` nur in der CI.
- **#161:** Ballistik-Stammdaten – Funktion „Ballistik“ (`ballisticsEnabled`), Optiken mit Katalog (Paragon 3-15×50 SFP Gen II/VPA-2 MIL, Constantine 1-8×24/VCO-1 MIL, Steiner Ranger 6 3-18×56/4A-I), Absehen-Katalog (Zahlen), Laufdaten je Kaliber an der Waffe, Ballistik-Block der Munition; Schema 5 → 6.
- **#160:** Ballistik Phase 0 – Visierkorrektur und Streuung als Winkel im Trefferbild.

## Relevante Dateien
- `src/js/core/ballistics/` (neu): `dragTables.js`, `atmosphere.js`, `trajectory.js` (`flyTrajectory`, `findZeroElevation`, `windVector`, `sonicCrossing`), `stability.js` (`millerStability`, `spinDrift`), `shots.js` (`buildSetup`, `computeShots`, `muzzleVelocity`, `checkRanges`).
- `src/js/core/combos.js` (neu): `sanitizeCombo(List)`, `parseVelocityText`, `resolveCombo`, `comboLabel`, `comboRowText`, `describeCombo`, `countCombosUsing`.
- `src/js/ui/master/combos.js` (neu): Liste, Formular, `renderComboCheck`, `comboUsageHint`; eingebunden in `ui/master/optics.js` (`renderBallisticsUI`), `weapons.js`, `ui/ammo.js`, `ui/master.js`.
- `src/views/master.html` (`#masterCombos` nach `#masterOptics`), `src/views/backup.html` (`#backupCountCombos`).
- Datenkonsistenz: `core/journal.js`, `core/cloudSync.js`, `core/backup.js`, `ui/backup.js`, `ui/cloudSync.js`, `main.js`, `store.js`; Doku README, `docs/Firebase-Sync-Konzept.md`, `docs/Speicherkonzept.md`, `docs/Firebase-Einrichtung.md`.
- Tests: `tests/ballistics.test.js` (neu), `backup`/`cloudSync`/`journal`/`dataConsistency.test.js`, `e2e/ballistics.spec.js`, `e2e/record.spec.js` (Reihenfolge Stammdaten).

## Entscheidungen & verworfene Ansätze
- **PR 2 (Nutzer, 1A–4A):** KK-Modell rechnet wie G1 mit Packungs-BC + Hinweis an der Schallgrenze (eigene Rundkopf-Kurve verworfen: Datenherkunft ungeklärt); V0 ohne Messung = Packung + Temperatur-Einfluss, keine Lauflängen-Schätzung, Hinweis „V0 messen“; Kontrolltabelle im Formular; Fleck-Wetter optional (sonst 15 °C/1013,25 hPa).
- Packungs-V0 gilt bei 15 °C, gemessene V0 bei der Fleck-Temperatur. Fleck-Suche bei Fleck-Wetter; Seiten-Nullpunkt: Drall-Abdrift auf Fleck-Entfernung = 0.
- Vorzeichen: `upMrad` + = höher drehen/halten, `rightMrad` + = nach rechts. Wind „3 Uhr“ = von rechts.
- Schema bleibt 6: neue Art `combo`, ältere Apps überspringen unbekannte Arten. Kombinationen nicht in „Teilen“ (`NOT_SHARED_META_KEYS`).
- **Phase 1 (Nutzer):** 1A Rechner als Kachel „Ballistik“; 2A Ausgabe folgt der Optik (Kappen + Haltemarken → Haltepunkt, sonst Klicks); 5A Wind m/s + Uhrzeit. PR 3 = Rechner + Schusstafel.
- **Nutzer-Waffen:** Ruger Precision Rifle .22 lr + Paragon (Modell SCOM-25, Absehen VPA-2 MIL, kal. 10×, kein Zero-Stop); AR15 + Constantine 1-8×24; Steiner Ranger 6 auf dem geplanten Jagdgewehr.
- Aus Nutzer-Tool übernehmen: Haltepunkt im Absehen, Modi Turm/Absehen/kombiniert, Warnung außerhalb der Skala. Nicht: dessen Rechenkern.
- Bisherige gelten: Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.

## Offene Punkte & bekannte Bugs
- Vergleich der Flugbahn mit einer unabhängigen Referenzrechnung (py-ballisticcalc als Prüfwerkzeug) nicht abgeschlossen: Lauf wurde in der Sitzung blockiert; Physik-Grenzfälle sind getestet. Herstellertafeln der Nutzer-Munition fehlen noch (Munition unbekannt).
- Miller-Stabilität ist für Rundkopf-Blei (.22 lr) nur grob (zeigt „grenzwertig“ ~1,1 bei 1:16).
- Absehen-Grafik (Phase 2): VPA-2-Feinmaße nur grob aus der Zeichnung; VCO-1-Wind-Punkte ohne Maße.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- Vorlage-Namen „Schnellfeuer …“ (Datei) ≠ eingebaut „Duell …“; „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Mehrbenutzer: Regeln an eine `uid` gebunden; Kontowechsel im selben Browser lädt lokale Daten ins neue Konto.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft; ältere Versionen verwerfen `mantisShots`/`laser`/`laserShots` beim Neuspeichern.
- **Git-Historie enthält alte echte Werte** – Nutzerentscheid offen.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Ballistik Phase 1, **PR 3:** Kachel „Ballistik“ auf der Startseite (nur mit Funktion an) mit Rechner: Kombination wählen, Entfernung, Wind (m/s + Uhrzeit), Wetter, Schusswinkel → `computeShots`; Ausgabe nach 2A (Klicks bzw. Haltepunkt mit SFP-Umrechnung, nächster Fallpunkt bei BDC), Schusstafel → vorher Konzept-Karte zeigen.

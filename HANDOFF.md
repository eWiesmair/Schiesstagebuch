# HANDOFF
- **Datum:** 2026-12-12 | **Branch/Tag:** `claude/funny-euler-keilpy` (PR „MantisX: Einzelschüsse“, Basis main nach #156) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): MantisX-Einzelschüsse** (Nutzerentscheid F1 C nur Tabelle, F2 A nachtragen, F3 B inkl. Rückstoß-Werte; weiterhin ein Eintrag je Tag/Art/Waffe, je Session ein Durchgang – wie Laser Academy).
  - Import (`readMantisSessions` → `buildRun`) speichert je Durchgang `mantisShots` (Zeitfolge): `s` Score, `p` Fehlerbild-Code, `sp` Split (0 entfällt), `a` Winkel, `dr` Ziehzeit („Holster-Total Time“), live fire: `rt` Erholzeit, `ra` Rückstoß-Winkel, `rw` Rückstoß-Breite, `mr` Mündungshub. Max. 1000 je Durchgang (`MAX_MANTIS_SHOTS`).
  - `planMantisImport`: schon importierte Durchgänge ohne `mantisShots` bekommen nur diese nachgetragen (`day.filled`, `stats.runsFilled`, Aktion `filled`; im Editor offen → `day.fillBlocked`, nichts geändert); `updatedAt` = jetzt (Cloud-Abgleich überträgt). Vorschau/Toast „Einzelschüsse bei N Durchgängen nachgetragen“.
  - Eintragsansicht: Karte „MantisX · Einzelschüsse“ (`#entryMantisSection`) unter Laser; je Durchgang aufklappbar (ein Durchgang → offen), Kopf „n Schuss · Ø · k× Guter Schuss“, Tabelle nur mit Spalten, die Werte haben.
  - Verifiziert lokal: Lint, 591 Unit-Tests, Build, volle E2E 168/168; Screenshots vorher/nachher (Pixel 7) aus echter App.
- **#156:** alle 27 Laser-Academy-Scheiben, Stammdaten → Laser-Scheiben, ohne Durchgang-Auswahl. **#155:** Laser-Serien-Zuordnung. **#154:** überdeckte Felder. **#153:** Import-Name „Übung / Programm“.
- **#152/#151:** Laser-Ansicht im Eintrag; Laser Academy als eigene Funktion (`laserEnabled`), CSV-Import, `laserShots {t,s,x,y,d}`.

## Relevante Dateien
- `src/js/core/mantisShots.js` (neu): `readMantisShot`, `normalizeMantisShots`, `mantisShotColumns`, Format im Dateikopf.
- `src/js/core/sensor.js`: `createSensorRun` behält `mantisShots`.
- `src/js/core/mantisImport.js`: `buildRun` (+`mantisShots`), `planMantisImport` (+`save`, `fillShots`), `describeMantisPlan`.
- `src/js/ui/mantisShotsView.js` (neu), `src/views/entry.html` (`#entryMantisSection`), `ui/entryView.js`, `ui/mantisImport.js` (`describeDay`).
- Tests: `tests/mantisShots.test.js` (neu: Lesen, Normalisierung, Spalten, Backup-Rundreise, Cloud-Abgleich), `tests/mantisImport.test.js` (Nachtragen), `e2e/mantisImport.spec.js` (Tabelle, Nachtragen).
- Laser: `core/laserCatalog.js`, `core/laser.js`, `core/laserWall.js`, `ui/laserView.js`, `ui/master/laserTargets.js`.

## Entscheidungen & verworfene Ansätze
- Datenkonsistenz: `mantisShots` steckt im Eintrag → DB-Version, Backup-/Sync-Schema, `SUMMARY_VERSION` unverändert; Backup/Sync per Test geprüft; Papierkorb/Teilen nicht betroffen (Teilen ohne Einträge). Doku: README, Firebase-Sync-Konzept, Speicherkonzept.
- Nachtragen ändert nur `mantisShots` (von Hand geänderte Werte bleiben); Ø Score/Fehlerbilder werden nicht neu berechnet.
- Verworfen: eigener Tagebuch-Eintrag je Session (Tagebuch überladen; Durchgang verschieben gibt es), Score-Balken und MantisX-Uhr (Nutzer wollte nur Tabelle), Holster-Teilzeiten speichern.
- Laser (unverändert): alle Scheiben fest eingebaut, Mantis-Bilder nicht einbetten/laden, Reihenfolge der Wand = Export.
- Bisherige gelten: Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.

## Offene Punkte & bekannte Bugs
- Einheiten/Bedeutung der Rückstoß-Werte (`rw`, `mr`) und Ausrichtung von „Angle“ nicht an echtem Export geprüft (Anzeige: Erholzeit s, Rückstoß-Winkel °, Breite/Mündungshub ohne Einheit, Winkel °).
- Ältere App-Versionen verwerfen `mantisShots` (wie `laser`/`laserShots`) beim Neuspeichern eines Eintrags.
- Einzelschüsse nicht im PNG/Trainingsnachweis, keine Auswertung über mehrere Einträge.
- Laser: 24 Scheiben nur aus Bildern vermessen; Kennzahlen werten Score ≥ 2 als Ring (irreführend bei Zonenscheiben); „daneben“ bei mehreren Scheiben nicht gezeichnet.
- **Git-Historie enthält alte echte Werte** (frühere Commits/PR-Refs) – Nutzerentscheid offen.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2 (3, 4, 5, 6, 9, 10, 12, 13), Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: MantisX-Export erneut importieren (Einzelschüsse werden nachgetragen) und Tabelle prüfen, v. a. live fire (Rückstoß-Spalten).
- Danach PR 4 (Auswertung: Verlauf Ø Ring/Score, Treffpunkt, Tempo) mit Konzept-Karte.

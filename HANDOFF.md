# HANDOFF
- **Datum:** 2026-12-17 | **Branch/Tag:** `claude/upbeat-hopper-3398pt` (PR „Stammdaten-Vorlage: Laser Ringscheibe entfernt“, Basis main nach #158) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Vorlage ohne Laser Ringscheibe.** `tg_laser_ring` aus `public/vorlagen/stammdaten.json` entfernt (Ringscheibe `4-7` ist fest in `core/laser.js` eingebaut, Trefferbild über `getLaserRingFace`; Vorlageneintrag wurde nie gebraucht). Test „Vorlage passt zu Maßen“ entfernt; E2E `emptyApp.spec.js` auf 8 Scheiben / 11 Datensätze angepasst; README angepasst. Verifiziert: 594 Unit-Tests, E2E 174/174 (emptyApp lokal grün, Rest unverändert). Schon übernommene Scheibe bleibt in Nutzerdaten, manuell löschbar.
- **Neu (#158): neue App startet leer.** Nutzerentscheid: Standards nicht mehr automatisch, Vorlage mit allen Scheiben + 3 Wertungsmodi (1A), Vorlage nur online (2A), Hinweis nur auf der Startseite; bestehende Daten bleiben (2A).
  - `resolveStartupMasterData(savedProfiles, savedTargets)` (`core/masterdata.js`): neue DB → `scoringProfiles`/`targets` als `[]` gespeichert, Journal leer (vorher 11 Datensätze). Ältere DB mit Wertungsmodi ohne `targets` → eingebaute Scheiben wie bisher. Genutzt in `main.js` und `ui/cloudSync.js` (`reloadFromDb`).
  - Bugfix dadurch: nach Löschen der Browserdaten bekamen neu angelegte Standards einen neuen Zeitstempel und überschrieben beim ersten Abgleich geänderte Standards in der Cloud. Jetzt: leeres Gerät holt alles ohne Rückfrage.
  - Startseite `#homeSetupHint` („Noch kein Wertungsmodus“, nur bei 0 Wertungsmodi): `#btnHomeLoadTemplate` → `loadMasterTemplate` (Vorschau wie bisher), `#btnHomeCreateProfile` → `gotoMaster('profiles')`. `refreshAfterMasterImport` zeichnet die Startseite neu.
  - Vorlage `public/vorlagen/stammdaten.json`: 8 Scheiben (alle `TARGET_TEMPLATES`) + Wertungsmodi = `DEFAULT_SCORING_PROFILES` (Unit-Test sichert Gleichheit).
  - Erfassen ohne Wertungsmodus geht (Ringe 0–10); Auswahl zeigt „— Noch keine Wertungsmodi in den Stammdaten —“.
  - Treffer-Link (`ui/shotPlot.js` `setTargetForLink`): ohne eigene Scheibe der Art → eingebaute Vorlage, nur in der Aktivität.
  - Verifiziert lokal: Lint, 595 Unit-Tests, E2E 174/174, Firebase-Emulator 12/12 + Regeln 14/14; Screenshots vorher/nachher (Pixel 7).
- **#157:** MantisX-Einzelschüsse (`mantisShots`, Tabelle je Durchgang, Nachtragen). **#156:** 27 Laser-Academy-Scheiben. **#152/#151:** Laser Academy (`laserEnabled`, CSV-Import).

## Relevante Dateien
- `src/js/core/masterdata.js`: `resolveStartupMasterData`, `DEFAULT_SCORING_PROFILES` (nur noch Referenz für Vorlage/Tests).
- `src/js/main.js`, `src/js/ui/cloudSync.js`: Startlogik ohne Standards.
- `src/views/home.html`, `src/js/ui/home.js`, `src/js/ui/events.js`, `src/js/ui/backup.js` (`loadMasterTemplate` sperrt beide Knöpfe).
- `src/js/ui/shotPlot.js`: Rückfall auf eingebaute Scheiben beim Treffer-Link.
- `public/vorlagen/stammdaten.json`: Vorlage (Scheiben + Wertungsmodi).
- Tests: `tests/masterdata.test.js` (Startlogik), `tests/share.test.js` (Vorlage), `e2e/emptyApp.spec.js` (neu), `e2e/seed.js` (neu: `seedDefaultMasterData`), `e2e/helpers.js` (Option `masterData: 'empty' | 'defaults'`), `e2e-firebase/cloud.spec.js` (`openApp` legt Standards je Gerät an; Test „Neues, leeres Gerät“).

## Entscheidungen & verworfene Ansätze
- E2E-Standard ist die leere App; Specs, die auf Standards aufbauen (master, sessionTypes, shotPlot, trash, perf, firebase), setzen sie per Seed (Meta direkt in IndexedDB + Reload; Journal gleicht die App beim Start ab).
- Datenkonsistenz: keine neue Datenstruktur/Meta, kein `DB_VERSION`/Schema-Wechsel; Backup/Sync unverändert.
- Treffer-Link: Rückfall nur, wenn keine eigene Scheibe der Art existiert (eigene Auswahl bleibt maßgeblich).
- Verworfen: Vorlagen sichtbar lassen, aber erst bei Änderung abgleichen (komplexe Sync-Logik); Vorlage zusätzlich offline einbauen; Hinweis auch beim Erfassen; vorhandene unveränderte Standards automatisch löschen.
- Bisherige gelten: Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.

## Offene Punkte & bekannte Bugs
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main (Klick auf `#tabBtnHits` unter CPU-Drosselung); in der CI grün.
- Vorlage-Namen „Schnellfeuer …“ (Datei) ≠ eingebaut „Duell …“ (gleiche IDs) – nicht angeglichen (Datei so übernommen).
- Wertungsmodus „Ringwertung“ aus der Vorlage ohne deren Scheibe übernommen → „Scheibe fehlt“ (Vorschau erlaubt Einzelauswahl).
- Mehrbenutzer: Sicherheitsregeln an eine `uid` gebunden; Kontowechsel im selben Browser lädt lokale Daten ins neue Konto (dokumentiert, keine Sperre).
- Idee offen: „Wiederherstellungs-Link“ (Geräte-Link als Lesezeichen) bzw. Cloud-Konfiguration im JSON-Backup.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft; Einzelschüsse nicht im PNG/Nachweis; ältere App-Versionen verwerfen `mantisShots`/`laser`/`laserShots` beim Neuspeichern.
- Laser: 24 Scheiben nur aus Bildern vermessen; Score ≥ 2 als Ring gewertet; „daneben“ bei mehreren Scheiben nicht gezeichnet.
- **Git-Historie enthält alte echte Werte** (frühere Commits/PR-Refs) – Nutzerentscheid offen.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2 (3, 4, 5, 6, 9, 10, 12, 13), Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: neue App (z. B. privates Fenster) öffnen → Hinweis prüfen → „Vorlage laden“; Gerät nach Löschen der Browserdaten per Geräte-Link neu verbinden und prüfen, dass alles ohne Rückfrage kommt.
- Danach: Wiederherstellungs-Link (Konzept-Karte) oder PR 4 Auswertung (Verlauf Ø Ring/Score, Treffpunkt, Tempo).

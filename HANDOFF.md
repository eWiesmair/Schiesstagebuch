# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/cool-planck-st40u9` (PR #137 „Sicherung: Backup + Stammdaten zusammengeführt, ein Import“, Basis main nach #138) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Seite Einstellungen → „Sicherung“ neu** (Nutzer-Rückmeldung: doppelter Import-Knopf, zwei getrennte Bereiche).
  - Keine Klapp-Unterpunkte mehr (`#backupJson`/`#backupShare` entfernt): Einleitung, Schalter **Backup-Erinnerung**, Karte **„Sichern“** (`#backupExport`): „JSON-Backup speichern“ (gold, `#btnExportJson`, „Letztes Backup“ daneben), darunter „Nur Stammdaten“ mit Kategorie-Auswahl + **„Stammdaten sichern“** (`#btnExportShared`, Anzahl in `#shareSelectedCount`); Karte **„Importieren“** (`#backupImport`) mit **einem** Knopf „JSON importieren“ (`#inputImportJson`).
  - Antwort auf Nutzerfrage: Backup- und Stammdaten-Datei sind **nicht** dieselbe Struktur (Stammdaten: `kind: "stammdaten"`, nur gewählte Listen, ohne `sessions`; Import überschreibt gleichnamige). `importJsonBackup` erkannte schon vorher beide (`isShareFile`) → zweiter Knopf `#inputImportShared` entfernt.
  - „JSON-Backup speichern“ nutzt jetzt `shareOrDownloadJson` (Handy: Teilen-Menü, PC: Download) – Ersatz für den entfernten Dialog; `shareOrDownloadBackup` aus `ui/storage.js` in `exportJsonBackup` (`ui/backup.js`) aufgegangen.
  - Pillen: nur noch `backupData` (Hub + Seitenkopf; „Backup fällig“/„Zuletzt …“).
- **Entfernt: „Nach dem Speichern Backup & PNG anbieten“** (Schalter `#toggleAfterSaveOffer`, Dialog `#afterSaveModal`, `store.afterSaveOffer`). Nach dem Speichern nur Toast „Im Tagebuch gespeichert“.
  - Datenkonsistenz: `afterSaveOffer` aus `SYNC_SETTINGS` und Backup-`settings` genommen; neu `RETIRED_SYNC_SETTING_KEYS` (`core/journal.js`): `planRemoteApply` übergeht Cloud-Stände älterer Apps still (nur Journal-Eintrag, kein „bitte aktualisieren“), `reconcileJournal` legt dafür nie Grabsteine an (keine Löschung in die Cloud → ältere Geräte behalten ihren Wert). Meta `afterSaveOffer` wird beim Start gelöscht (`main.js: removeLegacyData`), in `LOCAL_ONLY_META_KEYS` begründet. Ältere Backups mit `settings.afterSaveOffer` werden weiter eingelesen (Feld übergangen). Keine DB-Version-/Schema-Änderung nötig.
- **Aus #138:** `CLAUDE.md` Abschnitt „Arbeitsweise“: bei Unklarheiten nachfragen (gebündelt, Auswahl mit Empfehlung); vor jeder Umsetzung (außer Tippfehler/eindeutiger Bugfix) grafische Konzept-Karte (PNG, bei Abläufen klickbarer HTML-Entwurf), bauen erst nach „ok“; nach UI-Änderungen Screenshot vorher/nachher. (Dieser PR entstand vor der Regel.)
- **Aus #136/#135:** Hub-Zeile „Funktionen“ ohne Pille; Funktionen als Klapp-Karten. **Aus #134/#133/#132:** Cloud & Datenbank, Bereinigung, Hub + Unterseiten.
- Verifiziert lokal (nach Merge von main): Lint, 524 Unit-Tests, 156 E2E (desktop + pixel7), Perf-Test (`e2e-perf`, „save“ misst jetzt bis zum Toast), `npm run test:firebase` (14 + 11); Screenshot Pixel 7 der neuen Seite.

## Relevante Dateien
- `src/views/backup.html` (`#backupDataBody` neu), `src/views/dialogs.html` (`#afterSaveModal` entfernt).
- `src/js/ui/backup.js` (`exportJsonBackup` mit Teilen-Menü, `renderShareSelection` → `#shareSelectedCount`), `ui/events.js`, `ui/storage.js`, `ui/sessions.js`, `ui/backButton.js`, `store.js`, `main.js`.
- `src/js/core/journal.js` (`SYNC_SETTINGS`, `RETIRED_SYNC_SETTING_KEYS`, `isRetiredSyncSetting`), `core/cloudSync.js` (`planRemoteApply`), `core/backup.js` (`BACKUP_SETTING_DEFAULTS/LABELS`).
- Tests: `tests/{backup,journal,cloudSync,dataConsistency}.test.js` (neu: entfernte Einstellung still übergangen, kein Unterschied in `compareSyncState`), `e2e/{backup,share,ammo,mantisImport,shotPlot}.spec.js`, `e2e/helpers.js` (`saveSession` wartet auf Toast), `e2e-firebase/cloud.spec.js` (prüft: kein `setting:afterSaveOffer` in der Cloud), `e2e-perf/perf.spec.js` (Speichern endet am Toast statt am Dialog).
- Doku: README, `docs/Speicherkonzept.md`, `docs/Firebase-Sync-Konzept.md` („Nicht abgeglichen“), `docs/Firebase-Einrichtung.md`, `docs/SQL-Sync-Konzept.md`.

## Entscheidungen & verworfene Ansätze
- Ein Import-Knopf für beide Dateiarten; Unterscheidung am Inhalt (`kind`), Zusammenführ-Regeln je Art unverändert (Backup: nichts überschreiben; Stammdaten: Datei maßgeblich).
- Stammdaten-Export bleibt eigene Datei (zum Weitergeben ohne persönliche Daten) – nicht im Backup-Format.
- Konzept-Entwürfe grafisch (PNG/klickbar); ASCII-Skizzen verworfen (#138).
- Entfernte Sync-Einstellung nicht löschen (Grabstein) und nicht als „unbekannt“ melden – sonst falscher Update-Hinweis bzw. Zurücksetzen auf älteren Geräten.
- Firebase-E2E-Schritt „Gerät B schaltet afterSaveOffer aus“ ersetzt; Einstellungs-Abgleich bleibt über MantisX (A→B) und Nachweis-Optionen abgedeckt.
- Bisherige gelten: Datenkonsistenz-Regel + Konsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Neue Sicherungs-Seite nur per Screenshot (Pixel 7) geprüft; Teilen-Menü beim JSON-Backup am echten Handy ungeprüft (headless: Download-Fallback).
- Funktionen-Seite (#135) und Cloud-Seite (#134) am echten Handy ungeprüft.
- „Automatisch abgleichen“ weiterhin Häkchen (kein Schalter). Papierkorb-Zeile am Handy: Knöpfe rutschen bei langen Titeln um. Desktop: keine Liste/Detail-Ansicht.
- Unverändert offen: Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; 320-px-Displays; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Neue Aufgaben mit Rückfragen + PNG-Konzept-Karte beginnen (Regel in `CLAUDE.md`).
- Nutzer: App aktualisieren, Einstellungen → Sicherung am Handy prüfen (JSON-Backup → Teilen-Menü, Stammdaten sichern, ein Import für beide Dateien), Rückmeldung zu Texten.
- Danach optional: „Über die App“ auf Kartenstil; „Automatisch abgleichen“ als Schalter; Desktop-Ansicht.

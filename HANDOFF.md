# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/ecstatic-brown-0o0y4z` (PR „Konsistenz-Test“, Basis main nach #121) | **Status:** `stabil`

## Aktueller Stand
- **Konsistenz-Test (dieser PR):** `tests/dataConsistency.test.js` (6 Tests) schlägt fehl, wenn (1) ein per `dbGetMeta/dbSetMeta/dbDeleteMeta/persist` verwendeter Meta-Schlüssel weder in `SYNC_META_KEYS` noch in `LOCAL_ONLY_META_KEYS` (im Test, mit Begründung) steht, (2) eine Art aus `SYNC_KINDS` nicht von `collectSyncRecords` erzeugt wird, kein Label oder keine Zeile in `docs/Firebase-Sync-Konzept.md` hat, (3) ein synchronisierter Schlüssel im Backup-Export fehlt, (4) der Import ihn nicht übernimmt (Einstellungen/MantisX über Planungsfunktionen, Listen/Schütze per Quelltext-Prüfung von `applyImport` in `ui/backup.js`), (5) ein Backup-Feld nicht in `docs/Speicherkonzept.md` steht. Gegenprobe: Entfernen von `mantisDeletedIds` im Export, neuer Schlüssel `neueEinstellung`, fehlendes `dbSetMeta('clubs'` → jeweils rot.
  - Dabei gefundene Lücken behoben: Zeile `target` in der Sync-Doku fehlte; Tabelle „Felder der Backup-Datei“ im Speicherkonzept neu.
- **Regel Datenkonsistenz (#121, `CLAUDE.md`):** Änderungen an Datenstruktur im selben PR in lokaler DB, JSON-Backup (Export+Import), Cloud-Abgleich, weiteren Ausgaben, Tests und Doku nachziehen; Checkliste in der PR-Beschreibung; gerätebezogene Daten unter „Nicht abgeglichen“ dokumentieren.
- **Einstellungen im Cloud-Abgleich (#118):** neue Datensatz-Art `setting`, je Einstellung ein Datensatz `setting:<Meta-Schlüssel>` `{ value }` (verschlüsselt wie alle):
  - `mantisEnabled` (bool, MantisX-Freigabe), `afterSaveOffer` (bool, „Nach dem Speichern Backup & PNG anbieten“), `recordOptions` (Objekt, Trainingsnachweis-Optionen). Liste: `SYNC_SETTINGS` in `core/journal.js`.
  - Neuerer Stand gewinnt (wie Stammdaten). Nur gesetzte (je einmal umgeschaltete) Einstellungen werden übertragen; Standardwerte ohne Meta-Eintrag nicht.
  - Einspielen (`planRemoteApply`, Zweig `setting`): unbekannte Schlüssel/ungültige Werte → `skipped` (reason `kind`); Cloud-Löschung → Meta `null` → Standardwert.
  - Nach dem Einspielen: `reloadFromDb` → `loadSettingsFromDb` (ui/storage.js), Erfassen neu (MantisX-Karte), Einstellungs-Schalter neu, falls Ansicht `backup` offen.
  - Gerätebezogen, NICHT synchronisiert: `autoSync`, Cloud-Konfiguration/Schlüssel/Lesezeiger, `lastBackupAt`, Entwurf.
  - „Cloud-Stand prüfen“: Zeile „Einstellungen“. Hinweistext beim MantisX-Schalter ergänzt.
- **Einstellungen im JSON-Backup (#120):** Feld `settings` `{ mantisEnabled, afterSaveOffer, recordOptions }` (`sanitizeBackupSettings`, nur gültige Werte). Import (`planBackupSettings`): nur Einstellungen, die auf dem Gerät noch nicht gespeichert sind (Meta null/fehlt) UND vom Standard (`BACKUP_SETTING_DEFAULTS`) abweichen; Bestätigungsdialog „Einstellungen (MantisX, …)“, zählt für „Nichts Neues“. Ältere Backups ohne Feld: nichts. Übernommene Einstellungen gehen per `dbSetMeta` ins Journal → Cloud.
- Aus #115–#117 unverändert: MantisX-CSV-Import, Löschliste `mantis:deleted` (Vereinigung), JSON-Backup mit `mantisDeletedIds`.
- Verifiziert lokal: Lint, 483 Unit-Tests (dieser PR); aus #120: Build, 144 E2E (desktop + pixel7); Firebase-Tests (14 Regel + 6 E2E) zuletzt in #118.

## Relevante Dateien
- `CLAUDE.md`: Abschnitt „Datenkonsistenz“ (Pflicht-Checkliste; Verweis auf Konsistenz-Test).
- `tests/dataConsistency.test.js`: Konsistenz-Test; `LOCAL_ONLY_META_KEYS`, `STORE_KEY` (shooterProfile → store.shooter), `fullSample()` hier pflegen.
- `docs/Speicherkonzept.md`: Tabelle „Felder der Backup-Datei“; `docs/Firebase-Sync-Konzept.md`: Zeile `target`.
- `src/js/core/journal.js`: `SYNC_SETTINGS`, `SYNC_SETTING_KEYS`, `isSyncSettingKey`, `sanitizeSettingValue`, `metaKeyScope`; `SYNC_META_KEYS`, `metaKeyKind`, `collectSyncRecords` um `setting` ergänzt.
- `src/js/core/db.js`: `toJournalScope` über `metaKeyScope` (Einstellungen per Schlüssel `setting:<key>`, nicht per Art – sonst würden andere Einstellungen beim Teil-Abgleich zu Grabsteinen).
- `src/js/core/cloudSync.js`: `SYNC_KINDS`/`SYNC_KIND_LABELS` + `setting`; `planRemoteApply` Zweig `setting`.
- `src/js/ui/storage.js`: `loadSettingsFromDb` (Start in main.js + nach Abgleich); `src/js/ui/cloudSync.js`: `reloadFromDb`.
- `src/js/core/backup.js`: `buildBackupObject` + `settings`, `BACKUP_SETTING_DEFAULTS`/`_LABELS`, `sanitizeBackupSettings`, `planBackupSettings`. `src/js/ui/backup.js`: `readStoredSettings`, `applyImport(…, settings)` (Store + Meta, Schalter neu).
- `src/views/backup.html`: Hinweis „Mit Cloud-Abgleich gilt die Einstellung auf allen Geräten“.
- Tests: `tests/backup.test.js` (+2 settings), `e2e/mantisImport.spec.js` (Backup enthält `settings`, neues Gerät hat MantisX nach Import an), `tests/journal.test.js` (+2), `tests/cloudSync.test.js` (+3 setting), `e2e-firebase/cloud.spec.js` (MantisX-Test: B hat MantisX nach Abgleich an; B schaltet „Nach dem Speichern“ aus → A nach Abgleich aus).
- Doku: README (MantisX, Cloud-Abgleich, Backup-Felder), `docs/Speicherkonzept.md` (Backup-Inhalt, Import-Regel Einstellungen), `docs/Firebase-Sync-Konzept.md` (Tabelle Datensatz-Arten, „Nicht abgeglichen“), `docs/Firebase-Einrichtung.md` („Was wird abgeglichen?“).

## Entscheidungen & verworfene Ansätze
- Konsistenz-Test statt Laufzeit-Registry: keine App-Änderung nötig; Liste gerätebezogener Schlüssel liegt im Test. `applyImport` (UI) wird per Quelltext geprüft, da nicht als Unit testbar. Papierkorb, Teilen, Entwurf nicht Teil des Tests.
- Ein Datensatz je Einstellung statt eines gemeinsamen `settings`-Datensatzes: Änderungen verschiedener Einstellungen auf zwei Geräten überschreiben sich nicht. Bestehende Meta-Schlüssel bleiben (keine Migration).
- `autoSync` bewusst lokal (steuert den Abgleich selbst; z. B. Datenvolumen je Gerät). `lastBackupAt` lokal (Backup-Datei liegt am Gerät).
- Beim ersten Start nach dem Update bekommen vorhandene Einstellungen Zeit „jetzt“; bei abweichenden Werten auf zwei Geräten gewinnt das später gestartete/geänderte.
- Backup-Import überschreibt keine vorhandenen Einstellungen (Regel „Import überschreibt nichts“, wie Schützendaten); Standardwerte werden nicht gespeichert, damit kein Sync-Datensatz entsteht, der andere Geräte zurücksetzt.
- Firestore-Regeln unverändert (prüfen keine `kind`-Werte). Ältere App-Versionen überspringen `setting` (Hinweis „nicht übernommen“) – App aktualisieren.
- Aus #115–#117: Löschliste als ein Datensatz mit Vereinigung; CSV direkt in der App; live fire → Training des Tages; Import überschreibt keine Benutzeränderungen; kein „Gelöschte erneut importieren“.
- Bisherige gelten: Scheiben-Kopie je Aktivität; `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Konsistenz-Test prüft nicht: Papierkorb/Teilen/Export, Stores außer `sessions`/`meta`, `localStorage`; Doku-Prüfung nur auf Vorkommen der Namen.
- Offener Trainingsnachweis-Dialog übernimmt eingehende `recordOptions` erst beim nächsten Öffnen (und überschreibt sie bei Änderung im offenen Dialog).
- Hinweis bei `skipped` (reason `kind`, z. B. alte App-Version) lautet „gleicher Name, andere ID“ – unpassend.
- Backup-Import kann eine hier bereits gesetzte Einstellung nicht ändern (bewusst; ggf. von Hand umschalten).
- Offene MantisX-Import-Vorschau auf Gerät B wird bei eingehendem Abgleich nicht aktualisiert.
- Durchgang zwischen Aktivitäten verschieben nicht möglich.
- MantisX-Import: Fehlerbilder-Übersetzungen nur für bekannte Codes; keine Fehlerbilder-Auswertung über mehrere Aktivitäten; auf echtem Handy nicht geprüft. Neue Trainings aus live fire ohne Wertungsmodus/Munition/Stand.
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- LP-Maße nicht nachgemessen; X-Statistik bei Wertung „plus“; alte Einträge ohne `scoringProfileId`; Profil-Formular aktualisiert Scheiben-Auswahl nicht live. Praxistest Foto-KI fehlt.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud; Datensätze > 700.000 Zeichen; Papierkorb ohne „Rückgängig“; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App auf allen Geräten aktualisieren, je einmal „Jetzt abgleichen“; MantisX auf einem Gerät ein-/ausschalten → nach Abgleich auf den anderen gleich.
- Danach optional: Hinweistext für `skipped` reason `kind` korrigieren; Fehlerbilder-Verlauf in der Analyse.

# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/focused-hawking-112vie` (PR „Cloud-Abgleich: Einstellungen auf alle Geräte“, Basis main nach #117) | **Status:** `stabil`

## Aktueller Stand
- **Einstellungen im Cloud-Abgleich (dieser PR):** neue Datensatz-Art `setting`, je Einstellung ein Datensatz `setting:<Meta-Schlüssel>` `{ value }` (verschlüsselt wie alle):
  - `mantisEnabled` (bool, MantisX-Freigabe), `afterSaveOffer` (bool, „Nach dem Speichern Backup & PNG anbieten“), `recordOptions` (Objekt, Trainingsnachweis-Optionen). Liste: `SYNC_SETTINGS` in `core/journal.js`.
  - Neuerer Stand gewinnt (wie Stammdaten). Nur gesetzte (je einmal umgeschaltete) Einstellungen werden übertragen; Standardwerte ohne Meta-Eintrag nicht.
  - Einspielen (`planRemoteApply`, Zweig `setting`): unbekannte Schlüssel/ungültige Werte → `skipped` (reason `kind`); Cloud-Löschung → Meta `null` → Standardwert.
  - Nach dem Einspielen: `reloadFromDb` → `loadSettingsFromDb` (ui/storage.js), Erfassen neu (MantisX-Karte), Einstellungs-Schalter neu, falls Ansicht `backup` offen.
  - Gerätebezogen, NICHT synchronisiert: `autoSync`, Cloud-Konfiguration/Schlüssel/Lesezeiger, `lastBackupAt`, Entwurf.
  - „Cloud-Stand prüfen“: Zeile „Einstellungen“. Hinweistext beim MantisX-Schalter ergänzt.
- Aus #115–#117 unverändert: MantisX-CSV-Import, Löschliste `mantis:deleted` (Vereinigung), JSON-Backup mit `mantisDeletedIds`.
- Verifiziert lokal: Lint, Build, 475 Unit-Tests, 14 Regel-Tests + 6 Firebase-E2E (Emulator), 144 E2E (desktop + pixel7).

## Relevante Dateien
- `src/js/core/journal.js`: `SYNC_SETTINGS`, `SYNC_SETTING_KEYS`, `isSyncSettingKey`, `sanitizeSettingValue`, `metaKeyScope`; `SYNC_META_KEYS`, `metaKeyKind`, `collectSyncRecords` um `setting` ergänzt.
- `src/js/core/db.js`: `toJournalScope` über `metaKeyScope` (Einstellungen per Schlüssel `setting:<key>`, nicht per Art – sonst würden andere Einstellungen beim Teil-Abgleich zu Grabsteinen).
- `src/js/core/cloudSync.js`: `SYNC_KINDS`/`SYNC_KIND_LABELS` + `setting`; `planRemoteApply` Zweig `setting`.
- `src/js/ui/storage.js`: `loadSettingsFromDb` (Start in main.js + nach Abgleich); `src/js/ui/cloudSync.js`: `reloadFromDb`.
- `src/views/backup.html`: Hinweis „Mit Cloud-Abgleich gilt die Einstellung auf allen Geräten“.
- Tests: `tests/journal.test.js` (+2), `tests/cloudSync.test.js` (+3 setting), `e2e-firebase/cloud.spec.js` (MantisX-Test: B hat MantisX nach Abgleich an; B schaltet „Nach dem Speichern“ aus → A nach Abgleich aus).
- Doku: README (MantisX, Cloud-Abgleich), `docs/Firebase-Sync-Konzept.md` (Tabelle Datensatz-Arten, „Nicht abgeglichen“), `docs/Firebase-Einrichtung.md` („Was wird abgeglichen?“).

## Entscheidungen & verworfene Ansätze
- Ein Datensatz je Einstellung statt eines gemeinsamen `settings`-Datensatzes: Änderungen verschiedener Einstellungen auf zwei Geräten überschreiben sich nicht. Bestehende Meta-Schlüssel bleiben (keine Migration).
- `autoSync` bewusst lokal (steuert den Abgleich selbst; z. B. Datenvolumen je Gerät). `lastBackupAt` lokal (Backup-Datei liegt am Gerät).
- Beim ersten Start nach dem Update bekommen vorhandene Einstellungen Zeit „jetzt“; bei abweichenden Werten auf zwei Geräten gewinnt das später gestartete/geänderte.
- Firestore-Regeln unverändert (prüfen keine `kind`-Werte). Ältere App-Versionen überspringen `setting` (Hinweis „nicht übernommen“) – App aktualisieren.
- Aus #115–#117: Löschliste als ein Datensatz mit Vereinigung; CSV direkt in der App; live fire → Training des Tages; Import überschreibt keine Benutzeränderungen; kein „Gelöschte erneut importieren“.
- Bisherige gelten: Scheiben-Kopie je Aktivität; `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Offener Trainingsnachweis-Dialog übernimmt eingehende `recordOptions` erst beim nächsten Öffnen (und überschreibt sie bei Änderung im offenen Dialog).
- Hinweis bei `skipped` (reason `kind`, z. B. alte App-Version) lautet „gleicher Name, andere ID“ – unpassend.
- Einstellungen nicht im JSON-Backup.
- Offene MantisX-Import-Vorschau auf Gerät B wird bei eingehendem Abgleich nicht aktualisiert.
- Durchgang zwischen Aktivitäten verschieben nicht möglich.
- MantisX-Import: Fehlerbilder-Übersetzungen nur für bekannte Codes; keine Fehlerbilder-Auswertung über mehrere Aktivitäten; auf echtem Handy nicht geprüft. Neue Trainings aus live fire ohne Wertungsmodus/Munition/Stand.
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- LP-Maße nicht nachgemessen; X-Statistik bei Wertung „plus“; alte Einträge ohne `scoringProfileId`; Profil-Formular aktualisiert Scheiben-Auswahl nicht live. Praxistest Foto-KI fehlt.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud; Datensätze > 700.000 Zeichen; Papierkorb ohne „Rückgängig“; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App auf allen Geräten aktualisieren, je einmal „Jetzt abgleichen“; MantisX auf einem Gerät ein-/ausschalten → nach Abgleich auf den anderen gleich.
- Danach optional: Hinweistext für `skipped` reason `kind` korrigieren; Einstellungen ins JSON-Backup; Fehlerbilder-Verlauf in der Analyse.

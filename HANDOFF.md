# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/gracious-wright-m92kg3` (PR #119 „MantisX-Import: offene Vorschau zieht bei Cloud-Abgleich nach“, Basis main nach #122) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR):** Offene MantisX-Import-Vorschau rechnet bei jedem Zeichnen mit `store.mantisDeletedIds` statt mit einer beim Dateiwählen gelesenen Meta-Kopie. Eingehender Abgleich (`reloadFromDb` → `refreshSessionsFromDb` → `renderBackupView` → `renderMantisImport`) bzw. Backup-Import aktualisiert die offene Vorschau sofort (Einträge, Papierkorb, Löschliste).
- **Einstellungen im Cloud-Abgleich** (#118): Datensatz-Art `setting`, je Einstellung `setting:<Meta-Schlüssel>` `{ value }` (verschlüsselt):
  - `mantisEnabled`, `afterSaveOffer`, `recordOptions` (Liste `SYNC_SETTINGS` in `core/journal.js`). Neuerer Stand gewinnt; nur gesetzte Einstellungen werden übertragen.
  - Einspielen (`planRemoteApply`, Zweig `setting`): unbekannte Schlüssel/ungültige Werte → `skipped` (reason `kind`); Cloud-Löschung → Standardwert. Danach `loadSettingsFromDb` (ui/storage.js).
  - Gerätebezogen, NICHT synchronisiert: `autoSync`, Cloud-Konfiguration/Schlüssel/Lesezeiger, `lastBackupAt`, Entwurf.
- **Regel Datenkonsistenz** (#121, `CLAUDE.md`): Datenstruktur-Änderungen im selben PR in DB, JSON-Backup (Export+Import), Cloud-Abgleich, weiteren Ausgaben, Tests, Doku nachziehen; Checkliste in der PR-Beschreibung. Dieser PR ändert keine Datenstruktur (nur UI-Lesequelle).
- **Konsistenz-Test** (#122): `tests/dataConsistency.test.js` (6 Tests) – Meta-Schlüssel ↔ `SYNC_META_KEYS`/`LOCAL_ONLY_META_KEYS` ↔ `SYNC_KINDS` ↔ Backup-Export/-Import ↔ Doku (`docs/Firebase-Sync-Konzept.md`, Tabelle „Felder der Backup-Datei“ in `docs/Speicherkonzept.md`). Nie abschwächen; neue gerätebezogene Schlüssel mit Begründung in `LOCAL_ONLY_META_KEYS`.
- **Einstellungen im JSON-Backup** (#120): Feld `settings` `{ mantisEnabled, afterSaveOffer, recordOptions }` (`sanitizeBackupSettings`). Import (`planBackupSettings`): nur Einstellungen, die auf dem Gerät noch nicht gespeichert sind UND vom Standard (`BACKUP_SETTING_DEFAULTS`) abweichen; Dialog „Einstellungen (MantisX, …)“; danach per `dbSetMeta` ins Journal → Cloud.
- **MantisX** (#115–#117): CSV-Import (Einstellungen → Funktionen → `#mantisImportCard`), je Session ein Durchgang; bekannte IDs (Einträge, `mantisSkipped`, Papierkorb, `store.mantisDeletedIds`) nie neu angelegt. Löschliste als Datensatz `mantis:deleted` (Vereinigung lokal ∪ Cloud, `mergeMantisDeletedIds`), JSON-Backup-Feld `mantisDeletedIds`. Android-Dateiauswahl vom Nutzer auf echtem Handy geprüft.
- `store.mantisDeletedIds` nachgeführt: Start (main.js), Löschen (ui/trash.js), Cloud-Einspielen (`reloadFromDb`), Backup-Import (ui/backup.js).
- Foto-KI für Scheiben: laut Nutzer in eigenen Tests funktionsfähig.
- Verifiziert lokal (nach Merge von main): Lint, Build, 483 Unit-Tests (inkl. Konsistenz-Test), 14 Regel-Tests + 6 Firebase-E2E (Emulator), 144 E2E (desktop + pixel7). Neuer E2E-Schritt (Gerät C) schlägt ohne Fix nachweislich fehl (bleibt „2 neu“).

## Relevante Dateien
- `CLAUDE.md`: Abschnitt „Datenkonsistenz“ (#121, Verweis auf Konsistenz-Test #122).
- `tests/dataConsistency.test.js` (#122): `LOCAL_ONLY_META_KEYS`, `STORE_KEY`, `fullSample()` hier pflegen.
- `src/js/ui/mantisImport.js`: **dieser PR** – `pending.deletedIds`/`dbGetMeta` entfernt, `planMantisImport(… deletedIds: store.mantisDeletedIds)`.
- `e2e-firebase/cloud.spec.js`: **dieser PR** – MantisX-Test um Gerät C ergänzt: Vorschau vor erstem Abgleich offen („2 neu“), nach „Jetzt abgleichen“ „2 unverändert“, 29.10. und 16.10. „schon importiert, gelöscht“ (nur über Löschliste bekannt). Aus #118: B hat MantisX nach Abgleich an; B schaltet „Nach dem Speichern“ aus → A aus.
- `src/js/core/journal.js`: `SYNC_SETTINGS`, `metaKeyScope`, `metaKeyKind`, `mergeMantisDeletedIds`, `MANTIS_DELETED_*`.
- `src/js/core/cloudSync.js`: `planRemoteApply` Zweige `setting`, `mantis`. `src/js/core/db.js`: `toJournalScope` über `metaKeyScope`.
- `src/js/ui/cloudSync.js`: `reloadFromDb`. `src/js/ui/storage.js`: `loadSettingsFromDb`. `ui/sessions.js`: `renderSessionViews` (zeichnet aktive Ansicht neu).
- `src/js/core/mantisImport.js`: Parser, `planMantisImport`, `addDeletedMantisIds`.
- `src/js/core/backup.js`: `buildBackupObject` (+ `settings`, `mantisDeletedIds`), `sanitizeBackupSettings`, `planBackupSettings`, `mergeBackupMantisIds`. `ui/backup.js`: `readStoredSettings`, `applyImport`.
- Tests: `tests/journal.test.js`, `tests/cloudSync.test.js`, `tests/backup.test.js`, `e2e/mantisImport.spec.js` (u. a. Backup mit `settings` → neues Gerät hat MantisX an), `e2e/mantisCsv.js`.
- Doku: README (MantisX, Backup-Felder, Cloud-Abgleich), `docs/Firebase-Sync-Konzept.md`, `docs/Firebase-Einrichtung.md`, `docs/Speicherkonzept.md`.

## Entscheidungen & verworfene Ansätze
- Vorschau liest Löschliste aus dem Store (eine Quelle, überall nachgeführt) statt bei Abgleich erneut aus IndexedDB – kein eigener Beobachter nötig, da Abgleich die Backup-Ansicht ohnehin neu zeichnet.
- Regressionstest mit eigenem Gerät C, weil Gerät B die MantisX-Freigabe per Abgleich erhalten soll (#118) und daher die Vorschau vor dem Abgleich nicht öffnen kann.
- Ein Datensatz je Einstellung (keine gegenseitigen Überschreibungen); `autoSync`/`lastBackupAt` bewusst lokal.
- Backup-Import überschreibt keine vorhandenen Einstellungen; Standardwerte werden nicht gespeichert (kein Sync-Datensatz, der andere Geräte zurücksetzt).
- Löschliste als **ein** Datensatz mit Vereinigung statt „neuerer Stand gewinnt“; Backup-Import und Cloud entfernen nie IDs.
- Firestore-Regeln prüfen keine `kind`-Werte; ältere App-Versionen überspringen `setting`/`mantis` („nicht übernommen“).
- Aus #115/#116: CSV direkt in der App statt KI; live fire → Training des Tages; Import überschreibt keine Benutzeränderungen; kein „Gelöschte erneut importieren“.
- Bisherige gelten: Scheiben-Kopie je Aktivität; `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Offener Trainingsnachweis-Dialog übernimmt eingehende `recordOptions` erst beim nächsten Öffnen (und überschreibt sie bei Änderung im offenen Dialog).
- Hinweis bei `skipped` (reason `kind`, z. B. alte App-Version) lautet „gleicher Name, andere ID“ – unpassend.
- Backup-Import kann eine hier bereits gesetzte Einstellung nicht ändern (bewusst; ggf. von Hand umschalten).
- Durchgang zwischen Aktivitäten verschieben nicht möglich.
- MantisX-Import: Fehlerbilder-Übersetzungen nur für bekannte Codes; keine Fehlerbilder-Auswertung über mehrere Aktivitäten. Neue Trainings aus live fire ohne Wertungsmodus/Munition/Stand.
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- LP-Maße nicht nachgemessen; X-Statistik bei Wertung „plus“; alte Einträge ohne `scoringProfileId`; Profil-Formular aktualisiert Scheiben-Auswahl nicht live.
- Konsistenz-Test prüft nicht: Papierkorb/Teilen/Export, Stores außer `sessions`/`meta`, `localStorage`; Doku-Prüfung nur auf Vorkommen der Namen.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud (Gerät per Link/QR verbinden, Sync-Passwort ändern, Cloud löschen + neu hochladen, Rückfrage bei Kontowechsel); Datensätze ≥ 700.000 Zeichen; Papierkorb ohne „Rückgängig“; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App auf allen Geräten aktualisieren, je einmal „Jetzt abgleichen“; MantisX-Vorschau offen lassen und abgleichen → gelöschte Einträge sofort „schon importiert, gelöscht“.
- Danach optional: Hinweistext für `skipped` reason `kind` korrigieren; Trainingsnachweis-Dialog bei eingehenden `recordOptions` nachführen; Fehlerbilder-Verlauf in der Analyse.

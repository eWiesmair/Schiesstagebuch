# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-7f728914-kc01io` (PR #45, inkl. `main` nach PR #48) | **Status:** `stabil` (lokal alle Tests grün; Merge nach grüner CI)

## Aktueller Stand
- **Bereich „Daten“ heißt „Backup“** (PR #45): Kachel, Seitentitel (`VIEW_TITLES.backup`), Hinweistexte, README, `docs/Speicherkonzept.md`.
- **Backup-Ansicht klappbar wie Stammdaten** (PR #45): Bereiche `backupJson` (JSON-Backup & Import + „Nach dem Speichern“), `backupSync` (Direkt-Sync), `backupDb` (Zähler, Speicherort, Schutz), `backupCsv`, `backupReset`, `aboutCard` (Über die App). Standard zugeklappt, nicht persistiert; Kopf mit Kurzinfo („⚠ Backup fällig“/„Zuletzt TT.MM.JJJJ“, „Verknüpft“/„Zugriff nötig“/„⚠ Fehler“/„Nicht verfügbar“, „N Einträge“; Über-die-App: Update-Badge). Link „Über die App“ auf der Startseite klappt `aboutCard` auf.
- **Direkt-Sync überarbeitet** (PR #45):
  - Ursache „am Handy geht Direkt-Sync nicht“: Handle lag nur im Arbeitsspeicher → nach jedem Schließen/Neuladen weg, Schreibfehler still verschluckt.
  - Handle (`FileSystemFileHandle`) in IndexedDB-Meta `backupFileHandle`, Status `backupFileSync` `{ at, error }`; beim Start `restoreLinkedBackupFile()` mit `queryPermission`.
  - Freigabe nach Neustart fehlt → Knopf „Zugriff erneut erlauben“ (`requestPermission`, braucht Klick). Anzeige „Zuletzt geschrieben“, Fehlertext, „Verknüpfung lösen“.
  - Ohne `showSaveFilePicker` (iPhone, Firefox): Hinweis statt verstecktem Bereich. Nach-dem-Speichern-Dialog/Toast meldet fehlgeschlagenes Schreiben.
  - Absturzschutz: localStorage-Markierung `schiesstagebuch_fsHandleRestorePending` vor dem Lesen des Handles; steht sie beim Start noch → Handle ungelesen löschen + Hinweis.
- Davor (stabil): Über die App (PR #46), HANDOFF-Regel (PR #48), Rückweg Editor ↔ Ansicht (PR #43), Backup-Erinnerung nach Import (PR #42), Stammdaten über IDs (PR #38).
- Verifiziert lokal: Lint, 210 Unit-Tests, 70 E2E-Tests (Desktop + Pixel 7); Screenshots Backup-Ansicht (Pixel 7) geprüft. CI auf PR-#45-Stand vor HANDOFF-Commit grün.

## Relevante Dateien
- `src/js/ui/collapsible.js` (neu): `setSectionOpen`, `isSectionOpen`, `setSectionSummary(id, text, tone)`, `bindCollapsibleSections(root)`; `ui/master/common.js` nutzt es (alte Namen als Aliase).
- `src/views/backup.html`: neue Bereichsstruktur (Klassen `master-toggle`/`master-body`/`master-summary`).
- `src/js/ui/backup.js`: `renderBackupView` (Kurzinfos), `renderFileSyncStatus`, `restoreLinkedBackupFile`, `linkLocalBackupFile`, `resumeLinkedBackupFile`, `unlinkBackupFile`, `writeBackupToLinkedFile(silent)`, `describeFileError`.
- `src/js/core/db.js`: `dbDeleteMeta` (neu). `src/js/store.js`: `backupFilePermission`, `backupFileSync`.
- `src/js/ui/sessions.js` / `ui/storage.js`: `openAfterSaveSheet(fileSync)` mit `'written' | 'failed' | null`.
- `src/js/main.js`: `restoreLinkedBackupFile()` nach `requestPersistentStorage()`. `ui/events.js`: Klapp-Bindung, Sync-Knöpfe, About-Link öffnet Bereich.
- Tests: `e2e/backup.spec.js` (Bereiche, Sync über Neustart, erneute Freigabe, Absturzschutz, Schreibfehler, keine Unterstützung), `e2e/about.spec.js` (JSON-Bereich aufklappen).

## Entscheidungen & verworfene Ansätze
- Alle Backup-Bereiche starten zugeklappt (Konsistenz mit Stammdaten); „JSON-Backup speichern“ dadurch einen Tipp weiter.
- Sync-E2E über OPFS-Datei auf umgeleiteter `https://app.test` (OPFS braucht sicheren Ursprung, nicht `file://`), Service Worker dort blockiert.
- **Befund CI:** Chromium 153 (CI, Headless Shell und volles Chromium) beendet die Seite beim **Lesen** eines in IndexedDB gespeicherten FileSystemHandle (OPFS); Speichern/Neuladen allein ok; Chromium 158 lokal ok. Daher lesen die Tests das Handle nicht: Stub für `IDBObjectStore.get('backupFileHandle')` liefert frisches Handle, nur wenn der Schlüssel existiert (`getKey`). Nutzer-Entscheidung: Persistenz behalten, Tests so anpassen.
- Verworfen: SW als Absturzursache (widerlegt); Persistenz weglassen (Handy-Fix fehlte).
- Bisherige gelten: Druck über Browser-Druckdialog; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge; Merge nur bei grüner CI ohne Konflikte; HANDOFF als letzter PR-Commit nach Merge von `main`.

## Offene Punkte & bekannte Bugs
- Direkt-Sync auf echtem Android unverifiziert (Chrome-Version, Cloud-Anbieter wie Google Drive über Android-Speicherzugriff, Verhalten nach Neustart). Ob echte Dialog-Handles in Chrome 153 beim Lesen abstürzen, ungeklärt (Absturzschutz greift dann).
- „Über die App“ auf echten Geräten unverifiziert (iPhone-Standalone, Zwischenablage iOS, CORS aus lokaler Datei).
- Live-Seite aus Cloud-Umgebung nicht erreichbar (Proxy 403) – Deploy nur über Actions-Status bestätigt.
- Behördenkontakte (`authorityLog`) übernehmen `updatedAt` aus Import ungeprüft; nicht druckbar/exportierbar.
- Vor PR #38 umbenannte Stammdaten bleiben unverknüpft (Sammel-Zuordnung offen); Import: umbenannter Datensatz gleicher ID wird nicht übernommen.
- Unverändert offen: 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Großansicht kurz `data:`; Kaliber im Waffennamen getrennt in Analyse; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer-Rückmeldung Direkt-Sync am Handy: verknüpfen → App schließen → Training speichern → „Zuletzt geschrieben“ prüfen; bei Fehler Text, Gerät, Chrome-Version, Speicherort erfragen.
- Option (nicht umgesetzt): „JSON-Backup speichern“ am Handy direkt über Teilen-Menü (`shareOrDownloadBackup`) statt Download.
- Danach: Sammel-Zuordnung unverknüpfter Namen (falls gewünscht), Behördenkontakte als Anhang im Trainingsnachweis.

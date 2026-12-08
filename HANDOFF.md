# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-7f728914-kc01io` (Folge-PR zu #45, auf `main` = `8b88ae7`) | **Status:** `stabil` (lokal alle Tests grün; Merge nach grüner CI)

## Aktueller Stand
- **Direkt-Sync am Handy abgeschaltet** (Folge-PR zu #45): Nutzer-Rückmeldung Android nach Deploy von #45 – schon die Dateiauswahl scheitert mit „Datei konnte nicht verknüpft werden: Zugriff verweigert“ (`NotAllowedError`/`SecurityError` aus `showSaveFilePicker`). Nutzerwunsch: dann abschalten.
  - `isMobileDevice(ua, uaDataMobile)` (`core/storage.js`, neu): Android/iPhone/iPad/iPod/Mobile oder `userAgentData.mobile`.
  - `isFileSyncSupported()` = Picker vorhanden **und** kein Handy → am Handy: Kurzinfo „Nur am PC“, Hinweis `#fsSyncMobileOff` (Alternativen: „Backup sichern“ nach dem Speichern über Teilen-Menü, „JSON-Backup speichern“), Panel und Einleitung ausgeblendet; keine Wiederherstellung, kein Schreiben. PC unverändert.
- **Bereich „Daten“ heißt „Backup“** (PR #45): Kachel, Seitentitel (`VIEW_TITLES.backup`), Hinweistexte, README, `docs/Speicherkonzept.md`.
- **Backup-Ansicht klappbar wie Stammdaten** (PR #45): Bereiche `backupJson` (JSON-Backup & Import + „Nach dem Speichern“), `backupSync` (Direkt-Sync), `backupDb` (Zähler, Speicherort, Schutz), `backupCsv`, `backupReset`, `aboutCard` (Über die App). Standard zugeklappt, nicht persistiert; Kopf mit Kurzinfo („⚠ Backup fällig“/„Zuletzt TT.MM.JJJJ“, „Verknüpft“/„Zugriff nötig“/„⚠ Fehler“/„Nicht verfügbar“, „N Einträge“; Über-die-App: Update-Badge). Link „Über die App“ auf der Startseite klappt `aboutCard` auf.
- **Direkt-Sync überarbeitet** (PR #45):
  - Ursache „am Handy geht Direkt-Sync nicht“: Handle lag nur im Arbeitsspeicher → nach jedem Schließen/Neuladen weg, Schreibfehler still verschluckt.
  - Handle (`FileSystemFileHandle`) in IndexedDB-Meta `backupFileHandle`, Status `backupFileSync` `{ at, error }`; beim Start `restoreLinkedBackupFile()` mit `queryPermission`.
  - Freigabe nach Neustart fehlt → Knopf „Zugriff erneut erlauben“ (`requestPermission`, braucht Klick). Anzeige „Zuletzt geschrieben“, Fehlertext, „Verknüpfung lösen“.
  - Ohne `showSaveFilePicker` (iPhone, Firefox): Hinweis statt verstecktem Bereich. Nach-dem-Speichern-Dialog/Toast meldet fehlgeschlagenes Schreiben.
  - Absturzschutz: localStorage-Markierung `schiesstagebuch_fsHandleRestorePending` vor dem Lesen des Handles; steht sie beim Start noch → Handle ungelesen löschen + Hinweis.
- Davor (stabil): Über die App (PR #46), HANDOFF-Regel (PR #48), Rückweg Editor ↔ Ansicht (PR #43), Backup-Erinnerung nach Import (PR #42), Stammdaten über IDs (PR #38).
- Verifiziert lokal: Lint, 211 Unit-Tests, 66 E2E-Tests (Desktop + Pixel 7; 6 übersprungen: PC-Sync-Tests im Handy-Profil, Handy-Test im Desktop-Profil); Screenshot Backup-Ansicht Pixel 7 geprüft. PR #45 gemergt (`8b88ae7`), Deploy laut Actions erfolgreich.

## Relevante Dateien
- `src/js/ui/collapsible.js` (neu): `setSectionOpen`, `isSectionOpen`, `setSectionSummary(id, text, tone)`, `bindCollapsibleSections(root)`; `ui/master/common.js` nutzt es (alte Namen als Aliase).
- `src/views/backup.html`: neue Bereichsstruktur (Klassen `master-toggle`/`master-body`/`master-summary`).
- `src/js/ui/backup.js`: `renderBackupView` (Kurzinfos), `renderFileSyncStatus`, `restoreLinkedBackupFile`, `linkLocalBackupFile`, `resumeLinkedBackupFile`, `unlinkBackupFile`, `writeBackupToLinkedFile(silent)`, `describeFileError`.
- `src/js/core/db.js`: `dbDeleteMeta` (neu). `src/js/store.js`: `backupFilePermission`, `backupFileSync`.
- `src/js/ui/sessions.js` / `ui/storage.js`: `openAfterSaveSheet(fileSync)` mit `'written' | 'failed' | null`.
- `src/js/main.js`: `restoreLinkedBackupFile()` nach `requestPersistentStorage()`. `ui/events.js`: Klapp-Bindung, Sync-Knöpfe, About-Link öffnet Bereich.
- Tests: `e2e/backup.spec.js` (Bereiche; `describe('Direkt-Sync am PC')` nur ohne `isMobile`: Sync über Neustart, erneute Freigabe, Absturzschutz, Schreibfehler, keine Unterstützung; Handy-Test „abgeschaltet“), `tests/storage.test.js` (`isMobileDevice`), `e2e/about.spec.js` (JSON-Bereich aufklappen).

## Entscheidungen & verworfene Ansätze
- Alle Backup-Bereiche starten zugeklappt (Konsistenz mit Stammdaten); „JSON-Backup speichern“ dadurch einen Tipp weiter.
- Sync-E2E über OPFS-Datei auf umgeleiteter `https://app.test` (OPFS braucht sicheren Ursprung, nicht `file://`), Service Worker dort blockiert.
- **Befund CI:** Chromium 153 (CI, Headless Shell und volles Chromium) beendet die Seite beim **Lesen** eines in IndexedDB gespeicherten FileSystemHandle (OPFS); Speichern/Neuladen allein ok; Chromium 158 lokal ok. Daher lesen die Tests das Handle nicht: Stub für `IDBObjectStore.get('backupFileHandle')` liefert frisches Handle, nur wenn der Schlüssel existiert (`getKey`). Nutzer-Entscheidung: Persistenz behalten, Tests so anpassen.
- Verworfen: SW als Absturzursache (widerlegt); Persistenz weglassen (Handy-Fix fehlte); weitere Fehlersuche Android-Dateiauswahl (nicht reproduzierbar ohne Gerät, Nutzer wollte Abschalten).
- Handy-Erkennung per User-Agent statt `pointer: coarse` (Touch-Laptops behalten Direkt-Sync).
- Bisherige gelten: Druck über Browser-Druckdialog; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge; Merge nur bei grüner CI ohne Konflikte; HANDOFF als letzter PR-Commit nach Merge von `main`.

## Offene Punkte & bekannte Bugs
- Direkt-Sync am Handy abgeschaltet (Android: Dateiauswahl „Zugriff verweigert“, genaue Ursache unbekannt). Am PC beim Nutzer unverifiziert; ob echte Dialog-Handles in Chrome 153 beim Lesen abstürzen, ungeklärt (Absturzschutz greift dann).
- „Über die App“ auf echten Geräten unverifiziert (iPhone-Standalone, Zwischenablage iOS, CORS aus lokaler Datei).
- Live-Seite aus Cloud-Umgebung nicht erreichbar (Proxy 403) – Deploy nur über Actions-Status bestätigt.
- Behördenkontakte (`authorityLog`) übernehmen `updatedAt` aus Import ungeprüft; nicht druckbar/exportierbar.
- Vor PR #38 umbenannte Stammdaten bleiben unverknüpft (Sammel-Zuordnung offen); Import: umbenannter Datensatz gleicher ID wird nicht übernommen.
- Unverändert offen: 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Großansicht kurz `data:`; Kaliber im Waffennamen getrennt in Analyse; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: nach Deploy am Handy „Backup → Direkt-Sync“ zeigt „Nur am PC“; optional Direkt-Sync am PC testen.
- Option (nicht umgesetzt, Ersatz am Handy): „JSON-Backup speichern“ am Handy direkt über Teilen-Menü (`shareOrDownloadBackup`) statt Download.
- Danach: Sammel-Zuordnung unverknüpfter Namen (falls gewünscht), Behördenkontakte als Anhang im Trainingsnachweis.

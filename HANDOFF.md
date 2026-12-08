# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-ff852042-49isoc` (PR #50, auf `main` = `7ea2045`) | **Status:** `stabil` (lokal alle Tests grün; Merge nach grüner CI)

## Aktueller Stand
- **Stammdaten teilen** (PR #50, neu): Bereich `backupShare` in der Backup-Ansicht (nach „JSON-Backup & Import“).
  - Export der Auswahl (Häkchen `input[name="shareCategory"]`, Anzahl je Kategorie, Kopf-Kurzinfo „N Datensätze“, Knopf ohne Datensätze deaktiviert): Schießstände + Munition (Standard an), Wertungsmodi, Vereine (Mitglieds-Nr., Mitglied seit, Lizenz-Nr. geleert).
  - Datei `SchiessTagebuch_Stammdaten_<Datum>.json`, `kind: "stammdaten"`, ohne `sessions`/Waffen/Schütze/Behördenkontakte. Handy (Touch + `navigator.canShare`): Teilen-Menü, sonst Download.
  - Import über `#inputImportShared` oder `#inputImportJson` (`isShareFile` leitet um): Vorschau je Kategorie, Datei maßgeblich – gleiche ID, sonst gleicher Name (Groß/klein egal) → Felder aus der Datei, eigene ID + private Vereinsfelder bleiben; neue ergänzt; nichts gelöscht; Umbenennung auf vergebenen Namen → übersprungen. Danach `applyMasterDataChange` (Trainings folgen Umbenennungen). Alles aktuell → Toast „bereits aktuell“.
- Vollständiges JSON-Backup/Import unverändert (gleiche ID → vorhandener Stammdatensatz bleibt).
- Davor (stabil): Direkt-Sync am Handy abgeschaltet (PR #49), Backup-Bereiche klappbar + Direkt-Sync mit gespeichertem Handle (PR #45), Über die App (PR #46), Stammdaten über IDs (PR #38).
- Verifiziert lokal: Lint, 220 Unit-Tests, 70 E2E-Tests (Desktop + Pixel 7; 6 übersprungen wie bisher); Screenshot Bereich Pixel 7 geprüft.

## Relevante Dateien
- `src/js/core/share.js` (neu): `SHARE_CATEGORIES` (id, Store-/Datei-Schlüssel, Sanitizer, private Felder), `buildShareObject`, `isShareFile`, `mergeSharedList`, `planSharedImport`, `hasSharedChanges`, `describeSharedImport`.
- `src/js/ui/backup.js`: `renderShareSelection`, `exportSharedMasterData`, `importSharedMasterData`/`applySharedImport`, `refreshAfterMasterImport` (auch vom Voll-Import genutzt); Routing in `importJsonBackup`.
- `src/js/ui/storage.js`: `shareOrDownloadJson(json, filename, title)` → `'shared' | 'downloaded' | 'aborted'`; `shareOrDownloadBackup` nutzt es.
- `src/views/backup.html` (Bereich `backupShare`), `src/js/ui/events.js` (Export, Import-Input, Häkchen).
- Tests: `tests/share.test.js`, `e2e/share.spec.js` (Export-Inhalt, Import mit Umbenennung + neuem Stand, Mitgliedsdaten bleiben, Tagebuch zeigt neuen Namen, Re-Import „bereits aktuell“), `e2e/backup.spec.js` (`backupShare` in Bereichsliste).
- Doku: README (Funktionsliste, `share.js`), `docs/Speicherkonzept.md` (Ebene 4).

## Entscheidungen & verworfene Ansätze
- Waffen bewusst nicht teilbar (persönlicher Besitz), ebenso Schützendaten/Behördenkontakte.
- Abgleich per ID, sonst Name: unabhängig angelegte gleichnamige Datensätze werden zusammengeführt; lokale ID bleibt, damit Trainings verknüpft bleiben (keine ID-Umschreibung der Einträge).
- Share-Import überschreibt eigene Änderungen an übernommenen Datensätzen (Hinweis im UI); Voll-Backup-Import bleibt „nichts überschreiben“.
- E2E: Dateien per Puffer an `setInputFiles` – Pfade mit Umlauten (aus dem Testtitel in `outputPath`) kommen leer an.
- Bisherige gelten: Direkt-Sync nur PC (Handy-Erkennung per User-Agent); Sync-E2E mit Handle-Stub (Chromium 153); Druck über Browser-Dialog; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge, Merge nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Stammdaten teilen auf echten Geräten unverifiziert (Teilen-Menü Android/iOS); Häkchen-Auswahl wird nicht gespeichert.
- Share-Import löscht nichts: beim Pflegenden gelöschte Datensätze bleiben bei Empfängern.
- Direkt-Sync am Handy abgeschaltet (Android „Zugriff verweigert“, Ursache unbekannt); am PC beim Nutzer unverifiziert.
- „Über die App“ auf echten Geräten unverifiziert. Live-Seite aus Cloud-Umgebung nicht erreichbar (Proxy 403).
- Behördenkontakte übernehmen `updatedAt` aus Import ungeprüft; nicht druckbar/exportierbar.
- Vor PR #38 umbenannte Stammdaten bleiben unverknüpft; Voll-Import: umbenannter Datensatz gleicher ID wird nicht übernommen (Share-Import tut es).
- Unverändert offen: 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Großansicht kurz `data:`; Kaliber im Waffennamen getrennt in Analyse; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: nach Deploy Backup → „Stammdaten teilen“ am Handy testen (Teilen-Menü, Import auf zweitem Gerät).
- Optionen: Auswahl merken; „JSON-Backup speichern“ am Handy über Teilen-Menü; Sammel-Zuordnung unverknüpfter Namen; Behördenkontakte im Trainingsnachweis.

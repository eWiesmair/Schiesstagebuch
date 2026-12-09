# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-065d98e2-y1if01` (PR „Vorbereitung Server-Sync: Journal & Papierkorb“) | **Status:** `stabil`

## Aktueller Stand
- **SQL-Sync-Konzept** (`docs/SQL-Sync-Konzept.md`): Offline-first – IndexedDB bleibt Primärspeicher, eigener SQL-Server (NAS/Webhoster) nur Sync-Ziel; je Nutzer eigener Server; Anmeldung in der App mit Server-Adresse + Sync-Benutzer + Passwort → Server stellt Geräteschlüssel aus; DB-Zugangsdaten nur in der Server-Konfiguration; PHP + PDO; „neuester gewinnt“ je Datensatz; Stufen 1–5.
- **Stufe 1 umgesetzt (dieser PR):**
  - **Änderungsprotokoll** (`syncJournal` in IndexedDB-Meta): je Datensatz Fingerabdruck, Änderungszeit, Änderungsnummer; Grabstein bei Löschung; Geräte-ID. Erfasst Einträge, Waffen, Munition, Stände, Wertungsmodi, Vereine, Behördenkontakte, Schütze (`shooter:me`). Abgleich nach jeder Schreiboperation in `core/db.js` und beim Start.
  - **Papierkorb** (Backup → Papierkorb): Löschen (Ansicht/Editor) und „Tagebuch leeren“ verschieben Einträge dorthin (eine Transaktion); 30 Tage wiederherstellbar, einzeln endgültig löschen, „Papierkorb leeren“; Abgelaufenes beim Start entfernt. Wiederherstellen setzt `updatedAt` = jetzt.
  - Am Handy (Pixel 7) Lösch-Dialog und Papierkorb per Screenshot geprüft (Zeile bricht Knöpfe bei Platzmangel um).
- Davor (stabil): MantisX bei DryFire/Training (PR #69/#70), Ablauf optional, Nachweis-Liste, Fallscheiben.
- Verifiziert: Lint, 319 Unit-Tests, 94 E2E-Tests (Desktop + Pixel 7; 6 übersprungen) lokal grün.

## Relevante Dateien
- `docs/SQL-Sync-Konzept.md`: Gesamtkonzept, Protokoll (`/api/login`, `/api/sync`), SQL-Schema, Stufenplan, offene Entscheidungen.
- `src/js/core/journal.js`: `collectSyncRecords`, `reconcileJournal`, `listChangesSince`, `sanitizeJournal`, `hashRecord` (cyrb53), `SYNC_META_KEYS`.
- `src/js/core/trash.js`: `addToTrash`, `pruneTrash`, `restoreTrashedSession`, `daysUntilPurge`, `TRASH_DAYS`.
- `src/js/core/db.js`: `dbUpdateJournal` (serialisiert, Fehler nur als Warnung), `dbMoveSessionsToTrash`, `dbRestoreFromTrash`; `dbDeleteSession`/`dbClearSessions` entfernt.
- `src/js/ui/trash.js`: `loadTrash`, `moveSessionsToTrash`, `renderTrashSection`, `confirmEmptyTrash`.
- `src/js/ui/sessions.js` (`confirmDeleteSession`), `ui/events.js` (Tagebuch leeren, Papierkorb leeren), `main.js` (Start: Papierkorb laden, Journal abgleichen), `views/backup.html` (`#backupTrash`).
- Tests: `tests/journal.test.js`, `tests/trash.test.js`, `e2e/trash.spec.js`.

## Entscheidungen & verworfene Ansätze
- Journal zentral in `core/db.js` statt `updatedAt` in jedem Stammdatensatz + Outbox: Datensätze, Backups, Stammdaten-Dateien bleiben unverändert; neue Speicherstellen automatisch erfasst.
- Journal-Zeit: eigene `updatedAt` des Datensatzes nur, wenn neuer als bisheriger Stand/Grabstein und nicht in der Zukunft; sonst „jetzt“ (Import eines gelöschten Eintrags gilt als neuer als die Löschung).
- Grabsteine bleiben dauerhaft; Stammdaten ohne Papierkorb.
- „Tagebuch leeren“ → Papierkorb (nicht mehr endgültig); endgültig nur über den Papierkorb.
- Journal und Papierkorb nicht im JSON-Backup (gerätebezogen).
- Verworfen (Konzept): Browser direkt an SQL, SQL als einziger Speicher, SQLite-WASM, CouchDB/PouchDB, CRDT, Stammdaten als ganze Liste synchronisieren, DB-Passwort in der App.
- Bisherige gelten: wirksame Art (`getSessionTypeConfig`), E2E vor `reload` per `expect.poll`, E2E braucht `npm run build`, `dist/` nicht committen, je Thema ein PR, Merge-Commit nur bei grüner CI, HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Server-Sync Stufen 2–5 offen (Server/PHP-API + SQL-Skripte, Sync-Client + UI, Views für Auswertung). Offene Entscheidungen: PHP vs. Docker, ein vs. mehrere Server, HTTPS-Zertifikat am NAS, Konflikte (neuester gewinnt vs. Kopie).
- Papierkorb: kein „Rückgängig“ direkt im Hinweis; Schnappschuss vor Import fehlt; Import eines Eintrags, der im Papierkorb liegt, lässt den Papierkorb-Eintrag bis zum nächsten Start stehen (ausgeblendet, Wiederherstellen überschreibt nicht).
- Ältere App-Version in einem zweiten Tab löscht noch endgültig (kein Papierkorb); Journal erfasst es beim nächsten Start als Grabstein.
- MantisX: CSV-Import fehlt (echter Export nötig), kein Bewerb, kein Analyse-Bereich, CSV ohne Durchgänge.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen brechen um; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Siegerehrung nicht mit Cup-Runden verknüpft; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: offene Entscheidungen in `docs/SQL-Sync-Konzept.md` Abschnitt 11 klären (Server-Technik, NAS/Webhoster, Zertifikat).
- Danach Stufe 2: `server/` mit PHP-API (`/api/ping`, `/api/login`, `/api/sync`), SQL-Skripte MariaDB/MySQL + PostgreSQL, Tests mit SQLite in der CI; Client nutzt `listChangesSince(journal, pushedRev)`.

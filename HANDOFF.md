# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `claude/backup-knoten-datenverwaltung-7iqt35` (PR „Einstellungen, Bereinigung, Datenbanken, manueller Cloud-Abgleich“) | **Status:** `stabil`

## Aktueller Stand
- **Umbenannt:** Home-Kachel/Titel „Backup“ → **„Einstellungen“** (Zahnrad). Interne IDs unverändert (`homeTileBackup`, `viewBackup`, View `backup`).
- Bereiche in Einstellungen: JSON-Backup & Import, Stammdaten teilen, Cloud-Abgleich, **Datenbanken**, **Bereinigung**, Über die App.
- **Bereinigung** (`#backupCleanup`): Papierkorb (`#backupTrash`) + Tagebuch leeren (`#backupReset`) als Unterblöcke; Kurzinfo „Papierkorb: N Einträge“.
- **Datenbanken** (`#backupDb`, Kurzinfo „N Einträge“) mit aufklappbaren Unterbereichen:
  - **Lokal** (`#backupDbLocal`): Zähler, Speicherort/Schutz, Datensätze gesamt (Journal), „Noch nicht mit der Cloud abgeglichen“, letzter Abgleich.
  - **Cloud** (`#backupDbCloud`): „Cloud-Stand prüfen“ → Tabelle je Datenart Lokal/Cloud/↑ Hoch/↓ Herunter + Satz („Alle Daten … liegen aktuell in der Cloud“); nur bei eingerichtetem Abgleich.
- **Manueller Cloud-Abgleich** („Jetzt abgleichen“, `#btnCloudSync` im Schritt „Eingerichtet“): alle Cloud-Dokumente lesen → Vergleich mit Journal (neuerer Stand gewinnt) → entschlüsseln + in einer IndexedDB-Transaktion einspielen → lokale Änderungen verschlüsselt hochladen → im Journal markieren. Cloud-Löschung eines Eintrags → Papierkorb; Stammdaten-Löschung → entfernt. Erster Abgleich mit Daten auf beiden Seiten → Rückfrage. Ergebnis in `#cloudSyncResult` + Toast; letzter Abgleich in Meta `cloudSync`.
- Verifiziert lokal: Lint, 353 Unit-Tests, 92 E2E (Desktop + Pixel 7), `npm run test:firebase` (13 Regeltests, 3 Emulator-E2E inkl. Abgleich über zwei Geräte) – Emulator läuft auch in dieser Umgebung.

## Relevante Dateien
- `src/js/core/cloudSync.js` (neu): `compareSyncState`, `planRemoteApply`, `summarizeLocalJournal`, `describeSyncResult`, `SYNC_SCHEMA_VERSION` (= Session-Schema 4).
- `src/js/ui/cloudSync.js` (neu): „Jetzt abgleichen“, „Cloud-Stand prüfen“, Anzeige Datenbanken Lokal/Cloud, Store-Neuladen nach Einspielen.
- `src/js/core/db.js`: `dbReadSyncState`, `dbApplyRemoteChanges` (Plan innerhalb der Transaktion), `dbMarkSynced`; Journal-Aufgaben laufen über dieselbe Warteschlange.
- `src/js/cloud/firebase.js`: `listRecords`, `putRecord`. `core/cloudSetup.js`: Meldungen `decrypt-failed`, `deadline-exceeded`, `resource-exhausted`.
- `src/js/ui/cloud.js`: `getCloudContext`, `waitForCloud`; rendert Sync-Panel/Datenbanken mit.
- `src/views/backup.html`, `home.html`, `ui/editor.js` (Titel), `ui/trash.js`, `ui/backup.js` (`refreshAfterMasterImport` exportiert).
- Tests: `tests/cloudSync.test.js`, `e2e/backup.spec.js`, `e2e/trash.spec.js`, `e2e-firebase/cloud.spec.js` (neuer Abgleich-Test).
- Doku: README, `docs/Firebase-Sync-Konzept.md` (Abschnitt 9/11), `docs/Firebase-Einrichtung.md`, `docs/Speicherkonzept.md`.

## Entscheidungen & verworfene Ansätze
- Interne IDs bei der Umbenennung behalten (weniger Änderungen in Code/Tests).
- Abgleich vergleicht Zeitstempel (Journal `u` vs. Cloud `updatedAt`) statt sich nur auf `y`-Markierung zu verlassen → robust bei Projektwechsel/geleerter Cloud. Lokale Löschungen, die nie in der Cloud waren, werden nicht hochgeladen.
- Stammdaten mit gleichem Namen, aber anderer ID werden **nicht** übernommen (Meldung „bitte einen umbenennen“) – sonst verwürfe `sanitize…List` einen still und gäbe das als Löschung weiter.
- Cloud-Stände mit höherem `schemaVersion` werden weder übernommen noch überschrieben („App aktualisieren“).
- Bisherige gelten: eigenes Firebase-Projekt je Nutzer, E-Mail+Passwort, Verschlüsselung Pflicht, Regeln mit fester UID; Journal zentral in `core/db.js`; „Tagebuch leeren“ → Papierkorb; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export.

## Offene Punkte & bekannte Bugs
- Abgleich noch nicht mit dem echten Projekt des Nutzers durchgespielt (nur Emulator).
- Abgleich liest jedes Mal **alle** Cloud-Dokumente (kein `serverTime`-Lesezeiger) – bei großen Datenmengen Lesekontingent beachten.
- Kein automatischer Abgleich (Start, nach Speichern, Netz zurück, alle 5 min), kein Status-Symbol im Kopf; Abgleich zählt noch nicht als Backup für die Erinnerung.
- Namensgleiche Stammdaten mit verschiedener ID werden nur gemeldet, nicht zusammengeführt (Konzept 7).
- Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen (zählen als „fehlgeschlagen“).
- Papierkorb: kein „Rückgängig“ im Hinweis; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Siegerehrung nicht mit Cup-Runden verknüpft; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: auf der GitHub-Seite Einstellungen → Cloud-Abgleich einrichten, auf zwei Geräten „Jetzt abgleichen“ testen, Datenbanken → Cloud prüfen; Rückmeldung zu Texten/Fehlern.
- Danach: automatische Auslöser + Status-Symbol in `ui/cloudSync.js` (`startCloudSync` wiederverwenden, ohne Rückfrage-Dialog im Hintergrund), Lesezeiger über `serverTime` in `listRecords`.

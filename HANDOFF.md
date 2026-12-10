# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/modest-davinci-ompeaz` (PR „Cloud-Abgleich: MantisX-IDs gelöschter Einträge auf alle Geräte“, Basis main nach #116) | **Status:** `stabil`

## Aktueller Stand
- **MantisX-CSV-Import** (#115/#116): Einstellungen → Funktionen → `#mantisImportCard` (nur bei freigeschaltetem MantisX). Je MantisX-Session ein Durchgang (Ø Score, beste/Ø Ziehzeit bzw. Dauer, Fehlerbilder, `mantisId`); Gruppen je lokalem Datum/Art/Waffe; schon bekannte IDs (`collectKnownMantisIds`: alle Einträge, `mantisSkipped`, Papierkorb, Meta `mantisDeletedIds`) werden nie neu angelegt.
- **Cloud-Abgleich der importierten Daten (geprüft):**
  - Importierte Aktivitäten = normale Einträge (`dbPutSessions` → Journal → Cloud) inkl. `sensorRuns`, `mantisSkipped` – wurden schon vorher synchronisiert.
  - **Neu (dieser PR):** Meta `mantisDeletedIds` war nur lokal → jetzt Datensatz `mantis:deleted` `{ ids }` (Journal + Firestore, verschlüsselt wie alle).
  - Einspielen (`planRemoteApply`, kind `mantis`): **Vereinigung** lokal ∪ Cloud (`mergeMantisDeletedIds`: nur Ziffern-IDs, eindeutig, numerisch sortiert, max. 5000 größte). Vereinigung ≠ Cloud-Stand → eigene Änderung im Journal (Zeit = jetzt bzw. Cloud-Zeit + 1 ms), `plan.localChanges`; `dbApplyRemoteChanges` meldet dann Beobachtern → automatisches Hochladen. Cloud-Löschung leert die lokale Liste nicht.
  - Anzeige „Cloud-Stand prüfen“: Zeile „Gelöschte MantisX-Sessions“.
- Nicht synchronisiert (bewusst, Geräte-Einstellung): `mantisEnabled` (MantisX-Freigabe) – auf jedem Gerät einzeln einschalten; Einträge mit MantisX-Daten zeigen sie auch ohne Freigabe.
- Verifiziert lokal: Lint, Build, 468 Unit-Tests, 14 Regel-Tests + 6 Firebase-E2E (Emulator), 142 E2E (desktop + pixel7).

## Relevante Dateien
- `src/js/core/journal.js`: `MANTIS_DELETED_META_KEY`, `MANTIS_DELETED_RECORD_ID`, `metaKeyKind`, `mergeMantisDeletedIds`; `SYNC_META_KEYS` + `collectSyncRecords` um `mantis` ergänzt.
- `src/js/core/cloudSync.js`: `SYNC_KINDS`/`SYNC_KIND_LABELS` + `mantis`; `planRemoteApply` Zweig `mantis`, Rückgabe `localChanges`.
- `src/js/core/db.js`: `toJournalScope` über `metaKeyKind`; `dbApplyRemoteChanges` benachrichtigt bei `localChanges`.
- `src/js/core/mantisImport.js`: Konstante re-exportiert aus journal.js; `addDeletedMantisIds` nutzt `mergeMantisDeletedIds` (Liste jetzt sortiert).
- Tests: `tests/journal.test.js`, `tests/cloudSync.test.js` (+5 Fälle mantis), `e2e-firebase/cloud.spec.js` (+1: A importiert/löscht, B bietet nichts erneut an, B löscht → A kennt es nach Papierkorb leeren), `e2e/mantisCsv.js` (gemeinsame CSV-Testdaten).
- Doku: README (MantisX), `docs/Firebase-Sync-Konzept.md` (Tabelle Datensatz-Arten), `docs/Firebase-Einrichtung.md`.

## Entscheidungen & verworfene Ansätze
- Löschliste als **ein** Datensatz mit Vereinigung beim Einspielen statt „neuerer Stand gewinnt“ – sonst gingen gleichzeitig auf zwei Geräten gelöschte IDs verloren. Sortierung sorgt für gleichen Stand auf allen Geräten (auch bei Kappung).
- Früher verworfener eigener Sync-Datensatztyp jetzt umgesetzt (Nutzerwunsch); Backup-Datei enthält die Liste weiterhin nicht.
- Ferngelöschte Einträge (Papierkorb auf Gerät B) ergänzen die Liste auf B nicht selbst – kommt über `mantis:deleted` vom löschenden Gerät.
- Firestore-Regeln unverändert (prüfen keine `kind`-Werte). Ältere App-Versionen überspringen `mantis` (Hinweis „nicht übernommen“) – App aktualisieren.
- Aus #115/#116 unverändert: CSV direkt in der App statt KI; live fire → Training des Tages; Session-Score der Liste nicht verwenden; Split-Zeiten nicht übernommen; Import überschreibt keine Benutzeränderungen; `mantisSkipped` im Eintrag; kein „Gelöschte erneut importieren“.
- Bisherige gelten: Scheiben-Kopie je Aktivität; `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- `mantisDeletedIds` nicht im JSON-Backup (Neuinstallation ohne Cloud bietet vor >30 Tagen gelöschte Einträge erneut an).
- Offene Import-Vorschau auf Gerät B wird bei eingehendem Abgleich nicht aktualisiert (erst bei erneuter Dateiwahl).
- Durchgang zwischen Aktivitäten verschieben nicht möglich.
- MantisX-Import: Fehlerbilder-Übersetzungen nur für bekannte Codes; keine Fehlerbilder-Auswertung über mehrere Aktivitäten; auf echtem Handy (Android-Dateiauswahl) nicht geprüft. Neue Trainings aus live fire ohne Wertungsmodus/Munition/Stand.
- CI-Pin `ubuntu-24.04` lösen, sobald Playwright Ubuntu 26.04 unterstützt.
- LP-Maße nicht nachgemessen; X-Statistik bei Wertung „plus“; alte Einträge ohne `scoringProfileId`; Profil-Formular aktualisiert Scheiben-Auswahl nicht live. Praxistest Foto-KI fehlt.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud; Datensätze > 700.000 Zeichen; Papierkorb ohne „Rückgängig“; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App auf beiden Geräten aktualisieren, je einmal „Jetzt abgleichen“; auf Gerät B MantisX freischalten, CSV wählen → gelöschte Einträge zeigen „schon importiert, gelöscht“.
- Danach optional: `mantisDeletedIds` ins JSON-Backup; Fehlerbilder-Verlauf in der Analyse; Durchgang verschieben.

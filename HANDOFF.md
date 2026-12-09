# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-2b2d19f2-p6bzfo` (PR „Einstellungen: Status-Pillen vereinheitlicht“) | **Status:** `stabil`

## Aktueller Stand
- Einstellungen (intern „backup“): JSON-Backup & Import, Stammdaten teilen, Cloud-Abgleich, Datenbanken (Lokal/Cloud), Bereinigung (Papierkorb, Tagebuch leeren), Über die App.
- **Neu – einheitliche Status-Pillen:** alle Kurzinfos im Kopf (`.master-summary`) gleiche Pille; `setSectionSummary(id, text, tone)` mit `''` neutral · `ok` grün · `warn` gelb · `info` blau (färbt Hintergrund, Rand, Schrift). Update-Abzeichen `#aboutUpdateBadge` ist jetzt eine `.master-summary` im Klapp-Knopf von „Über die App“ (Aktuell = ok, Update verfügbar = info, Nicht prüfbar = warn). „Backup fällig“ ohne „⚠“.
- **Neu – Datenbanken → Lokal:** Zeile „Noch nicht mit der Cloud abgeglichen“ entfernt; „Letzter Cloud-Abgleich“ (`#dbLocalLastSyncRow`) nur bei eingerichteter Cloud.
- **Neu – ausstehende Änderungen** in `#cloudSyncInfo` („Zuletzt abgeglichen: … · N Änderungen ausstehend“), erst nach dem ersten vollen Abgleich; aktualisiert über `onJournalChange` und `renderDbLocal` (`sync.pending`).
- Cloud-Abgleich manuell + automatisch (Start, nach Einrichtung, `online`, `visibilitychange` ≤ alle 2 min, nach Speichern 2 s entprellt nur Hochladen) unverändert.
- Verifiziert lokal: Lint, 358 Unit-Tests, 92 E2E (Desktop + Pixel 7), `npm run test:firebase` (13 Regeltests, 4 Emulator-E2E); Screenshot der Einstellungen geprüft.

## Relevante Dateien
- `src/js/ui/collapsible.js`: `SUMMARY_TONES`, `setSectionSummary` mit Tönen.
- `src/js/ui/about.js`: `BADGES` → [Text, Ton], Anzeige über `setSectionSummary('aboutCard', …)`.
- `src/views/backup.html`: Kopf „Über die App“ mit Pille im Knopf; Lokal ohne Pending-Zeile, `#dbLocalLastSyncRow`.
- `src/js/ui/cloudSync.js`: `renderSyncInfo`, `setPending`, `sync.pending`; `renderDbLocal` vereinfacht.
- `src/js/ui/backup.js`: „Backup fällig“ ohne Symbol.
- Tests: `e2e/backup.spec.js` (Lokal ohne Cloud-Zeile), `e2e-firebase/cloud.spec.js` (prüft `#cloudSyncInfo` statt `#dbLocalPending`).
- Doku: README, `docs/Firebase-Sync-Konzept.md` (Abschnitt Datenbanken/ausstehende Änderungen).
- Kern Abgleich: `src/js/core/cloudSync.js`, `src/js/core/db.js` (`onJournalChange`), `src/js/core/journal.js`, `src/js/ui/cloud.js`.

## Entscheidungen & verworfene Ansätze
- Status-Anzeigen in Köpfen ausschließlich über `setSectionSummary` (keine eigenen Badge-Klassen mehr).
- Ausstehende Änderungen nur in der Cloud-Sektion und erst nach erstem Abgleich – vorher zählt alles als ausstehend (irreführend).
- Abgleich-Infos gehören nicht in „Lokal“, solange keine Cloud eingerichtet ist.
- Bisherige gelten: eigenes Firebase-Projekt je Nutzer, E-Mail+Passwort, Verschlüsselung Pflicht, Regeln mit fester UID; neuerer Stand gewinnt (Journal `u` vs. `updatedAt`); erster Abgleich mit Daten auf beiden Seiten nie automatisch; nach Speichern nur Hochladen; kein periodischer Timer; „Zuletzt abgeglichen“ nur bei vollem Abgleich; interne IDs „backup“ beibehalten; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export.

## Offene Punkte & bekannte Bugs
- Auto-Abgleich noch nicht mit dem echten Projekt des Nutzers getestet (nur Emulator).
- Voller Abgleich liest weiterhin **alle** Cloud-Dokumente (kein `serverTime`-Lesezeiger).
- Kein Status-Symbol im Kopf der App (✓ / ↑ ausstehend / offline / ⚠); Hintergrundfehler nur in Einstellungen sichtbar.
- Abgleich zählt noch nicht als Backup für die Erinnerung.
- Hintergrund-Abgleich bei offenem, ungespeichertem Editor-Entwurf nicht gesondert behandelt.
- Namensgleiche Stammdaten mit verschiedener ID werden nur gemeldet, nicht zusammengeführt.
- Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen.
- Papierkorb: kein „Rückgängig“ im Hinweis; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Siegerehrung nicht mit Cup-Runden verknüpft; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline (Service Worker), Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Einstellungen ansehen (Pillen einheitlich? „Über die App“ → „Nach Updates suchen“ → grüne Pille „Aktuell“), Cloud auf zwei Geräten testen.
- Danach: Status-Symbol im App-Kopf (`ui/cloudSync.js`, `sync.pending` wiederverwenden), Lesezeiger über `serverTime` in `listRecords`, Abgleich als Backup für die Erinnerung werten.

# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-fd6a91a0-ignumv` (PR „Automatischer Cloud-Abgleich“) | **Status:** `stabil`

## Aktueller Stand
- Einstellungen (intern „backup“): JSON-Backup & Import, Stammdaten teilen, Cloud-Abgleich, Datenbanken (Lokal/Cloud), Bereinigung (Papierkorb, Tagebuch leeren), Über die App.
- **Manueller Abgleich** „Jetzt abgleichen“ (`#btnCloudSync`): alle Cloud-Dokumente lesen → Vergleich mit Journal (neuerer gewinnt) → entschlüsseln + in einer IndexedDB-Transaktion einspielen → lokale Änderungen verschlüsselt hochladen → markieren. Erster Abgleich mit Daten auf beiden Seiten → Rückfrage.
- **Automatischer Abgleich (neu)**, Checkbox `#inputCloudAutoSync` im Schritt „Eingerichtet“ (Meta `cloudAutoSync`, Standard an):
  - Voller Abgleich: Start (nach Verbindungsaufbau), nach Sync-Passwort festlegen/entsperren, beim Einschalten, Ereignis `online`, `visibilitychange` → sichtbar (höchstens alle 2 min).
  - Nach dem Speichern/Löschen: `onJournalChange` (core/db.js) → 2 s entprellt → nur Hochladen ausstehender Änderungen (`planPendingUpload`, kein Cloud-Lesen); Ablehnung durch Regeln → voller Abgleich.
  - Offline (`navigator.onLine`): nichts; Info „offline – Abgleich folgt bei Verbindung“; `online` holt nach.
  - Erster Abgleich mit Daten auf beiden Seiten: nur Hinweis in `#cloudSyncResult`, Bestätigung per „Jetzt abgleichen“. Änderungen lösen erst nach erstem vollem Abgleich ein Hochladen aus.
  - Hintergrund: Toast nur, wenn Cloud-Stände übernommen wurden; Ergebnis in `#cloudSyncResult`; kein erneutes Cloud-Lesen nach dem Abgleich (Vergleich in Datenbanken → Cloud wird verworfen).
  - Während eines Abgleichs angeforderte Läufe werden nachgeholt (`auto.queued`).
- **Bugfix Journal:** `reconcileJournal` behält `y` (zuletzt abgeglichene Nummer) bei Änderung/Löschung → Löschungen abgeglichener Datensätze zählen als ausstehend und werden hochgeladen.
- Verifiziert lokal: Lint, 358 Unit-Tests, 92 E2E (Desktop + Pixel 7), `npm run test:firebase` (13 Regeltests, 4 Emulator-E2E inkl. Auto-Abgleich über zwei Geräte, Aus-Schalter, Neustart, Offline→Online).

## Relevante Dateien
- `src/js/core/cloudSync.js`: neu `planPendingUpload`, `decideAutoSync`, `AUTO_SYNC_*` (Meta-Key, 2 s Entprellung, 2 min Wiedereintritt).
- `src/js/ui/cloudSync.js`: `requestAutoSync(reason)`, `runAutoSync`, `autoFullSync`, `pushPending`, `setAutoSync`; `executeSync(..., { quiet })`, `runSyncTask(..., { background })`.
- `src/js/core/db.js`: `onJournalChange` (Beobachter, ausgelöst in `dbUpdateJournal` bei Änderungen).
- `src/js/core/journal.js`: `reconcileJournal` behält `y` (`syncedRev`).
- `src/js/ui/cloud.js`: `requestAutoSync('start'|'setup')` nach Verbindung bzw. Festlegen/Entsperren.
- `src/views/backup.html`: Checkbox „Automatisch abgleichen“, Text angepasst.
- Tests: `tests/cloudSync.test.js`, `tests/journal.test.js`, `e2e-firebase/cloud.spec.js` (Abgleich-Test umgebaut, neuer Offline-Test).
- Doku: README, `docs/Firebase-Sync-Konzept.md` (Abschnitt 11, Tabelle), `docs/Firebase-Einrichtung.md` (Abschnitt 7).

## Entscheidungen & verworfene Ansätze
- Nach dem Speichern nur hochladen statt vollem Abgleich: spart Firestore-Lesezugriffe; Konflikte erkennen die Regeln (nur neuere `updatedAt`) → Fallback voller Abgleich.
- Kein periodischer Timer; Rückkehr in die App (`visibilitychange`, 2 min Sperre) + `online` decken Wiederaufnahme ab.
- Erster Abgleich mit Daten auf beiden Seiten nie automatisch (Rückfrage bleibt Pflicht).
- „Zuletzt abgeglichen“ (Meta `cloudSync`) nur bei vollem Abgleich aktualisiert, nicht beim reinen Hochladen.
- Bisherige gelten: eigenes Firebase-Projekt je Nutzer, E-Mail+Passwort, Verschlüsselung Pflicht, Regeln mit fester UID; Zeitstempel-Vergleich Journal `u` vs. Cloud `updatedAt`; namensgleiche Stammdaten mit anderer ID nicht übernehmen; höheres `schemaVersion` nicht übernehmen/überschreiben; Journal zentral in `core/db.js`; interne IDs „backup“ beibehalten; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export.

## Offene Punkte & bekannte Bugs
- Auto-Abgleich noch nicht mit dem echten Projekt des Nutzers getestet (nur Emulator).
- Voller Abgleich liest weiterhin **alle** Cloud-Dokumente (kein `serverTime`-Lesezeiger) – Start/Rückkehr kosten je Abgleich N Lesezugriffe.
- Kein Status-Symbol im Kopf (✓ / ↑ ausstehend / offline / ⚠); Hintergrundfehler nur in Einstellungen sichtbar.
- Abgleich zählt noch nicht als Backup für die Erinnerung.
- Hintergrund-Abgleich bei offenem, ungespeichertem Editor-Entwurf eines heruntergeladenen Eintrags nicht gesondert behandelt (wie manuell).
- Namensgleiche Stammdaten mit verschiedener ID werden nur gemeldet, nicht zusammengeführt.
- Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen.
- Papierkorb: kein „Rückgängig“ im Hinweis; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Siegerehrung nicht mit Cup-Runden verknüpft; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline (Service Worker), Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: auf zwei Geräten testen – Eintrag speichern auf Gerät A, Gerät B öffnen bzw. in die App zurückkehren (nach ≥ 2 min) → Eintrag erscheint; Rückmeldung zu Texten.
- Danach: Status-Symbol im Kopf (`ui/cloudSync.js` → `renderCloudSyncPanel` erweitern), Lesezeiger über `serverTime` in `listRecords`, Abgleich als Backup für die Erinnerung werten.

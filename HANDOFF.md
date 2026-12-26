# HANDOFF
- **Datum:** 2026-12-26 | **Branch/Tag:** `claude/funny-brahmagupta-s099sj` (Basis main nach #270) | **Status:** `in Arbeit`, Stand inkl. #271

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Daten & Sicherung, Schritt 1 (#271, Nutzer 2026-12-26, alles A):** eine Seite statt Sicherung, Cloud & Datenbank, GitHub-Ablage und Bereinigung; Zustand, „Jetzt sichern“ (GitHub + Cloud, sonst Datei), „Wiederherstellen“ (frühere Stände, Datei, Papierkorb, Import rückgängig). Speicher-, Backup- und Sync-Format unverändert.
- **Urheberrecht, Datenschutz, Lizenzen (#270, Nutzer 2026-12-26):** drei Karten in „Über die App“, `LICENSE`, README; alle Rechte vorbehalten, im Vermerk nur „eWiesmair“. Lizenztexte eingebettet, Link zu Open-Meteo bei den Wetterwerten.
- **Cloud-Abgleich liest weniger (#269, Nutzer 2026-12-26):** Gelesenes nur noch einmal zur Kontrolle nach 10 min, nicht Übernommenes einzeln, „wieder online“ höchstens alle 2 min, „Jetzt abgleichen“ liest nur einmal. Meta `cloudSync` + `checkFrom`/`checkDue`/`open` (gerätebezogen).

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- Daten & Sicherung: `ui/settingsNav.js` (Seiten), `ui/dataPage.js`, `ui/restorePage.js`, `core/dataStatus.js`, `src/views/backup.html`; Tests `tests/dataStatus.test.js`, `e2e/backup.spec.js`, `e2e/githubBackup.spec.js`.
- Scheibe/Wertung: `core/targets.js` (Regeln), `core/scoringSplit.js` (Umstellung), `ui/storeLoad.js`, `ui/scoringReport.js`; Tests `tests/scoringSplit.test.js`, `e2e/scoringSplit.spec.js`.
- Cloud-Abgleich: `core/cloudSync.js` (`planCloudRead`, `nextReadCursor`), `ui/cloudSync.js`, `cloud/firebase.js`; Tests `tests/cloudSync.test.js`, `e2e-firebase/cloud.spec.js`.
- Kürzel und Karten: `core/shortCodes.js`, `ui/master/codes.js`, `ui/master/cards.js`; Tests `tests/shortCodes.test.js`, `e2e/cards.spec.js`.
- GitHub-Ablage: `core/githubStore.js`, `core/githubBackup.js`, `ui/githubStore.js`, `ui/githubPage.js`, `ui/githubBackup.js`, `ui/githubBackupCard.js`, `ui/githubCloud.js`, `docs/GitHub-Ablage.md`; Tests `tests/github*.test.js`, `e2e/github*.spec.js`.
- Rechtliches: `src/views/backup.html` (Karten), `scripts/licenses.mjs` (Bestandteile, Texte), `LICENSE`; Tests `tests/licenses.test.js`, `e2e/about.spec.js`.
- Startseite: `ui/home.js`, `ui/welcome.js`, `src/views/home.html`, `core/homeOptions.js`; Tests `e2e/session.spec.js`, `e2e/emptyApp.spec.js`.
- Demo-Daten: `scripts/demo.mjs` (erzeugt `public/vorlagen/demo.json`), `core/demo.js`, `ui/demo.js`; Tests `tests/demo.test.js`, `e2e/demo.spec.js`.
- Termine: `core/ics.js`, `core/appointments.js`, `core/appointmentNote.js` (Notiz lesen), `ui/appointments.js`, `src/views/appointments.html`; Tests `tests/ics.test.js`, `tests/appointments.test.js`, `e2e/appointments.spec.js`.

## Entscheidungen & verworfene Ansätze
- Schritt 2 freigegeben (3A): Beim Zurückholen wählt man „Fehlendes ergänzen“ (Vorgabe, wie heute) oder „Alles wie damals“ (auch Geändertes angehakt); später Angelegtes bleibt immer, nichts wird gelöscht; mit Cloud Hinweis „Der Stand gilt danach auf allen Geräten“; Rückgängig bleibt.
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt.
- Am echten Gerät zu prüfen, Ideen, bekannte Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Daten & Sicherung, Schritt 2 bauen: Auswahl im Abgleich-Dialog (`core/backupPlan.js` `planBackupRestore`, `ui/sharedImport.js`, `ui/backup.js` `restoreBackup`), Tests `tests/backupPlan.test.js`, `e2e/backup.spec.js`.
- „Aktualisieren“ am echten Kalender prüfen: Dauer, und ob Outlook Änderungen sofort in den ICS-Link stellt.
- Rückmeldung zum Backup und zum Einrichten eines zweiten Geräts im echten Repo.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (danach Ballistik Phase 4 möglich), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

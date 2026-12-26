# HANDOFF
- **Datum:** 2026-12-26 | **Branch/Tag:** `claude/practical-volta-nez0pu` (Basis main nach #267) | **Status:** `stabil`, Stand inkl. #269

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Cloud-Abgleich liest weniger (#269, Nutzer 2026-12-26):** Gelesenes nur noch einmal zur Kontrolle nach 10 min, nicht Übernommenes einzeln, „wieder online“ höchstens alle 2 min, „Jetzt abgleichen“ liest nur einmal. Meta `cloudSync` + `checkFrom`/`checkDue`/`open` (gerätebezogen).
- **„Aktualisieren“ holt den Kalender sofort (#267, Nutzer 2026-12-26):** Zeitstempel in `kalender.json` startet den Zeitplan im Ablage-Repo, die App sieht 2 Minuten lang alle 5 s nach; alle drei Knöpfe zum Holen, kein neues Schlüssel-Recht.
- **Schlüssel der Scheibenkarte kopieren (#266, Nutzer 2026-12-26):** Knopf neben jeder Karte und auf ihrer Seite, zum Einfügen in die Notiz eines Termins; kopiert nur den Schlüssel, ohne Bezeichnung und Ablauf.

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- Scheibe/Wertung: `core/targets.js` (Regeln), `core/scoringSplit.js` (Umstellung), `ui/storeLoad.js`, `ui/scoringReport.js`; Tests `tests/scoringSplit.test.js`, `e2e/scoringSplit.spec.js`.
- Cloud-Abgleich: `core/cloudSync.js` (`planCloudRead`, `nextReadCursor`), `ui/cloudSync.js`, `cloud/firebase.js`; Tests `tests/cloudSync.test.js`, `e2e-firebase/cloud.spec.js`.
- Kürzel und Karten: `core/shortCodes.js`, `ui/master/codes.js`, `ui/master/cards.js`; Tests `tests/shortCodes.test.js`, `e2e/cards.spec.js`.
- GitHub-Ablage: `core/githubStore.js`, `core/githubBackup.js`, `ui/githubStore.js`, `ui/githubPage.js`, `ui/githubBackup.js`, `ui/githubBackupCard.js`, `ui/githubCloud.js`, `docs/GitHub-Ablage.md`; Tests `tests/github*.test.js`, `e2e/github*.spec.js`.
- Startseite: `ui/home.js`, `ui/welcome.js`, `src/views/home.html`, `core/homeOptions.js`; Tests `e2e/session.spec.js`, `e2e/emptyApp.spec.js`.
- Demo-Daten: `scripts/demo.mjs` (erzeugt `public/vorlagen/demo.json`), `core/demo.js`, `ui/demo.js`; Tests `tests/demo.test.js`, `e2e/demo.spec.js`.
- Termine: `core/ics.js`, `core/appointments.js`, `core/appointmentNote.js` (Notiz lesen), `ui/appointments.js`, `src/views/appointments.html`; Tests `tests/ics.test.js`, `tests/appointments.test.js`, `e2e/appointments.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt.
- Am echten Gerät zu prüfen, Ideen, bekannte Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Kein Thema beauftragt; Ideen in `docs/Offene-Themen.md`, Abschnitt 2.
- „Aktualisieren“ am echten Kalender prüfen: Dauer, und ob Outlook Änderungen sofort in den ICS-Link stellt.
- Rückmeldung zum Backup und zum Einrichten eines zweiten Geräts im echten Repo.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (danach Ballistik Phase 4 möglich), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

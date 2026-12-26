# HANDOFF
- **Datum:** 2026-12-26 | **Branch/Tag:** `claude/relaxed-allen-506nmq` (Basis main nach #272) | **Status:** `stabil`, Stand inkl. #273

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Scheibenkarten für IPSC und Fallscheiben (#273, Nutzer 2026-12-26):** Fallscheiben `CS2-K-FSV-10-FS`, IPSC ohne Distanz `CS2-K-FSV-IPMI`; QR-Code und Termin-Notiz gehen, Treffer aus dem Foto weiter nur mit Ringscheibe. Datenformat 11 (ältere App-Versionen verwerfen Karten ohne Distanz).
- **Constantine 1-8x24, Sehfeld (#272, Nutzer 2026-12-26):** 4,5 m/100 m bei 8× laut Hersteller statt geschätzt 4,7 (`core/optics.js`); nur die Ansicht 1×–8×, Haltewerte unverändert. Maßzeichnung VCO-1 nachgemessen, stimmt mit der App überein.
- **Daten & Sicherung (#271, Nutzer 2026-12-26, alles A):** eine Seite statt vier Bereichen; Zustand, „Jetzt sichern“ (GitHub + Cloud, sonst Datei), „Wiederherstellen“ (frühere Stände, Datei, Papierkorb, Import rückgängig). Beim Zurückholen „Fehlendes ergänzen“ oder „Alles wie damals“. Speicher-, Backup- und Sync-Format unverändert.

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- Daten & Sicherung: `ui/settingsNav.js` (Seiten), `ui/dataPage.js`, `ui/restorePage.js`, `core/dataStatus.js`, `core/backupPlan.js` (`restoreModes`), `src/views/backup.html`; Tests `tests/dataStatus.test.js`, `e2e/backup.spec.js`, `e2e/githubBackup.spec.js`.
- Scheibe/Wertung: `core/targets.js` (Regeln), `core/scoringSplit.js` (Umstellung), `ui/storeLoad.js`, `ui/scoringReport.js`; Tests `tests/scoringSplit.test.js`, `e2e/scoringSplit.spec.js`.
- Cloud-Abgleich: `core/cloudSync.js` (`planCloudRead`, `nextReadCursor`), `ui/cloudSync.js`, `cloud/firebase.js`; Tests `tests/cloudSync.test.js`, `e2e-firebase/cloud.spec.js`.
- Kürzel und Karten: `core/shortCodes.js`, `core/cards.js`, `core/canvas/cardSheet.js`, `ui/master/codes.js`, `ui/master/cards.js`, `ui/cardLink.js`; Tests `tests/shortCodes.test.js`, `tests/cards.test.js`, `e2e/cards.spec.js`.
- GitHub-Ablage: `core/githubStore.js`, `core/githubBackup.js`, `ui/githubStore.js`, `ui/githubPage.js`, `ui/githubBackup.js`, `ui/githubBackupCard.js`, `ui/githubCloud.js`, `docs/GitHub-Ablage.md`; Tests `tests/github*.test.js`, `e2e/github*.spec.js`.
- Rechtliches: `src/views/backup.html` (Karten), `scripts/licenses.mjs` (Bestandteile, Texte), `LICENSE`; Tests `tests/licenses.test.js`, `e2e/about.spec.js`.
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

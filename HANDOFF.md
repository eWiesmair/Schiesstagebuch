# HANDOFF
- **Datum:** 2026-12-28 | **Branch/Tag:** `claude/bold-brahmagupta-vx2b9g` (Basis main nach #280) | **Status:** `stabil`, Stand inkl. #281

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Konzept Garmin Connect (#281, Nutzer 2026-12-28):** `docs/Garmin-Konzept.md`, nur Doku, zurückgestellt. Bild hochladen und Puls/Dauer holen kostenlos möglich, Schreiben nur inoffiziell und mit echtem Konto nicht ausprobiert.
- **Grund für den seitlichen Versatz (#280, Nutzer 2026-12-27, 1A 2A):** Ballistik-Rechner: beim Absehen „Ohne Korrektur: 112 cm zu tief, 2 cm zu weit rechts“ statt „wahr … links“, in allen Modi „Grund seitlich: Wind 0, Drall 2 cm rechts“ (`sideCauseText`; `computeShots` mit `windM`/`spinM`). Rechnung und gespeicherte Daten unverändert.
- **30 Schuss je Runde (#279, Nutzer 2026-12-26):** Grenze 20 → 30 (Eintrag, Fallscheiben, Termine, Treffer-Link). Höchstens 10 Schuss je Zeile in Eingabe und Ergebnisbild, immer (E1 B). Zu großer Ablauf nennt die Grenze (`describeFormatProblem`). Datenformat 13 (ältere App-Versionen übernehmen neue Datensätze nicht aus der Cloud).

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- Ballistik: `core/ballistics/shots.js` (Rechnung), `core/ballistics/text.js` (Texte), `ui/ballistics/view.js`; Tests `tests/ballistics*.test.js`, `e2e/ballistics.spec.js`.
- Gefühl: `core/feeling.js`, `core/disciplines.js` (`compareFeelings`), `ui/feeling.js`, `ui/feelingFace.js`; Tests `tests/feeling.test.js`, `e2e/feeling.spec.js`, `e2e/stats.spec.js`.
- Daten & Sicherung: `ui/settingsNav.js` (Seiten), `ui/dataPage.js`, `ui/restorePage.js`, `core/dataStatus.js`, `core/backupPlan.js` (`restoreModes`), `src/views/backup.html`; Tests `tests/dataStatus.test.js`, `e2e/backup.spec.js`, `e2e/githubBackup.spec.js`.
- Scheibe/Wertung: `core/targets.js` (Regeln), `core/scoringSplit.js` (Umstellung), `ui/storeLoad.js`, `ui/scoringReport.js`; Tests `tests/scoringSplit.test.js`, `e2e/scoringSplit.spec.js`.
- Cloud-Abgleich: `core/cloudSync.js` (`planCloudRead`, `nextReadCursor`), `ui/cloudSync.js`, `cloud/firebase.js`; Tests `tests/cloudSync.test.js`, `e2e-firebase/cloud.spec.js`.
- Kürzel und Karten: `core/shortCodes.js`, `core/cards.js`, `core/canvas/cardSheet.js`, `ui/master/codes.js`, `ui/master/cards.js`, `ui/master/cardPrint.js`, `ui/print.js`, `ui/cardLink.js`; Tests `tests/shortCodes.test.js`, `tests/cards.test.js`, `e2e/cards.spec.js`.
- GitHub-Ablage: `core/githubStore.js`, `core/githubBackup.js`, `ui/githubStore.js`, `ui/githubPage.js`, `ui/githubBackup.js`, `ui/githubBackupCard.js`, `ui/githubCloud.js`, `docs/GitHub-Ablage.md`; Tests `tests/github*.test.js`, `e2e/github*.spec.js`.
- Rechtliches: `src/views/backup.html` (Karten), `scripts/licenses.mjs` (Bestandteile, Texte), `LICENSE`; Tests `tests/licenses.test.js`, `e2e/about.spec.js`.
- Startseite: `ui/home.js`, `ui/welcome.js`, `src/views/home.html`, `core/homeOptions.js`; Tests `e2e/session.spec.js`, `e2e/emptyApp.spec.js`.
- Demo-Daten: `scripts/demo.mjs` (erzeugt `public/vorlagen/demo.json`), `core/demo.js`, `ui/demo.js`; Tests `tests/demo.test.js`, `e2e/demo.spec.js`.
- Termine: `core/ics.js`, `core/appointments.js`, `core/appointmentNote.js` (Notiz lesen), `core/shortCodes.js` (`splitKeyFormat`), `ui/appointments.js`, `src/views/appointments.html`, Hilfe `src/views/backup.html` (`settingsInfoAppointments`); Tests `tests/ics.test.js`, `tests/appointments.test.js`, `e2e/appointments.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt.
- Am echten Gerät zu prüfen, Ideen, bekannte Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Kein Thema beauftragt; Ideen in `docs/Offene-Themen.md`, Abschnitt 2.
- Garmin nur auf Wunsch wieder aufnehmen: Einstieg `docs/Garmin-Konzept.md`, Abschnitte 6 und 7.
- Rückmeldung des Nutzers zu den neuen Texten im Ballistik-Rechner (#280) angekündigt.
- Am echten Gerät: alle Geräte aktualisieren, dann „GroßkaliberCup - Runde 1“ (`2x30`) ohne Hinweis (#279).
- Notiz am echten Kalender prüfen (#277): Neujahrsschießen zeigt zwei Einträge, Training „Statisch“ drei; „Auftrag für Gemini“ neu kopieren.
- „Aktualisieren“ am echten Kalender prüfen: Dauer, und ob Outlook Änderungen sofort in den ICS-Link stellt.
- Rückmeldung zum Backup und zum Einrichten eines zweiten Geräts im echten Repo.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (danach Ballistik Phase 4 möglich), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

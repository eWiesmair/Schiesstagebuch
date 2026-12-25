# HANDOFF
- **Datum:** 2026-12-25 | **Branch/Tag:** `claude/admiring-newton-u6jm14` (Basis main nach #256) | **Status:** `stabil`, Stand inkl. #257

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Neues Gerät über die GitHub-Ablage, Termine ohne Link (#257, Nutzer 2026-12-25):** Firebase-Projekt kommt aus dem Repo (`cloud.json`), Zugangsdaten tippt man ein; eine selbst abgelegte `termine.ics` genügt.
- **GitHub-Ablage Teil 2 (#256, Nutzer 2026-12-25):** verschlüsseltes Backup von selbst (höchstens einmal am Tag), „Jetzt sichern“, „Ältere Stände“ über den Abgleich-Dialog; zählt als Backup.
- **GitHub-Ablage Teil 1 (#255, Nutzer 2026-12-25):** eigenes privates Repo verbinden; ein Zeitplan holt dort täglich den Outlook-Kalender, die App liest ihn beim Öffnen. Mit echtem Schlüssel verbunden, Kalender geholt.

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- GitHub-Ablage: `core/githubStore.js`, `core/githubBackup.js`, `ui/githubStore.js`, `ui/githubPage.js`, `ui/githubBackup.js`, `ui/githubBackupCard.js`, `ui/githubCloud.js`, `docs/GitHub-Ablage.md`; Tests `tests/github*.test.js`, `e2e/github*.spec.js`.
- Startseite: `ui/home.js`, `src/views/home.html`, `core/homeOptions.js`; Test `e2e/session.spec.js`.
- Termine: `core/ics.js`, `core/appointments.js`, `ui/appointments.js`, `src/views/appointments.html`; Tests `tests/ics.test.js`, `tests/appointments.test.js`, `e2e/appointments.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt.
- Am echten Gerät zu prüfen, Ideen, bekannte Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Rückmeldung zum Backup und zum Einrichten eines zweiten Geräts im echten Repo.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (danach Ballistik Phase 4 möglich), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

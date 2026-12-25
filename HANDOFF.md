# HANDOFF
- **Datum:** 2026-12-25 | **Branch/Tag:** `claude/admiring-newton-u6jm14` (Basis main nach #254) | **Status:** `stabil`, Stand inkl. #255

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **GitHub-Ablage Teil 1 (#255, Nutzer 2026-12-25):** eigenes privates Repo verbinden; ein Zeitplan holt dort stündlich den Outlook-Kalender, die App liest ihn beim Öffnen von selbst. Noch nicht mit echtem Schlüssel erprobt.
- **Startseite ohne „Auswerten“ (#254, Nutzer 2026-12-25):** Tagebuch, Analyse und Nachweis nur noch über „Alle ›“; die Überschriften bleiben immer stehen, Fristen zeigt nur das Symbol im App-Kopf.
- **Veranstaltungen und Notiz (#253, Nutzer 2026-12-25):** Typ „Veranstaltung“ steht nur im Kalender (kein Eintrag, Ort frei); die Notiz aus Outlook steht beim Termin.

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- GitHub-Ablage: `core/githubStore.js`, `ui/githubStore.js`, `ui/githubPage.js`, `docs/GitHub-Ablage.md`; Tests `tests/githubStore.test.js`, `tests/githubFake.js`, `e2e/githubStore.spec.js`.
- Startseite: `ui/home.js`, `src/views/home.html`, `core/homeOptions.js`; Test `e2e/session.spec.js`.
- Termine: `core/ics.js`, `core/appointments.js`, `ui/appointments.js`, `src/views/appointments.html`; Tests `tests/ics.test.js`, `tests/appointments.test.js`, `e2e/appointments.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt.
- Am echten Gerät zu prüfen, Ideen, bekannte Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- GitHub-Ablage Teil 2 (Backup) bauen, Konzept ist freigegeben (`docs/Entscheidungen.md`, Abschnitt GitHub-Ablage); davor die Rückmeldung zur Verbindung mit echtem Schlüssel abwarten.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (danach Ballistik Phase 4 möglich), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

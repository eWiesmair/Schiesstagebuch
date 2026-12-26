# HANDOFF
- **Datum:** 2026-12-26 | **Branch/Tag:** `claude/upbeat-goldberg-r2h03k` (Basis main nach #259) | **Status:** `stabil`, Stand inkl. #260

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Termine: klarere Ansicht, Angaben aus der Notiz (#260, Nutzer 2026-12-26):** Schlüssel und Zeilen wie `Waffe: CS2`, `Ablauf: 3x10` füllen den Eintrag vor, mehrere Schlüssel = mehrere Einträge; Art farbig wie im Tagebuch; „Kalender“ statt „Outlook“.
- **Termine in den Demo-Daten (#259, Nutzer 2026-12-26):** 8 erfundene Termine verschiedener Art ab dem Tag des Ladens; „Termine“ wird mit der Demo eingeschaltet.
- **Start der leeren App (#258, Nutzer 2026-12-25):** Auswahl „Willkommen“ (GitHub, Firebase, Backup-Datei, Vorlage, Demo-Daten, „Leer starten“) statt leerer Startseite und Wertungsmodus-Hinweis.

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- GitHub-Ablage: `core/githubStore.js`, `core/githubBackup.js`, `ui/githubStore.js`, `ui/githubPage.js`, `ui/githubBackup.js`, `ui/githubBackupCard.js`, `ui/githubCloud.js`, `docs/GitHub-Ablage.md`; Tests `tests/github*.test.js`, `e2e/github*.spec.js`.
- Startseite: `ui/home.js`, `ui/welcome.js`, `src/views/home.html`, `core/homeOptions.js`; Tests `e2e/session.spec.js`, `e2e/emptyApp.spec.js`.
- Demo-Daten: `scripts/demo.mjs` (erzeugt `public/vorlagen/demo.json`), `core/demo.js`, `ui/demo.js`; Tests `tests/demo.test.js`, `e2e/demo.spec.js`.
- Termine: `core/ics.js`, `core/appointments.js`, `ui/appointments.js`, `src/views/appointments.html`; Tests `tests/ics.test.js`, `tests/appointments.test.js`, `e2e/appointments.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt.
- Am echten Gerät zu prüfen, Ideen, bekannte Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Kürzel-Übersicht (Stammdaten → Kürzel) als eigenes Thema: `docs/Offene-Themen.md`, zuerst klären, was stört.
- Rückmeldung zum Backup und zum Einrichten eines zweiten Geräts im echten Repo.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (danach Ballistik Phase 4 möglich), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

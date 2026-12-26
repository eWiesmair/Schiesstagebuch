# HANDOFF
- **Datum:** 2026-12-26 | **Branch/Tag:** `claude/upbeat-goldberg-r2h03k` (Basis main nach #261) | **Status:** `stabil`, Stand inkl. #263

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Scheibe und Wertung getrennt (#263, Nutzer 2026-12-26):** Scheibe nur Maße, Punkte im Wertungsmodus; Kürzel und Karten hängen am Wertungsmodus; alte Daten wandelt die App um und zeigt einmal eine Übersicht. Datenformat 10, Backup-Format 3.
- **Arbeitsweise: Empfehlung ist immer Option A (#261, Nutzer 2026-12-26):** Regel in `CLAUDE.md`, Abschnitt „Arbeitsweise“; kein App-Code geändert.
- **„Leer starten“ nur bis zum nächsten Öffnen (#262, Nutzer 2026-12-26):** Auswahl „Willkommen“ kommt wieder, solange nichts angelegt ist; Merker `welcomeDone` entfällt.

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- Scheibe/Wertung: `core/targets.js` (Regeln), `core/scoringSplit.js` (Umstellung), `ui/storeLoad.js`, `ui/scoringReport.js`; Tests `tests/scoringSplit.test.js`, `e2e/scoringSplit.spec.js`.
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
- Rückmeldung des Nutzers zur Umstellung am echten Bestand (Übersicht, Karten, Kürzel); alle Geräte aktualisieren.
- Kürzel-Übersicht (Stammdaten → Kürzel) als eigenes Thema: `docs/Offene-Themen.md`, zuerst klären, was stört.
- Rückmeldung zum Backup und zum Einrichten eines zweiten Geräts im echten Repo.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (danach Ballistik Phase 4 möglich), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

# HANDOFF
- **Datum:** 2026-12-25 | **Branch/Tag:** `claude/admiring-newton-u6jm14` (Basis main nach #251) | **Status:** `stabil`, Stand inkl. #252

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Termine aus Outlook (#252, Nutzer 2026-12-25):** Funktion „Termine“ (anfangs aus): Kalender-Link oder Kalenderdatei, nächster Termin und Bewerb auf der Startseite, Liste, Eintrag starten, Auftrag für Gemini.
- **Kürzel und fünfteilige Scheibenkarten (#251, Nutzer 2026-12-25):** Stammdaten → Kürzel für Waffe, Kaliber, Stand, Scheibe, Munition; die Karte heißt Waffe-Kaliber-Stand-Distanz-Scheibe, bis 1000 m ungekürzt (Schema 9).
- **App-Kopf (#250, Nutzer 2026-12-25):** Cloud-Status als Wolke, Zustand nur über die Farbe; Hinweis-Symbole für Reinigung, Backup und Behörden-Frist, nur solange etwas ansteht; keine Zahlen.

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- Termine: `core/ics.js`, `core/appointments.js`, `ui/appointments.js`, `src/views/appointments.html`; Tests `tests/ics.test.js`, `tests/appointments.test.js`, `e2e/appointments.spec.js`.
- Kürzel: `core/shortCodes.js`, `ui/master/codes.js`, `core/cards.js`, `ui/master/cards.js`, `ui/cardLink.js`; Tests `tests/shortCodes.test.js`, `tests/cards.test.js`, `e2e/cards.spec.js`.
- App-Kopf: `ui/headerHints.js`, `describeSyncBadge` (`core/cloudSync.js`), `renderSyncBadge` (`ui/cloudSync.js`); Test `e2e/headerHints.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt.
- Am echten Gerät zu prüfen, Ideen, bekannte Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Termine mit dem echten ICS-Link des Nutzers prüfen (er schickt ihn noch): Lädt der Browser ihn direkt (CORS)? Sonst bleibt „Kalenderdatei wählen“.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (danach Ballistik Phase 4 möglich), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

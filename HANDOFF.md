# HANDOFF
- **Datum:** 2026-12-30 | **Branch/Tag:** `claude/peaceful-maxwell-1c5naf` (Basis main nach #313) | **Status:** `stabil`, Stand inkl. #311 und #313

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Foto findet den Termin (#311, Nutzer 2026-12-30, E1–E4 je A):** Karte → offener Eintrag, Tagebuch, Termin des Tages mit diesem Schlüssel (Art, Name, Ablauf), sonst neues Training;
  passen mehrere, fragt die App. Vergangene Termine bleiben 14 Tage am Gerät. Regeln: `docs/Entscheidungen.md`, Scheibenkarten und Scheibenfoto.
- **Ein Termin, ein Eintrag (#313, Nutzer 2026-12-30, E1/E2 A):** Eintrag fest mit dem Termin verknüpft (Feld `appointment`, Datenformat 17), Begonnenes heißt
  „Fortsetzen“; ohne Verknüpfung genügt bei mehreren Schlüsseln die gleiche Waffe. Regeln: `docs/Entscheidungen.md`, Termine.
- **Anschlag bei Langwaffen (#310, Nutzer 2026-12-30, E1–E4 je A):** Liegend, Sitzend, Kniend, Stehend, freiwillig, ein Anschlag je Eintrag; nicht bei IPSC.
  Eintrag, Ergebnisbild, eigene Disziplin je Anschlag. Feld `position`, Datenformat 16. Regeln: `docs/Entscheidungen.md`, Einträge und Treffer, Analyse.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Anschlag: `core/position.js` (`offersPosition`, `getPosition`), `core/disciplines.js` (`identify`), `core/canvas/header.js`, `ui/editorSetup.js`; Tests `tests/position.test.js`, `e2e/position.spec.js`.
- Foto findet den Termin: `core/cardEntry.js` (`planCardEntry`, neu), `ui/cardLink.js` (Öffnen, Auswahl), `core/appointments.js` (`APPOINTMENT_PAST_DAYS`); Tests `tests/cardEntry.test.js`, `e2e/appointments.spec.js`.
- Termine: `core/appointmentLink.js` (neu), `core/appointments.js` (`findSessionForAppointment`), `ui/appointments.js` (`entryStatus`, `openOrStart`); Tests `tests/appointmentLink.test.js`, `tests/appointments.test.js`, `e2e/appointments.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitern lokal `e2e/githubBackup.spec.js:103` (zuletzt #308) und der Laufzeit-Test an `#panelHits`; bei #310 lief die E2E-Suite lokal vollständig durch.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Offener PR #312.
- „Foto findet den Termin“ (#311) und Termin mit dem fertigen Eintrag (#313) am echten Kalender, Anschlag (#310), „Kombiniert“ (#307) mit der Paragon, Knöpfe (#308) und Grenzfälle (#305) am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1.
- Der Nutzer verteilt die App an andere; Rückmeldungen abwarten.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; zuerst Beta-App zur Länge des Felds „Daten“, Bau am PC des Nutzers, vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6 klären; der Nutzer richtet den SDK-Manager ein (Abschnitt 7).

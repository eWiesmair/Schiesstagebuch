# HANDOFF
- **Datum:** 2026-12-31 | **Branch/Tag:** `claude/peaceful-maxwell-1c5naf` (Basis main nach #312) | **Status:** `stabil`, Stand inkl. #311, #312 und #313

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Foto findet den Termin (#311, Nutzer 2026-12-30, E1–E4 je A):** Karte → offener Eintrag, Tagebuch, Termin des Tages mit diesem Schlüssel (Art, Name, Ablauf), sonst neues Training;
  passen mehrere, fragt die App. Vergangene Termine bleiben 14 Tage am Gerät. Regeln: `docs/Entscheidungen.md`, Scheibenkarten und Scheibenfoto.
- **Trefferbild: fehlende Treffer und Fehlschüsse nachtragen (#312, Nutzer 2026-12-30, E1–E3 A):** Tipp in eine volle Runde nach dem Foto-Import schafft Platz (`makeRoom`), Zoom bis 6×
  mit zwei Fingern oder − / +, „+ Neuer Treffer“, „+ Fehlschuss (0)“ (auch im Eintrag und PNG). Kein neues Datenformat. Regeln: `docs/Entscheidungen.md`, Einträge und Treffer.
- **Ein Termin, ein Eintrag (#313, Nutzer 2026-12-30, E1/E2 A):** Eintrag fest mit dem Termin verknüpft (Feld `appointment`, Datenformat 17), Begonnenes heißt
  „Fortsetzen“; ohne Verknüpfung genügt bei mehreren Schlüsseln die gleiche Waffe. Regeln: `docs/Entscheidungen.md`, Termine.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Trefferbild: `core/plotEdit.js` (`makeRoom`, `addMiss`, `shrinkAfterRemove`), `core/shotPlot.js` (`countMisses`), `core/plotView.js` (neu, Ausschnitt), `ui/shotPlot.js` (Gesten), `ui/targetSvg.js` (`cx`, `cy`);
  Tests `tests/plotEdit.test.js`, `tests/plotView.test.js`, `e2e/shotPlot.spec.js`.
- Foto findet den Termin: `core/cardEntry.js` (`planCardEntry`, neu), `ui/cardLink.js` (Öffnen, Auswahl), `core/appointments.js` (`APPOINTMENT_PAST_DAYS`); Tests `tests/cardEntry.test.js`, `e2e/appointments.spec.js`.
- Termine: `core/appointmentLink.js` (neu), `core/appointments.js` (`findSessionForAppointment`), `ui/appointments.js` (`entryStatus`, `openOrStart`); Tests `tests/appointmentLink.test.js`, `tests/appointments.test.js`, `e2e/appointments.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitern lokal `e2e/githubBackup.spec.js:103` (zuletzt #308) und der Laufzeit-Test an `#panelHits`; bei #310, #311 und #313 lief die E2E-Suite lokal vollständig durch.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- „Foto findet den Termin“ (#311) und Termin mit dem fertigen Eintrag (#313) am echten Kalender, Zoom, fehlende Treffer und Fehlschuss (#312), Anschlag (#310), „Kombiniert“ (#307) am Stand mit der Paragon, Knöpfe (#308) und Grenzfälle (#305) am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1.
- Der Nutzer verteilt die App an andere; Rückmeldungen abwarten.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; zuerst Beta-App zur Länge des Felds „Daten“, Bau am PC des Nutzers, vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6 klären; der Nutzer richtet den SDK-Manager ein (Abschnitt 7).

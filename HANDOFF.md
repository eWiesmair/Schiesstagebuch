# HANDOFF
- **Datum:** 2026-12-31 | **Branch/Tag:** `claude/gallant-bohr-n27ppu` (Basis main nach #311) | **Status:** `stabil`, Stand inkl. #314

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Anschlag & Auflage bei Langwaffen (#314, Nutzer 2026-12-31, E1–E4 A):** eigene Karte mit Körperhaltung, Auflage vorne/hinten und „Bewegtes Ziel“, eigene Zeile im Tagebuch,
  Analyse getrennt, Auflage hinten als Vergleich; Datenformat 18 (alle Geräte aktualisieren). Regeln: `docs/Entscheidungen.md`, Einträge und Treffer, Analyse.
- **Foto findet den Termin (#311, Nutzer 2026-12-30, E1–E4 je A):** Karte → offener Eintrag, Tagebuch, Termin des Tages mit diesem Schlüssel (Art, Name, Ablauf), sonst neues Training;
  passen mehrere, fragt die App. Vergangene Termine bleiben 14 Tage am Gerät. Regeln: `docs/Entscheidungen.md`, Scheibenkarten und Scheibenfoto.
- **Trefferbild: fehlende Treffer und Fehlschüsse nachtragen (#312, Nutzer 2026-12-30, E1–E3 A):** Tipp in eine volle Runde nach dem Foto-Import schafft Platz (`makeRoom`), Zoom bis 6×
  mit zwei Fingern oder − / +, „+ Neuer Treffer“, „+ Fehlschuss (0)“ (auch im Eintrag und PNG). Kein neues Datenformat. Regeln: `docs/Entscheidungen.md`, Einträge und Treffer.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Anschlag & Auflage: `core/position.js` (Listen, `getStance`, `describeStance`), `core/disciplines.js` (`compareRearSupport`), `core/entry.js` (`stance`), `ui/editorSetup.js` (`renderStanceCard`),
  `ui/logbook.js`, `ui/statsView.js` (`renderComparison`); Tests `tests/position.test.js`, `e2e/position.spec.js`.
- Trefferbild: `core/plotEdit.js` (`makeRoom`, `addMiss`, `shrinkAfterRemove`), `core/shotPlot.js` (`countMisses`), `core/plotView.js` (neu, Ausschnitt), `ui/shotPlot.js` (Gesten), `ui/targetSvg.js` (`cx`, `cy`);
  Tests `tests/plotEdit.test.js`, `tests/plotView.test.js`, `e2e/shotPlot.spec.js`.
- Foto findet den Termin: `core/cardEntry.js` (`planCardEntry`, neu), `ui/cardLink.js` (Öffnen, Auswahl), `core/appointments.js` (`APPOINTMENT_PAST_DAYS`); Tests `tests/cardEntry.test.js`, `e2e/appointments.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitern lokal `e2e/githubBackup.spec.js:103` (zuletzt #308) und der Laufzeit-Test an `#panelHits`; bei #310, #311 und #313 lief die E2E-Suite lokal vollständig durch.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- „Foto findet den Termin“ (#311) und Termin mit dem fertigen Eintrag (#313) am echten Kalender, Zoom, fehlende Treffer und Fehlschuss (#312), Anschlag & Auflage (#310, #314), „Kombiniert“ (#307) am Stand mit der Paragon, Knöpfe (#308) und Grenzfälle (#305) am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1.
- Der Nutzer verteilt die App an andere; Rückmeldungen abwarten.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; zuerst Beta-App zur Länge des Felds „Daten“, Bau am PC des Nutzers, vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6 klären; der Nutzer richtet den SDK-Manager ein (Abschnitt 7).

# HANDOFF
- **Datum:** 2026-12-31 | **Branch/Tag:** `claude/jolly-curie-c5cux3` (Basis main nach #315) | **Status:** `stabil`, Stand inkl. #316

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Schießhand je IPSC-Stage (#316, Nutzer 2026-12-31, E1–E2 A):** freiwillige Auswahl Beidhändig, Strong Hand, Weak Hand, Gemischt; in Liste, Eintrag und Ergebnisbild.
  Datenformat 19 (alle Geräte aktualisieren). Regeln: `docs/Entscheidungen.md`, Einträge und Treffer.
- **Anschlag & Auflage bei Langwaffen (#314, Nutzer 2026-12-31, E1–E4 A):** eigene Karte mit Körperhaltung, Auflage vorne/hinten und „Bewegtes Ziel“, eigene Zeile im Tagebuch,
  Analyse getrennt, Auflage hinten als Vergleich; Datenformat 18 (alle Geräte aktualisieren). Regeln: `docs/Entscheidungen.md`, Einträge und Treffer, Analyse.
- **Trefferbild: fehlende Treffer und Fehlschüsse nachtragen (#312, Nutzer 2026-12-30, E1–E3 A):** Tipp in eine volle Runde nach dem Foto-Import schafft Platz (`makeRoom`), Zoom bis 6×
  mit zwei Fingern oder − / +, „+ Neuer Treffer“, „+ Fehlschuss (0)“ (auch im Eintrag und PNG). Kein neues Datenformat. Regeln: `docs/Entscheidungen.md`, Einträge und Treffer.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Schießhand: `core/stages.js` (`HANDS`, `handLabel`, `copyStageSetup`), `ui/stageEdit.js` (`updateHand`), `ui/stages.js`, `ui/stageRows.js`, `core/canvas/stageTable.js`,
  `core/canvas/header.js`; Tests `tests/stages.test.js`, `tests/canvasHeader.test.js`, `e2e/stages.spec.js`.
- Anschlag & Auflage: `core/position.js` (Listen, `getStance`, `describeStance`), `core/disciplines.js` (`compareRearSupport`), `core/entry.js` (`stance`), `ui/editorSetup.js` (`renderStanceCard`),
  `ui/logbook.js`, `ui/statsView.js` (`renderComparison`); Tests `tests/position.test.js`, `e2e/position.spec.js`.
- Trefferbild: `core/plotEdit.js` (`makeRoom`, `addMiss`, `shrinkAfterRemove`), `core/shotPlot.js` (`countMisses`), `core/plotView.js` (neu, Ausschnitt), `ui/shotPlot.js` (Gesten), `ui/targetSvg.js` (`cx`, `cy`);
  Tests `tests/plotEdit.test.js`, `tests/plotView.test.js`, `e2e/shotPlot.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ergebnisbild ab 17 IPSC-Stages (drei Spalten): Werte überlappen, z. B. Punkte und Hit Factor (`core/canvas/stageTable.js`); bestand schon vor #316, eigener PR.
- Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- „Foto findet den Termin“ (#311) und Termin mit dem fertigen Eintrag (#313) am echten Kalender, Zoom, fehlende Treffer und Fehlschuss (#312), Anschlag & Auflage (#310, #314), Schießhand (#316), „Kombiniert“ (#307) am Stand mit der Paragon, Knöpfe (#308) und Grenzfälle (#305) am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1.
- Der Nutzer verteilt die App an andere; Rückmeldungen abwarten.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; zuerst Beta-App zur Länge des Felds „Daten“, Bau am PC des Nutzers, vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6 klären; der Nutzer richtet den SDK-Manager ein (Abschnitt 7).

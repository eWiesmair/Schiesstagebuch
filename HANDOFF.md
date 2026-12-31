# HANDOFF
- **Datum:** 2026-12-31 | **Branch/Tag:** `claude/cool-hawking-4pb3lp` (Basis main nach #317) | **Status:** `stabil`, Stand inkl. #318

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **KI-Optikdaten (#318, Nutzer 2026-12-31, E1–E5 A):** Optik-Link `#optik?…` füllt „Neue Optik“ aus, Seite unter Funktionen (nur mit Ballistik), „Mit KI anlegen“ bei Optiken.
  Kein neues Datenformat. Teil 1 von 3 des Konzepts „Optik und Absehen“. Regeln: `docs/Entscheidungen.md`, Stammdaten und Wartung.
- **Schießhand je IPSC-Stage (#316, Nutzer 2026-12-31, E1–E2 A):** freiwillige Auswahl Beidhändig, Strong Hand, Weak Hand, Gemischt; in Liste, Eintrag und Ergebnisbild.
  Datenformat 19 (alle Geräte aktualisieren). Regeln: `docs/Entscheidungen.md`, Einträge und Treffer. #317: Ergebnisbild ab 17 Stages ohne Überlappung (`computeStageLayout`).
- **Anschlag & Auflage bei Langwaffen (#314, Nutzer 2026-12-31, E1–E4 A):** eigene Karte mit Körperhaltung, Auflage vorne/hinten und „Bewegtes Ziel“, eigene Zeile im Tagebuch,
  Analyse getrennt, Auflage hinten als Vergleich; Datenformat 18 (alle Geräte aktualisieren). Regeln: `docs/Entscheidungen.md`, Einträge und Treffer, Analyse.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- KI-Optikdaten: `core/opticLink.js` (lesen, `matchReticle`, `mergeOpticValues`, Auftrag), `core/kiLink.js` und `ui/kiLink.js` (gemeinsam mit dem Munitions-Link),
  `ui/opticLink.js`, `ui/master/optics.js` (`openOpticPrefilled`); Tests `tests/opticLink.test.js`, `e2e/opticLink.spec.js`.
- Schießhand: `core/stages.js` (`HANDS`, `handLabel`, `copyStageSetup`), `ui/stageEdit.js` (`updateHand`), `ui/stages.js`, `ui/stageRows.js`, `core/canvas/stageTable.js`,
  `core/canvas/header.js`; Tests `tests/stages.test.js`, `tests/canvasHeader.test.js`, `e2e/stages.spec.js`.
- Anschlag & Auflage: `core/position.js` (Listen, `getStance`, `describeStance`), `core/disciplines.js` (`compareRearSupport`), `core/entry.js` (`stance`), `ui/editorSetup.js` (`renderStanceCard`),
  `ui/logbook.js`, `ui/statsView.js` (`renderComparison`); Tests `tests/position.test.js`, `e2e/position.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Absehen als Stammdaten (Teil 2) und KI-Absehen (Teil 3): Konzept freigegeben, vor dem Start nachfragen; `docs/Offene-Themen.md`, Abschnitt 2.
- „Foto findet den Termin“ (#311) und Termin mit dem fertigen Eintrag (#313) am echten Kalender, Zoom, fehlende Treffer und Fehlschuss (#312), Anschlag & Auflage (#310, #314), Schießhand (#316), „Kombiniert“ (#307) am Stand mit der Paragon, Knöpfe (#308) und Grenzfälle (#305) am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1; dazu KI-Optikdaten mit der eigenen KI-App.
- Der Nutzer verteilt die App an andere; Rückmeldungen abwarten.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; zuerst Beta-App zur Länge des Felds „Daten“, Bau am PC des Nutzers, vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6 klären; der Nutzer richtet den SDK-Manager ein (Abschnitt 7).

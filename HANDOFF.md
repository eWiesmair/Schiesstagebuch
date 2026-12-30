# HANDOFF
- **Datum:** 2026-12-30 | **Branch/Tag:** `claude/eloquent-maxwell-km8ren` (Basis main nach #310) | **Status:** `stabil`, Stand inkl. #312

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Trefferbild: fehlende Treffer und Fehlschüsse nachtragen (#312, Nutzer 2026-12-30, E1–E3 A):** Tipp in eine volle Runde nach dem Foto-Import schafft Platz (`makeRoom`), Zoom bis 6×
  mit zwei Fingern oder − / +, „+ Neuer Treffer“, „+ Fehlschuss (0)“ (auch im Eintrag und PNG). Kein neues Datenformat. Regeln: `docs/Entscheidungen.md`, Einträge und Treffer.
- **Anschlag bei Langwaffen (#310, Nutzer 2026-12-30, E1–E4 je A):** Liegend, Sitzend, Kniend, Stehend, freiwillig, ein Anschlag je Eintrag; nicht bei IPSC.
  Eintrag, Ergebnisbild, eigene Disziplin je Anschlag. Feld `position`, Datenformat 16. Regeln: `docs/Entscheidungen.md`, Einträge und Treffer, Analyse.
- **CLAUDE.md ergänzt (#309, Nutzer 2026-12-29):** öffentliches Repo, Prüfungen vor dem PR, Commits/Merge nach Freigabe, keine Konzept-Karte bei internen
  Umbauten ohne Änderung an Aussehen, Verhalten oder Daten, Datenkonsistenz erweitert, HANDOFF kürzer. Kein App-Code geändert.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Trefferbild: `core/plotEdit.js` (`makeRoom`, `addMiss`, `shrinkAfterRemove`), `core/shotPlot.js` (`countMisses`), `core/plotView.js` (neu, Ausschnitt), `ui/shotPlot.js` (Gesten), `ui/targetSvg.js` (`cx`, `cy`);
  Tests `tests/plotEdit.test.js`, `tests/plotView.test.js`, `e2e/shotPlot.spec.js`.
- Anschlag: `core/position.js` (`offersPosition`, `getPosition`), `core/disciplines.js` (`identify`), `core/canvas/header.js`, `ui/editorSetup.js`; Tests `tests/position.test.js`, `e2e/position.spec.js`.
- `CLAUDE.md`, `docs/Offene-Themen.md`: Regeln und übertragene offene Punkte (#309).

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitern lokal `e2e/githubBackup.spec.js:103` (zuletzt #308) und der Laufzeit-Test an `#panelHits`; bei #310 lief die E2E-Suite lokal vollständig durch.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Zoom, fehlende Treffer und Fehlschuss (#312), Anschlag (#310), „Kombiniert“ (#307) am Stand mit der Paragon, Knöpfe (#308) und Grenzfälle (#305) am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1.
- Der Nutzer verteilt die App an andere; Rückmeldungen abwarten.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; zuerst Beta-App zur Länge des Felds „Daten“, Bau am PC des Nutzers, vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6 klären; der Nutzer richtet den SDK-Manager ein (Abschnitt 7).

# HANDOFF
- **Datum:** 2026-12-29 | **Branch/Tag:** `claude/focused-knuth-cjyqxc` (Basis main nach #307) | **Status:** `stabil`, Stand inkl. #309

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **CLAUDE.md ergänzt (#309, Nutzer 2026-12-29):** öffentliches Repo, Prüfungen vor dem PR, Commits/Merge nach Freigabe, keine Konzept-Karte bei internen
  Umbauten ohne Änderung an Aussehen, Verhalten oder Daten, Datenkonsistenz erweitert, HANDOFF kürzer. Kein App-Code geändert.
- **Ballistik: Kombiniert neu (#307, Nutzer 2026-12-29, 1A–5A, Wind A):** Höhe im Absehen bis „Absehen bis“ (Start Strich 6, je Kombination, `holdLimits`), immer auf dem Strich
  darunter, Rest ▲ und Seite am Turm, „Wind je 1 m/s“ im Kasten; ersetzt die festen Turm-Klicks. Regeln: `docs/Entscheidungen.md`, Ballistik.
- **Trefferbild: Grenzfälle durchklicken (#305, Nutzer 2026-12-29, E1–E3 A):** Kachel gelb (offen) / grün (bestätigt), Auswahl weiß; „Grenzfälle prüfen (N)“,
  jede Wertwahl springt zum nächsten offenen, auch in die nächste Runde; gespeichert als `shotPlots[].ok`. Regeln: `docs/Entscheidungen.md`, Einträge und Treffer.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- `CLAUDE.md`, `docs/Offene-Themen.md`: Regeln und übertragene offene Punkte (#309).
- Kombiniert: `core/ballistics/hold.js` (`combinedElevation`, `elevationMarks`, `holdLimitRange`), `core/ballistics/text.js`, `ui/ballistics/view.js`; Tests `tests/ballisticsHold.test.js`, `e2e/ballistics.spec.js`.
- Grenzfälle: `core/plotEdit.js` (`getBorderStatus`, `selectNextBorder`), `ui/shotPlot.js` (Kacheln); Tests `tests/plotEdit.test.js`, `tests/shotPlot.test.js`, `tests/backup.test.js`, `e2e/shotPlot.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- „Kombiniert“ (#307) am Stand mit der Paragon und Grenzfälle (#305) am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1.
- Der Nutzer verteilt die App an andere; Rückmeldungen abwarten.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; zuerst Beta-App zur Länge des Felds „Daten“, Bau am PC des Nutzers, vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6 klären; der Nutzer richtet den SDK-Manager ein (Abschnitt 7).

# HANDOFF
- **Datum:** 2026-12-29 | **Branch/Tag:** `claude/focused-knuth-cjyqxc` (Basis main nach #308) | **Status:** `stabil`, Stand inkl. #309

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **CLAUDE.md ergänzt (#309, Nutzer 2026-12-29):** öffentliches Repo, Prüfungen vor dem PR, Commits/Merge nach Freigabe, keine Konzept-Karte bei internen
  Umbauten ohne Änderung an Aussehen, Verhalten oder Daten, Datenkonsistenz erweitert, HANDOFF kürzer. Kein App-Code geändert.
- **Knopf-Regel (#308, Nutzer 2026-12-29, A):** je Karte höchstens ein goldener Knopf (Hauptaktion, mit Symbol), sonst grau ohne Symbol;
  Termine „Auftrag kopieren“ jetzt golden. Regel, Dateien, Tests: `docs/Entscheidungen.md`, Allgemein und Bedienung.
- **Ballistik: Kombiniert neu (#307, Nutzer 2026-12-29, 1A–5A, Wind A):** Höhe im Absehen bis „Absehen bis“ (Start Strich 6, je Kombination, `holdLimits`), immer auf dem Strich
  darunter, Rest ▲ und Seite am Turm, „Wind je 1 m/s“ im Kasten; ersetzt die festen Turm-Klicks. Regeln: `docs/Entscheidungen.md`, Ballistik.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- `CLAUDE.md`, `docs/Offene-Themen.md`: Regeln und übertragene offene Punkte (#309).
- Kombiniert: `core/ballistics/hold.js` (`combinedElevation`, `elevationMarks`, `holdLimitRange`), `core/ballistics/text.js`, `ui/ballistics/view.js`; Tests `tests/ballisticsHold.test.js`, `e2e/ballistics.spec.js`.
- Knopf-Regel: `ui/dom.js` (`setButtonRole`, `setButtonText`), `src/views/backup.html`; Tests `tests/buttons.test.js`, `expectButtonRule` in `e2e/helpers.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitern lokal `e2e/githubBackup.spec.js:103` (zuletzt #308) und der Laufzeit-Test an `#panelHits`; bei #309 liefen beide durch, in der CI grün.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- „Kombiniert“ (#307) am Stand mit der Paragon, Knöpfe (#308) und Grenzfälle (#305) am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1.
- Der Nutzer verteilt die App an andere; Rückmeldungen abwarten.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; zuerst Beta-App zur Länge des Felds „Daten“, Bau am PC des Nutzers, vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6 klären; der Nutzer richtet den SDK-Manager ein (Abschnitt 7).

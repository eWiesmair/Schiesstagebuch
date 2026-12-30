# HANDOFF
- **Datum:** 2026-12-30 | **Branch/Tag:** `claude/gallant-bohr-n27ppu` (Basis main nach #309) | **Status:** `stabil`, Stand inkl. #310

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Anschlag bei Langwaffen (#310, Nutzer 2026-12-30, E1–E4 je A):** Liegend, Sitzend, Kniend, Stehend, freiwillig, ein Anschlag je Eintrag; nicht bei IPSC.
  Eintrag, Ergebnisbild, eigene Disziplin je Anschlag. Feld `position`, Datenformat 16. Regeln: `docs/Entscheidungen.md`, Einträge und Treffer, Analyse.
- **CLAUDE.md ergänzt (#309, Nutzer 2026-12-29):** öffentliches Repo, Prüfungen vor dem PR, Commits/Merge nach Freigabe, keine Konzept-Karte bei internen
  Umbauten ohne Änderung an Aussehen, Verhalten oder Daten, Datenkonsistenz erweitert, HANDOFF kürzer. Kein App-Code geändert.
- **Knopf-Regel (#308, Nutzer 2026-12-29, A):** je Karte höchstens ein goldener Knopf (Hauptaktion, mit Symbol), sonst grau ohne Symbol;
  Termine „Auftrag kopieren“ jetzt golden. Regel, Dateien, Tests: `docs/Entscheidungen.md`, Allgemein und Bedienung.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Anschlag: `core/position.js` (`offersPosition`, `getPosition`), `core/disciplines.js` (`identify`), `core/canvas/header.js`, `ui/editorSetup.js`; Tests `tests/position.test.js`, `e2e/position.spec.js`.
- `CLAUDE.md`, `docs/Offene-Themen.md`: Regeln und übertragene offene Punkte (#309).
- Knopf-Regel: `ui/dom.js` (`setButtonRole`, `setButtonText`), `src/views/backup.html`; Tests `tests/buttons.test.js`, `expectButtonRule` in `e2e/helpers.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitern lokal `e2e/githubBackup.spec.js:103` (zuletzt #308) und der Laufzeit-Test an `#panelHits`; bei #310 lief die E2E-Suite lokal vollständig durch.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Anschlag (#310), „Kombiniert“ (#307) mit der Paragon, Knöpfe (#308) und Grenzfälle (#305) am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1.
- Der Nutzer verteilt die App an andere; Rückmeldungen abwarten.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; zuerst Beta-App zur Länge des Felds „Daten“, Bau am PC des Nutzers, vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6 klären; der Nutzer richtet den SDK-Manager ein (Abschnitt 7).

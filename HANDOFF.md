# HANDOFF
- **Datum:** 2026-12-30 | **Branch/Tag:** `claude/peaceful-maxwell-1c5naf` (Basis main nach #309) | **Status:** `stabil`, Stand inkl. #311

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Foto findet den Termin (#311, Nutzer 2026-12-30, E1–E4 je A):** Karte → offener Eintrag, Tagebuch, Termin des Tages mit diesem Schlüssel (Art, Name, Ablauf), sonst neues Training;
  passen mehrere, fragt die App. Vergangene Termine bleiben 14 Tage am Gerät. Regeln: `docs/Entscheidungen.md`, Scheibenkarten und Scheibenfoto.
- **CLAUDE.md ergänzt (#309, Nutzer 2026-12-29):** öffentliches Repo, Prüfungen vor dem PR, Commits/Merge nach Freigabe, keine Konzept-Karte bei internen
  Umbauten ohne Änderung an Aussehen, Verhalten oder Daten, Datenkonsistenz erweitert, HANDOFF kürzer. Kein App-Code geändert.
- **Knopf-Regel (#308, Nutzer 2026-12-29, A):** je Karte höchstens ein goldener Knopf (Hauptaktion, mit Symbol), sonst grau ohne Symbol;
  Termine „Auftrag kopieren“ jetzt golden. Regel, Dateien, Tests: `docs/Entscheidungen.md`, Allgemein und Bedienung.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Foto findet den Termin: `core/cardEntry.js` (`planCardEntry`, neu), `ui/cardLink.js` (Öffnen, Auswahl), `core/appointments.js` (`APPOINTMENT_PAST_DAYS`); Tests `tests/cardEntry.test.js`, `e2e/appointments.spec.js`.
- `CLAUDE.md`, `docs/Offene-Themen.md`: Regeln und übertragene offene Punkte (#309).
- Knopf-Regel: `ui/dom.js` (`setButtonRole`, `setButtonText`), `src/views/backup.html`; Tests `tests/buttons.test.js`, `expectButtonRule` in `e2e/helpers.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitern lokal `e2e/githubBackup.spec.js:103` (zuletzt #308) und der Laufzeit-Test an `#panelHits`; in der CI grün. Bei #311 lief die ganze E2E-Suite lokal durch (Laufzeit-Test lokal nicht gestartet).
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- „Foto findet den Termin“ (#311) an einem echten Termin, „Kombiniert“ (#307) am Stand mit der Paragon, Knöpfe (#308) und Grenzfälle (#305) am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1.
- Der Nutzer verteilt die App an andere; Rückmeldungen abwarten.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; zuerst Beta-App zur Länge des Felds „Daten“, Bau am PC des Nutzers, vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6 klären; der Nutzer richtet den SDK-Manager ein (Abschnitt 7).

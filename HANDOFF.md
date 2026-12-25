# HANDOFF
- **Datum:** 2026-12-25 | **Branch/Tag:** `claude/keen-davinci-j513zr` (Basis main nach #248) | **Status:** `stabil`, Stand inkl. #249

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **HANDOFF verkürzt (#249, Nutzer 2026-12-25):** Grenze 80 Zeilen und 8 KB mit Test; Dauerhaftes jetzt in `docs/Entscheidungen.md`, Offenes in `docs/Offene-Themen.md`. App unverändert.
- **Waffen-Wartung (#248, Nutzer 2026-12-25):** Schüsse seit der letzten Reinigung je Kaliber auf der Detailseite der Waffe, Fenster „Wartung eintragen“, Fälligkeit nach Schuss/Monaten; Hinweis im App-Kopf, auf der Startseite und in der Waffenliste (Schema 8).
- **Startseite (#247, Nutzer 2026-12-25):** Hinweis „Einschätzung ab 6 gleichen Einträgen“, solange es noch keine Einschätzung gibt.

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- HANDOFF-Grenze: `tests/handoff.test.js`; Regel in `CLAUDE.md`, „Handoff-Protokoll“.
- Wartung: `core/maintenance.js`, `ui/master/maintenance.js`, `ui/headerHints.js`; Tests `tests/maintenance.test.js`, `e2e/maintenance.spec.js`.
- Startseite: `views/home.html`, `ui/home.js`, `core/homeOptions.js`; Tests `e2e/session.spec.js`, `e2e/stats.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.
- Zu laufenden Themen: keine.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt.
- Am echten Gerät zu prüfen, Ideen, bekannte Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- App-Kopf (Nutzerwunsch 2026-12-25): Cloud-Symbol mit Farbe (grün/gelb/rot) statt der Zeichen; Stellen in `docs/Offene-Themen.md`, „App-Kopf“. Konzept-Karte zeigen, „ok“ abwarten; dabei weitere Hinweise wählen lassen (Backup, Behörden-Frist).
- Geplante Bewerbe mit Outlook-Kalender: Fragen in `docs/Offene-Themen.md` klären, dann Konzept-Karte.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (danach Ballistik Phase 4 möglich), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

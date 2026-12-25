# HANDOFF
- **Datum:** 2026-12-25 | **Branch/Tag:** `claude/admiring-newton-u6jm14` (Basis main nach #249) | **Status:** `stabil`, Stand inkl. #250

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **App-Kopf (#250, Nutzer 2026-12-25):** Cloud-Status als Wolke, Zustand nur über die Farbe; Hinweis-Symbole für Reinigung, Backup und Behörden-Frist, nur solange etwas ansteht; keine Zahlen.
- **HANDOFF verkürzt (#249, Nutzer 2026-12-25):** Grenze 80 Zeilen und 8 KB mit Test; Dauerhaftes jetzt in `docs/Entscheidungen.md`, Offenes in `docs/Offene-Themen.md`. App unverändert.
- **Waffen-Wartung (#248, Nutzer 2026-12-25):** Schüsse seit der letzten Reinigung je Kaliber auf der Detailseite der Waffe, Fenster „Wartung eintragen“, Fälligkeit nach Schuss/Monaten; Hinweis im App-Kopf, auf der Startseite und in der Waffenliste (Schema 8).

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- App-Kopf: `ui/headerHints.js`, `describeSyncBadge` (`core/cloudSync.js`), `renderSyncBadge` (`ui/cloudSync.js`); Hinweise angemeldet in `ui/master/maintenance.js`, `ui/backup.js`, `ui/proof.js`; Test `e2e/headerHints.spec.js`.
- HANDOFF-Grenze: `tests/handoff.test.js`; Regel in `CLAUDE.md`, „Handoff-Protokoll“.
- Wartung: `core/maintenance.js`, `ui/master/maintenance.js`, `ui/headerHints.js`; Tests `tests/maintenance.test.js`, `e2e/maintenance.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.
- Zu laufenden Themen: keine.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt.
- Am echten Gerät zu prüfen, Ideen, bekannte Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Geplante Bewerbe mit Outlook-Kalender: Fragen in `docs/Offene-Themen.md` klären, dann Konzept-Karte.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (danach Ballistik Phase 4 möglich), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

# HANDOFF
- **Datum:** 2026-12-25 | **Branch/Tag:** `claude/admiring-newton-u6jm14` (Basis main nach #250) | **Status:** `stabil`, Stand inkl. #251

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Kürzel und fünfteilige Scheibenkarten (#251, Nutzer 2026-12-25):** Stammdaten → Kürzel für Waffe, Kaliber, Stand, Scheibe, Munition; die Karte heißt Waffe-Kaliber-Stand-Distanz-Scheibe, bis 1000 m ungekürzt (Schema 9).
- **App-Kopf (#250, Nutzer 2026-12-25):** Cloud-Status als Wolke, Zustand nur über die Farbe; Hinweis-Symbole für Reinigung, Backup und Behörden-Frist, nur solange etwas ansteht; keine Zahlen.
- **HANDOFF verkürzt (#249, Nutzer 2026-12-25):** Grenze 80 Zeilen und 8 KB mit Test; Dauerhaftes jetzt in `docs/Entscheidungen.md`, Offenes in `docs/Offene-Themen.md`. App unverändert.

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- Kürzel: `core/shortCodes.js`, `ui/master/codes.js`, `core/cards.js`, `ui/master/cards.js`, `ui/cardLink.js`; Tests `tests/shortCodes.test.js`, `tests/cards.test.js`, `e2e/cards.spec.js`.
- App-Kopf: `ui/headerHints.js`, `describeSyncBadge` (`core/cloudSync.js`), `renderSyncBadge` (`ui/cloudSync.js`); Test `e2e/headerHints.spec.js`.
- HANDOFF-Grenze: `tests/handoff.test.js`; Regel in `CLAUDE.md`, „Handoff-Protokoll“.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.
- Zum laufenden Thema „Termine“: `docs/Offene-Themen.md`, Abschnitt 2 (Entscheide des Nutzers, Entwurf freigegeben).

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt.
- Am echten Gerät zu prüfen, Ideen, bekannte Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Termine aus Outlook bauen (freigegeben, eigener PR): zuerst klären, ob der Browser den ICS-Link direkt laden darf (CORS); sonst Datei wählen. Der Nutzer schickt den Link noch.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (danach Ballistik Phase 4 möglich), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `main` = `f14c17d` (PR #29 gemergt; dieser HANDOFF per eigenem PR) | **Status:** `stabil` (Pages-Deploy von `f14c17d` bei Übergabe laufend)

## Aktueller Stand
- Neu (PR #29, gemergt): **Trainingsnachweis** zum Drucken/PDF unter Daten → „Trainingsnachweis erstellen“.
  - Optionen: Zeitraum (letzte 12 Monate = gleicher Tag Vorjahr +1 bis heute, dieses Jahr, Vorjahr, frei Von/Bis), Art (alle/Training/Bewerb), Standfilter (Checkboxen mit Anzahl, Alle/Keine), Vereinsauswahl, Toggles: Ergebnisse, Spalte „Bestätigung Standaufsicht“, Erklärung des Schützen, Bestätigung Verein (je gewähltem Verein ein Feld; ohne Verein ein allgemeines).
  - Inhalt: Kopf, Schütze + Vereine (Mitgl.-Nr., Verband, Lizenz), Zusammenfassung (Termine, Training/Bewerb, aktive Monate, Schuss, Monatsband), Waffenübersicht (Kurz-/Langwaffe aus `weaponIcon`), Terminliste, Summe, Unterschriftsfelder; Seitenfuß mit Name/Zeitraum/„Seite x von y“ (CSS `@page`-Randboxen, Chrome).
  - Ablauf: Vorschau als A4-Blatt (auf Bildschirmbreite gezoomt) → „Drucken / PDF“ (`window.print`, `document.title` = Dateiname `Trainingsnachweis_Name_von_bis`); Optionen in Meta `recordOptions` gespeichert; Escape schließt.
- Neu: Stammdaten **Schütze** (Meta `shooterProfile`) und **Vereine** (Meta `clubs`, mehrere); im JSON-Backup (`shooterProfile`, `clubs`); Import ergänzt Vereine, Schützendaten nur wenn lokal leer.
- Verifiziert: Lint, 169 Unit-Tests, 32 E2E-Tests (Desktop + Pixel 7) lokal und in CI von PR #29; PDF per Playwright erzeugt und visuell geprüft (Desktop + 390 px Vorschau), keine Konsolenfehler.
- Lokaler Build-Version: `cba345ee0fb5`.

## Relevante Dateien
- `src/js/core/record.js`: Zeitraum, Optionen, Filter, Monatsband, `buildRecordData`, `buildRecordHtml` (escaped), `buildRecordTitle`.
- `src/js/core/people.js`: `sanitizeShooter`, `hasShooter`, `sanitizeClub(List)`, `describeMembership/Federation`.
- `src/js/ui/record.js`: Dialog, Vorschau, `fitSheet` (CSS `zoom`), `printRecord` (Klasse `print-record` am body).
- `src/js/ui/master/people.js`: Formulare/Listen Schütze & Vereine.
- `src/views/dialogs.html` (`#recordModal`, `#recordPreview`), `src/views/master.html` (`#masterShooter`, `#masterClubs`), `src/views/backup.html` (`#btnOpenRecord`).
- `src/styles.css`: `.tn-*` Blattstil + `@media print` (nur `#recordPreview` sichtbar, Toolbar aus).
- Geändert: `core/backup.js` (Backup-Felder), `ui/backup.js` (Import), `main.js` (Laden Meta), `store.js`, `ui/master.js`, `README.md`.
- Tests: `tests/record.test.js`, `tests/people.test.js`, `e2e/record.spec.js` (stubt `window.print`).

## Entscheidungen & verworfene Ansätze
- Druck über Browser-Druckdialog statt PDF-Bibliothek (keine Abhängigkeit, Single-File, offline).
- Druckinhalt in eigenem Overlay statt neuem Fenster (Popup-Blocker, PWA).
- Vereinsauswahl speichert abgewählte IDs (`excludedClubIds`) → neue Vereine automatisch ausgewählt.
- Monatsband ohne Jahreszahl bei ≤ 13 Monaten (Platz); Platzierung als eigene Unterzeile.
- Bisherige Entscheidungen gelten: `dist/` nicht committen, je Thema ein PR, Merge-Commit, kein Auto-Merge.
- Stop-Hook verlangt Commit/Push trotz Regel „nur auf Anweisung“; Code-Commit auf Arbeits-Branch befolgt; HANDOFF-Commit ohne Zustimmung vom Berechtigungsfilter blockiert → erst nach Nutzer-OK.

## Offene Punkte & bekannte Bugs
- Pages-Deploy von `f14c17d` (Run 48011886758) bei Übergabe nicht abgeschlossen → Ergebnis prüfen.
- Echter Druckdialog nicht getestet; Android, iPhone, installierte PWA (iOS `window.print`, `afterprint`) unverifiziert.
- Seitenfuß-Randboxen nur in Chromium sicher; Safari/Firefox evtl. ohne Seitenzahlen.
- „Letzte 12 Monate“ ergibt meist 13 angebrochene Monate im Band („x/13“).
- Kurz-/Langwaffe hängt an der Waffenart der Aktivität (Standard Pistole).
- Unverändert offen: App-Version der Live-Seite bestätigen; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Großansicht kurz `data:`; Kaliber im Waffennamen getrennt in Analyse; Escape schließt Schießstand-Formular nicht; Uhrzeitfelder folgen Systemsprache; E2E ohne SW/Offline, JSON-Import, Direkt-Sync, IPSC-Tastenfeld.

## Nächster Schritt
- Deploy-Ergebnis prüfen (`gh api repos/eWiesmair/Schiesstagebuch/actions/runs/48011886758/jobs`); Nutzer-Rückmeldung zum Trainingsnachweis am Handy (Drucken/PDF, Android/iPhone) einholen und ggf. nachbessern.

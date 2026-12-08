# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `main` = `57eb765` (PR #29–#31 gemergt; Arbeits-Branch `ccr-594de0a6-gou7ml`) | **Status:** `stabil` (Pages-Deploy von `57eb765`, Run 48013792370, bei Übergabe laufend)

## Aktueller Stand
- **Trainingsnachweis** (PR #29, live seit Deploy von `f14c17d`): Daten → „Trainingsnachweis erstellen“.
  - Optionen: Zeitraum (letzte 12 Monate = gleicher Tag Vorjahr +1 bis heute, dieses Jahr, Vorjahr, frei Von/Bis), Art (alle/Training/Bewerb), Standfilter (Checkboxen mit Anzahl, Alle/Keine), Vereinsauswahl, Toggles: Ergebnisse, Spalte „Bestätigung Standaufsicht“, Erklärung des Schützen, Bestätigung Verein (je gewähltem Verein ein Feld; ohne Verein ein allgemeines).
  - Inhalt: Kopf, Schütze + Vereine, Zusammenfassung (Termine, Training/Bewerb, aktive Monate, Schuss, Monatsband), Waffenübersicht (Kurz-/Langwaffe aus `weaponIcon`), Terminliste, Summe, Unterschriftsfelder; Seitenfuß Name/Zeitraum/„Seite x von y“ (CSS `@page`-Randboxen).
  - Ablauf: Vorschau als A4-Blatt (auf Bildschirmbreite gezoomt) → „Drucken / PDF“ (`window.print`, `document.title` = `Trainingsnachweis_Name_von_bis`); Optionen in Meta `recordOptions`; Escape schließt.
- **Stammdaten Schütze** (Meta `shooterProfile`) und **Vereine** (Meta `clubs`, mehrere); im JSON-Backup; Import ergänzt Vereine, Schützendaten nur wenn lokal leer.
- PR #31: Formulare Schütze/Verein einspaltig (eine Zeile je Feld, Gruppen „Adresse & Kontakt“, „Mitgliedschaft“); Verein wie Schießstand mit Homepage (gleiche Prüfung) und Listen-Links Navigation/Homepage/Telefon/E-Mail; Reihenfolge Stammdaten: Waffen, Munition, Wertungsmodi, Schütze, Vereine, Schießstände.
- Verifiziert: Lint, 170 Unit-Tests, 32 E2E-Tests (Desktop + Pixel 7) lokal und in CI (PR #31); Formulare bei 390 px per Screenshot geprüft; Deploy von `f14c17d` erfolgreich.

## Relevante Dateien
- `src/js/core/record.js`: Zeitraum, Optionen, Filter, Monatsband, `buildRecordData`, `buildRecordHtml` (escaped), `buildRecordTitle`.
- `src/js/core/people.js`: `sanitizeShooter`, `hasShooter`, `sanitizeClub(List)` (inkl. `homepage`), `describeMembership/Federation`.
- `src/js/ui/record.js`: Dialog, Vorschau, `fitSheet` (CSS `zoom`), `printRecord` (Klasse `print-record` am body).
- `src/js/ui/master/people.js`: Formulare/Listen Schütze & Vereine (`detailLines` mit Link-Chips).
- `src/js/ui/master/common.js`: neu `contactLink` (vorher `rangeLink` in `ranges.js`, jetzt gemeinsam).
- `src/views/master.html`: Reihenfolge der Sections; `#shooterForm`/`#clubForm` einspaltig (`space-y-2.5`).
- `src/views/dialogs.html` (`#recordModal`, `#recordPreview`), `src/views/backup.html` (`#btnOpenRecord`); `src/styles.css` (`.tn-*`, `@media print`).
- Tests: `tests/record.test.js`, `tests/people.test.js`, `e2e/record.spec.js` (stubt `window.print`; prüft Reihenfolge, Homepage, Links).

## Entscheidungen & verworfene Ansätze
- Druck über Browser-Druckdialog statt PDF-Bibliothek (keine Abhängigkeit, Single-File, offline); Druckinhalt im Overlay statt neuem Fenster (Popup-Blocker, PWA).
- Vereinsauswahl speichert abgewählte IDs (`excludedClubIds`) → neue Vereine automatisch ausgewählt.
- Monatsband ohne Jahreszahl bei ≤ 13 Monaten; Platzierung als eigene Unterzeile.
- Schießstand-Formular bleibt zweispaltig (PLZ/Ort, Telefon/E-Mail); einspaltig nur Schütze/Verein auf Nutzerwunsch.
- Bisherige Entscheidungen gelten: `dist/` nicht committen, je Thema ein PR, Merge-Commit, kein Auto-Merge.
- Stop-Hook verlangt Commit/Push; Commit/Push auf Arbeits-Branch wurde befolgt, ein HANDOFF-Commit ohne Nutzer-OK vom Berechtigungsfilter blockiert → HANDOFF nur nach Nutzer-OK committen; PR/Merge nur auf Nutzerwunsch.

## Offene Punkte & bekannte Bugs
- Pages-Deploy von `57eb765` bei Übergabe nicht abgeschlossen → Ergebnis prüfen.
- Echter Druckdialog nicht getestet; Android, iPhone, installierte PWA (iOS `window.print`, `afterprint`) unverifiziert; Rückmeldung des Nutzers offen.
- Seitenfuß-Randboxen nur in Chromium sicher; Safari/Firefox evtl. ohne Seitenzahlen.
- „Letzte 12 Monate“ ergibt meist 13 angebrochene Monate im Band („x/13“).
- Kurz-/Langwaffe hängt an der Waffenart der Aktivität (Standard Pistole).
- Unverändert offen: 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Großansicht kurz `data:`; Kaliber im Waffennamen getrennt in Analyse; Escape schließt Schießstand-Formular nicht; Uhrzeitfelder folgen Systemsprache; E2E ohne SW/Offline, JSON-Import, Direkt-Sync, IPSC-Tastenfeld.

## Nächster Schritt
- Deploy prüfen (`gh api repos/eWiesmair/Schiesstagebuch/actions/runs/48013792370/jobs`); Nutzer-Rückmeldung zu Trainingsnachweis (Drucken/PDF am Handy) und neuen Stammdaten-Formularen einholen; neue Themen: Branch `ccr-594de0a6-gou7ml` von `origin/main`, PR → grüne CI → Merge.

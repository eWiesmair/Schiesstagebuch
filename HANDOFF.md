# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** PR #35 (`ccr-21b1d1b6-169lh5` → `main`, Basis `main` = `e289055`) | **Status:** `stabil` (lokal alle Tests grün; Merge von PR #35 nach grüner CI, danach Pages-Deploy)

## Aktueller Stand
- **Nachweis** (PR #35, neu): eigene Startseiten-Kachel `#homeTileProof` → Ansicht `viewProof` (Titel „Nachweis“).
  - Kleine Startseiten-Kacheln: `grid-cols-2 sm:grid-cols-4` (Handy 2×2: Stammdaten, Analyse, Nachweis, Daten).
  - Kachel-Info: „n Termine in 12 Mon. • Kontrolle dd.mm.yyyy“; bei fälliger Frist „⚠ Frist fällig“ (amber).
  - **Trainingsnachweis**: Button `#btnOpenRecord` von „Daten“ hierher verschoben (Dialog/Ablauf unverändert); Kurzüberblick letzte 12 Monate (Termine, aktive Monate x/13); Hinweis + Link zu Schützendaten, wenn kein Schütze.
  - **Behördenkontakte & Kontrollen** (Meta `authorityLog`): Datum*, Art (check/contact/letter/application/other), Behörde* (Datalist aus bisherigen), Anlass, Sachbearbeiter/Kontrollorgan, Geschäftszahl, Ergebnis (ok/issue/pending/leer), Frist, Notiz (mehrzeilig). Liste neueste zuerst, Bearbeiten/Löschen (Bestätigung), Escape schließt Formular; Übersicht letzte Kontrolle + nächste/fällige Frist.
  - Fällig = Frist ≤ heute und Ergebnis ≠ „ohne Beanstandung“.
  - JSON-Backup enthält `authorityLog`; Import: neue IDs ergänzt, vorhandene nur bei neuerem `updatedAt` ersetzt.
- **Stammdaten auf-/zuklappbar** (PR #33): alle 6 Bereiche beim Start zugeklappt; `open*Form` und `gotoMaster` klappen auf; Zustand nicht gespeichert.
- **Trainingsnachweis** (PR #29), **Schütze**/**Vereine** (PR #31) unverändert.
- Verifiziert lokal (Stand Merge mit `e289055`): Lint, 179 Unit-Tests, 36 E2E-Tests (Desktop + Pixel 7); Nachweis-Seite und Startseite bei 390 px per Screenshot geprüft.

## Relevante Dateien
- `src/js/core/authority.js` (neu): `AUTHORITY_TYPES` (mit `short`), `AUTHORITY_RESULTS`, `sanitizeAuthorityEntry/Log`, `mergeAuthorityLog`, `isFollowUpDue`, `summarizeAuthorityLog`, `listAuthorities`.
- `src/js/ui/proof.js` (neu): `renderProofView`, Liste/Formular, `bindProofEvents`, `isAuthorityFormOpen`/`closeAuthorityForm` (Escape in `events.js`).
- `src/views/proof.html` (neu, in `index.html` nach stats eingebunden); `src/views/home.html` (Kachel); `src/views/backup.html` (Nachweis-Block entfernt).
- `src/js/core/record.js`: neu `summarizeRecentRecord`. `src/js/core/backup.js` / `src/js/ui/backup.js`: `authorityLog` in Export/Import.
- `src/js/ui/editor.js` (`VIEWS`/`VIEW_TITLES` + `proof`), `src/js/ui/home.js`, `src/js/main.js`, `src/js/store.js` (`authorityLog`).
- `src/views/master.html`, `src/js/ui/master/common.js`: klappbare Sections (PR #33); Schütze-Hinweis „Nachweis → Trainingsnachweis“.
- Tests: `tests/authority.test.js` (neu), `tests/record.test.js`, `e2e/record.spec.js` (Nachweis-Seite, Behördenkontakte, Link zu Schützendaten), `e2e/session.spec.js` (Kacheln).

## Entscheidungen & verworfene Ansätze
- Trainingsnachweis aus „Daten“ verschoben statt dupliziert (ein Einstieg).
- Behördenkontakte als eigene Meta-Liste mit `id`/`updatedAt` (Import-Merge wie Einträge), nicht als Stammdaten.
- Liste zeigt Kurzlabel der Art („Kontrolle“), da Langlabel bei 390 px abgeschnitten wurde.
- Formular einspaltig (wie Schütze/Verein); Klappbarkeit (PR #33) für Nachweis-Seite nicht übernommen (nur 2 Bereiche).
- Bisherige gelten: Druck über Browser-Druckdialog; Stammdaten-Auf/Zu nicht persistiert; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge; Merge erst bei grüner CI ohne Konflikte.

## Offene Punkte & bekannte Bugs
- Nutzer-Rückmeldung zur Nachweis-Seite (Handy) offen.
- Behördenkontakte nicht druckbar/exportierbar (weder im Trainingsnachweis noch CSV).
- Datumsfelder folgen Systemsprache (z. B. mm/dd/yyyy).
- Echter Druckdialog ungetestet; Android/iPhone/PWA unverifiziert; Seitenfuß-Randboxen nur in Chromium sicher.
- „Letzte 12 Monate“ meist 13 angebrochene Monate; Kurz-/Langwaffe hängt an Waffenart der Aktivität.
- Unverändert offen: 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Großansicht kurz `data:`; Kaliber im Waffennamen getrennt in Analyse; Escape schließt Schießstand-Formular nicht; E2E ohne SW/Offline, JSON-Import, Direkt-Sync, IPSC-Tastenfeld.

## Nächster Schritt
- Pages-Deploy nach Merge von PR #35 prüfen (`gh api repos/eWiesmair/Schiesstagebuch/actions/runs?branch=main&per_page=3`); Nutzer-Feedback einholen; Option: Behördenkontakte als Anhang im Trainingsnachweis drucken.

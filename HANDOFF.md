# HANDOFF
- **Datum:** 2026-12-07 | **Branch/Tag:** `ccr-f6156fba-xxupsn` (PR #5–#9 in `main` gemergt, `main` = `a5dae20`) | **Status:** `stabil`

## Aktueller Stand
- Single-File-App `Schiesstagebuch.html`, erzeugt aus `src/` via `npm run build`; Lint, 139 Tests, `npm run check` grün; CI grün.
- Navigation nur über Logo → Home („‹ Home · Bereich“); Home: Erfassen/Tagebuch groß, Stammdaten/Analyse/Daten kompakt.
- Erfassen: Statusleiste mit Icon-Aktionen Speichern (grün), PNG, Neu, Als Kopie, Löschen (Kopie/Löschen nur gespeichert); Strg+S; Tabs Treffer/Setup.
- Setup: Munition nur im Kaliber der Waffe; Waffen nach Art gruppiert; Schießstand-Select mit Route; Distanz-Chips = Meter-Distanzen des Stands.
- Tagebuch: Suche immer sichtbar; Filter + Sortierung einklappbar (Standard zu, Zähler aktiver Filter); kompakte Karten (3 Zeilen, keine Buttons).
- Ansicht `entry` (aus Tagebuch und Analyse-Diagramm): schreibgeschützt, Grafik (Zoom), Eckdaten, Bewerbsbericht, Treffer je Runde (leere ausgeblendet); Icons Zurück, Bearbeiten, PNG, Als Vorlage, Löschen. Eigener Zustand `store.viewState`, Entwurf bleibt unberührt.
- PNG/Zoom/Bewerbsbericht exportieren über `getExportTarget()` den gerade angezeigten Eintrag.
- Schießstände: Land-Select (AT + Nachbarn, Standard AT), Telefon/E-Mail untereinander, Distanz-Checkboxen 25–300m + IPSC, Öffnungszeiten je Wochentag Von/Bis, Checkboxen „An Feiertagen geschlossen“/„Nur nach Voranmeldung“, Feld „Weitere Hinweise“.
- Protokoll-Tab inkl. Anschlag/Notizen entfernt.
- Per Playwright (390×844, 1400×900) verifiziert: Erfassen/Speichern, Tagebuch-Filter, Ansicht, PNG-Download, Zoom, Bearbeiten mit Warnung, Löschen aus Ansicht; keine Konsolenfehler.

## Relevante Dateien
- `src/js/core/entry.js`: NEU – `summarizeEntry` (Listenkarte), `describeEntryDetails` (Eckdaten), `getScoringLabel`.
- `src/js/ui/entryView.js`: NEU – `openEntryView`, `renderEntryView`, schreibgeschützte Trefferliste, `bindEntryEvents`, `entryCanvas`.
- `src/js/ui/logbook.js`: Filter-Panel (`renderFilterPanel`, `toggleFilterPanel`), kompakte Karten.
- `src/js/ui/export.js`: `getExportTarget()`; `dialogs.js` (Zoom) und Bewerbsbericht-Buttons nutzen es.
- `src/js/ui/editor.js`: View `entry`, Statusleiste (`renderSessionStatusUI` setzt Titel statt Label).
- `src/js/ui/sessions.js`: Löschen aus Ansicht → zurück zum Tagebuch.
- `src/js/core/ranges.js`, `src/js/ui/master.js`: Schießstand-Modell und -Formular.
- `src/js/store.js`: `viewEntryId`, `viewState`, `logbookFiltersOpen`, `customRanges`.
- `tests/entry.test.js`, `tests/ranges.test.js`, `tests/masterdata.test.js`.

## Entscheidungen & verworfene Ansätze
- Ansicht als eigene View mit eigenem Zustand statt Read-only-Flag im Editor (Entwurf darf beim Ansehen nicht verloren gehen).
- Aktionen aus der Liste in die Ansicht verlagert; „kompakt + kleine Icons in der Liste“ verworfen.
- Statusleiste nur Icons (Titel/aria-label als Beschriftung); „Icon + Wort“ verworfen.
- Ansicht zeigt Treffer je Runde; „nur Grafik + Eckdaten“ verworfen.
- Stand in Session nur als Name (`location`); Öffnungszeiten ein Zeitraum pro Tag.
- Merges per Merge-Commit; je Thema eigener PR.

## Offene Punkte & bekannte Bugs
- Bestehende Schießstände müssen Öffnungszeiten/Distanzen/Land/Checkboxen neu gepflegt werden.
- Escape schließt Schießstand-Formular nicht.
- Uhrzeitfelder folgen Systemsprache (englisch: AM/PM, knapp).
- Keine automatisierten UI-/E2E-Tests im Repo (Playwright nur manuell in Sitzung).

## Nächster Schritt
- Auf GitHub Pages am Handy prüfen: Tagebuch (Filter, Karten), Ansicht, Icon-Leiste beim Erfassen, Schießstand-Formular.

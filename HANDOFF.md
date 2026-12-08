# HANDOFF
- **Datum:** 2026-12-07 | **Branch/Tag:** `ccr-493880ff-tdm5lm` (PR #15 in `main` gemergt, `main` = `aa64546`) | **Status:** `stabil`

## Aktueller Stand
- Single-File-App `Schiesstagebuch.html`, erzeugt aus `src/` via `npm run build`; Lint, 143 Tests, `npm run check` grün; CI grün.
- Navigation nur über Logo → Home; Home: Erfassen/Tagebuch groß, Stammdaten/Analyse/Daten kompakt.
- Home → Erfassen: leere Aktivität (heute, Training, erster Wertungsmodus, Setup-Tab zuerst); bei ungespeicherter Aktivität Dialog „Fortsetzen“ / „Verwerfen & neu“. „+ Neu“ in Erfassen übernimmt Einstellungen.
- Erfassen: Icon-Aktionen oben (Speichern, PNG, Neu, Als Kopie, Löschen); Strg+S.
- PNG-Export (Grafik + Bewerbsbericht, PNG-Dialog und Zoom): „Speichern“ auf allen Geräten Hauptaktion → Download-Ordner (Android: Dateien › Downloads, iPhone: Dateien-App › Downloads); „Teilen“ nur zusätzlich, wenn `navigator.canShare({ files })`. Toast „Im Download-Ordner gespeichert: …“.
- Waffen mit mehreren Kalibern (`calibers[]`): Kaliber-Chips in Stammdaten, Schnellauswahl im Setup, Munitionsfilter nach Kaliber, Eintrag speichert `weaponCaliber`; Anzeige „Waffe · Kaliber“; Filter/Analyse nach Waffe + Kaliber getrennt; CSV-Spalte „Kaliber“.
- Tagebuch: Suche immer sichtbar, Filter einklappbar, kompakte Karten; Antippen → schreibgeschützte Ansicht mit Bearbeiten/PNG/Vorlage/Löschen; eigener Zustand `store.viewState`.
- Schießstände: Land-Select (Standard AT), Distanz-Checkboxen 25–300m + IPSC, Öffnungszeiten je Wochentag Von/Bis, Checkboxen Feiertag/Voranmeldung, weitere Hinweise.
- Per Playwright verifiziert (Pixel 7 + Desktop): Grafik, Bewerbsbericht und Zoom laden gültige PNG mit korrektem Dateinamen herunter (z. B. `2026-12-07_Bewerbsbericht_Vereinsmeisterschaft.png`); mit simuliertem Teilen erscheinen beide Knöpfe, Teilen übergibt Datei; keine Konsolenfehler.

## Relevante Dateien
- `src/js/ui/export.js` (PR #15): `triggerBlobDownload` (Blob-URL 60 s gültig, Anker versteckt), `canvasToBlob` mit Rückfall `toDataURL` → `dataUrlToBlob`, `canShareFiles` (ersetzt `prefersShare`), `prepareExports` + `getPrepared` (synchron im Klick), `saveItem`/`shareItem`, `withGraphic`/`withReport`, `downloadPng`/`sharePng`/`downloadReport`/`shareReport`, `applyShareMode` (blendet nur Teilen-Knöpfe ein/aus, Grid 1/2 Spalten).
- `src/index.html` (PR #15): Speichern-Knopf zuerst + gold, Teilen-Knöpfe standardmäßig `hidden`, Hinweistext `pngHint` statisch.
- `src/js/ui/dialogs.js`: Zoom ruft `applyShareMode`/`prepareExports`; `src/js/ui/events.js`: Knopf-Bindungen.
- `src/js/ui/backup.js`, `storage.js`: nutzen ebenfalls `triggerBlobDownload` (JSON/CSV).
- `src/js/core/format.js`: `buildExportFilename`, `buildReportFilename` (ASCII-Dateinamen).
- `src/js/core/masterdata.js`, `model.js`, `ranges.js`: Kaliber-/Öffnungszeiten-Logik.
- `README.md`: Abschnitt „PNG erstellen“ angepasst.

## Entscheidungen & verworfene Ansätze
- Download-Ordner als Standard auf allen Geräten (Nutzerwunsch); Teilen nur optional.
- Verworfen: Handy nur „Teilen / In Fotos sichern“ (PR #13) – in Android Chrome unzuverlässig, Teilen-Menü ohne sinnvolles Speichern.
- Blob-URL nicht nach 1,5 s widerrufen: Android-Download-Manager liest verzögert → Download scheiterte.
- Vorab erzeugte Blobs synchron im Klick nutzen (Nutzeraktivierung bleibt erhalten).
- Nicht umgesetzt: Download über Service Worker (Content-Disposition), Bild-Ansicht zum Lang-Drücken als Fallback.
- Mehrere Kaliber je Waffe; Auswertung nach Waffe + Kaliber getrennt; Altdaten nicht migriert (Nutzerentscheidung).
- Merges per Merge-Commit; je Thema eigener PR; Commits/Pushes nur auf ausdrückliche Anweisung.

## Offene Punkte & bekannte Bugs
- PNG-Download auf echtem Android-Chrome/iPhone nicht verifiziert (nur Playwright-Emulation; `navigator.share` dort simuliert).
- In-App-Browser (z. B. WhatsApp/Instagram-WebView) können Blob-Downloads blockieren – kein Fallback vorhanden.
- Alte Einträge mit Kaliber im Waffennamen erscheinen in Analyse/Filter getrennt von neuen.
- Bestehende Schießstände müssen Öffnungszeiten/Distanzen/Land/Checkboxen neu gepflegt werden.
- Escape schließt Schießstand-Formular nicht.
- Uhrzeitfelder folgen Systemsprache (englisch: AM/PM, knapp).
- Keine automatisierten UI-/E2E-Tests im Repo (Playwright nur manuell in Sitzung).

## Nächster Schritt
- Auf GitHub Pages in Android Chrome (ggf. App neu laden): PNG erstellen → „Speichern“ für Grafik und Bewerbsbericht → Datei in Dateien › Downloads prüfen. Bei Fehlschlag: Fallback „Bild anzeigen, lange drücken → Bild herunterladen“ ergänzen.

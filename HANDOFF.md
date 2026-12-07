# HANDOFF
- **Datum:** 2026-12-07 | **Branch/Tag:** `ccr-f6156fba-xxupsn` (PR #5–#13 in `main` gemergt, `main` = `3b6f58d`) | **Status:** `stabil`

## Aktueller Stand
- Single-File-App `Schiesstagebuch.html`, erzeugt aus `src/` via `npm run build`; Lint, 143 Tests, `npm run check` grün; CI grün.
- Navigation nur über Logo → Home; Home: Erfassen/Tagebuch groß, Stammdaten/Analyse/Daten kompakt.
- Home → Erfassen: leere Aktivität (heute, Training, erster Wertungsmodus, Setup-Tab zuerst); bei ungespeicherter Aktivität Dialog „Fortsetzen“ / „Verwerfen & neu“. „+ Neu“ in Erfassen übernimmt Einstellungen.
- Erfassen: Icon-Aktionen oben (Speichern, PNG, Neu, Als Kopie, Löschen); Strg+S.
- PNG-Export: am Handy (Touch + Web-Share für Dateien) nur „Teilen / In Fotos sichern“ in PNG-Dialog und Zoom (Hinweis „Bild sichern“ bzw. Fotos/Galerie); am PC zusätzlich „Speichern“ (Download-Ordner). Grafik und Bewerbsbericht werden beim Öffnen vorbereitet (iOS: Teilen nur direkt nach Antippen); geteilt werden nur Datei + Titel.
- Waffen mit mehreren Kalibern (`calibers[]`, z. B. Wechselsystem 9×19 + .22lr): Kaliber-Chips in Stammdaten, Kaliber-Schnellauswahl im Setup, Munitionsfilter nach gewähltem Kaliber, Eintrag speichert `weaponCaliber`; Anzeige „Waffe · Kaliber“ in Grafik/Tagebuch/Ansicht/Teilen; Filter und Analyse nach Waffe + Kaliber getrennt; CSV-Spalte „Kaliber“.
- Tagebuch: Suche immer sichtbar, Filter einklappbar, kompakte Karten; Antippen → schreibgeschützte Ansicht (Grafik, Eckdaten, Bericht, Treffer) mit Bearbeiten/PNG/Vorlage/Löschen; eigener Zustand `store.viewState`.
- Schießstände: Land-Select (Standard AT), Distanz-Checkboxen 25–300m + IPSC, Öffnungszeiten je Wochentag Von/Bis, Checkboxen Feiertag/Voranmeldung, weitere Hinweise; Liste zeigt jeden geöffneten Tag in eigener Zeile.
- Per Playwright verifiziert: Waffe mit 2 Kalibern, Kaliberwechsel, Home → Erfassen leer/mit Rückfrage, Tagebuch-Filter, Öffnungszeiten-Liste; Handy (Pixel 7, Teilen simuliert) teilt Grafik und Bericht als PNG, PC lädt herunter; keine Konsolenfehler.

## Relevante Dateien
- `src/js/core/masterdata.js`: `sanitizeCalibers`, `sanitizeWeapon` (`calibers`, übernimmt altes `caliber`), `getActiveCaliber`, `getAmmoForWeapon(ammo, weapons, state)`, `applyWeaponToState` (setzt `weaponCaliber`).
- `src/js/core/model.js`: `weaponCaliber`, `getWeaponLabel`.
- `src/js/core/ranges.js`: `getOpeningRows`, `getOpeningNotes` (ersetzen `formatOpeningHours`/`describeOpeningInfo`).
- `src/js/core/backup.js`: CSV-Spalte „Kaliber“; `canvas.js`, `entry.js`: Waffenlabel.
- `src/js/ui/master.js`: Kaliber-Chips im Waffen-Formular, Öffnungszeiten-Raster in der Liste.
- `src/js/ui/editor.js`: Kaliber-Schnellauswahl (`selectWeaponCaliber`), Statusleiste.
- `src/js/ui/export.js`: `getExportTarget`, `prefersShare`, `prepareExports` (Vorab-Blobs, Schlüssel = JSON des Zustands), `sharePng`/`downloadPng`/`shareReport`/`downloadReport`, `applyShareMode`; Direkt-Exporte aus dem Tagebuch entfernt.
- `src/js/ui/sessions.js`: `openCaptureFromHome`; `dialogs.js`: `openConfirm` mit `okLabel`/`cancelLabel`/`onCancel`, Zoom ruft `applyShareMode`/`prepareExports`.
- `src/js/ui/logbook.js`, `statsView.js`: Gruppierung/Filter nach `getWeaponLabel`.
- `src/js/ui/entryView.js`, `src/js/core/entry.js`: Ansicht und Listenkarten.
- `tests/masterdata.test.js`, `tests/ranges.test.js`, `tests/backup.test.js`, `tests/entry.test.js`.

## Entscheidungen & verworfene Ansätze
- Mehrere Kaliber je Waffe statt gleicher Namen mit getrennten Einträgen (Name/Art nur einmal pflegen).
- Bei mehreren Kalibern wird beim Waffenwechsel das erste vorausgewählt (bzw. das bisherige behalten).
- Auswertung nach Waffe + Kaliber getrennt; „nur nach Waffe zusammen“ verworfen.
- Altdaten (Waffennamen mit Kaliber im Namen) nicht migriert, kein „Zusammenführen“ (Nutzerentscheidung).
- Home → Erfassen mit Rückfrage statt stillem Verwerfen; Escape im Dialog bleibt auf Home.
- Ansicht als eigene View mit eigenem Zustand; Stand in Session nur als Name (`location`).
- Handy-Erkennung über `(pointer: coarse)` + `navigator.canShare({ files })`; Download am Handy ausgeblendet (Downloads landen dort in Dateien/Downloads, nicht in Fotos).
- Merges per Merge-Commit; je Thema eigener PR.

## Offene Punkte & bekannte Bugs
- Alte Einträge mit Kaliber im Waffennamen erscheinen in Analyse/Filter getrennt von neuen.
- Bestehende Schießstände müssen Öffnungszeiten/Distanzen/Land/Checkboxen neu gepflegt werden.
- Escape schließt Schießstand-Formular nicht.
- Uhrzeitfelder folgen Systemsprache (englisch: AM/PM, knapp).
- Echtes Teilen-Menü („Bild sichern“ → Fotos) auf iPhone/Android nicht verifiziert (nur simuliert).
- Keine automatisierten UI-/E2E-Tests im Repo (Playwright nur manuell in Sitzung).

## Nächster Schritt
- Auf GitHub Pages am Handy prüfen: PNG erstellen → „Teilen / In Fotos sichern“ → „Bild sichern“ landet in Fotos; CZ Shadow 2 mit 9×19 + .22lr anlegen, Kaliberwahl im Setup, Home → Erfassen (leer/Rückfrage).

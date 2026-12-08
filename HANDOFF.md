# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-493880ff-tdm5lm` (PR #15–#22 in `main` gemergt, `main` = `18e9bc7`) | **Status:** `stabil`

## Aktueller Stand
- Single-File-App `Schiesstagebuch.html`, erzeugt aus `src/` via `npm run build`; Lint, 145 Tests, `npm run check` grün; CI grün.
- App-Version im Build: `834fb4464afc` (= SW-Cache-Version), unten im Dialog „PNG erstellen“.
- Service Worker: App-Seite network-first (`no-store`, Kopie in Cache, offline Rückfall), Icons/Manifest cache-first → Updates nach 1× Neuladen sichtbar.
- PNG-Dialog: je Abschnitt (Ergebnis-Grafik, bei Bewerb Bewerbsbericht) „Speichern“ (gold, Download-Ordner) | „Ansehen“ (Großansicht). Kein Teilen-Knopf mehr (Teilen nur über langes Drücken in der Großansicht).
- Großansicht (Zoom-Modal): Grafik bzw. Bericht als `blob:`-Bild (Grafik kurz `data:`, dann Tausch gegen vorbereitetes PNG); Knopf „Speichern“ passend zum angezeigten Bild; Hinweis „lange drücken → Bild herunterladen“.
- Vom Nutzer am Android-Handy bestätigt: lange drücken auf `blob:`-Bild bietet „Bild kopieren / Bild herunterladen / Bild teilen“; Ablauf „so klappt es“ (nach #20).
- Passive `touchstart`/`pointerdown`-Listener auf `document` (Chrome-Download-Sperre nach Antippen zurücksetzen).
- Per Playwright (Pixel 7, `navigator.share` simuliert) verifiziert: kein Teilen-Knopf sichtbar; Speichern Grafik + Bericht; Ansehen zeigt richtiges `blob:`-Bild; Zoom-Speichern lädt passende Datei; keine Konsolenfehler.
- Übrige Funktionen (Mehrfach-Kaliber, Tagebuch-Ansicht, Schießstände, JSON-Backup mit Teilen am Handy) unverändert.

## Relevante Dateien
- `src/js/ui/export.js`: `triggerBlobDownload` (Blob-URL 60 s), `canvasToBlob` (Rückfall `toDataURL`), `enableRepeatDownloads`, `buildGraphic`/`buildReport` (nur `blob` + `filename`), `prepareExports` (mit `graphicPromise`), `getPrepared`, `getGraphic`, `showGraphicBlobInZoom`, `saveItem`, `withGraphic`/`withReport`, `downloadPng`/`downloadReport`/`downloadZoom`, `setZoomImage`, `openReportView`, `openPngModal`/`closePngModal`. Teilen-Logik entfernt (#22).
- `src/js/ui/dialogs.js`: `openZoomModal` → `setZoomImage` + `prepareExports` + `showGraphicBlobInZoom`.
- `src/js/ui/events.js`: Bindungen `btnPngDownload`/`btnPngView`, `btnReportDownload`/`btnReportView`, `btnZoomDownload`; `enableRepeatDownloads()`.
- `src/index.html`: PNG-Dialog (2 Spalten Speichern/Ansehen, `pngHint`, App-Version), Zoom-Modal (`zoomTitle`, Hinweis, nur Speichern).
- `src/sw.template.js`, `scripts/build.mjs` (`buildVersion`, `__BUILD_VERSION__`), `tests/build.test.js`.
- `src/js/ui/storage.js`: JSON-Backup weiterhin über Teilen-Menü am Handy (unverändert).
- `README.md`: PNG-Export (Speichern/Ansehen), Offline/App-Version.

## Entscheidungen & verworfene Ansätze
- Download-Ordner als Standard auf allen Geräten (Nutzerwunsch).
- Teilen-Knopf durch „Ansehen“ ersetzt (Nutzerwunsch); Teilen über Kontextmenü des Bildes.
- Großansicht-Bilder als `blob:`: Android-Chrome bietet „Bild herunterladen“ nur dort, nicht bei `data:`-URLs (am Gerät beobachtet).
- SW network-first für Seite (vorher cache-first → Updates erst beim übernächsten Öffnen).
- Blob-URL 60 s gültig (Android-Download-Manager liest verzögert).
- Verworfen: Handy nur „Teilen / In Fotos sichern“ (PR #13); Web-Share für PNG (#22 entfernt).
- Nicht umgesetzt: Download über SW mit Content-Disposition; „Beides speichern“ in einem Klick (Mehrfach-Download-Sperre); Auto-Neuladen bei SW-Wechsel.
- Merges per Merge-Commit; je Thema eigener PR; Commits/Pushes nur auf ausdrückliche Anweisung.

## Offene Punkte & bekannte Bugs
- Nicht explizit bestätigt: 2× „Speichern“ (Grafik → Bericht) nacheinander ohne Neuladen in Android Chrome (Nutzer meldete nur allgemein „so klappt es“).
- Abgelehnter Mehrfach-Download-Prompt sperrt Tab bis Neuladen (Chrome); dauerhaft: Website-Einstellungen → „Automatische Downloads“ → Zulassen.
- Direkt nach Öffnen der Großansicht ist die Grafik kurz `data:` (lange drücken → kein Download), bis das PNG fertig ist.
- iPhone und In-App-Browser (WhatsApp/Instagram) unverifiziert.
- GitHub-Pages-Status und Live-Seite aus Sitzung nicht prüfbar (Proxy).
- Alte Einträge mit Kaliber im Waffennamen getrennt in Analyse/Filter; Escape schließt Schießstand-Formular nicht; Uhrzeitfelder folgen Systemsprache.
- Keine automatisierten UI-/E2E-Tests im Repo (Playwright nur manuell in Sitzung).

## Nächster Schritt
- Am Handy App-Version `834fb4464afc` prüfen (PNG-Dialog: Speichern | Ansehen, kein Teilen); danach neues Thema nach Nutzerwunsch.

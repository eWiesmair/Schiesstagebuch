# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-493880ff-tdm5lm` (PR #15–#20 in `main` gemergt, `main` = `f607a6d`) | **Status:** `in Arbeit` (Android-Mehrfach-Download unbestätigt)

## Aktueller Stand
- Single-File-App `Schiesstagebuch.html`, erzeugt aus `src/` via `npm run build`; Lint, 145 Tests, `npm run check` grün; CI grün.
- App-Version im Build: `0eb876d521a5` (= SW-Cache-Version), unten im Dialog „PNG erstellen“.
- Service Worker: App-Seite network-first (`no-store`, Kopie in Cache, offline Rückfall), Icons/Manifest cache-first.
- PNG-Export (Grafik + Bewerbsbericht): „Speichern“ überall Hauptaktion → Download-Ordner; „Teilen“ nur zusätzlich, wenn `navigator.canShare({ files })`; je Abschnitt „Ansehen“ → Großansicht (Zoom) mit Hinweis „lange drücken → Bild herunterladen“; Zoom-Knöpfe folgen angezeigtem Bild.
- Zoom zeigt Grafik und Bericht als `blob:`-Bild (Grafik zuerst `data:`, dann Tausch gegen vorbereitetes PNG).
- Nutzer am Android-Handy bestätigt (Screenshots, vor #20): neue Version läuft; Bericht (`blob:`) lange drücken → „Bild kopieren / Bild herunterladen / Bild teilen“; Grafik (`data:`) nur „Bild kopieren / Bild teilen“ → mit #20 behoben (am Gerät noch unbestätigt).
- Passive `touchstart`/`pointerdown`-Listener auf `document` (soll Chrome-Download-Sperre nach Antippen zurücksetzen).
- Per Playwright (Pixel 7) verifiziert: Vorschau-Knopf, „Ansehen“ Grafik/Bericht → `blob:`-Bild 1920×1080; nach Änderung neue Grafik; Downloads mit korrekten Dateinamen; keine Konsolenfehler.

## Relevante Dateien
- `src/js/ui/export.js`: `prepareExports` (speichert `graphicPromise`), `getGraphic` (nutzt Promise), `showGraphicBlobInZoom` (neu, #20), `setZoomImage` (revoked alte Blob-URL), `openReportView`, `triggerBlobDownload` (Blob-URL 60 s), `canvasToBlob` (Rückfall `toDataURL`), `enableRepeatDownloads`, `canShareFiles`, `saveItem`/`shareItem`, `withGraphic`/`withReport`, `downloadZoom`/`shareZoom`, `applyShareMode`.
- `src/js/ui/dialogs.js`: `openZoomModal` → `setZoomImage('graphic', data:)` + `showGraphicBlobInZoom()`.
- `src/js/ui/events.js`: Bindungen (`btnPngView`, `btnReportView`, Zoom-Knöpfe), `enableRepeatDownloads()`.
- `src/sw.template.js`, `scripts/build.mjs` (`buildVersion`, `__BUILD_VERSION__`), `tests/build.test.js`.
- `src/index.html`: PNG-Dialog (Speichern/Teilen/Ansehen, Hinweis, App-Version), Zoom-Modal.

## Entscheidungen & verworfene Ansätze
- Download-Ordner als Standard auf allen Geräten (Nutzerwunsch); Teilen optional.
- Zoom-Bilder als `blob:`: Android-Chrome bietet „Bild herunterladen“ nur dort, nicht bei `data:`-URLs (am Gerät beobachtet).
- SW network-first für Seite (vorher cache-first → Updates erst beim übernächsten Öffnen).
- Blob-URL 60 s gültig (Android-Download-Manager liest verzögert).
- Verworfen: Handy nur „Teilen / In Fotos sichern“ (PR #13).
- Nicht umgesetzt: Download über SW mit Content-Disposition; „Beides speichern“ in einem Klick (Mehrfach-Download-Sperre); Auto-Neuladen bei SW-Wechsel (Risiko für laufende Erfassung).
- Merges per Merge-Commit; je Thema eigener PR; Commits/Pushes nur auf ausdrückliche Anweisung.

## Offene Punkte & bekannte Bugs
- Unbestätigt: 2. „Speichern“ (Grafik → Bericht) in Android Chrome ohne Neuladen (Touch-Listener-Fix nur theoretisch; Playwright wendet Download-Limiter nicht an). Nutzer-Rückmeldung ausstehend.
- Abgelehnter Mehrfach-Download-Prompt sperrt Tab bis Neuladen (Chrome); dauerhaft: Website-Einstellungen → „Automatische Downloads“ → Zulassen.
- Kurz nach Öffnen der Vorschau ist die Grafik noch `data:` (lange drücken → kein Download), bis das PNG fertig ist.
- iPhone und In-App-Browser (WhatsApp/Instagram) unverifiziert.
- GitHub-Pages-Status und Live-Seite aus Sitzung nicht prüfbar (Proxy).
- Alte Einträge mit Kaliber im Waffennamen getrennt in Analyse/Filter; Escape schließt Schießstand-Formular nicht; Uhrzeitfelder folgen Systemsprache.
- Keine automatisierten UI-/E2E-Tests im Repo.

## Nächster Schritt
- Nutzer-Rückmeldung: App-Version `0eb876d521a5` sichtbar? Vorschau-Grafik lange drücken → „Bild herunterladen“? Grafik → Bericht „Speichern“ nacheinander ohne Neuladen? Falls 2. Download weiter blockiert: exakte Meldung erfragen, ggf. Hinweis „Automatische Downloads zulassen“ in den PNG-Dialog aufnehmen.

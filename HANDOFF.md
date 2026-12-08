# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-493880ff-tdm5lm` (PR #15–#18 in `main` gemergt, `main` = `9daef6e`) | **Status:** `in Arbeit` (Android-Download unverifiziert)

## Aktueller Stand
- Single-File-App `Schiesstagebuch.html`, erzeugt aus `src/` via `npm run build`; Lint, 145 Tests, `npm run check` grün; CI grün.
- App-Version im Build: `3282c61d7163` (= Service-Worker-Cache-Version), angezeigt unten im Dialog „PNG erstellen“ („App-Version …“).
- Service Worker: App-Seite (Navigation/`.html`/`/`) network-first (`no-store`, Kopie in Cache), offline Rückfall auf Cache; Icons/Manifest cache-first. Per Playwright + lokalem HTTP-Server verifiziert: simuliertes Deploy nach 1× Neuladen sichtbar, offline startet App.
- PNG-Export (Grafik + Bewerbsbericht): „Speichern“ überall Hauptaktion → Download-Ordner; „Teilen“ nur zusätzlich, wenn `navigator.canShare({ files })`; je Abschnitt „Ansehen“ → Großansicht (Zoom) mit Hinweis „lange drücken → Bild herunterladen“; Zoom-Knöpfe folgen angezeigtem Bild.
- Passive `touchstart`/`pointerdown`-Listener auf `document` (soll Chrome-Download-Sperre nach Antippen zurücksetzen).
- Mehrere Kaliber je Waffe, Tagebuch mit Ansicht-Modus, Schießstände mit Öffnungszeiten – unverändert.

## Relevante Dateien
- `src/sw.template.js` (PR #18): network-first für Seite, cache-first sonst.
- `scripts/build.mjs` (PR #18): `buildVersion(html)` (SHA-256, 12 Zeichen, vor Einsetzen), ersetzt `__BUILD_VERSION__` (Pflicht-Platzhalter, genau 1×), `buildServiceWorker(version)`.
- `tests/build.test.js`: Version App = Version SW, SW enthält `fetch(req, { cache: 'no-store' })`.
- `src/js/ui/export.js`: `triggerBlobDownload` (Blob-URL 60 s), `canvasToBlob` (Rückfall `toDataURL`), `enableRepeatDownloads`, `canShareFiles`, `prepareExports`/`getPrepared`, `saveItem`/`shareItem`, `withGraphic`/`withReport`, `downloadZoom`/`shareZoom`, `setZoomImage`, `openReportView`, `applyShareMode`.
- `src/js/ui/dialogs.js` (`openZoomModal` → `setZoomImage`), `src/js/ui/events.js` (Bindungen, `enableRepeatDownloads()`).
- `src/index.html`: PNG-Dialog (Speichern/Teilen/Ansehen, `pngHint`, App-Version), Zoom-Modal (`zoomTitle`, Hinweis lange drücken).
- `README.md`: PNG-Export, Offline/App-Version.

## Entscheidungen & verworfene Ansätze
- Download-Ordner als Standard auf allen Geräten (Nutzerwunsch); Teilen optional.
- Verworfen: Handy nur „Teilen / In Fotos sichern“ (PR #13) – Android-Teilen-Menü ohne sinnvolles Speichern.
- Blob-URL 60 s statt 1,5 s gültig (Android-Download-Manager liest verzögert).
- SW network-first für Seite: vorher cache-first → Updates erst beim übernächsten Öffnen; vermutete Ursache, dass Nutzer #16 („Ansehen“, Touch-Listener) nicht sah.
- Nicht umgesetzt: Download über SW mit Content-Disposition; „Beides speichern“ in einem Klick (löst Mehrfach-Download-Sperre aus); automatisches Neuladen bei SW-Wechsel (Risiko für laufende Erfassung).
- Merges per Merge-Commit; je Thema eigener PR; Commits/Pushes nur auf ausdrückliche Anweisung.

## Offene Punkte & bekannte Bugs
- Nutzerbericht (vor #18): 2. PNG-Download in Android Chrome verweigert bis Neuladen; lange drücken bot nur „Teilen (WhatsApp)“; kein Bild zum Lange-Drücken sichtbar – vermutlich alte gecachte Version, unbestätigt.
- Touch-Listener-Fix nur theoretisch begründet; Playwright wendet Chrome-Download-Limiter nicht an.
- Ob Chrome Android beim Lange-Drücken auf Blob-/Data-URL-Bild (Zoom) „Bild herunterladen“ anbietet: unbekannt (evtl. nicht in installierter PWA).
- Abgelehnter Mehrfach-Download-Prompt sperrt Tab bis Neuladen (Chrome); dauerhaft: Website-Einstellungen → „Automatische Downloads“ → Zulassen.
- Handys mit altem SW brauchen #18 einmal auf altem Weg (App öffnen, ganz schließen, erneut öffnen).
- GitHub-Pages-Status und Live-Seite aus Sitzung nicht prüfbar (Proxy blockiert Pages-API und github.io).
- Alte Einträge mit Kaliber im Waffennamen getrennt in Analyse/Filter; Escape schließt Schießstand-Formular nicht; Uhrzeitfelder folgen Systemsprache.
- Keine automatisierten UI-/E2E-Tests im Repo.

## Nächster Schritt
- Nutzer-Rückmeldung abwarten: App-Version `3282c61d7163` im PNG-Dialog sichtbar? Grafik → Bericht „Speichern“ nacheinander ok? Falls nicht: exakter Meldungstext und Optionen beim Lange-Drücken in „Ansehen“ → danach gezielt nachbessern (z. B. Hinweis auf „Automatische Downloads“ zulassen im Dialog).

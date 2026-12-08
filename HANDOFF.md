# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-493880ff-tdm5lm` (PR #15, #16 in `main` gemergt, `main` = `615c868`) | **Status:** `stabil`

## Aktueller Stand
- Single-File-App `Schiesstagebuch.html`, erzeugt aus `src/` via `npm run build`; Lint, 143 Tests, `npm run check` grün; CI grün.
- Navigation nur über Logo → Home; Home: Erfassen/Tagebuch groß, Stammdaten/Analyse/Daten kompakt.
- Home → Erfassen: leere Aktivität; bei ungespeicherter Aktivität Dialog „Fortsetzen“ / „Verwerfen & neu“. „+ Neu“ übernimmt Einstellungen.
- Erfassen: Icon-Aktionen oben (Speichern, PNG, Neu, Als Kopie, Löschen); Strg+S.
- PNG-Export (Grafik + Bewerbsbericht): „Speichern“ auf allen Geräten Hauptaktion → Download-Ordner; „Teilen“ nur zusätzlich, wenn `navigator.canShare({ files })`.
- PNG-Dialog: je Abschnitt Knopf „Ansehen“ → Großansicht (Zoom-Modal) mit Hinweis „Bild lange drücken → Bild herunterladen“; Zoom-Knöpfe Speichern/Teilen folgen dem angezeigten Bild (`zoomModal.dataset.kind` = `graphic`/`report`).
- Passive `touchstart`/`pointerdown`-Listener auf `document`, damit Android Chrome nach dem Antippen wieder einen Download zulässt (Fix für „2. Download blockiert bis Neuladen“).
- Mehrere Kaliber je Waffe (`calibers[]`, `weaponCaliber`), Tagebuch mit Ansicht-Modus, Schießstände mit Öffnungszeiten je Wochentag – unverändert.
- Per Playwright verifiziert (Pixel 7, `page.tap`): Grafik → Bericht → Grafik nacheinander heruntergeladen; „Ansehen“ zeigt Bericht (Blob-URL, 1920 px breit) bzw. Grafik, Zoom-„Speichern“ lädt jeweils passende Datei; Listener per CDP als passiv registriert bestätigt; keine Konsolenfehler.

## Relevante Dateien
- `src/js/ui/export.js`: `triggerBlobDownload` (Blob-URL 60 s gültig), `canvasToBlob` (Rückfall `toDataURL`), `enableRepeatDownloads` (neu, PR #16), `canShareFiles`, `prepareExports`/`getPrepared` (synchron im Klick), `saveItem`/`shareItem`, `withGraphic`/`withReport`, `downloadZoom`/`shareZoom`, `setZoomImage(kind, src, title)` (revoked alte Blob-URL), `openReportView`, `applyShareMode`.
- `src/js/ui/dialogs.js`: `openZoomModal` nutzt `setZoomImage('graphic', …)`.
- `src/js/ui/events.js`: ruft `enableRepeatDownloads()`; bindet `btnPngView`, `btnReportView`, Zoom-Knöpfe an `downloadZoom`/`shareZoom`.
- `src/index.html`: `zoomTitle`, Zoom-Bild `max-h-[75vh]` scrollbar, Hinweis lange drücken, Knöpfe `btnPngView`/`btnReportView`.
- `src/js/core/format.js`: `buildExportFilename`, `buildReportFilename` (ASCII-Dateinamen).
- `README.md`: Abschnitt „PNG erstellen“ (Speichern, Teilen, Ansehen).

## Entscheidungen & verworfene Ansätze
- Download-Ordner als Standard auf allen Geräten (Nutzerwunsch); Teilen nur optional.
- Ursache 2. Download blockiert: Chrome-Download-Limiter setzt sich nur bei Nutzer-Interaktion zurück; am Handy zählt nur `touchstart`, das ohne Touch-Listener nicht an die Seite geht → leerer passiver Listener statt Workaround.
- Verworfen: Handy nur „Teilen / In Fotos sichern“ (PR #13) – in Android Chrome unzuverlässig.
- Blob-URL nicht nach 1,5 s widerrufen (Android-Download-Manager liest verzögert).
- Nicht umgesetzt: Download über Service Worker (Content-Disposition); „Beides speichern“ in einem Klick (würde Mehrfach-Download-Sperre auslösen).
- Merges per Merge-Commit; je Thema eigener PR; Commits/Pushes nur auf ausdrückliche Anweisung.

## Offene Punkte & bekannte Bugs
- Fix für 2. Download nur theoretisch begründet: Playwright wendet den Chrome-Download-Limiter nicht an → auf echtem Android-Chrome unverifiziert.
- Tab, in dem ein Download bereits abgelehnt wurde, bleibt bis Neuladen gesperrt (Chrome-Verhalten); dauerhaft: Website-Einstellungen → „Automatische Downloads“ → Zulassen.
- In-App-Browser (WhatsApp/Instagram-WebView) können Blob-Downloads blockieren; Ausweichweg nur „Ansehen“ + lange drücken (dort ebenfalls unverifiziert).
- iPhone-Download (Dateien-App › Downloads) unverifiziert.
- Alte Einträge mit Kaliber im Waffennamen erscheinen in Analyse/Filter getrennt von neuen.
- Escape schließt Schießstand-Formular nicht; Uhrzeitfelder folgen Systemsprache (AM/PM).
- Keine automatisierten UI-/E2E-Tests im Repo (Playwright nur manuell in Sitzung).

## Nächster Schritt
- Auf GitHub Pages in Android Chrome (Seite neu laden): Bewerb → PNG erstellen → Grafik „Speichern“, danach Bericht „Speichern“ → beide in Dateien › Downloads? Falls Bericht weiter blockiert: Ursache neu analysieren (z. B. Chrome-Version, Website-Einstellung „Automatische Downloads“), „Ansehen“ + lange drücken prüfen.

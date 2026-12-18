# HANDOFF
- **Datum:** 2026-12-18 | **Branch/Tag:** `claude/nifty-cerf-3xzl4x` (PR „Ballistik Phase 2 · Wetter per Knopf“, Basis main nach #164) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Ballistik Phase 2, PR 2 – Wetter per Knopf** (Entscheidungen 3A/4A).
  - Rechner › Wetter (`#balWeather`): Knopf `#btnBalFetchWeather` „Wetter holen“ → Dialog `#balWxModal` (in `views/dialogs.html`): beim ersten Mal Hinweis (Standort auf ~1 km gerundet an Open-Meteo, nichts gespeichert außer Werten; Bestätigung in `ballisticsCalc.weatherConsent`), dann `navigator.geolocation` (nur beim Tippen, 10 s, Cache 10 min) → `api.open-meteo.com/v1/forecast` (current: temperature_2m, relative_humidity_2m, surface_pressure, wind_speed_10m/direction/gusts; m/s; Ortszeit).
  - Ergebnis: Temperatur, Luftdruck am Ort, Feuchte, Wind 10 m (Himmelsrichtung, Böen) + Hinweis „am Stand meist schwächer, Richtung an der Uhr“. „Übernehmen“ setzt °C (0,1), hPa (1), % (1); Windstärke nur per Haken (auf 0,5 gerundet). Fehler (keine Freigabe, kein Standort, kein Netz, 10 s, HTTP, unbrauchbare Antwort) → Text, Felder bleiben, „Nochmal“.
  - Neues Feld **Luftfeuchte** `#balHumidity` (geht in Luftdichte/Rechnung ein; leer = 0 % wie bisher). Quelle unter dem Knopf: „Wetter von HH:MM Uhr (Open-Meteo, ~1 km)“ / „Fleck-Wetter …“ / „Eigene Eingabe.“; manuelle Änderung löscht den Online-Zeitpunkt; „Fleck-Wetter“ setzt alles zurück.
  - `ballisticsCalc` (nur Gerät, schon in `LOCAL_ONLY_META_KEYS`): neu `humidity`, `weatherAt` (`JJJJ-MM-TTTHH:MM`), `weatherConsent`; **nie Koordinaten**.
  - Zurück-Taste (`backButton.js` OVERLAYS) und Escape schließen den Dialog.
  - Verifiziert lokal: Lint, 687 Unit-Tests, E2E 192/192 (Desktop + Pixel 7; Standort und Wetterantwort simuliert). **Nicht live gegen Open-Meteo geprüft** (Host in der Claude-Cloud gesperrt); Antwortformat laut Open-Meteo-Doku.
- **#164:** Absehen-Grafik (`core/ballistics/reticleDraw.js`: VPA-2, VCO-1, Hilfsraster, X = Stelle aufs Ziel; Vollbild mit Zoom; Optik-Vorschau).
- **#163:** Rechner + Schusstafel (Ansicht `ballistics`, Turm/Absehen/Kombiniert, SFP, Fallpunkt, Zero-Stop, Tafel-Raster, Meta `ballisticsCalc` nur auf dem Gerät).
- **#162:** Kombinationen (`customCombos`, Sync-Art `combo`) + Rechenkern `core/ballistics/` (G1/G7, RK4, gegen py-ballisticcalc 2.1.0 geprüft). **#161:** Funktion „Ballistik“, Optiken mit Katalog, Laufdaten, Munition-Ballistik; Schema 6. **#160:** Phase 0.

## Relevante Dateien
- `src/js/core/ballistics/weather.js` (neu): `roundCoord`, `weatherUrl`, `parseWeather`, `compassText`, `weatherClock`, `fetchWeather` (fetch austauschbar, AbortController 10 s), `WEATHER_ERRORS`.
- `src/js/core/ballistics/hold.js`: `sanitizeCalcState` + `humidity`, `weatherAt`, `weatherConsent`.
- `src/js/ui/ballistics.js`: `weatherOf` (inkl. Feuchte), `weatherLine`, Dialog (`openWeatherDialog`, `closeWeatherDialog`, `startWeatherFetch`, `showWeather`, `weatherDialogOk`); `src/views/ballistics.html` (Knopf, Feuchte, Quelle), `src/views/dialogs.html` (`#balWxModal`).
- `src/js/core/ballistics/reticleDraw.js` (#164): Absehen-SVG; `ui/backButton.js`, `ui/events.js`: Dialoge schließen.
- Tests: `tests/ballisticsWeather.test.js` (neu), `tests/ballisticsHold.test.js` (Zustand), `e2e/ballistics.spec.js` (Wetter-Ablauf mit `page.route` + `setGeolocation`).
- Doku: README (Ballistik, „Offline & Abhängigkeiten“: Ausnahme Wetter auf Knopfdruck, Dateibaum), `docs/Firebase-Sync-Konzept.md`, `docs/Speicherkonzept.md` (Inhalt `ballisticsCalc`).

## Entscheidungen & verworfene Ansätze
- **Phase 2 (Nutzer, 1A–6A):** 1 Absehen klein im Rechner + Vollbild (eigene Seite verworfen); 2 Hilfsraster für eigene Absehen; 3 Wetter: Handy-Standort nur beim Tippen, auf ~1 km gerundet an Open-Meteo, nichts gespeichert außer Werten, Hinweis beim ersten Mal (Ortssuche über Stand-Anschrift und Koordinaten am Stand verworfen); 4 Wind vom Wetterdienst nur anzeigen, Stärke optional übernehmen (Richtung bleibt Uhr); 5 Tafel als Bild **und** Druck mit Kopfzeile + Spalte „je 1 m/s“; 6 Sensoren/Coriolis/aerodynamischer Sprung → Phase 4 (bei 200–400 m ≤ 1–2 cm).
- Wetter: `surface_pressure` = Luftdruck am Ort (passt zum Rechner); Wind des Dienstes nur Hinweis (10 m Höhe, Schussrichtung unbekannt); Standort-Rundung in `weatherUrl`, nie gespeichert.
- X-Semantik: Ziel kommt auf das X (wie „höher/rechts halten“ der Zahlen); Kombiniert ohne Höhe im Absehen.
- Frühere gelten: Tafel zeigt Turm-Werte; Eingaben nur gerätebezogen; Luftdruck am Ort; KK = G1 mit Packungs-BC; Vorzeichen `upMrad`/`rightMrad` + = hoch/rechts; Wind 3 Uhr = von rechts.
- **Nutzer-Waffen:** Ruger Precision Rifle .22 lr + Paragon (VPA-2, kein Zero-Stop, kal. 10×); AR15 + Constantine (VCO-1); Steiner Ranger 6 (4A-I) auf geplantem Jagdgewehr.
- Bisherige gelten: Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.

## Offene Punkte & bekannte Bugs
- VPA-2-Feinmaße (Strichlängen, Punkt-Ø) geschätzt; VCO-1 Wind-Punkte und Entfernungsmesser nicht gezeichnet (Maße fehlen, ggf. vom Nutzer nachmessen).
- Herstellertafeln der Nutzer-Munition fehlen; Miller für Rundkopf-Blei nur grob.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- Vorlage-Namen „Schnellfeuer …“ (Datei) ≠ eingebaut „Duell …“; „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Mehrbenutzer: Regeln an eine `uid` gebunden; Kontowechsel im selben Browser lädt lokale Daten ins neue Konto.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft; ältere Versionen verwerfen `mantisShots`/`laser`/`laserShots` beim Neuspeichern.
- **Git-Historie enthält alte echte Werte** – Nutzerentscheid offen.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Phase 2, PR 3 „Schusstafel als Bild und Druck“ (freigegeben, 5A): Karte mit Kopfzeile (Kombination, Fleck, Wetter inkl. Feuchte, Wind, Datum) und Spalten m · ▲ Klicks · mrad · Wind-Klicks · „je 1 m/s“ (Wind voll von der Seite) · m/s · J; PNG über den vorhandenen Teilen-Weg (`ui/export.js`/`ui/storage.js`), Druckseite (vgl. `printRecord` in `ui/record.js`). Danach Phase 3 (Truing).

# HANDOFF
- **Datum:** 2026-12-18 | **Branch/Tag:** `claude/nifty-cerf-3xzl4x` (PR „Ballistik Phase 2 · Absehen-Grafik“, Basis main nach #163) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Ballistik Phase 2, PR 1 – Absehen-Grafik** (Konzept Phase 2, Entscheidungen 1A–6A vom Nutzer freigegeben; Entwurf: https://claude.ai/artifact/GJkMz7UL8P2myiEojzoUsm).
  - Rechner, Modus Absehen/Kombiniert: `#balRetBox` unter dem Ergebnis mit SVG des Absehens und **X** = Stelle des Absehens, die aufs Ziel kommt (Fall → unter der Mitte, Korrektur rechts/Wind von rechts → X links). Kombiniert: X nur seitlich („Höhe am Turm gedreht“). SFP: Werte für die eingestellte Vergrößerung (aus `holdOutput`).
  - Gezeichnet: VPA-2 (Skala 5/10, Wind-Punktreihen, Balken ab 6 bzw. 11, Leuchtpunkt), VCO-1 (Hufeisen Ø 3,5 unten offen, Punkt 0,3, Fallpunkte 4–8 beschriftet; Wind-Punkte/Entfernungsmesser fehlen mangels Maßen). Eigenes Absehen → Hilfsraster in mrad bzw. MOA, beschriftet „Hilfsraster – nicht dein Absehen“. 4A-I (ohne Haltemarken) und Modus Turm → keine Grafik.
  - Jenseits der Teilung (VPA-2 > 10 unten/±5 seitlich, VCO-1 unter letztem Fallpunkt; Toleranz 0,25) Hinweis „außerhalb der Teilung – Turm benutzen“.
  - **Vollbild** `#balRetModal` (in `views/dialogs.html`): + / − (Ausschnitt auf Mitte zwischen Absehen-Mitte und X, sonst auf X), Pinch-Zoom, Ziehen, Doppeltipp = ganz, Mausrad, Vergrößerungsregler (gleicher Zustand wie im Rechner); Zurück-Taste (`backButton.js` OVERLAYS) und Escape schließen.
  - Stammdaten Optik: `#opticFormReticlePreview` zeigt VPA-2/VCO-1 ohne X.
  - Keine Datenstruktur-Änderung (kein Meta-Schlüssel, Schema 6, Backup/Sync unverändert).
  - Verifiziert lokal: Lint, 679 Unit-Tests, E2E 190/190 (Desktop + Pixel 7); Screenshots vorher/nachher (Pixel 7, erfundene Daten). `e2e-firebase` nur in der CI.
- **#163:** Rechner + Schusstafel (Ansicht `ballistics`, Turm/Absehen/Kombiniert, SFP, Fallpunkt, Zero-Stop, Tafel-Raster, Meta `ballisticsCalc` nur auf dem Gerät).
- **#162:** Kombinationen (`customCombos`, Sync-Art `combo`) + Rechenkern `core/ballistics/` (G1/G7, RK4, gegen py-ballisticcalc 2.1.0 geprüft). **#161:** Funktion „Ballistik“, Optiken mit Katalog, Laufdaten, Munition-Ballistik; Schema 6. **#160:** Phase 0.

## Relevante Dateien
- `src/js/core/ballistics/reticleDraw.js` (neu): `drawableReticle`, `reticleMark`, `reticleExtent`, `markOutside`, `autoHalf`, `markCaption`, `reticleSvg` (Absehen-Einheiten, y nach unten, `vector-effect` für gleich dicke Linien, `data-mark`/`data-x`/`data-y`/`data-half` für Tests).
- `src/js/core/reticles.js`: Zeichen-Maße (VPA-2 `postsBottomFrom`, `postWidth`; VCO-1 `horseshoe`, `centerDot`).
- `src/js/ui/ballistics.js`: `renderReticle`, `hideReticle`, Vollbild (`openReticleModal`/`closeReticleModal`, `stepReticleZoom`, Gesten); `src/views/ballistics.html` (`#balRetBox`), `src/views/dialogs.html` (`#balRetModal`), `src/styles.css` (SVG füllt Rahmen).
- `src/js/ui/master/optics.js` + `views/master.html`: Absehen-Vorschau. `ui/backButton.js`, `ui/events.js`: Schließen per Zurück/Escape.
- Tests: `tests/ballisticsReticle.test.js` (neu, Seite/Höhe des X, SFP, MOA, Teilung, SVG), `e2e/ballistics.spec.js` (Absehen-Grafik, Vollbild, Optik-Vorschau). Doku: README (Ballistik, Dateibaum).

## Entscheidungen & verworfene Ansätze
- **Phase 2 (Nutzer, 1A–6A):** 1 Absehen klein im Rechner + Vollbild (eigene Seite verworfen); 2 Hilfsraster für eigene Absehen; 3 Wetter: Handy-Standort nur beim Tippen, auf ~1 km gerundet an Open-Meteo, nichts gespeichert außer Werten, Hinweis beim ersten Mal (Ortssuche über Stand-Anschrift und Koordinaten am Stand verworfen); 4 Wind vom Wetterdienst nur anzeigen, Stärke optional übernehmen (Richtung bleibt Uhr); 5 Tafel als Bild **und** Druck mit Kopfzeile + Spalte „je 1 m/s“; 6 Sensoren/Coriolis/aerodynamischer Sprung → Phase 4 (bei 200–400 m ≤ 1–2 cm).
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
- Phase 2, PR 2 „Wetter per Knopf“ (freigegeben, 3A/4A): Knopf im Wetter-Bereich des Rechners, `navigator.geolocation` nur beim Tippen, Koordinaten auf 2 Nachkommastellen, `api.open-meteo.com` (temperature_2m, surface_pressure, relative_humidity_2m, wind_speed_10m/direction/gusts, m/s), Zeitlimit 10 s, Hinweis beim ersten Mal; neues Feld Luftfeuchte in `ballisticsCalc` (`sanitizeCalcState`, an `computeShots` weitergeben); Doku „Offline & Abhängigkeiten“. Danach PR 3 „Tafel als Bild/Druck“.

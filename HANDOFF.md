# HANDOFF
- **Datum:** 2026-12-17 | **Branch/Tag:** `claude/nifty-cerf-3xzl4x` (PR „Ballistik Phase 1 · Rechner + Schusstafel“, Basis main nach #162) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Ballistik Phase 1, PR 3 – Rechner + Schusstafel** (Konzept-Entscheidungen 1A–5A vom Nutzer freigegeben).
  - **Startseite:** Zeile `#homeTileBallistics` unter Erfassen/Tagebuch, nur mit `ballisticsEnabled`; ohne Kombination → Stammdaten → Kombinationen.
  - **Ansicht `ballistics`** (`switchView('ballistics')`, Titel „Ballistik“): Kombination, Entfernung (Zahl ± Rasterschritt, Schnellwahl-Chips aus dem Tafel-Raster), Wind m/s + Uhr-Auswahl (SVG, `data-clock`), Wetter (°C, hPa am Ort; Start = Fleck-Wetter, Knopf „Fleck-Wetter“), Schusswinkel.
  - **Ausgabe** Turm / Absehen / Kombiniert (Höhe Turm, Wind Absehen); Start nach Optik: Kappen + Katalog-Haltemarken → Absehen, sonst Turm; 4A-I (ohne Haltemarken) nur Turm. SFP: Vergrößerungsregler (Start Kalibrier-Vergrößerung), Ablesung = wahrer Winkel × Vergrößerung / Kalibrier-Vergrößerung. VCO-1: nächster Fallpunkt + Rest. Zero-Stop: Klicks bis Anschlag + Rest halten (Tafel „▲74+“).
  - Warnungen: unter dem Fleck mit Zero-Stop, > ½ Verstellweg Höhe/Seite, fehlender Klickwert, SFP ohne Kalibrier-Vergrößerung, Mach 0,9–1,2; Hinweise Drallstabilität/Schallgrenze/Kombination.
  - **Schusstafel:** Raster Fleck ≤ 75 m → 25–200/25, sonst 100–600/50; von/bis/Schritt je Kombination, max. 60 Zeilen; Spalten m, Höhe, Klicks, Seite, Klicks, m/s, J (Turm-Ausgabe, eingegebener Wind); Zeile antippen → Entfernung.
  - **Gemerkt nur auf dem Gerät:** Meta `ballisticsCalc` `{ comboId, distanceM, windSpeed, windClock, tempC, pressureHpa, lookAngleDeg, modes{}, mags{}, grids{} }` (tempC/pressureHpa null = Fleck-Wetter), nicht abgeglichen, nicht im Backup.
  - Verifiziert lokal: Lint, 666 Unit-Tests, E2E 188/188 (Desktop + Pixel 7); Screenshots vorher/nachher (Pixel 7, erfundene Daten). `e2e-firebase` nur in der CI.
- **#162:** Kombinationen (Meta `customCombos`, Sync-Art `combo`) + Rechenkern `core/ballistics/` (G1/G7, RK4 0,5 ms, Luftdichte, Wind, Winkel, Fleck, Miller/Litz); Flugbahn gegen py-ballisticcalc 2.1.0 geprüft (max. 0,004 mrad / 0,1 m/s / 1 mm).
- **#161:** Funktion „Ballistik“, Optiken mit Katalog (Paragon/VPA-2, Constantine/VCO-1, Ranger 6/4A-I), Laufdaten je Kaliber, Ballistik-Block der Munition; Schema 6. **#160:** Phase 0 (Visierkorrektur/Streuung als Winkel).

## Relevante Dateien
- `src/js/core/ballistics/hold.js` (neu): `opticReticle`, `availableModes`, `defaultMode`, `magRange`, `reticleFactor`, `nearestBdc`, `holdOutput` (inkl. `elevation.stop`), `defaultGrid`/`sanitizeGrid`/`gridRanges`, `sanitizeCalcState`, `windText`.
- `src/js/core/ballistics/shots.js`: neu `resultNotes` (gemeinsam für Kontrolltabelle und Rechner).
- `src/js/ui/ballistics.js` (neu): `loadBallisticsCalc`, `renderBallisticsView`, `bindBallisticsEvents`, `ballisticsHomeInfo`; `src/views/ballistics.html` (neu, `#viewBallistics`).
- Verdrahtung: `ui/editor.js` (VIEWS/Titel), `ui/events.js` (Kachel, Sprung zu Kombinationen/Funktionen), `ui/home.js`, `views/home.html`, `ui/master.js` (`gotoMaster('combos'|'optics')`), `main.js`, `index.html`.
- Tests: `tests/ballisticsHold.test.js` (neu), `tests/dataConsistency.test.js` (`ballisticsCalc` in `LOCAL_ONLY_META_KEYS`), `e2e/ballistics.spec.js` (Rechner-Ablauf, Helfer `createKkCombo`).
- Doku: README (Startseite, Ballistik, Dateibaum), `docs/Firebase-Sync-Konzept.md` („Nicht abgeglichen“), `docs/Speicherkonzept.md` („Nicht im Backup“).

## Entscheidungen & verworfene Ansätze
- **PR 3 (Nutzer, 1A–5A):** Entfernung Zahlenfeld ± + Schnellwahl (Schieberegler verworfen); Tafel-Raster automatisch nach Fleck, änderbar; Wind-Spalte für eingegebenen Wind (Windkarte je 1 m/s verworfen); Eingaben nur gerätebezogen (Cloud-Abgleich verworfen); SFP-Vergrößerung wählbar mit Umrechnung.
- Zero-Stop-Überschreitung steht im Ausgabekasten (Anschlag + Rest), keine doppelte Warnung. Tafel zeigt immer Turm-Werte.
- Eigenes Absehen (ohne Katalog): Haltemarken unbekannt → alle Modi erlaubt, Start Turm.
- Luftdruck = am Ort (keine QNH-Umrechnung); Feuchte im Rechner nicht abgefragt (0 %).
- Frühere: KK = G1 mit Packungs-BC; Packungs-V0 bei 15 °C, gemessene bei Fleck-Temperatur; Vorzeichen `upMrad`/`rightMrad` + = hoch/rechts; Wind 3 Uhr = von rechts; Schema bleibt 6.
- **Nutzer-Waffen:** Ruger Precision Rifle .22 lr + Paragon (kein Zero-Stop, kal. 10×); AR15 + Constantine; Steiner Ranger 6 auf geplantem Jagdgewehr.
- Bisherige gelten: Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.

## Offene Punkte & bekannte Bugs
- Herstellertafeln der Nutzer-Munition fehlen (Munition unbekannt); Miller für Rundkopf-Blei nur grob.
- Phase 2 (laut Gesamtkonzept): Wetter online (Open-Meteo), Absehen als Grafik mit Haltepunkt (VPA-2-Feinmaße grob, VCO-1-Wind-Punkte ohne Maße), Tafel drucken/teilen. Phase 3: Abgleich mit eigenen Treffern (Truing). Phase 4: Long Range.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- Vorlage-Namen „Schnellfeuer …“ (Datei) ≠ eingebaut „Duell …“; „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Mehrbenutzer: Regeln an eine `uid` gebunden; Kontowechsel im selben Browser lädt lokale Daten ins neue Konto.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft; ältere Versionen verwerfen `mantisShots`/`laser`/`laserShots` beim Neuspeichern.
- **Git-Historie enthält alte echte Werte** – Nutzerentscheid offen.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer bat um „Konzept für 4“: klären, ob Phase 2 (nächster Schritt am Stand) oder Phase 4 (Long Range) gemeint ist; dann Konzept-Karte (klickbar) erstellen, bauen erst nach „ok“.

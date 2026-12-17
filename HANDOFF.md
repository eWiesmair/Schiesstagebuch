# HANDOFF
- **Datum:** 2026-12-17 | **Branch/Tag:** `claude/nifty-cerf-3xzl4x` (PR #160 „Ballistik Phase 0“, Basis main nach #159) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Ballistik Phase 0 – Visierkorrektur und Streuung als Winkel im Trefferbild.** Nur Anzeige, keine Datenänderung.
  - `core/shotPlot.js`: `parseDistance` (Freitext „50m“, „50 m“, „25“, „100 yd“ → `{ meters, label }`, sonst `null`; 1–3000 m), `getGroupAngles(state, group)`, `describeGroupAngles`, `isSightCorrectionWeapon` (Waffenart `ar`/`precision` oder keine Waffe), `MOA_PER_MRAD` (1 MOA = 1/60°), `MIN_CORRECTION_SHOTS = 3`. mrad = mm ÷ m.
  - Anzeige: Editor-Trefferbild `#plotAngles` (aktuelle Runde, zwei Zeilen), Eintrag `#entryPlotAngles` (alle Treffer), PNG (`core/canvas/plot.js`): Streuung mit mrad/MOA, 4. Kachel „Visier bei 50 m“ → Abstand 120 statt 150 px, Legende 5-spaltig.
  - Pfeile = wohin der Treffpunkt verlegt wird (↑/↓, →/←); auf 0,01 mrad gerundet 0 → kein Pfeil.
  - Verifiziert lokal: Lint, 602 Unit-Tests, E2E 178/178; Screenshots vorher/nachher (Pixel 7), PNG mit 1 und 10 Runden.
- **#159/#158:** neue App startet ohne Standard-Wertungsmodi/Scheiben; Vorlage `public/vorlagen/stammdaten.json` (8 Scheiben + 3 Wertungsmodi), Hinweis auf der Startseite.
- **#157:** MantisX-Einzelschüsse. **#156:** 27 Laser-Academy-Scheiben. **#152/#151:** Laser Academy.

## Relevante Dateien
- `src/js/core/shotPlot.js`: Winkel-Funktionen (neu, am Dateiende).
- `src/js/ui/shotPlot.js`, `src/js/ui/entryView.js`, `src/views/dialogs.html`, `src/views/entry.html`: Winkel-Zeilen.
- `src/js/core/canvas/plot.js`: PNG-Kacheln/Legende.
- Tests: `tests/shotPlot.test.js` („Winkel: Visierkorrektur und Streuung“, PNG-Kacheln), `e2e/shotPlot.spec.js` (Editor + Eintrag, ohne Distanz).
- Ballistik-Konzept (klickbarer Entwurf, privat): https://claude.ai/artifact/4CXgWNa2pstGf7W785HACF

## Entscheidungen & verworfene Ansätze
- **Ballistik-Konzept (Nutzer):** Stand + Long Range, Physik vollständig, Oberfläche zuerst für den Stand; Funktion „Ballistik“ unter Einstellungen → Funktionen (Standard aus); Wetter offline + optional Open-Meteo per Knopf; kleine Geschoss-Vorlage (Herstellerangaben, online wie Stammdaten-Vorlage); keine lizenzierten Bibliotheken.
- **Datenmodell Ballistik (Nutzer):** Laufdaten (Lauflänge, Drall) an der Waffe je Kaliber (neben `calibers`, damit alte Versionen lesen); Geschossdaten (BC/Modell, Länge, Ø, Testlauf, Temperatur-Koeffizient) an der Munition; neue Stammdaten **Optik** (Einheit, Klickwert, Verstellweg, Turm-Faktor, Bildebene, Kalibrier-Vergrößerung, Vergrößerungsbereich, Absehen aus Katalog); neuer Datensatz **Kombination** (Waffe+Kaliber+Optik+Munition: Visierhöhe, Fleck, Bedingungen, gemessene V0, Kalibrierung). Zwei Lauflängen im selben Kaliber = zwei Waffen. Neue Felder mit höherer Schema-Version (Cloud-Abgleich überschreibt höhere Version nicht).
- **Nutzer-Waffen:** Ruger Precision Rifle .22 lr mit Vector Optics Paragon 3-15x50 SFP, Absehen SCOM-25 (0,1 mrad/Klick, kalibriert bei 10×); AR15 mit anderer Optik; geplantes Jagdgewehr mit eigener Optik.
- **Aus Nutzer-Tool (SCOM-25-Absehenrechner) übernehmen:** Haltepunkt (X) im Absehen, Modi Turm/Absehen/kombiniert, SFP-Umrechnung (Strich × Kalibrier-Vergr. ÷ Vergr.), Warnung außerhalb der Skala, Korrektur als Winkeldifferenz. Nicht übernehmen: erfundene Baum-Ebenen 2/4/6/8 (echtes SCOM-25 nur 1,3,5,7,9), Herstellerlogo, dessen Rechenkern/Technik.
- Phase 0: Klicks erst mit Optik (1A); Visierzeile nur Langwaffe/ohne Waffe (2B); ab 3 Treffern (3B).
- Bisherige gelten: Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten; E2E-Standard leere App, Standards per Seed.

## Offene Punkte & bekannte Bugs
- Distanz-Freitext mit Zusatz („25m Halle“) → keine Winkel (bewusst streng).
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- Vorlage-Namen „Schnellfeuer …“ (Datei) ≠ eingebaut „Duell …“; „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Mehrbenutzer: Regeln an eine `uid` gebunden; Kontowechsel im selben Browser lädt lokale Daten ins neue Konto.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft; Einzelschüsse nicht im PNG/Nachweis; ältere Versionen verwerfen `mantisShots`/`laser`/`laserShots` beim Neuspeichern.
- Laser: 24 Scheiben nur aus Bildern vermessen; Score ≥ 2 als Ring; „daneben“ bei mehreren Scheiben nicht gezeichnet.
- **Git-Historie enthält alte echte Werte** – Nutzerentscheid offen.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Ballistik **Phase 1**, PR 1: Stammdaten erweitern (Waffe je Kaliber: Lauflänge/Drall; Munition: BC/Geschoss; Optik neu inkl. Sync-Art, Backup, Papierkorb, `dataConsistency`, Doku) → vorher Konzept-Karte zeigen. Offen beim Nutzer: Art der AR15-Optik (Leuchtpunkt oder Zielfernrohr).
- Danach PR 2 Kombination + Rechenkern `core/ballistics/` (G1/G7 + KK-Modell, GEE, Energie), PR 3 Rechner/Schusstafel.

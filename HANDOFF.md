# HANDOFF
- **Datum:** 2026-12-18 | **Branch/Tag:** `claude/nifty-cerf-3xzl4x` (PR „Ballistik Phase 3 · Abgleich“, Basis main nach #167) | **Status:** `in Arbeit` (Phase 3: PR 2 von 3)

## Aktueller Stand
- **Ballistik Phase 3 (Truing)** vom Nutzer freigegeben (1A–6A, Konzept-Karte https://claude.ai/artifact/Q9t14ddVGZ6PLQcewX1KHf). Geplant: PR 1 Messpunkte · PR 2 Abgleich · PR 3 Messpunkt aus dem Trefferbild.
- **Neu: PR 2 – Abgleich** (`core/ballistics/truing.js`, keine neuen Daten – nutzt `truing`/`dope.use` aus Schema 7).
  - `fitTruing(baseSetup, points, kind, currentSetup)`: ein Wert (kind `v0` = wirksame V0 im Bezug von `v0Ref`; `bc` = Faktor, wenn V0 gemessen); 16er-Raster (V0 ±40 %, BC-Faktor 0,3–3 log.), dann goldener Schnitt; Vorhersage je Punkt über `computeShots` mit Punkt-Wetter/-Winkel (Fleck jedes Mal neu → bleibt 0). Rest je Punkt `before` (gespeicherter Abgleich) / `after`; `warn` bei > 10 % V0 / > 20 % BC oder Suchrand. ~150 ms für 2 Punkte.
  - `buildSetup` liefert `setup` (mit Abgleich), `baseSetup` (ohne), `truing` (angewandt oder null); Abgleich anderer Art → ignoriert + Hinweis „bitte neu abgleichen“; mit Abgleich entfallen KK- und „V0 messen“-Hinweis. Helfer `truingKind`/`setupWith`/`applyTruing` in `shots.js` (kein Import-Kreis).
  - UI: `#balTrueBox` unter den Messpunkten (Stand-Text, „Abgleichen“/„Abgleich ansehen“), Dialog `#balTrueModal` (Haken = `use`, sofort gespeichert; Ergebnis; Tafel vorher/nachher in Klicks bei Rechner-Wetter ohne Wind; Übernehmen → `truingRecord` mit `prev` = bisheriger ohne eigenes prev; Rückgängig = `prev` bzw. null). Rechner-Hinweis + Bild/Druck-Kopf „abgeglichen am …“. Kontrolltabelle im Kombinations-Formular bleibt bei Ausgangswerten (Hinweiszeile).
  - Verifiziert lokal: Lint, 711 Unit-Tests, E2E 198/198.
- **#167 (PR 1):** Messpunkte `dope` an der Kombination, „Treffer bestätigen“, Schema 6 → 7, Backup-Merge `mergeComboDope`, Firebase-E2E für Messpunkte-Sync.
- **Phase 2 fertig:** #164 Absehen-Grafik, #165 Wetter per Knopf + Luftfeuchte, #166 Schusstafel als Bild/Druck („je 1 m/s“).
- **Phase 1/0:** #163 Rechner + Schusstafel, #162 Kombinationen + Rechenkern (gegen py-ballisticcalc geprüft), #161 Stammdaten Ballistik, #160 Trefferkorrektur.

## Relevante Dateien
- `src/js/core/ballistics/truing.js` (neu): `fitTruing`, `predictUpMrad`, `usablePoints`, `truingRecord`, `sameTruing`, Warn-Grenzen.
- `src/js/core/ballistics/shots.js`: `buildSetup` mit `baseSetup`/`truing`; `truingKind`, `setupWith`, `applyTruing`.
- `src/js/ui/ballistics.js`: Abschnitt „Abgleich“ (`renderTrueBox`, `renderTrueDialog`, `toggleTruePoint`, `applyTrue`, `undoTrue`, export `closeTrueDialog`); Messpunkte (PR 1).
- `src/views/ballistics.html` (`#balTrueBox`), `src/views/dialogs.html` (`#balTrueModal`), `ui/backButton.js`, `ui/events.js` (Escape).
- `src/js/core/combos.js` (PR 1): `dope`/`truing`-Sanitizer, `dopeNeededMrad`, `mergeComboDope`.
- `src/js/core/ballistics/dopeCard.js`: Kopfzeile `trued`.
- Tests: `tests/ballisticsTruing.test.js` (neu), `tests/ballisticsDopeCard.test.js`, `e2e/ballistics.spec.js` (Abgleich), `tests/combosDope.test.js`, `e2e-firebase/cloud.spec.js`.
- Doku: README (Ballistik-Absatz Abgleich, Dateibaum).

## Entscheidungen & verworfene Ansätze
- **Phase 3 (Nutzer, 1A–6A):** 1 Messpunkte aus Rechner **und** Trefferbild; 2 Eingabe gedrehte Klicks + optional cm-Lage der Gruppe; 3 **nur ein Wert** wird angepasst: wirksame V0, bei gemessener V0 stattdessen BC-Faktor; 4 Vorschau (Rest je Punkt, Tafel vorher/nachher) → Übernehmen, Rückgängig (`truing.prev`), Warnung bei V0 > 10 % bzw. BC-Faktor > 20 % Abweichung; 5 Daten an der Kombination (Backup + Cloud), Schema 7; 6 Chrono-Serien und Turm-Faktor → Phase 4.
- Verworfen: V0 und BC gemeinsam fitten – bis 200 m (KK) / 500 m (AR) im Probelauf nicht trennbar (311/0,120 ≈ 318/0,106 bei 100/150 m).
- Messpunkt speichert die **nötige Höhe** (unabhängig von Klickwert-Änderungen) plus Rohwerte (Klicks, cm) zur Anzeige.
- Bisherige gelten: X = Ziel aufs X; Tafel zeigt Turm-Werte; `ballisticsCalc` gerätebezogen; Vorzeichen + = hoch/rechts; Wind 3 Uhr = von rechts; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.
- **Nutzer-Waffen:** Ruger Precision Rifle .22 lr + Paragon (VPA-2, kein Zero-Stop, kal. 10×); AR15 + Constantine (VCO-1); Steiner Ranger 6 (4A-I) auf geplantem Jagdgewehr.

## Offene Punkte & bekannte Bugs
- Backup-Import: bei vorhandener Kombination gewinnt deren `truing`/`use` (wie Stammdaten allgemein); nur fehlende Messpunkte kommen dazu.
- Abgleich nur der Höhe; Seite/Wind und Turm-Faktor nicht (Phase 4).
- Teilen/Drucken der Tafel und „Wetter holen“ noch nicht am echten Handy geprüft.
- VPA-2-Feinmaße geschätzt; VCO-1 Wind-Punkte/Entfernungsmesser nicht gezeichnet; Herstellertafeln der Nutzer-Munition fehlen.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- Vorlage-Namen „Schnellfeuer …“ (Datei) ≠ eingebaut „Duell …“; „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Mehrbenutzer: Regeln an eine `uid` gebunden; Kontowechsel im selben Browser lädt lokale Daten ins neue Konto.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft.
- **Git-Historie enthält alte echte Werte** – Nutzerentscheid offen.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Phase 3 PR 3 „Messpunkt aus dem Trefferbild“: im Eintrag › Trefferbild „Als Messpunkt übernehmen“; Kombination vorausgewählt nach Waffe, gedrehte Klicks eingeben, Lage der Gruppe aus der Phase-0-Korrektur (`offsetCm`), Wetter aus dem Eintrag bzw. Fleck-Wetter, `sessionId` = Eintrag.

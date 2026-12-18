# HANDOFF
- **Datum:** 2026-12-18 | **Branch/Tag:** `claude/epic-ptolemy-he8zgj` (PR „Absehen: Beschriftung folgt dem Zahlen-Schalter“, Basis main nach #172) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Beschriftung folgt dem Zahlen-Schalter** (Nutzer-Meldung: „Marke 3,2“ bei 15×, X aber über „2,67“; Nutzer wählte Variante A):
  - Ursache: X-Lage war richtig (3,2 Striche ÷ 1,5 = 2,1 mrad echt), aber „Marke“ zählte Striche, die Skala zeigte echte mrad; `markCaption` schrieb fälschlich „3,2 mrad unter der Mitte“.
  - `markScale({ sfp, labels, factor, unit })` in `reticleDraw.js`: SFP + Faktor ≠ 1 → `real` (Werte ÷ Faktor) bzw. `strokes` („Striche“); FFP/Faktor 1 unverändert. Echte Zahlen nur bei VPA-2, sonst immer Striche.
  - `holdBox`: „echte mrad“ → „▲ n Kl. + Marke 2,1 mrad“, Unterzeile „Strich 3,2 auf der Strichplatte“; „Aufdruck“ wie bisher. Schild am X und Bildunterschrift („2,1 mrad unter der Mitte (Strich 3,2)“ bzw. „3,2 Striche unter der Mitte“) ebenso. `data-up`/`data-y` bleiben Ablesung.
  - VPA-2-Zahlen werden über dem X gezeichnet (Rand in Glasfarbe, `paint-order`); `drawMark` `tagSide` → Schild am X bei VPA-2 links der Achse.
  - Verifiziert: Lint, 732 Unit-Tests, E2E Ballistik 28/28 (Pixel 7 + Desktop), Screenshots vorher/nachher (Pixel 7, 15×, Kombiniert 0 Klicks).
- **#172 VPA-2-Nachbesserung:** Kombiniert mit `turretClicks` (Rest im Absehen), Schilder in allen Modi (`drawMark`), großes Absehen/Layout `#balShow`, SFP-Schnellwahl/±0,5/SFP-Tabelle, Zahlen echte mrad/Aufdruck, Nacht, Ansichten Haltebereich/Strichplatte/Gesamt/Mitte, `outsideAdvice`, genauere VPA-2-Zeichnung.
- **VCO-1 (#171):** Fallpunkte nach Maßzeichnung (0,7 Querstrich, 4 = 1,63 … 8 = 7,33), komplette Zeichnung, FFP-Ansicht Auto/1×–8× (Sehfeld `fovAtMaxMag` 4,7 m/100 m geschätzt).
- **#170 Startseite Ballistik ⇄ Tagebuch:** mit Funktion „Ballistik“ Kachel `#homeTileBallistics` neben Erfassen, Tagebuch als Zeile `#homeRowLogbook`.
- **Ballistik Phase 3 (Truing) komplett** (#167–#169) (1A–6A, Konzept-Karte https://claude.ai/artifact/Q9t14ddVGZ6PLQcewX1KHf; 6A Chrono-Serien/Turm-Faktor → Phase 4).
- **#169 (PR 3) – Messpunkt aus dem Trefferbild** (keine neuen Daten; nutzt `dope[].sessionId`).
  - `core/ballistics/entryDope.js`: `entryGroup` (Distanz per `parseDistance` → ganze m, Lage `meanY`/10 cm, ab `MIN_CORRECTION_SHOTS` = 3; sonst `reason` distance/shots), `rankCombosForEntry` (Waffe 4 · Kaliber 2 · Munition 1), `entryDopePoint` (Fleck-Wetter der Kombination, Winkel 0), `entryPointOf`, `putEntryPoint` (ersetzt Punkt desselben Eintrags).
  - `ui/entryDope.js`: Block `#entryDope` im Eintrag unter dem Trefferbild (nur Funktion „Ballistik“ + Kombination + `isSightCorrectionWeapon`); Vorbelegung = Turm-Wert des Rechners bei Fleck-Wetter bzw. gespeicherter Punkt; „Messpunkt ersetzen“; bei Fleck-Distanz gesperrt.
  - Ballistik-Liste kennzeichnet „aus dem Tagebuch“.
- **#168 (PR 2):** Abgleich `core/ballistics/truing.js` – ein Wert (wirksame V0 bzw. BC-Faktor bei gemessener V0), Vorschau mit Haken/Rest/Tafel vorher-nachher, Übernehmen/Rückgängig, Rechner/Tafel/Bild/Druck rechnen damit.
- **#167 (PR 1):** Messpunkte `dope` an der Kombination, „Treffer bestätigen“, Schema 6 → 7, Backup-Merge, Firebase-E2E.
- **Phase 2 fertig:** #164 Absehen-Grafik, #165 Wetter per Knopf + Luftfeuchte, #166 Schusstafel als Bild/Druck („je 1 m/s“).
- **Phase 1/0:** #163 Rechner + Schusstafel, #162 Kombinationen + Rechenkern (gegen py-ballisticcalc geprüft), #161 Stammdaten Ballistik, #160 Trefferkorrektur.

## Relevante Dateien
- `src/js/core/ballistics/hold.js` (`combinedElevation`, `sfpMags`, `sfpTable`, `sanitizeCalcState` clicks/retLabels/retNight), `src/js/core/ballistics/reticleDraw.js` (`drawVpa2`, Palette Tag/Nacht, `drawMark`/`tag`, `viewFrame`, `reticleViews`, `outsideAdvice`, `markCaption` turret/outside/scale, `markScale`), `src/js/ui/ballistics.js` (`renderMagBox`, `renderClickBox`, `holdBox`, `frameOf`, `renderReticleOpts`, `retView.frame`), `src/views/ballistics.html` (`#balClickBox`, `#balMagChips`, `#balSfpTable`, `#balRetOpts`, `#balShow`), `src/views/dialogs.html`.
- Tests: `tests/ballisticsHold.test.js`, `tests/ballisticsReticle.test.js` (markScale, Zahlen über X), `e2e/ballistics.spec.js` (VPA-2-Test prüft Beschriftung je Schalter, `outNumber` liest `data-up`).
- `src/js/core/reticles.js` (VCO-1-Maße), `src/js/core/optics.js` (`fovAtMaxMag`).
- `src/views/home.html`, `src/js/ui/home.js` (#170).
- `src/js/core/ballistics/entryDope.js` (neu), `src/js/ui/entryDope.js` (neu), `src/views/entry.html` (`#entryDope`), `src/js/ui/entryView.js` (Aufruf/Bindung).
- `src/js/core/ballistics/truing.js` (#168): `fitTruing`, `predictUpMrad`, `usablePoints`, `truingRecord`, `sameTruing`.
- `src/js/core/ballistics/shots.js`: `buildSetup` → `setup`/`baseSetup`/`truing`; `truingKind`, `setupWith`, `applyTruing`.
- `src/js/ui/ballistics.js`: Messpunkte (`renderDope`, Dialog „Treffer bestätigen“), Abgleich (`renderTrueBox`, `renderTrueDialog`, `applyTrue`, `undoTrue`).
- `src/js/core/combos.js` (#167): `dope`/`truing`-Sanitizer, `dopeNeededMrad`, `mergeComboDope`.
- Tests: `tests/ballisticsEntryDope.test.js` (neu), `tests/ballisticsTruing.test.js`, `tests/combosDope.test.js`, `e2e/ballistics.spec.js` (Messpunkte, Abgleich, Trefferbild), `e2e-firebase/cloud.spec.js`.
- Doku: README (Trefferbild-Absatz, Ballistik-Absatz, Dateibaum), `docs/Firebase-Sync-Konzept.md`, `docs/Speicherkonzept.md`.

## Entscheidungen & verworfene Ansätze
- **Phase 3 (Nutzer, 1A–6A):** 1 Messpunkte aus Rechner **und** Trefferbild; 2 Eingabe gedrehte Klicks + optional cm-Lage der Gruppe; 3 **nur ein Wert** wird angepasst: wirksame V0, bei gemessener V0 stattdessen BC-Faktor; 4 Vorschau (Rest je Punkt, Tafel vorher/nachher) → Übernehmen, Rückgängig (`truing.prev`), Warnung bei V0 > 10 % bzw. BC-Faktor > 20 % Abweichung; 5 Daten an der Kombination (Backup + Cloud), Schema 7; 6 Chrono-Serien und Turm-Faktor → Phase 4.
- Verworfen: V0 und BC gemeinsam fitten – bis 200 m (KK) / 500 m (AR) im Probelauf nicht trennbar (311/0,120 ≈ 318/0,106 bei 100/150 m).
- VCO-1: Fallpunkt-Werte nur aus Herstellerunterlagen; das Herstellerbild 1×/8× (Werbebild) ist **nicht** maßstäblich zueinander – Maße aus der Maßzeichnung bzw. dem Silhouetten-Bild (23 px/mil) nehmen.
- FFP-Ansicht ändert nur den Ansicht-Ausschnitt (keine Umrechnung); Ansichten (auch VPA-2) nur je Sitzung, nicht gespeichert.
- VPA-2-Nachbesserung: weggelassen Bemaßung, „Alle Ebenen 1–9“ (gibt es im echten VPA-2 nicht), Munitions-Presets (4A). Ergebnis-Text: „Marke“ folgt dem Zahlen-Schalter (echte mrad bzw. Striche), X links bei Wind von rechts (wie Vorlage); „wahr“ = Winkel ohne SFP-Faktor. Verworfen: immer beide Werte (zu lang) bzw. nur Unterschrift korrigieren (Mischung bliebe). Neue `ballisticsCalc`-Felder bleiben gerätebezogen (Doku ergänzt, kein Schema-Wechsel).
- Messpunkt speichert die **nötige Höhe** (unabhängig von Klickwert-Änderungen) plus Rohwerte (Klicks, cm) zur Anzeige.
- Startseite: Tagebuch-Kachel und -Zeile sind zwei Elemente (statt eines umgebauten), damit `#homeTileLogbook` in allen E2E-Tests ohne Ballistik gleich bleibt.
- Bisherige gelten: X = Ziel aufs X; Tafel zeigt Turm-Werte; `ballisticsCalc` gerätebezogen; Vorzeichen + = hoch/rechts; Wind 3 Uhr = von rechts; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.
- **Nutzer-Waffen:** Ruger Precision Rifle .22 lr + Paragon (VPA-2, kein Zero-Stop, kal. 10×); AR15 + Constantine (VCO-1); Steiner Ranger 6 (4A-I) auf geplantem Jagdgewehr.

## Offene Punkte & bekannte Bugs
- Backup-Import: bei vorhandener Kombination gewinnt deren `truing`/`use` (wie Stammdaten allgemein); nur fehlende Messpunkte kommen dazu.
- Abgleich nur der Höhe; Seite/Wind und Turm-Faktor nicht (Phase 4).
- Messpunkt aus dem Eintrag nutzt das Fleck-Wetter der Kombination (Eintrag hat kein Wetter); Punkt bleibt, wenn der Eintrag gelöscht wird.
- Messpunkte/Abgleich noch nicht mit echten Nutzerdaten geprüft.
- Teilen/Drucken der Tafel und „Wetter holen“ noch nicht am echten Handy geprüft.
- VPA-2-Maße aus der Nutzer-Vorlage (Mitte offen, Striche), nicht aus einer Herstellerzeichnung geprüft; Glas-Radius 12,4 angenommen. Herstellertafeln der Nutzer-Munition fehlen.
- Neue Rechner-Ansicht noch nicht am echten Handy geprüft; Schilder können sich bei sehr kleinen Ausschnitten überlappen.
- Sehfeld der Constantine geschätzt (≈ 47 mil bei 8×); echter Datenblatt-Wert fehlt. Bedeutung der VCO-1-Wind-Punkte (Wind je Entfernung) nicht dokumentiert → nur gezeichnet, nicht gerechnet.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- Vorlage-Namen „Schnellfeuer …“ (Datei) ≠ eingebaut „Duell …“; „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Mehrbenutzer: Regeln an eine `uid` gebunden; Kontowechsel im selben Browser lädt lokale Daten ins neue Konto.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft.
- **Git-Historie enthält alte echte Werte** – Nutzerentscheid offen.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: neue Beschriftung (echte mrad/Aufdruck) und Rechner (Kombiniert mit Klicks, Schnellwahl, Schilder, Nacht) und VCO-1 am Handy prüfen; Sehfeld der Constantine nachreichen → `fovAtMaxMag`. Phase 3 am Stand ausprobieren. Danach Phase 4 (Long Range: Chrono-Serien, Turm-Faktor, Coriolis/Sensoren) – erst Konzept-Karte zeigen, Bau nach Freigabe.

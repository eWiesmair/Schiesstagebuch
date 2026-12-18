# HANDOFF
- **Datum:** 2026-12-18 | **Branch/Tag:** `claude/nifty-cerf-3xzl4x` (PR „Ballistik Phase 3 · Messpunkte“, Basis main nach #166) | **Status:** `in Arbeit` (Phase 3: PR 1 von 3)

## Aktueller Stand
- **Ballistik Phase 3 (Truing)** vom Nutzer freigegeben (1A–6A, Konzept-Karte https://claude.ai/artifact/Q9t14ddVGZ6PLQcewX1KHf). Geplant: PR 1 Messpunkte · PR 2 Abgleich · PR 3 Messpunkt aus dem Trefferbild.
- **Neu: PR 1 – Messpunkte an der Kombination** (Schema 6 → 7).
  - Kombination: `dope` (max. 60, sortiert nach Datum/Entfernung) je Punkt `{id 'dp_…', date, distanceM, upMrad (nötige Höhe), clicks|null, offsetCm (+ = Gruppe hoch), tempC, pressureHpa, humidity, lookAngleDeg, use, sessionId}`; `truing` `{kind 'v0'|'bc', v0, bcFactor, at, points, prev}` (nur Modell + Sanitizer, Nutzung in PR 2).
  - Nötige Höhe: `dopeNeededMrad` = Klicks × Klickwert − offsetCm × 10 / Entfernung (Gruppe tief → mehr nötig).
  - Ballistik-Ansicht: Bereich `#balDope` „Messpunkte“ (Liste neueste zuerst, ✕ mit Rückfrage) + Dialog `#balDopeModal` „Treffer bestätigen“: Klicks oder Winkel (vorbelegt mit Turm-Wert des Rechners), Gruppe cm tief/hoch, Wetter/Winkel/Feuchte aus dem Rechner; bei Fleck-Entfernung gesperrt. Zurück-Taste/Escape schließen.
  - Stammdaten › Kombination bearbeiten behält `dope`/`truing` (`readComboForm(id, existing)`).
  - Backup-Import: `mergeComboDope` hängt fehlende Messpunkte (per id) an vorhandene Kombinationen; Zähler „n Messpunkte“.
  - Verifiziert lokal: Lint, 704 Unit-Tests, E2E 196/196, Firebase-Emulator-Suite 14 + 13 (inkl. neuem Test Kombination mit Messpunkten → zweites Gerät).
- **Phase 2 fertig:** #164 Absehen-Grafik, #165 Wetter per Knopf + Luftfeuchte, #166 Schusstafel als Bild/Druck („je 1 m/s“).
- **Phase 1/0:** #163 Rechner + Schusstafel, #162 Kombinationen + Rechenkern (gegen py-ballisticcalc geprüft), #161 Stammdaten Ballistik, #160 Trefferkorrektur.

## Relevante Dateien
- `src/js/core/combos.js`: `sanitizeDopePoint`/`sanitizeDope`/`MAX_DOPE_POINTS`, `dopeNeededMrad`, `addDopePoint`/`removeDopePoint`, `mergeComboDope`, `sanitizeTruing`.
- `src/js/core/constants.js`: `SESSION_SCHEMA_VERSION = 7` (= Sync-Schema; ältere Apps überspringen neuere Cloud-Datensätze → „App aktualisieren“).
- `src/js/ui/ballistics.js`: Abschnitt „Messpunkte“ (`renderDope`, `dopeContext`, `openDopeDialog`, `saveDopeDialog`, `confirmDeleteDope`, export `closeDopeDialog`).
- `src/views/ballistics.html` (`#balDope`), `src/views/dialogs.html` (`#balDopeModal`), `ui/backButton.js`, `ui/events.js` (Escape).
- `src/js/ui/backup.js` (Import mit `mergeComboDope`), `ui/master/combos.js`.
- Tests: `tests/combosDope.test.js` (neu), `tests/backup.test.js`, `tests/cloudSync.test.js`, `e2e/ballistics.spec.js` (Messpunkte), `e2e-firebase/cloud.spec.js` (Messpunkte-Sync, `writeMeta`/`readMeta`).
- Doku: README (Ballistik-Absatz, Dateibaum), `docs/Firebase-Sync-Konzept.md` (combo, Schema 7), `docs/Speicherkonzept.md` (customCombos).

## Entscheidungen & verworfene Ansätze
- **Phase 3 (Nutzer, 1A–6A):** 1 Messpunkte aus Rechner **und** Trefferbild; 2 Eingabe gedrehte Klicks + optional cm-Lage der Gruppe; 3 **nur ein Wert** wird angepasst: wirksame V0, bei gemessener V0 stattdessen BC-Faktor; 4 Vorschau (Rest je Punkt, Tafel vorher/nachher) → Übernehmen, Rückgängig (`truing.prev`), Warnung bei V0 > 10 % bzw. BC-Faktor > 20 % Abweichung; 5 Daten an der Kombination (Backup + Cloud), Schema 7; 6 Chrono-Serien und Turm-Faktor → Phase 4.
- Verworfen: V0 und BC gemeinsam fitten – bis 200 m (KK) / 500 m (AR) im Probelauf nicht trennbar (311/0,120 ≈ 318/0,106 bei 100/150 m).
- Messpunkt speichert die **nötige Höhe** (unabhängig von Klickwert-Änderungen) plus Rohwerte (Klicks, cm) zur Anzeige.
- Bisherige gelten: X = Ziel aufs X; Tafel zeigt Turm-Werte; `ballisticsCalc` gerätebezogen; Vorzeichen + = hoch/rechts; Wind 3 Uhr = von rechts; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.
- **Nutzer-Waffen:** Ruger Precision Rifle .22 lr + Paragon (VPA-2, kein Zero-Stop, kal. 10×); AR15 + Constantine (VCO-1); Steiner Ranger 6 (4A-I) auf geplantem Jagdgewehr.

## Offene Punkte & bekannte Bugs
- Messpunkte werden noch nicht verrechnet (PR 2); Schalter `use` je Punkt erst mit PR 2 in der Oberfläche.
- Teilen/Drucken der Tafel und „Wetter holen“ noch nicht am echten Handy geprüft.
- VPA-2-Feinmaße geschätzt; VCO-1 Wind-Punkte/Entfernungsmesser nicht gezeichnet; Herstellertafeln der Nutzer-Munition fehlen.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- Vorlage-Namen „Schnellfeuer …“ (Datei) ≠ eingebaut „Duell …“; „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Mehrbenutzer: Regeln an eine `uid` gebunden; Kontowechsel im selben Browser lädt lokale Daten ins neue Konto.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft.
- **Git-Historie enthält alte echte Werte** – Nutzerentscheid offen.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Phase 3 PR 2 „Abgleich“: `core/ballistics/truing.js` (Ein-Wert-Fit per Goldener-Schnitt-Suche auf Summe der Quadrate der nötigen mrad, Fleck-Höhe mit neuen Werten neu rechnen), Seite Abgleich mit Vorschau/Übernehmen/Rückgängig/Warnung, `truing` in `buildSetup`/Rechner/Tafel/Bild nutzen, Hinweis „abgeglichen am … aus n Punkten“.

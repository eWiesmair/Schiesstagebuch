# HANDOFF
- **Datum:** 2027-01-02 | **Branch/Tag:** `claude/modest-rubin-wghmyu` (Basis main nach #330) | **Status:** `stabil`, Stand inkl. #331 (Rasterscheibe)

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Rasterscheibe (#331, Fleck-Assistent PR 2, Nutzer 2027-01-02, E5/E6 A):** Scheibenart „Raster“ (`kind: 'grid'`), Vorlage „MRAD-Raster 26 × 26 cm“ (an der echten
  Scheibe nachgemessen); nur im Fleck-Assistenten (zuerst, vorbelegt), Wertungsmodi/Einträge/Foto-Link nur Ringscheiben. Datenformat 23.
- **Fleck-Assistent (#329, #330, Nutzer 2027-01-02, E1–E8 A):** Symbole neben „Kombination“; 4 Schritte Höhe, Seite, Kontrollschüsse (Scheibe antippen wie im
  Trefferbild, nichts gespeichert, Nachdrehen), Türme auf 0 + Fleck umstellen. #330: Symbole ohne Überlappung, Kontrollzeile im Rechner entfernt (Nutzer).
- **Innenzone als X und als eigene Zahl in der Analyse (#328, Nutzer 2027-01-01, E1–E4 A):** Trefferlage zählt immer beide Wertungen derselben Scheibe (gleicher Zeitraum);
  Einstellungen › Analyse (`analysisOptions`, geteilt): nur Trefferlage (Standard) oder alles gemeinsam als eigene Zahl bzw. als X (umgerechnet). Einträge unverändert.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Analyse: `core/analysisOptions.js`, `core/disciplines.js` (`identify`, `groupByDiscipline` mit `pool`/`converted`, `collectPlot`/`withPool`), `core/settings.js`, `core/backupPlan.js` (`OPTION_VALUE_LABELS`),
  `ui/analysisOptions.js`, `ui/statsView.js`, `ui/home.js`, `views/backup.html` (`settingsAnalysis`); Tests `tests/disciplines.test.js`, `e2e/stats.spec.js`.
- Fleck-Assistent: `core/ballistics/zeroWizard.js`, `core/ballistics/text.js` (Abschnitt „Fleck-Assistent“), `ui/ballistics/zeroWizard.js`, `ui/ballistics/zeroSwitch.js` (`switchZero`),
  `ui/plotGestures.js` (gemeinsam mit `ui/shotPlot.js`), `ui/targetSvg.js` (`aimLabel`), `views/dialogs.html` (`zeroWizardModal`), `views/ballistics.html`; `ballisticsCalc.wizardTargetId` (gerätebezogen).
  Tests `tests/ballisticsZeroWizard.test.js`, `e2e/ballistics.spec.js` („Auf 25 m einschießen …“).
- Rasterscheibe: `core/targets.js` (`GRID_TARGET_TEMPLATES`, `isGridTarget`, `ringTargets`, `getGridGeometry`, `getFaceOf`), `core/shotPlot.js` (`gridViewRadius`),
  `ui/targetSvg.js` (`gridParts`), `ui/master/targets.js` (`newTarget`), `views/forms/target.html`, `core/importPlan.js` (Feldnamen), `public/vorlagen/stammdaten.json`;
  Tests `tests/gridTarget.test.js`, `e2e/master.spec.js` („Rasterscheibe …“).

## Entscheidungen & verworfene Ansätze
- Rasterscheibe im Tagebuch (Einträge, Trefferbild, Wertung) ist ein eigenes Thema: `docs/Offene-Themen.md`.
- Dauerhaftes je Bereich in `docs/Entscheidungen.md` (Innenzone: „Analyse“; Kontrolle, Fleck-Assistent, Rasterscheibe: „Ballistik“), vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Konzept-Karte zu den neuen Wünschen (Nutzer 2027-01-02): Fleck-Assistent auch zum Neu-Einschießen einer Waffe (Treffer markieren → Korrektur-Klicks)
  und Treffer per eingefügtem Link aus der bestehenden KI-Foto-Auswertung platzieren (kopieren statt antippen).
- Einstellungen › Analyse am Handy mit eigenen Einträgen (1–10 + X und 1–11) prüfen.
- Karte mit Anschlag probedrucken: QR-Code (26 mm) am Handy scannen, Zusatzzeile im Foto von der KI lesen lassen: `docs/Offene-Themen.md`, „Scheibenkarten mit Anschlag“.
- Am Stand prüfen: 25 m einschießen mit dem Fleck-Assistenten und der Rasterscheibe; GEE und Fleck vergleichen am Handy: `docs/Offene-Themen.md`, Abschnitt 1.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.

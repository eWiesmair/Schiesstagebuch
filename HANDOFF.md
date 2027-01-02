# HANDOFF
- **Datum:** 2027-01-02 | **Branch/Tag:** `claude/modest-rubin-wghmyu` (Basis main nach #329) | **Status:** `stabil`, Stand inkl. #330 (Rechner aufgeräumt)

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Fleck-Assistent (#329, PR 1, Nutzer 2027-01-02, E1–E8 A; #330):** Symbole neben „Kombination“ (jetzt ohne Überlappung der Auswahl); 4 Schritte Höhe, Seite, Kontrollschüsse
  (Scheibe antippen wie im Trefferbild, nichts gespeichert, Nachdrehen), Türme auf 0 + Fleck umstellen. #330: Kontrollzeile im Rechner entfernt (Nutzer).
- **Innenzone als X und als eigene Zahl in der Analyse (#328, Nutzer 2027-01-01, E1–E4 A):** Trefferlage zählt immer beide Wertungen derselben Scheibe (gleicher Zeitraum);
  Einstellungen › Analyse (`analysisOptions`, geteilt): nur Trefferlage (Standard) oder alles gemeinsam als eigene Zahl bzw. als X (umgerechnet). Einträge unverändert.
- **Kurz einschießen, weit treffen (#327, Nutzer 2027-01-01, F1–F4 A):** Kontrollzeile im Rechner (seit #330 entfernt);
  Eintrag „Kontrolle nach dem Drehen“ mit Sollpunkt (jetzt beschriftet) im Trefferbild und Nachdrehen. Datenstruktur unverändert.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Analyse: `core/analysisOptions.js`, `core/disciplines.js` (`identify`, `groupByDiscipline` mit `pool`/`converted`, `collectPlot`/`withPool`), `core/settings.js`, `core/backupPlan.js` (`OPTION_VALUE_LABELS`),
  `ui/analysisOptions.js`, `ui/statsView.js`, `ui/home.js`, `views/backup.html` (`settingsAnalysis`); Tests `tests/disciplines.test.js`, `e2e/stats.spec.js`.
- Fleck-Assistent: `core/ballistics/zeroWizard.js`, `core/ballistics/text.js` (Abschnitt „Fleck-Assistent“), `ui/ballistics/zeroWizard.js`, `ui/ballistics/zeroSwitch.js` (`switchZero`),
  `ui/plotGestures.js` (gemeinsam mit `ui/shotPlot.js`), `ui/targetSvg.js` (`aimLabel`), `views/dialogs.html` (`zeroWizardModal`), `views/ballistics.html`; `ballisticsCalc.wizardTargetId` (gerätebezogen).
  Tests `tests/ballisticsZeroWizard.test.js`, `e2e/ballistics.spec.js` („Auf 25 m einschießen …“).
- Kontrolle: `core/ballistics/zeroCheck.js` (`checkAim`, `checkDeviation`, `comboWithZero`), `ui/entryDope.js`, `ui/entryView.js`, `views/entry.html`;
  Test `tests/ballisticsZeroCheck.test.js`.

## Entscheidungen & verworfene Ansätze
- Rasterscheibe (MRAD-Raster 26 × 26 cm, E5/E6) kommt als eigener PR 2: neue Scheibenart „Raster“ ändert das Datenformat (Stammdaten, Backup, Cloud, Teilen, Vorlage).
  Maße an der echten Scheibe vom Nutzer gemessen: Raute 5,2 cm, Innenraute 2,3 cm, Ring Ø 3,0 cm, dicke Linien bei 0 und ±5 cm; angefangen (lokal, nicht gepusht).
- Dauerhaftes je Bereich in `docs/Entscheidungen.md` (Innenzone: „Analyse“; Kontrolle und Fleck-Assistent: „Ballistik“), vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Fleck-Assistent PR 2: Rasterscheibe nach Konzept-Karte https://claude.ai/artifact/KKGyGBkfPysVWeW3soPKc5 (E5 A, E6 A). Danach Konzept-Karte zu den neuen Wünschen:
  Assistent zum Neu-Einschießen (Treffer markieren → Korrektur-Klicks) und Treffer per eingefügtem Link aus der KI-Foto-Auswertung.
- Einstellungen › Analyse am Handy mit eigenen Einträgen (1–10 + X und 1–11) prüfen.
- Karte mit Anschlag probedrucken: QR-Code (26 mm) am Handy scannen, Zusatzzeile im Foto von der KI lesen lassen: `docs/Offene-Themen.md`, „Scheibenkarten mit Anschlag“.
- Am Stand prüfen: 25 m einschießen mit dem Fleck-Assistenten; GEE und Fleck vergleichen am Handy: `docs/Offene-Themen.md`, Abschnitt 1.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.

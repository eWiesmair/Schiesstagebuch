# HANDOFF
- **Datum:** 2027-01-02 | **Branch/Tag:** `claude/modest-rubin-wghmyu` (Basis main nach #331) | **Status:** `stabil`, Stand inkl. #332 (Neu einschießen)

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Fleck-Assistent „Neu einschießen“ (#332, Nutzer 2027-01-02, E1–E7 A):** Wahl des Wegs (ohne Fleck/GEE gleich „Neu“); Entfernung, Serien auf die Mitte (GEE: Hochschuss)
  mit Klicks bis „Sitzt“, Türme auf 0 + Fleck bzw. GEE speichern (Rückgängig), danach „Weiter: umstellen“. Nur der Fleck wird gespeichert.
- **Rasterscheibe (#331, Nutzer 2027-01-02, E5/E6 A):** Scheibenart „Raster“ (`kind: 'grid'`), Vorlage „MRAD-Raster 26 × 26 cm“ (an der echten
  Scheibe nachgemessen); nur im Fleck-Assistenten (zuerst, vorbelegt), Wertungsmodi/Einträge/Foto-Link nur Ringscheiben. Datenformat 23.
- **Fleck-Assistent (#329, #330, Nutzer 2027-01-02, E1–E8 A):** Symbole neben „Kombination“; Umstellen in 4 Schritten Höhe, Seite, Kontrollschüsse (Scheibe antippen
  wie im Trefferbild, nichts gespeichert, Nachdrehen), Türme auf 0 + Fleck umstellen. #330: Symbole ohne Überlappung, Kontrollzeile im Rechner entfernt.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Fleck-Assistent: `core/ballistics/zeroWizard.js` (`wizardModes`, `zeroInAim`, `zeroInTarget` …), `core/ballistics/text.js` (Abschnitte „Fleck-Assistent“, „neu einschießen“),
  `ui/ballistics/zeroWizard.js` (beide Wege), `ui/ballistics/zeroSwitch.js` (`switchZero`), `ui/ballistics/gee.js` (`geeOf`), `core/ballistics/zeroCompare.js` (`geeInfo`),
  `ui/plotGestures.js`, `ui/targetSvg.js`, `views/dialogs.html` (`zeroWizardModal`, Abschnitte `data-zw-step` 0/n1/1–4/n3); `ballisticsCalc.wizardTargetId` (gerätebezogen).
  Tests `tests/ballisticsZeroWizard.test.js`, `e2e/ballistics.spec.js` („Auf 25 m einschießen …“, „Fleck-Assistent ‚Neu einschießen‘ …“).
- Rasterscheibe: `core/targets.js` (`GRID_TARGET_TEMPLATES`, `isGridTarget`, `ringTargets`, `getGridGeometry`, `getFaceOf`), `core/shotPlot.js` (`gridViewRadius`),
  `ui/targetSvg.js` (`gridParts`), `ui/master/targets.js` (`newTarget`), `views/forms/target.html`, `core/importPlan.js`, `public/vorlagen/stammdaten.json`;
  Tests `tests/gridTarget.test.js`, `e2e/master.spec.js` („Rasterscheibe …“).

## Entscheidungen & verworfene Ansätze
- Treffer per kopiertem KI-Foto-Link im Assistenten einfügen: eigener PR (E7 A), siehe „Nächster Schritt“.
- Rasterscheibe im Tagebuch (Einträge, Trefferbild, Wertung) ist ein eigenes Thema: `docs/Offene-Themen.md`.
- Dauerhaftes in `docs/Entscheidungen.md`, Abschnitt „Ballistik“ (Fleck-Assistent, Neu einschießen, Rasterscheibe), vor Arbeiten dort lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Fleck-Assistent PR „Link einfügen“ (freigegeben, Karte E4/E5 A): Feld im Assistenten (beide Wege), `extractShotLink`/`parseShotLink` (`core/shotLink.js`),
  Treffer ersetzen die Serie, Scheibe/Kaliber aus dem Link vorwählen; Foto-Auftrag nennt Rasterscheiben, angetippter Raster-Link → Hinweis „im Assistenten einfügen“.
- Am Stand prüfen: neu einschießen auf 25 m und umstellen mit der Rasterscheibe; GEE am Handy: `docs/Offene-Themen.md`, Abschnitt 1.
- Karte mit Anschlag probedrucken: QR-Code (26 mm) am Handy scannen, Zusatzzeile im Foto von der KI lesen lassen: `docs/Offene-Themen.md`, „Scheibenkarten mit Anschlag“.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.

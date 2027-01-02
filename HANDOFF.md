# HANDOFF
- **Datum:** 2027-01-02 | **Branch/Tag:** `claude/festive-brown-9hc0nt` (Basis main nach #336) | **Status:** `stabil`, Stand inkl. #337 (Ballistik: Höhe, Kombiniert)

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Rasterscheibe im Tagebuch, Schritt 2 (#336, E5/E6/E8 A):** Analyse der Streuung (Ø Abstand zum Treffpunkt der Runde, kleiner = besser), Scheibenkarten mit
  Streuung (`…-STR`), angetippter Raster-Link öffnet das Trefferbild, 8 Demo-Einträge mit Streuung; Datenformat unverändert (24).
- **Rasterscheibe im Tagebuch, Schritt 1 (#335, Nutzer 2027-01-02, E1–E8 A):** Wertungsart „Streuung“ (`group`): Streukreis je Runde, Ø und beste Runde,
  Eingabe nur im Trefferbild, ein Ergebnisbild; Datenformat 24.
- **Ballistik: Gründe und Kombiniert (#334, #337, Nutzer 2027-01-02):** Gründe je Zeile mit Wert und Pfeil (Lage des Treffers), Höhe immer mit Flugbahn/Sprung/Coriolis,
  0 als „0 cm“; Kombiniert in drei Kästen (Höhe/Seite am Turm wie „Turm“, darunter „Absehen · Rest der Höhe“ wie „Absehen“).

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Streuung: `core/spread.js`, `core/canvas/spread.js`, `core/shotPlot.js` (`getPlotFace`, `syncGroupRounds`), `core/plotEdit.js`, `core/profiles.js`, `core/model.js`,
  `core/targets.js` (`targetsForMode`, `gridTargetOrDefault`), `ui/hits.js`, `ui/roundsGrid.js` (`buildSpreadRow`), `ui/master/profiles.js`;
  Tests `tests/spread.test.js`, `e2e/spread.spec.js`.
- Analyse: `core/spread.js` (`measureRounds`), `core/disciplines.js` (`METRICS.group`, `averageSpread`), `core/trend.js` (`lowerIsBetter`), `ui/statsView.js`.
- KI-Link und Karten: `core/shotLink.js` (`isGridLink`, `acceptsLinkShots`), `core/cards.js` (`isPhotoMode`, `profileFitsCard`), `core/canvas/cardSheet.js`, `docs/Scheibenfoto-KI.md`;
  Tests `tests/gridTarget.test.js`, `e2e/cards.spec.js`, `e2e/ballistics.spec.js`, `e2e/demo.spec.js`.
- Gründe/Kombiniert: `core/ballistics/text.js` (`sideCauses`, `heightCauses`, `causeText`, `combinedTurretPart`, `combinedHoldText`), `core/ballistics/hold.js`
  (`elevation.turret.cm`), `ui/ballistics/view.js` (`causeBlock`, Kästen in `renderResult`); Tests `tests/ballisticsText.test.js`, `e2e/ballistics.spec.js`.

## Entscheidungen & verworfene Ansätze
- Ringe und Streuung nie im selben Eintrag: Raster-Link bei offenem Eintrag mit Ringtreffern legt einen neuen an.
- Streuung: `T` in `rounds` nur mit Lage in `shotPlots`; Streukreis als Kennzahl der Analyse verworfen (wächst mit der Schusszahl): `docs/Entscheidungen.md`, „Einträge und Treffer“.
- Richtungszeichen am Turm bleiben ▲/▼ und L/R: ◀/▶ verworfen, Buchstaben U/D zurückgestellt (Nutzer unsicher, 2027-01-02).
- Dauerhaftes in `docs/Entscheidungen.md`, Abschnitt „Ballistik“ (Fleck-Assistent, Neu einschießen, Rasterscheibe, Gründe, Kombiniert), vor Arbeiten dort lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Rasterscheibe im Tagebuch: Nutzer testet am Stand, Liste in `docs/Offene-Themen.md`, Abschnitt 1; Rückmeldungen einarbeiten.
- Ballistik „ohne Scrollen“ (Nutzer 2027-01-02): Wetter unter das Absehen, Kopf des Absehens nach unten, Abstand unter dem App-Kopf bei Ballistik/Startseite wie
  bei Erfassen; zuerst Konzept-Karte (`docs/Offene-Themen.md`, „Ballistik-Rechner (#300, #304)“).
- Am Stand prüfen: neu einschießen auf 25 m und umstellen mit der Rasterscheibe, KI-Foto-Auftrag neu kopieren und Raster-Link einfügen: `docs/Offene-Themen.md`, Abschnitt 1.
- Karte mit Anschlag probedrucken: QR-Code (26 mm) am Handy scannen, Zusatzzeile im Foto von der KI lesen lassen: `docs/Offene-Themen.md`, „Scheibenkarten mit Anschlag“.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.

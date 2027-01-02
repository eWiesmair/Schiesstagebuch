# HANDOFF
- **Datum:** 2027-01-02 | **Branch/Tag:** `claude/serene-shannon-jvxswe` (Basis main nach #338) | **Status:** `stabil`, Stand inkl. #339 (nur Doku: offene Punkte abgeglichen)

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Ballistik am Handy ohne Scrollen (#338, Nutzer 2027-01-02, E1–E6):** Absehen vor der Wetter-Zeile, Name/„Groß ›“ unter dem Bild, Zeile „X aufs Ziel …“ weg,
  Entfernung in einer Zeile (36 px), App-Symbol 32 px, Startseite/Ballistik 12 px unter dem Kopf wie Erfassen; PC unverändert.
- **Rasterscheibe im Tagebuch (#335, #336, Nutzer 2027-01-02):** Wertungsart „Streuung“ (`group`, Datenformat 24), Eingabe nur im Trefferbild; Analyse der Streuung
  (Ø Abstand zum Treffpunkt), Scheibenkarten `…-STR`, Raster-Link öffnet das Trefferbild, Demo-Einträge mit Streuung.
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
- Ohne Scrollen: `views/ballistics.html` (`contents` unter `lg`, `order-1/2`), `views/home.html`, `views/dialogs.html`, `index.html` (App-Symbol),
  `ui/ballistics/reticle.js`; Test `e2e/ballistics.spec.js` („Ballistik am Handy ohne Scrollen …“).

## Entscheidungen & verworfene Ansätze
- Ringe und Streuung nie im selben Eintrag: Raster-Link bei offenem Eintrag mit Ringtreffern legt einen neuen an.
- Streuung: `T` in `rounds` nur mit Lage in `shotPlots`; Streukreis als Kennzahl der Analyse verworfen (wächst mit der Schusszahl): `docs/Entscheidungen.md`, „Einträge und Treffer“.
- Richtungszeichen am Turm bleiben ▲/▼ und L/R: ◀/▶ verworfen, Buchstaben U/D zurückgestellt (Nutzer unsicher, 2027-01-02).
- Dauerhaftes in `docs/Entscheidungen.md`, Abschnitt „Ballistik“ (Fleck-Assistent, Neu einschießen, Rasterscheibe, Gründe, Kombiniert, ohne Scrollen), vor Arbeiten dort lesen.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler der App bekannt.
- Alles Offene steht als Abhakliste in `docs/Offene-Themen.md` (#339, am Code abgeglichen): 1 zu testen, 2 nächste Themen, 3 Kleinigkeiten.

## Nächster Schritt
- Nutzer testet am Stand: „Kurz einschießen“, „KI-Auftrag mit Rasterscheibe“, „Rasterscheibe im Tagebuch“ (`docs/Offene-Themen.md`, „Am Stand“); Rückmeldungen einarbeiten.
- Ballistik ohne Scrollen (#338) am eigenen Handy prüfen (`docs/Offene-Themen.md`, „Am Handy, ohne Stand“).
- Karte mit Anschlag probedrucken (`docs/Offene-Themen.md`, „Scheibenkarte mit Anschlag“).
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.

# HANDOFF
- **Datum:** 2027-01-02 | **Branch/Tag:** `claude/intelligent-einstein-sikw80` (Basis main nach #335) | **Status:** `stabil`, Stand inkl. #336 (Streuung, Schritt 2)

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Rasterscheibe im Tagebuch, Schritt 2 (#336, E5/E6/E8 A):** Analyse der Streuung (Ø Abstand zum Treffpunkt der Runde, kleiner = besser), Scheibenkarten mit
  Streuung (`…-STR`), angetippter Raster-Link öffnet das Trefferbild, 8 Demo-Einträge mit Streuung; Datenformat unverändert (24).
- **Rasterscheibe im Tagebuch, Schritt 1 (#335, Nutzer 2027-01-02, E1–E8 A):** Wertungsart „Streuung“ (`group`): Streukreis je Runde, Ø und beste Runde,
  Eingabe nur im Trefferbild, ein Ergebnisbild; Datenformat 24.
- **Ballistik: Gründe als Liste (#334, Nutzer 2027-01-02, E1–E4 A):** Sprung/Wind/Drall/Coriolis je Zeile mit Wert und Pfeil (▲ ▼ ◀ ▶, Lage des Treffers),
  Turm: im Kasten Höhe bzw. Seite, sonst zwei Spalten; in den Details. Rückmeldung zu #280 damit erledigt.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Streuung: `core/spread.js`, `core/canvas/spread.js`, `core/shotPlot.js` (`getPlotFace`, `syncGroupRounds`), `core/plotEdit.js`, `core/profiles.js`, `core/model.js`,
  `core/targets.js` (`targetsForMode`, `gridTargetOrDefault`), `ui/hits.js`, `ui/roundsGrid.js` (`buildSpreadRow`), `ui/master/profiles.js`;
  Tests `tests/spread.test.js`, `e2e/spread.spec.js`.
- Analyse: `core/spread.js` (`measureRounds`), `core/disciplines.js` (`METRICS.group`, `averageSpread`), `core/trend.js` (`lowerIsBetter`), `ui/statsView.js`.
- KI-Link und Karten: `core/shotLink.js` (`isGridLink`, `acceptsLinkShots`), `core/cards.js` (`isPhotoMode`, `profileFitsCard`), `core/canvas/cardSheet.js`, `docs/Scheibenfoto-KI.md`;
  Tests `tests/gridTarget.test.js`, `e2e/cards.spec.js`, `e2e/ballistics.spec.js`, `e2e/demo.spec.js`.
- Gründe: `core/ballistics/text.js` (`sideCauses`, `heightCauses`, `causeText`), `ui/ballistics/view.js` (`causeBlock`); Tests `tests/ballisticsText.test.js`,
  `e2e/ballistics.spec.js` („Absehen-Grafik …“, „Erddrehung und Sprung …“).

## Entscheidungen & verworfene Ansätze
- Ringe und Streuung nie im selben Eintrag: Raster-Link bei offenem Eintrag mit Ringtreffern legt einen neuen an.
- Streuung: `T` in `rounds` nur mit Lage in `shotPlots`; Streukreis als Kennzahl der Analyse verworfen (wächst mit der Schusszahl): `docs/Entscheidungen.md`, „Einträge und Treffer“.
- Gründe: Emoji-Pfeile verworfen (sehen je Handy anders aus). Offen: Seite zeigt sonst überall L/R statt ◀/▶ (Nutzer 2027-01-02), Wahl A/B/C steht aus.
- Dauerhaftes in `docs/Entscheidungen.md`, Abschnitt „Ballistik“ (Fleck-Assistent, Neu einschießen, Rasterscheibe, Gründe als Liste), vor Arbeiten dort lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Rasterscheibe im Tagebuch: Nutzer testet am Stand, Liste in `docs/Offene-Themen.md`, Abschnitt 1; Rückmeldungen einarbeiten.
- Seite L/R → ◀/▶ überall (Turm, Tafel, Kombiniert, Absehen, Fleck-Assistent, Druck)? Antwort des Nutzers abwarten, dann ggf. Konzept-Karte.
- Am Stand prüfen: neu einschießen auf 25 m und umstellen mit der Rasterscheibe, KI-Foto-Auftrag neu kopieren und Raster-Link einfügen: `docs/Offene-Themen.md`, Abschnitt 1.
- Karte mit Anschlag probedrucken: QR-Code (26 mm) am Handy scannen, Zusatzzeile im Foto von der KI lesen lassen: `docs/Offene-Themen.md`, „Scheibenkarten mit Anschlag“.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.

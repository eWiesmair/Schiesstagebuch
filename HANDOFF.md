# HANDOFF
- **Datum:** 2027-01-02 | **Branch/Tag:** `claude/optimistic-mendel-ikgrs1` (Basis main nach #341) | **Status:** `stabil`, Stand inkl. #340 und #341

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Analyse-Übersicht (#340, Nutzer 2027-01-02):** Auswahl „Waffe + Kaliber“ statt der Kacheln „Einträge“/„Schüsse“; Zeile: Distanz mit Anzahl, Anschlag,
  Scheibe mit beiden Wertungen („Präzision 1–11 | 1–10 + X“); „inkl. …, umgerechnet“ nur auf der Detailseite.
- **Ballistik am Handy (#338, #341, Nutzer 2027-01-02):** ohne Scrollen (Entfernung in einer Zeile, App-Symbol 32 px, „X aufs Ziel …“ weg); Pfeil ▾ in jedem Kasten
  (klappt alle), „Wind je 1 m/s“ weg, „Wetter · Quelle“ mit Tabelle in zwei Spalten unter Vergrößerung/„Absehen bis“/Warnungen; PC unverändert.
- **Rasterscheibe im Tagebuch (#335, #336, Nutzer 2027-01-02):** Wertungsart „Streuung“ (`group`, Datenformat 24), Eingabe nur im Trefferbild; Analyse der Streuung
  (Ø Abstand zum Treffpunkt), Scheibenkarten `…-STR`, Raster-Link öffnet das Trefferbild, Demo-Einträge mit Streuung.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Analyse-Übersicht: `views/stats.html` (`statsWeapon`), `ui/statsView.js` (`renderWeaponFilter`, `disciplineRow`), `core/disciplines.js` (`heading`, `stance`,
  `otherScoring`, `weaponOptions`), `store.js` (`statsWeapon`, nicht gespeichert); Test `e2e/stats.spec.js`.
- Streuung: `core/spread.js`, `core/canvas/spread.js`, `core/shotPlot.js` (`getPlotFace`, `syncGroupRounds`), `core/plotEdit.js`, `core/profiles.js`, `core/model.js`,
  `core/targets.js` (`targetsForMode`, `gridTargetOrDefault`), `ui/hits.js`, `ui/roundsGrid.js` (`buildSpreadRow`), `ui/master/profiles.js`;
  Tests `tests/spread.test.js`, `e2e/spread.spec.js`.
- Analyse: `core/spread.js` (`measureRounds`), `core/disciplines.js` (`METRICS.group`, `averageSpread`), `core/trend.js` (`lowerIsBetter`), `ui/statsView.js`.
- KI-Link und Karten: `core/shotLink.js` (`isGridLink`, `acceptsLinkShots`), `core/cards.js` (`isPhotoMode`, `profileFitsCard`), `core/canvas/cardSheet.js`, `docs/Scheibenfoto-KI.md`;
  Tests `tests/gridTarget.test.js`, `e2e/cards.spec.js`, `e2e/ballistics.spec.js`, `e2e/demo.spec.js`.
- Am Handy: `views/ballistics.html` (`contents` unter `lg`, `order-1/2/3`, Kasten Wetter), `views/home.html`, `index.html` (App-Symbol), `ui/ballistics/view.js`
  (`addDetailsToggle`, `renderWeatherRows`), `ui/ballistics.js` (Klick), `ui/ballistics/calcState.js` (`weatherSource`), `core/ballistics/text.js` (`weatherRows`);
  Tests `tests/ballisticsText.test.js`, `e2e/ballistics.spec.js` („Ballistik am Handy ohne Scrollen …“).

## Entscheidungen & verworfene Ansätze
- Analyse-Übersicht: verworfene Varianten in `docs/Entscheidungen.md`, „Analyse“.
- Ringe und Streuung nie im selben Eintrag: Raster-Link bei offenem Eintrag mit Ringtreffern legt einen neuen an.
- Streuung: `T` in `rounds` nur mit Lage in `shotPlots`; Streukreis als Kennzahl der Analyse verworfen (wächst mit der Schusszahl): `docs/Entscheidungen.md`, „Einträge und Treffer“.
- Richtungszeichen am Turm bleiben ▲/▼ und L/R: ◀/▶ verworfen, Buchstaben U/D zurückgestellt (Nutzer unsicher, 2027-01-02).
- Dauerhaftes in `docs/Entscheidungen.md`, Abschnitt „Ballistik“ (Fleck-Assistent, Neu einschießen, Rasterscheibe, Gründe, Kombiniert, ohne Scrollen, Kästen/Wetter), vor Arbeiten dort lesen.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler der App bekannt.
- Alles Offene steht als Abhakliste in `docs/Offene-Themen.md` (#339, am Code abgeglichen): 1 zu testen, 2 nächste Themen, 3 Kleinigkeiten.

## Nächster Schritt
- Nutzer testet am Stand: „Kurz einschießen“, „KI-Auftrag mit Rasterscheibe“, „Rasterscheibe im Tagebuch“ (`docs/Offene-Themen.md`, „Am Stand“); Rückmeldungen einarbeiten.
- Analyse-Übersicht (#340), Ballistik-Kästen und Wetter (#341) am eigenen Handy prüfen (`docs/Offene-Themen.md`, „Am Handy, ohne Stand“).
- Karte mit Anschlag probedrucken (`docs/Offene-Themen.md`, „Scheibenkarte mit Anschlag“).
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.

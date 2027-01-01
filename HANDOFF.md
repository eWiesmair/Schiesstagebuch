# HANDOFF
- **Datum:** 2027-01-01 | **Branch/Tag:** `claude/nice-fermat-ro9fzn` (Basis main nach #324) | **Status:** `stabil`, Stand inkl. #325

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Anschlag als Zusätze am Schlüssel (#325, Nutzer 2027-01-01, F1 B, F2 A, F3 A, F4 D, F5 A):** `…-P10/AB=3x10/KH=LI/AV=BP`, feste Kürzel KH/AV/AH/BZ/AB; Karte mit
  optionalem Anschlag (Langwaffe), Druck mit Zusatzzeile und Klartext, Termine mit Zusätzen (auch allein), Kürzel-Seite „Zusätze“. Datenformat 22.
- **GEE (Jagd) (#324, Nutzer 2026-12-31, F1 A, F2 A, G1–G4 A, G5 B, E1 A, E3 A):** Häkchen „Auf GEE eingeschossen“ an der Kombination, Fleck = gerechnete GEE (4 cm, ganze m),
  Einschießhilfe, Herstellervergleich, „GEE jetzt … m“ + „Übernehmen“. Neue Felder `zeroGee`, `geeCheckM`, `ballistics.geeM`; Datenformat 21.
- **Fleck vergleichen (#323, Nutzer 2026-12-31, E1 C, E2–E5 A, E6 B, E7 B, E8, E9 A):** Unterseite `ballistics:fleck` über „Fleck vergleichen ›“ neben „Kombination“; bis 3 Flecke,
  Kurve zur Visierlinie, „trifft … m“ für Ziel ±1…±15 cm, Trefferbild, Tabelle. Nur ansehen, nichts gemerkt, Rechner bleibt unverändert. Datenstruktur unverändert.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Zusätze: `core/keyExtras.js` (Tabelle, lesen/prüfen/schreiben), `core/cards.js` (Kürzel, `sameStanceAsCard`), `core/shortCodes.js` (`readCardKey`, `buildCardKey`),
  `core/appointmentNote.js`, `core/appointments.js` (Titel, Auftrag), `core/canvas/cardSheet.js` (Variante D), `core/shotLink.js` (Foto-Auftrag), `core/position.js` (`allowsRearSupport`),
  `ui/master/cards.js`, `ui/master/codes.js`, `views/forms/card.html`, `views/help.html`; Tests `tests/keyExtras.test.js`, `tests/cardStance.test.js`, `e2e/cards.spec.js`.
- GEE: `core/ballistics/zeroCompare.js` (`findGee`, `geeInfo`, `comboGee`), `core/ballistics/text.js` (`gee…Text`), `core/combos.js`, `core/ammo.js`, `core/ammoLink.js` (`gee`),
  `ui/master/combos.js` (`renderComboGee`), `ui/ballistics/gee.js` (Rechner, „Übernehmen“), `ui/ballistics/compare.js` (`renderGeeBox`); Tests `tests/ballisticsZeroCompare.test.js`, `e2e/ballistics.spec.js`.
- Fleck vergleichen: `core/ballistics/zeroCompare.js` (Vorschlag, `zeroCurves`, `hitBands`), Texte `core/ballistics/text.js` (`zeroBandText`), `ui/ballistics/compare.js`,
  `ui/ballistics.js` (Unterseite, `renderView`), `views/ballistics.html` (`balCompare`); Tests `tests/ballisticsZeroCompare.test.js`, `e2e/ballistics.spec.js`.

## Entscheidungen & verworfene Ansätze
- Keine laufenden; Dauerhaftes je Bereich in `docs/Entscheidungen.md` (Zusätze: „Scheibenkarten und Scheibenfoto“ und „Termine“), vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Karte mit Anschlag probedrucken: QR-Code (26 mm) am Handy scannen, Zusatzzeile im Foto von der KI lesen lassen: `docs/Offene-Themen.md`, „Scheibenkarten mit Anschlag“.
- GEE und Fleck vergleichen am Handy prüfen (eigene Jagd-Kombination, Herstellerangabe, „Übernehmen“): `docs/Offene-Themen.md`, Abschnitt 1.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6.

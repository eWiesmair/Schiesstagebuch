# HANDOFF
- **Datum:** 2027-01-01 | **Branch/Tag:** `claude/modest-rubin-wghmyu` (Basis main nach #326) | **Status:** `stabil`, Stand inkl. #327

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Kurz einschießen, weit treffen (#327, Nutzer 2027-01-01, F1–F4 A):** Rechner (Turm, Details) „Kontrolle auf 25 m: nach ▲ 24 Klicks 6,0 cm hoch treffen“ + „Fleck auf … m umstellen“
  (Messpunkte aus, Rückgängig); Eintrag „Kontrolle nach dem Drehen“ mit Sollpunkt im Trefferbild und Nachdrehen. Datenstruktur unverändert.
- **Runde löschen (#326, Nutzer 2027-01-01, F1 A, F2 A):** Knopf „Runde 03 löschen“ im Tastenfeld (Ringe/Punkte, Fallscheiben); folgende Runden und Trefferbild rücken nach,
  Ablauf eine Runde kleiner, Rückfrage nur mit Treffern, „Rückgängig“. Datenstruktur unverändert.
- **Anschlag als Zusätze am Schlüssel (#325, Nutzer 2027-01-01, F1 B, F2 A, F3 A, F4 D, F5 A):** `…-P10/AB=3x10/KH=LI/AV=BP`, feste Kürzel KH/AV/AH/BZ/AB; Karte mit
  optionalem Anschlag (Langwaffe), Druck mit Zusatzzeile und Klartext, Termine mit Zusätzen (auch allein), Kürzel-Seite „Zusätze“. Datenformat 22.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Runde löschen: `core/rounds.js` (`removeRound`, `insertRound`), `ui/roundEdit.js`, `ui/hits.js` (Knopf zeigen), `views/editor.html`; Tests `tests/roundEdit.test.js`, `e2e/roundRemove.spec.js`.
- Zusätze: `core/keyExtras.js` (Tabelle, lesen/prüfen/schreiben), `core/cards.js` (Kürzel, `sameStanceAsCard`), `core/shortCodes.js` (`readCardKey`, `buildCardKey`),
  `core/appointmentNote.js`, `core/appointments.js` (Titel, Auftrag), `core/canvas/cardSheet.js` (Variante D), `core/shotLink.js` (Foto-Auftrag), `core/position.js` (`allowsRearSupport`),
  `ui/master/cards.js`, `ui/master/codes.js`, `views/forms/card.html`, `views/help.html`; Tests `tests/keyExtras.test.js`, `tests/cardStance.test.js`, `e2e/cards.spec.js`.
- Kontrolle: `core/ballistics/zeroCheck.js` (`zeroControl`, `checkAim`, `checkDeviation`, `comboWithZero`), `core/ballistics/text.js` (`zeroControlText`, `checkAimText`, `checkDeviationText`, `zeroSwitchText`),
  `ui/ballistics/view.js` (`renderZeroControl`), `ui/ballistics/zeroSwitch.js`, `ui/entryDope.js` (Kontrolle), `ui/entryView.js`, `ui/targetSvg.js` (`aim`), `views/entry.html`; Tests `tests/ballisticsZeroCheck.test.js`, `e2e/ballistics.spec.js`.

## Entscheidungen & verworfene Ansätze
- Keine laufenden; Dauerhaftes je Bereich in `docs/Entscheidungen.md` (Zusätze: „Scheibenkarten und Scheibenfoto“ und „Termine“; Kontrolle: „Ballistik“), vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Karte mit Anschlag probedrucken: QR-Code (26 mm) am Handy scannen, Zusatzzeile im Foto von der KI lesen lassen: `docs/Offene-Themen.md`, „Scheibenkarten mit Anschlag“.
- Am Stand prüfen: 25 m einschießen, Klicks für 100 m, „Kontrolle nach dem Drehen“; GEE und Fleck vergleichen am Handy: `docs/Offene-Themen.md`, Abschnitt 1.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6.

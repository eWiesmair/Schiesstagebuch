# HANDOFF
- **Datum:** 2027-01-01 | **Branch/Tag:** `claude/magical-cerf-02m71h` (Basis main nach #327) | **Status:** `stabil`, Stand inkl. #328

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Innenzone als X und als eigene Zahl in der Analyse (#328, Nutzer 2027-01-01, E1–E4 A):** Trefferlage zählt immer beide Wertungen derselben Scheibe (gleicher Zeitraum);
  Einstellungen › Analyse (`analysisOptions`, geteilt): nur Trefferlage (Standard) oder alles gemeinsam als eigene Zahl bzw. als X (umgerechnet). Einträge unverändert.
- **Kurz einschießen, weit treffen (#327, Nutzer 2027-01-01, F1–F4 A):** Rechner (Turm, Details) „Kontrolle auf 25 m: nach ▲ 24 Klicks 6,0 cm hoch treffen“ + „Fleck auf … m umstellen“
  (Messpunkte aus, Rückgängig); Eintrag „Kontrolle nach dem Drehen“ mit Sollpunkt im Trefferbild und Nachdrehen. Datenstruktur unverändert.
- **Runde löschen (#326, Nutzer 2027-01-01, F1 A, F2 A):** Knopf „Runde 03 löschen“ im Tastenfeld (Ringe/Punkte, Fallscheiben); folgende Runden und Trefferbild rücken nach,
  Ablauf eine Runde kleiner, Rückfrage nur mit Treffern, „Rückgängig“. Datenstruktur unverändert.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Analyse: `core/analysisOptions.js`, `core/disciplines.js` (`identify`, `groupByDiscipline` mit `pool`/`converted`, `collectPlot`/`withPool`), `core/settings.js`, `core/backupPlan.js` (`OPTION_VALUE_LABELS`),
  `ui/analysisOptions.js`, `ui/statsView.js`, `ui/home.js`, `views/backup.html` (`settingsAnalysis`); Tests `tests/disciplines.test.js`, `e2e/stats.spec.js`.
- Kontrolle: `core/ballistics/zeroCheck.js` (`zeroControl`, `checkAim`, `checkDeviation`, `comboWithZero`), `core/ballistics/text.js` (`zeroControlText`, `checkAimText`, `checkDeviationText`, `zeroSwitchText`),
  `ui/ballistics/view.js` (`renderZeroControl`), `ui/ballistics/zeroSwitch.js`, `ui/entryDope.js` (Kontrolle), `ui/entryView.js`, `ui/targetSvg.js` (`aim`), `views/entry.html`; Tests `tests/ballisticsZeroCheck.test.js`, `e2e/ballistics.spec.js`.
- Runde löschen: `core/rounds.js` (`removeRound`, `insertRound`), `ui/roundEdit.js`, `ui/hits.js` (Knopf zeigen), `views/editor.html`; Tests `tests/roundEdit.test.js`, `e2e/roundRemove.spec.js`.

## Entscheidungen & verworfene Ansätze
- Keine laufenden; Dauerhaftes je Bereich in `docs/Entscheidungen.md` (Innenzone: „Analyse“; Kontrolle: „Ballistik“), vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Einstellungen › Analyse am Handy mit eigenen Einträgen (1–10 + X und 1–11) prüfen.
- Karte mit Anschlag probedrucken: QR-Code (26 mm) am Handy scannen, Zusatzzeile im Foto von der KI lesen lassen: `docs/Offene-Themen.md`, „Scheibenkarten mit Anschlag“.
- Am Stand prüfen: 25 m einschießen, Klicks für 100 m, „Kontrolle nach dem Drehen“; GEE und Fleck vergleichen am Handy: `docs/Offene-Themen.md`, Abschnitt 1.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6.

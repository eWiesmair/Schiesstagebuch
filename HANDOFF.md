# HANDOFF
- **Datum:** 2026-12-31 | **Branch/Tag:** `claude/festive-ramanujan-gs8k9j` (Basis main nach #323) | **Status:** `stabil`, Stand inkl. #324

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **GEE (Jagd) (#324, Nutzer 2026-12-31, F1 A, F2 A, G1–G4 A, G5 B, E1 A, E3 A):** Häkchen „Auf GEE eingeschossen“ an der Kombination, Fleck = gerechnete GEE (4 cm, ganze m),
  Einschießhilfe, Herstellervergleich, „GEE jetzt … m“ + „Übernehmen“. Neue Felder `zeroGee`, `geeCheckM`, `ballistics.geeM`; Datenformat 21.
- **Fleck vergleichen (#323, Nutzer 2026-12-31, E1 C, E2–E5 A, E6 B, E7 B, E8, E9 A):** Unterseite `ballistics:fleck` über „Fleck vergleichen ›“ neben „Kombination“; bis 3 Flecke,
  Kurve zur Visierlinie, „trifft … m“ für Ziel ±1…±15 cm, Trefferbild, Tabelle. Nur ansehen, nichts gemerkt, Rechner bleibt unverändert. Datenstruktur unverändert.
- **Stammdaten: Übersicht und Seiten (#322, Nutzer 2026-12-31, E1 A, E2 B, E3 A):** drei Gruppen wie in den Einstellungen, je Liste eine Seite (`master:<Seite>`), „+ Neu“ nur dort,
  „⚠ Reinigung“ und fehlende Kürzel in der Übersicht; Klapp-Karten entfallen. Datenstruktur unverändert.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- GEE: `core/ballistics/zeroCompare.js` (`findGee`, `geeInfo`, `comboGee`), `core/ballistics/text.js` (`gee…Text`), `core/combos.js`, `core/ammo.js`, `core/ammoLink.js` (`gee`),
  `ui/master/combos.js` (`renderComboGee`), `ui/ballistics/gee.js` (Rechner, „Übernehmen“), `ui/ballistics/compare.js` (`renderGeeBox`); Tests `tests/ballisticsZeroCompare.test.js`, `e2e/ballistics.spec.js`.
- Fleck vergleichen: `core/ballistics/zeroCompare.js` (Vorschlag, `zeroCurves`, `hitBands`), Texte `core/ballistics/text.js` (`zeroBandText`), `ui/ballistics/compare.js`,
  `ui/ballistics.js` (Unterseite, `renderView`), `views/ballistics.html` (`balCompare`); Tests `tests/ballisticsZeroCompare.test.js`, `e2e/ballistics.spec.js`.
- Stammdaten: `ui/masterNav.js` (`MASTER_PAGES`, Zurück), `ui/master.js` (`gotoMaster`), `views/master.html`, `ui/settingsLink.js` (Rückweg zur Liste); Tests `e2e/master.spec.js`,
  Helfer `openMasterPage`, `newItem`, `masterSummary` in `e2e/helpers.js`.

## Entscheidungen & verworfene Ansätze
- Keine laufenden; Dauerhaftes je Bereich in `docs/Entscheidungen.md`, vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- GEE und Fleck vergleichen am Handy prüfen (eigene Jagd-Kombination, Herstellerangabe, „Übernehmen“): `docs/Offene-Themen.md`, Abschnitt 1.
- Stammdaten-Übersicht, KI-Optikdaten und KI-Absehen am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6.

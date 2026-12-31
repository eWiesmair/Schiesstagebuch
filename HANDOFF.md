# HANDOFF
- **Datum:** 2026-12-31 | **Branch/Tag:** `claude/festive-ramanujan-gs8k9j` (Basis main nach #322) | **Status:** `stabil`, Stand inkl. #323

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Fleck vergleichen (#323, Nutzer 2026-12-31, E1 C, E2–E5 A, E6 B, E7 B, E8, E9 A):** Unterseite `ballistics:fleck` über „Fleck vergleichen ›“ neben „Kombination“; bis 3 Flecke,
  Kurve zur Visierlinie, „trifft … m“ für Ziel ±1…±15 cm, Trefferbild, Tabelle. Nur ansehen, nichts gemerkt, Rechner bleibt unverändert. Datenstruktur unverändert.
- **Stammdaten: Übersicht und Seiten (#322, Nutzer 2026-12-31, E1 A, E2 B, E3 A):** drei Gruppen wie in den Einstellungen, je Liste eine Seite (`master:<Seite>`), „+ Neu“ nur dort,
  „⚠ Reinigung“ und fehlende Kürzel in der Übersicht; Klapp-Karten entfallen. Datenstruktur unverändert.
- **KI-Absehen (#320, Nutzer 2026-12-31, E3 A):** Absehen-Link `#absehen?…` füllt „Neues Absehen“ aus; die KI liefert ihn mit dem Optik-Link in einer Antwort, verbunden über den Namen
  (Reihenfolge egal). „Antwort einfügen“: erst Absehen, dann Optik. „Mit KI anlegen“ bei Absehen, Schnittstellenseite. Teil 3 von 3. #321: Auftrag nennt nicht bemaßte Bauteile (Leuchtpunkt) unter „Nicht gefunden“.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Fleck vergleichen: `core/ballistics/zeroCompare.js` (Vorschlag, `zeroCurves`, `hitBands`), Texte `core/ballistics/text.js` (`zeroBandText`), `ui/ballistics/compare.js`,
  `ui/ballistics.js` (Unterseite, `renderView`), `views/ballistics.html` (`balCompare`); Tests `tests/ballisticsZeroCompare.test.js`, `e2e/ballistics.spec.js`.
- Stammdaten: `ui/masterNav.js` (`MASTER_PAGES`, Zurück), `ui/master.js` (`gotoMaster`), `views/master.html`, `ui/settingsLink.js` (Rückweg zur Liste); Tests `e2e/master.spec.js`,
  Helfer `openMasterPage`, `newItem`, `masterSummary` in `e2e/helpers.js`.
- KI-Absehen: `core/reticleLink.js` (lesen, `mergeReticleValues`, `builtInByName`), Auftrag in `core/opticLink.js` (`buildOpticInstructions` mit eigenen Absehen), `ui/reticleLink.js`,
  `ui/opticLink.js` („Antwort einfügen“ mit beiden Links), `ui/master/reticles.js` (`openReticlePrefilled`, `afterSave`), `views/help.html` (`apiReticle`);
  Tests `tests/reticleLink.test.js`, `e2e/reticleLink.spec.js`.

## Entscheidungen & verworfene Ansätze
- Keine laufenden; Dauerhaftes je Bereich in `docs/Entscheidungen.md`, vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Fleck vergleichen am Handy prüfen: `docs/Offene-Themen.md`, Abschnitt 1.
- Stammdaten-Übersicht am Handy prüfen (Zurück-Taste, Sprung aus dem Eintrag): `docs/Offene-Themen.md`, Abschnitt 1.
- KI-Optikdaten, Absehen und KI-Absehen am Handy prüfen (Nutzer: KI-Auftrag neu kopieren, VET-RAR 2 mit der Zeichnung vergleichen, Häkchen setzen): `docs/Offene-Themen.md`, Abschnitt 1.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6.

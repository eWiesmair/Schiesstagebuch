# HANDOFF
- **Datum:** 2026-12-31 | **Branch/Tag:** `claude/cool-hawking-4pb3lp` (Basis main nach #320) | **Status:** `stabil`, Stand inkl. #321

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **KI-Absehen (#320, Nutzer 2026-12-31, E3 A):** Absehen-Link `#absehen?…` füllt „Neues Absehen“ aus; die KI liefert ihn mit dem Optik-Link in einer Antwort, verbunden über den Namen
  (Reihenfolge egal). „Antwort einfügen“: erst Absehen, dann Optik. „Mit KI anlegen“ bei Absehen, Schnittstellenseite. Teil 3 von 3. #321: Auftrag nennt nicht bemaßte Bauteile (Leuchtpunkt) unter „Nicht gefunden“.
- **Absehen als Stammdaten (#319, Nutzer 2026-12-31, E1–E5 A):** Liste „Absehen“ (`customReticles`) aus Bausteinen, Vorschau, „Als Kopie bearbeiten“, Optiken per Name verknüpft,
  „Absehen ungeprüft“ bis zum Häkchen. Datenformat 20 (alle Geräte aktualisieren). Teil 2 von 3.
- **KI-Optikdaten (#318, Nutzer 2026-12-31, E1–E5 A):** Optik-Link `#optik?…` füllt „Neue Optik“ aus, Seite unter Funktionen (nur mit Ballistik), „Mit KI anlegen“ bei Optiken. Teil 1 von 3.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- KI-Absehen: `core/reticleLink.js` (lesen, `mergeReticleValues`, `builtInByName`), Auftrag in `core/opticLink.js` (`buildOpticInstructions` mit eigenen Absehen), `ui/reticleLink.js`,
  `ui/opticLink.js` („Antwort einfügen“ mit beiden Links), `ui/master/reticles.js` (`openReticlePrefilled`, `afterSave`), `views/help.html` (`apiReticle`);
  Tests `tests/reticleLink.test.js`, `e2e/reticleLink.spec.js`.
- Absehen: `core/ownReticles.js` (Datensatz, Textformen, `withReticle`, `ownReticleOf`, `linkOptics`, `copyBuiltIn`), `core/ballistics/reticleDraw.js` (`drawOwn`, `ownDrawable`),
  `core/ballistics/hold.js` (`knownReticle`), `ui/comboStore.js` (`resolvedOptic`); Tests `tests/ownReticles.test.js`, `e2e/reticles.spec.js`.
- KI-Optikdaten: `core/opticLink.js`, `core/kiLink.js` und `ui/kiLink.js` (auch `withBallistics`), `ui/master/optics.js`; Tests `tests/opticLink.test.js`, `e2e/opticLink.spec.js`.

## Entscheidungen & verworfene Ansätze
- Keine laufenden; Dauerhaftes je Bereich in `docs/Entscheidungen.md`, vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- KI-Optikdaten, Absehen und KI-Absehen am Handy prüfen (Nutzer: KI-Auftrag neu kopieren, VET-RAR 2 mit der Zeichnung vergleichen, Häkchen setzen): `docs/Offene-Themen.md`, Abschnitt 1.
- „Foto findet den Termin“ (#311), Termin mit Eintrag (#313), fehlende Treffer (#312), Anschlag & Auflage (#314), Schießhand (#316), „Kombiniert“ (#307): `docs/Offene-Themen.md`, Abschnitt 1.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6.

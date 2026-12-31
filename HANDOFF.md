# HANDOFF
- **Datum:** 2026-12-31 | **Branch/Tag:** `claude/cool-hawking-4pb3lp` (Basis main nach #318) | **Status:** `stabil`, Stand inkl. PR „Absehen als Stammdaten“

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Absehen als Stammdaten (PR nach #318, Nutzer 2026-12-31, E1–E5 A):** Liste „Absehen“ (`customReticles`) aus Bausteinen, Vorschau, „Als Kopie bearbeiten“, Optiken per Name verknüpft,
  Rechner zeichnet es, „Absehen ungeprüft“ bis zum Häkchen. Datenformat 20 (alle Geräte aktualisieren). Teil 2 von 3. Regeln: `docs/Entscheidungen.md`, Stammdaten und Wartung.
- **KI-Optikdaten (#318, Nutzer 2026-12-31, E1–E5 A):** Optik-Link `#optik?…` füllt „Neue Optik“ aus, Seite unter Funktionen (nur mit Ballistik), „Mit KI anlegen“ bei Optiken.
  Teil 1 von 3. Regeln: `docs/Entscheidungen.md`, Stammdaten und Wartung.
- **Schießhand je IPSC-Stage (#316, Nutzer 2026-12-31, E1–E2 A):** freiwillige Auswahl Beidhändig, Strong Hand, Weak Hand, Gemischt; in Liste, Eintrag und Ergebnisbild.
  Datenformat 19. Regeln: `docs/Entscheidungen.md`, Einträge und Treffer. #317: Ergebnisbild ab 17 Stages ohne Überlappung (`computeStageLayout`).

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Absehen: `core/ownReticles.js` (Datensatz, Textformen, `withReticle`, `ownReticleOf`, `linkOptics`, `copyBuiltIn`), `core/ballistics/reticleDraw.js` (`drawOwn`, `ownDrawable`),
  `core/ballistics/hold.js` (`knownReticle`, `elevationMarks`), `ui/master/reticles.js`, `views/forms/reticle.html`, `ui/comboStore.js` (`resolvedOptic`), `ui/ballistics/reticle.js`;
  Tests `tests/ownReticles.test.js`, `e2e/reticles.spec.js`.
- KI-Optikdaten: `core/opticLink.js` (lesen, `matchReticle`, `mergeOpticValues`, Auftrag), `core/kiLink.js` und `ui/kiLink.js`, `ui/opticLink.js`, `ui/master/optics.js`;
  Tests `tests/opticLink.test.js`, `e2e/opticLink.spec.js`.
- Schießhand: `core/stages.js` (`HANDS`, `handLabel`, `copyStageSetup`), `ui/stageEdit.js`, `ui/stages.js`, `ui/stageRows.js`, `core/canvas/stageTable.js`; Tests `tests/stages.test.js`, `e2e/stages.spec.js`.

## Entscheidungen & verworfene Ansätze
- Teil 3 (KI-Absehen, beauftragt): Die KI liefert Optik- und Absehen-Link in einer Antwort, die App verbindet sie über den Namen (Reihenfolge egal); gibt es das Absehen schon, genügt der Optik-Link.
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Teil 3 KI-Absehen: Link `#absehen?…`, KI-Auftrag mit beiden Links, „Mit KI anlegen“ bei Absehen, Hilfe- und Schnittstellenseite; `docs/Offene-Themen.md`, Abschnitt 2.
- Absehen als Stammdaten am Handy prüfen (Nutzer: VET-RAR 2 anlegen, mit der Zeichnung vergleichen, Häkchen setzen).
- „Foto findet den Termin“ (#311), Termin mit Eintrag (#313), fehlende Treffer (#312), Anschlag & Auflage (#314), Schießhand (#316), „Kombiniert“ (#307), KI-Optikdaten: `docs/Offene-Themen.md`, Abschnitt 1.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6.

# HANDOFF
- **Datum:** 2027-01-02 | **Branch/Tag:** `claude/festive-brown-9hc0nt` (Basis main nach #333) | **Status:** `stabil`, Stand inkl. #334 (Gründe als Liste)

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **Ballistik: Gründe als Liste (#334, Nutzer 2027-01-02, E1–E4 A):** Sprung/Wind/Drall/Coriolis je Zeile mit Wert und Pfeil (▲ ▼ ◀ ▶, Lage des Treffers),
  Turm: im Kasten Höhe bzw. Seite, sonst zwei Spalten; in den Details. Rückmeldung zu #280 damit erledigt.
- **Fleck-Assistent „Link einfügen“ (#333, Nutzer 2027-01-02, E4/E5 A):** KI-Antwort bei den Treffern einfügen (beide Wege), Treffer ersetzen die Serie,
  Scheibe/Kaliber aus dem Link; Foto-Auftrag nennt Rasterscheiben; angetippter Raster-Link nur mit Hinweis.
- **Fleck-Assistent „Neu einschießen“ (#332, Nutzer 2027-01-02, E1–E7 A):** Wahl des Wegs (ohne Fleck/GEE gleich „Neu“); Entfernung, Serien auf die Mitte (GEE: Hochschuss)
  mit Klicks bis „Sitzt“, Türme auf 0 + Fleck bzw. GEE speichern (Rückgängig), danach „Weiter: umstellen“. Nur der Fleck wird gespeichert.

## Relevante Dateien
Nur zu den Themen oben; alles andere: README, Abschnitt „Struktur“.
- Fleck-Assistent: `core/ballistics/zeroWizard.js` (`wizardModes`, `zeroInAim`, `zeroInTarget`, `wizardLinkShots` …), `core/ballistics/text.js` (Abschnitte „Fleck-Assistent“, „neu einschießen“),
  `ui/ballistics/zeroWizard.js` (beide Wege), `ui/ballistics/zeroSwitch.js` (`switchZero`), `ui/ballistics/gee.js` (`geeOf`), `core/ballistics/zeroCompare.js` (`geeInfo`),
  `ui/plotGestures.js`, `ui/targetSvg.js`, `views/dialogs.html` (`zeroWizardModal`, Abschnitte `data-zw-step` 0/n1/1–4/n3); `ballisticsCalc.wizardTargetId` (gerätebezogen).
  Tests `tests/ballisticsZeroWizard.test.js`, `e2e/ballistics.spec.js` („Auf 25 m einschießen …“, „Fleck-Assistent ‚Neu einschießen‘ …“, „… ‚Link einfügen‘ …“).
- Link: `core/shotLink.js` (`isGridLink`, Rasterscheiben im Foto-Auftrag), `ui/shotLink.js` (`GRID_LINK_HINT`), `docs/Scheibenfoto-KI.md`; Tests `tests/gridTarget.test.js`.
- Gründe: `core/ballistics/text.js` (`sideCauses`, `heightCauses`, `causeText`), `ui/ballistics/view.js` (`causeBlock`); Tests `tests/ballisticsText.test.js`,
  `e2e/ballistics.spec.js` („Absehen-Grafik …“, „Erddrehung und Sprung …“).

## Entscheidungen & verworfene Ansätze
- Angetippter Raster-Link öffnet den Assistenten nicht selbst (E5 B verworfen), nur Hinweis.
- Rasterscheibe im Tagebuch (Einträge, Trefferbild, Wertung) ist ein eigenes Thema: `docs/Offene-Themen.md`.
- Gründe: Emoji-Pfeile verworfen (sehen je Handy anders aus). Offen: Seite zeigt sonst überall L/R statt ◀/▶ (Nutzer 2027-01-02), Wahl A/B/C steht aus.
- Dauerhaftes in `docs/Entscheidungen.md`, Abschnitt „Ballistik“ (Fleck-Assistent, Neu einschießen, Rasterscheibe, Gründe als Liste), vor Arbeiten dort lesen.

## Offene Punkte & bekannte Bugs
- In manchen Claude-Umgebungen scheitert lokal der Laufzeit-Test an `#panelHits`.
- Ohne Baustein: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen in eigenen Absehen und Kopien.
- Kein konkreter Fehler der App bekannt. Am echten Gerät zu prüfen, Ideen, Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- Seite L/R → ◀/▶ überall (Turm, Tafel, Kombiniert, Absehen, Fleck-Assistent, Druck)? Antwort des Nutzers abwarten, dann ggf. Konzept-Karte.
- Am Stand prüfen: neu einschießen auf 25 m und umstellen mit der Rasterscheibe, KI-Foto-Auftrag neu kopieren und Raster-Link einfügen: `docs/Offene-Themen.md`, Abschnitt 1.
- Karte mit Anschlag probedrucken: QR-Code (26 mm) am Handy scannen, Zusatzzeile im Foto von der KI lesen lassen: `docs/Offene-Themen.md`, „Scheibenkarten mit Anschlag“.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; vorher Konzept-Karte.

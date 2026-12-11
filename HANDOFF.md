# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/loving-curie-8xtufn` (PR „Treffer-Tab aufgeräumt“, Basis main nach #143) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Treffer-Tab aufgeräumt** (Konzept-Karte + Entwurfsgrafik, Nutzer-Entscheid 1A/2B/3B).
  - Entfallen: `#canvasMetaSummary` (Munition/Stand unter der Grafik, samt `renderCanvasMetaSummary`), Wort „Wertung“ vor `#quickScoringLabel`, `#btnQuickJumpSetup` (Waffen-Zeile „Ändern“, `#quickBarWeapon/Meta`), Karte mit `#shotPlotHint`.
  - `#btnOpenShotPlot` jetzt goldener Knopf „◎ Trefferbild“ in der Wertungs-Zeile links von `#btnClearAll`; Sichtbarkeit unverändert (`renderShotPlotButton`: passende Scheibe, Training/Bewerb mit Ablauf); keine Kurzinfo/Anzahl.
  - Wertungs-Chip bleibt reine Anzeige (kein Sprung ins Setup).
- **Aus #143: Distanz bei der Siegerehrung** (`SESSION_TYPES[*].distance`; Grafik-Kopf bei Siegerehrung nur wenn eingetragen).
- **Aus #142:** „Durchgang verschieben“ im Editor (Karte MantisX, `#btnSensorMoveRun`), gesperrt bei offenen Änderungen.
- **Aus #141/#140:** „Über die App“ als Klapp-Karten; Stil-Standard Einstellungs-Unterseiten Teil 1.
- **Aus #137/#139/#136/#135/#134–#132:** Sicherung/Cloud & Datenbank/Funktionen als Klapp-Karten, Hub + Unterseiten, Bereinigung.
- Verifiziert lokal: Lint, 529 Unit-Tests, 154 E2E (desktop + pixel7); Screenshots vorher/nachher Pixel 7 (Treffer-Tab oben/unten).

## Relevante Dateien
- `src/views/editor.html`: Wertungs-Zeile mit `#btnOpenShotPlot`; Munition/Stand-Kasten, Waffen-Zeile, Trefferbild-Karte entfernt.
- `src/js/ui/preview.js`: ohne Quick-Bar/`renderCanvasMetaSummary`; `src/js/ui/ammo.js`, `src/js/ui/events.js`: Aufrufe entfernt.
- `src/js/ui/shotPlot.js`: `renderShotPlotButton` nur noch Sichtbarkeit.
- `e2e/shotPlot.spec.js`: Kurzinfo-Prüfungen ersetzt (Knopf in der Zeile, Wiederöffnen zeigt Treffer, entfernte Elemente fehlen).
- `src/js/core/constants.js` (`distance`), `core/canvas/header.js`, `core/entry.js`, `core/record.js`: Distanz Siegerehrung (#143).
- `src/js/ui/sensor.js`: Verschieben im Editor (#142).

## Entscheidungen & verworfene Ansätze
- Treffer-Tab: Trefferbild-Knopf gold mit Symbol (grau verworfen); Anzahl/Kurzinfo im Knopf verworfen; Chip als Sprung ins Setup verworfen (Tab „Setup“ genügt). Munition/Stand nur noch im Setup und in der Eintrags-Ansicht.
- Siegerehrung: Distanz in der Grafik nur wenn eingetragen (immer mit „–“ / gar nicht verworfen); überall wie Bewerb angezeigt (nur Editor+Ansicht verworfen). Eigene Art-Eigenschaft `distance` statt Sonderfall `isCeremony` – trennt Distanz von Munition (`live`).
- Durchgang verschieben nur im Editor (beide Stellen verworfen); gesperrt bei offenen Änderungen (Auto-Speichern verworfen); ein Button statt ⇄ je Zeile.
- Prüfung „Ziel im Editor mit offenen Änderungen“ in `ui/moveRun.js` bleibt als Absicherung, ist vom Editor aus aber nicht mehr erreichbar (Quelle = Editor-Aktivität).
- Keine Datenstruktur-Änderung (Feld `distance` bestand) → Datenkonsistenz-Checkliste nicht betroffen.
- Bisherige gelten: Hauptknopf-Standard gold mit Symbol, Zweitknopf grau mit Rand; Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Ältere App-Versionen leeren die Distanz einer Siegerehrung beim Speichern (alte `stripUnusedFields`) – über Cloud-Abgleich würde das auf andere Geräte übertragen, bis alle aktualisiert sind.
- Treffer-Tab, Verschieben-Button am echten Handy ungeprüft (nur Pixel-7-Emulation); Wertungs-Zeile mit 3 Elementen auf 320-px-Displays ungeprüft (Chip kürzt mit „…“).
- Stil-Standard Teil 2 (vom Nutzer verschoben): 3 Verschachtelung (Cloud & DB 2 Ebenen), 4 Symbol-Kacheln nur in Cloud-Unterkarten, 5 Kartenfarbe 2. Ebene heller, 6 Pillen uneinheitlich, 9 „Automatisch abgleichen“ Häkchen statt Schalter / Backup-Erinnerung ohne ⓘ, 10 lange Erklärtexte statt ⓘ-Infoseite, 12 „Weiteres Gerät verbinden“ sieht aus wie Klapp-Karte, öffnet Dialog, 13 Hub-Zeile Funktionen nie mit Pille.
- Über die App als Webseite nur per E2E geprüft; lange Update-Zeile auf 320-px-Displays ungeprüft.
- Unverändert offen: Papierkorb-Zeile am Handy (lange Titel); keine Desktop-Liste/Detail-Ansicht; Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: App aktualisieren, Treffer-Tab (Knopf „Trefferbild“) am Handy prüfen; Siegerehrung mit Distanz und „Durchgang verschieben“ testen, Rückmeldung.
- Stil-Standard Teil 2: Punkte 3–6, 9, 10, 12, 13 mit Nutzer entscheiden, dann Konzept-Karte → „ok“ → PR.

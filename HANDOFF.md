# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/loving-curie-8xtufn` (PR „Siegerehrung: Distanz wie beim Bewerb“, Basis main nach #142) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Distanz bei der Siegerehrung** (Konzept-Karte, Nutzer-Entscheid 1A/2A).
  - `SESSION_TYPES[*].distance` (neu: Training, Bewerb, Siegerehrung) steuert alles zur Distanz statt `live`: Editor `#distanceWrap` (nicht bei IPSC), `stripUnusedFields` (Siegerehrung behält `distance`, Munition weiter nur `live`), `entry.js` (Tagebuch-Karte, Ansicht „Distanz“), `record.js` (Nachweis-Spalte).
  - Grafik-Kopf (`canvas/header.js`): „DISTANZ: …“ bei Training/Bewerb immer (leer „–“), bei Siegerehrung nur wenn eingetragen.
  - Kein neues Feld (`distance` gab es schon) → DB/Backup/Sync unverändert; Dateiname der PNG bei Siegerehrung unverändert (Art + Name).
- **Aus #142: „Durchgang verschieben“ im Editor** (Karte MantisX unter „+ Durchgang hinzufügen“, `#btnSensorMoveRun`, `renderSensorMoveUI` in `ui/sensor.js`); gesperrt bei offenen Änderungen/neuer Aktivität; aus der Eintrags-Ansicht entfernt.
- **Aus #141/#140:** „Über die App“ als Klapp-Karten; Stil-Standard Einstellungs-Unterseiten Teil 1.
- **Aus #137/#139/#136/#135/#134–#132:** Sicherung/Cloud & Datenbank/Funktionen als Klapp-Karten, Hub + Unterseiten, Bereinigung.
- Verifiziert lokal: Lint, 529 Unit-Tests, 154 E2E (desktop + pixel7); Screenshots vorher/nachher Pixel 7 (Editor, Ansicht, Grafik, Tagebuch).

## Relevante Dateien
- `src/js/core/constants.js`: `distance`-Eigenschaft je Art.
- `src/js/ui/discipline.js`: `#distanceWrap` über `cfg.distance`.
- `src/js/core/model.js`: `stripUnusedFields` – Distanz nur ohne `distance` leeren.
- `src/js/core/entry.js`, `src/js/core/record.js`, `src/js/core/canvas/header.js`: Distanz-Anzeige.
- Tests: `tests/canvasHeader.test.js` (neu, Kopfzeile über Aufzeichnungs-Canvas), `tests/entry.test.js`, `tests/model.test.js`, `tests/record.test.js`, `e2e/sessionTypes.spec.js`.
- `src/views/editor.html`, `src/js/ui/sensor.js`, `e2e/mantisImport.spec.js`: Verschieben im Editor (#142).
- `README.md`: Siegerehrung mit Distanz; Durchgang verschieben im Editor.

## Entscheidungen & verworfene Ansätze
- Siegerehrung: Distanz in der Grafik nur wenn eingetragen (immer mit „–“ / gar nicht verworfen); überall wie Bewerb angezeigt (nur Editor+Ansicht verworfen). Eigene Art-Eigenschaft `distance` statt Sonderfall `isCeremony` – trennt Distanz von Munition (`live`).
- Durchgang verschieben nur im Editor (beide Stellen verworfen); gesperrt bei offenen Änderungen (Auto-Speichern verworfen); ein Button statt ⇄ je Zeile.
- Prüfung „Ziel im Editor mit offenen Änderungen“ in `ui/moveRun.js` bleibt als Absicherung, ist vom Editor aus aber nicht mehr erreichbar (Quelle = Editor-Aktivität).
- Keine Datenstruktur-Änderung (Feld `distance` bestand) → Datenkonsistenz-Checkliste nicht betroffen.
- Bisherige gelten: Hauptknopf-Standard gold mit Symbol, Zweitknopf grau mit Rand; Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Ältere App-Versionen leeren die Distanz einer Siegerehrung beim Speichern (alte `stripUnusedFields`) – über Cloud-Abgleich würde das auf andere Geräte übertragen, bis alle aktualisiert sind.
- Verschieben-Button am echten Handy ungeprüft (nur Pixel-7-Emulation).
- Stil-Standard Teil 2 (vom Nutzer verschoben): 3 Verschachtelung (Cloud & DB 2 Ebenen), 4 Symbol-Kacheln nur in Cloud-Unterkarten, 5 Kartenfarbe 2. Ebene heller, 6 Pillen uneinheitlich, 9 „Automatisch abgleichen“ Häkchen statt Schalter / Backup-Erinnerung ohne ⓘ, 10 lange Erklärtexte statt ⓘ-Infoseite, 12 „Weiteres Gerät verbinden“ sieht aus wie Klapp-Karte, öffnet Dialog, 13 Hub-Zeile Funktionen nie mit Pille.
- Über die App als Webseite nur per E2E geprüft; lange Update-Zeile auf 320-px-Displays ungeprüft.
- Unverändert offen: Papierkorb-Zeile am Handy (lange Titel); keine Desktop-Liste/Detail-Ansicht; Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: App aktualisieren, Siegerehrung mit Distanz erfassen (Grafik prüfen) und „Durchgang verschieben“ im Editor testen, Rückmeldung.
- Stil-Standard Teil 2: Punkte 3–6, 9, 10, 12, 13 mit Nutzer entscheiden, dann Konzept-Karte → „ok“ → PR.

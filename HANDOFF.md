# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/loving-curie-8xtufn` (PR „MantisX: Durchgang verschieben im Editor“, Basis main nach #141) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): „Durchgang verschieben“ im Editor** (Konzept-Karte, Nutzer-Entscheid 1A/2A/3A).
  - Button `#btnEntryMoveRun` aus der Eintrags-Ansicht (Karte Eckdaten) entfernt.
  - Neu im Editor, Karte MantisX, unter „+ Durchgang hinzufügen“: `#sensorMoveWrap` mit `#btnSensorMoveRun` („⇄ Durchgang verschieben …“) und Hinweis `#sensorMoveHint`.
  - Sichtbar, sobald mind. ein Durchgang eingetragen ist; frei nur, wenn Aktivität gespeichert (`store.sessions`) und `!store.isDirty`. Sonst gesperrt: „Ungespeicherte Änderungen – erst speichern, dann verschieben.“ bzw. bei neuer Aktivität „Erst speichern, dann verschieben.“
  - `renderSensorMoveUI()` (`ui/sensor.js`) läuft aus `renderSensorUI` und `renderSessionStatusUI` (also bei jedem `markDirty` und nach dem Speichern).
  - Dialog `#moveRunModal` und Logik (`core/moveRun.js`, `ui/moveRun.js` `runMove`) unverändert; `runMove` bringt den Editor nach dem Verschieben auf den neuen Stand (`renderAllEditorUI`).
- **Aus #141/#140:** „Über die App“ als Klapp-Karten; Stil-Standard Einstellungs-Unterseiten Teil 1.
- **Aus #137/#139/#136/#135/#134–#132:** Sicherung/Cloud & Datenbank/Funktionen als Klapp-Karten, Hub + Unterseiten, Bereinigung.
- Verifiziert lokal: Lint, 525 Unit-Tests, 154 E2E (desktop + pixel7); Screenshots vorher/nachher Pixel 7 (Ansicht, Editor gespeichert, Editor ungespeichert).

## Relevante Dateien
- `src/views/editor.html`: `#sensorMoveWrap` in `#sensorRunsWrap` (Karte MantisX).
- `src/views/entry.html`: Verschieben-Button entfernt.
- `src/js/ui/sensor.js`: `renderSensorMoveUI`, Klick → `openMoveRunModal(store.state.id)`.
- `src/js/ui/editor.js`: `renderSessionStatusUI` ruft `renderSensorMoveUI`.
- `src/js/ui/entryView.js`: Verschieben-Anbindung entfernt.
- `src/js/ui/moveRun.js`: nur Kopfkommentar; `onMoved` optional.
- `e2e/mantisImport.spec.js`: Verschieben über den Editor; Sperre bei Änderungen und bei neuer Aktivität (ersetzt die zwei „gesperrt – Ziel/Quelle“-Tests).
- `README.md`: Abschnitt „Durchgang verschieben“ angepasst.

## Entscheidungen & verworfene Ansätze
- Verschieben nur noch im Editor (beide Stellen behalten verworfen).
- Bei offenen Änderungen/neuer Aktivität gesperrt mit Hinweis (automatisch vorher speichern verworfen – Verschieben speichert beide Aktivitäten sofort, offene Änderungen würden sonst ungefragt gespeichert).
- Ein Button unter der Liste, Durchgang im Dialog wählen (⇄ je Durchgangs-Zeile verworfen).
- Prüfung „Ziel im Editor mit offenen Änderungen“ in `ui/moveRun.js` bleibt als Absicherung, ist vom Editor aus aber nicht mehr erreichbar (Quelle = Editor-Aktivität).
- Keine Datenstruktur-Änderung → Datenkonsistenz-Checkliste nicht betroffen.
- Bisherige gelten: Hauptknopf-Standard gold mit Symbol, Zweitknopf grau mit Rand; Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Verschieben-Button am echten Handy ungeprüft (nur Pixel-7-Emulation).
- Stil-Standard Teil 2 (vom Nutzer verschoben): 3 Verschachtelung (Cloud & DB 2 Ebenen), 4 Symbol-Kacheln nur in Cloud-Unterkarten, 5 Kartenfarbe 2. Ebene heller, 6 Pillen uneinheitlich, 9 „Automatisch abgleichen“ Häkchen statt Schalter / Backup-Erinnerung ohne ⓘ, 10 lange Erklärtexte statt ⓘ-Infoseite, 12 „Weiteres Gerät verbinden“ sieht aus wie Klapp-Karte, öffnet Dialog, 13 Hub-Zeile Funktionen nie mit Pille.
- Über die App als Webseite nur per E2E geprüft; lange Update-Zeile auf 320-px-Displays ungeprüft.
- Unverändert offen: Papierkorb-Zeile am Handy (lange Titel); keine Desktop-Liste/Detail-Ansicht; Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: App aktualisieren, DryFire mit MantisX → Bearbeiten → „Durchgang verschieben“ testen, Rückmeldung.
- Stil-Standard Teil 2: Punkte 3–6, 9, 10, 12, 13 mit Nutzer entscheiden, dann Konzept-Karte → „ok“ → PR.

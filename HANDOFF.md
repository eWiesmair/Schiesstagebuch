# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/modest-fermat-jnzyrv` (PR „Sicherung: kürzere Kartennamen“, Basis main nach #145) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Einstellungen → Sicherung umbenannt** (Konzept-Karte, Nutzer-Entscheid).
  - Karten „JSON-Backup“ → **„Backup“**, „Stammdaten sichern“ → **„Stammdaten“**; Hub-Untertitel „Backup, Stammdaten, Importieren“.
  - Knöpfe „Backup speichern“ / „Stammdaten speichern“, beide `min-w-[12rem] justify-center` (gleich breit; E2E prüft Breite).
  - Pille „N Datensätze“ an der Stammdaten-Karte entfernt (Element + `setSectionSummary('backupShare', …)` in `ui/backup.js`); Backup-Pille „Zuletzt …“/„Backup fällig“ bleibt.
  - Doku angepasst: README, `docs/Speicherkonzept.md`, `docs/Firebase-Einrichtung.md`.
- **Aus #145:** Setup aufgeräumt, Karten `generalCard`, `weaponCard`, `scoringCard`, `resultCard`, `sensorBlock`, `notesCard` auf-/zuklappbar mit Kurzinfo (`ui/setupCards.js`); Standard offen, Zustand nur je Sitzung.
- **Aus #144:** Treffer-Tab aufgeräumt (Knopf „Trefferbild“ in der Wertungs-Zeile). **Aus #143:** Distanz bei der Siegerehrung.
- Verifiziert lokal: Lint, 532 Unit-Tests, 156 E2E (desktop + pixel7); Screenshot vorher/nachher (Pixel-7-Breite).

## Relevante Dateien
- `src/views/backup.html`: Karten `backupJson` / `backupShare` / `backupImport`; Knöpfe `#btnExportJson`, `#btnExportShared`.
- `src/js/ui/backup.js`: `renderShareSelection` ohne Pille (nur Zähler je Kategorie + Knopf aktiv/inaktiv).
- `e2e/backup.spec.js`, `e2e/share.spec.js` (Titel, keine Pille, Knopftexte, gleiche Breite), `e2e/backupReminder.spec.js` (Kommentar).
- Aus #145: `src/js/ui/setupCards.js`, `src/views/editor.html`, `tests/setupCards.test.js`.

## Entscheidungen & verworfene Ansätze
- Reset „alle offen“ explizit an den Öffnen-Stellen (statt Erkennung über Objekt-/ID-Wechsel in `renderAllEditorUI` – würde bei Trefferbild/Verschieben ungewollt zurücksetzen). „Fortsetzen“ eines Entwurfs setzt nicht zurück.
- Ein-/Ausblenden über CSS-Klasse `is-collapsed`, damit `hidden`-Logik (z. B. `#scoringMasterBtn`) unberührt bleibt; `:has()` verworfen (ältere Android-WebViews).
- Klapp-Zustand nicht gespeichert (nur Sitzung). Kurzinfo statt nur Titel (4B verworfen); Ablauf ganz entfernen / lang lassen verworfen (1B/1C).
- Keine Datenstruktur-Änderung (#145, dieser PR) → Datenkonsistenz-Checkliste nicht betroffen.
- Knopf-Texte mit Verb („… speichern“), Kartentitel ohne Verb; Dateiformat JSON nur noch bei „JSON importieren“ und im Untertitel der Import-Karte.
- Bisherige gelten: Hauptknopf gold mit Symbol, Zweitknopf grau mit Rand; Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Nächster Nutzerwunsch (eigener PR, ohne Konzeptgrafik freigegeben): Treffer-Tab – im Wertungs-Chip „• 8 × 3“ (Ablauf) und „◎“ vor „Trefferbild“ entfernen (Zeilenumbruch am Handy).
- Warnungen in zugeklappten Karten (z. B. Munition passt nicht zum Kaliber) erst nach Aufklappen sichtbar.
- Ältere App-Versionen leeren die Distanz einer Siegerehrung beim Speichern – über Cloud-Abgleich übertragbar, bis alle aktualisiert sind.
- Setup-/Treffer-Tab am echten Handy ungeprüft (nur Pixel-7-Emulation); 320-px-Displays ungeprüft (Pillen kürzen mit „…“).
- Stil-Standard Teil 2 (vom Nutzer verschoben): 3 Verschachtelung, 4 Symbol-Kacheln, 5 Kartenfarbe 2. Ebene, 6 Pillen uneinheitlich, 9 Häkchen statt Schalter / Backup ohne ⓘ, 10 lange Erklärtexte statt ⓘ, 12 „Weiteres Gerät verbinden“, 13 Hub-Zeile Funktionen ohne Pille.
- Unverändert offen: Papierkorb-Zeile am Handy (lange Titel); keine Desktop-Liste/Detail-Ansicht; Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Treffer-Tab: Wertungs-Chip ohne Ablauf, „Trefferbild“ ohne Symbol (eigener PR, dann mergen).
- Nutzer: Setup-Klappkarten am Handy prüfen, Rückmeldung; danach Stil-Standard Teil 2 klären.

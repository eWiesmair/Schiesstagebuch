# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/loving-curie-8xtufn` (PR „Treffer-Leiste einzeilig“, Basis main nach #145) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Treffer-Leiste einzeilig** (Nutzerwunsch, ohne Konzeptgrafik freigegeben): `#quickScoringLabel` nur Wertungsmodus-Name (ohne „• 8 × 3“, `ui/preview.js`), `#btnOpenShotPlot` ohne ◎-Symbol. Bei 360 px Breite jetzt eine Zeile statt Umbruch (Leiste 86 → 52 px).
- **Aus #145: Setup aufgeräumt + Karten auf-/zuklappbar** (Konzept-Karte, Nutzer-Entscheid 1A–4A).
  - Entfallen: `#rangeInfo` (Adresse + „Route ↗“, Stand-Hinweise), „ (in der Grafik)“ in allen `nameLabel`, `#profileInfo`, `#distChipsHint`, `#formatHint` (alle Modi), `#competitionReportHint`, `#weaponInfo`; `#ammoInfo` nur noch Munitionsdaten (keine „unter Stammdaten anlegen“-Hinweise).
  - Bleiben: `#sessionTargetInfo`, `#ammoCaliberWarning`, `#shotCountHint`, Hit-Factor-Hinweis, `#sensorHint`, `#sensorMoveHint`, Feldbeschriftungen.
  - `#competitionNameLabel` im Stil Datum/Schießstand (xs, fett, Großbuchstaben).
  - `#formatSummary` kurz über `describeFormat`: „4 × 5 = 20 Schuss“ / „2 × 3 = 6 Scheiben“ / „8 Papier + 4 Stahl = 20 Treffer“.
  - Karten `generalCard`, `weaponCard`, `scoringCard`, `resultCard`, `sensorBlock`, `notesCard`: Kopf-Knopf `.master-toggle` (Pfeil, Titel, `.master-summary`), Körper `#<id>Body`; Klasse `is-collapsed` blendet `.setup-open-only` (Stammdaten-Knöpfe, Bericht-Zähler) aus, offen ist die Pille aus (CSS in `src/styles.css`).
  - Standard offen; `openAllSetupCards()` bei Laden, Vorlage, Neu, Erfassen-leer, Tagebuch leeren; Wechsel Treffer ↔ Setup und Speichern behalten den Zustand.
  - Kurzinfos `getSetupCardSummaries(st, {ranges, profiles})`: Art · TT.MM. · Stand; Waffe (+ Munition) bzw. „Keine Waffe“; Wertungsmodus · Distanz · Ablauf (· Schuss); Platz/Gesamt/HF; MantisX „n Durchgänge“/„Aus“; Notiz „n Zeichen“/„Leer“.
- **Aus #144:** Treffer-Tab aufgeräumt (Knopf „Trefferbild“ in der Wertungs-Zeile).
- **Aus #143:** Distanz bei der Siegerehrung. **Aus #142:** „Durchgang verschieben“ in Karte MantisX.
- Verifiziert lokal: Lint, 532 Unit-Tests, 156 E2E (desktop + pixel7); Screenshots vorher/nachher Setup (Pixel 7) und Treffer-Leiste (360 px).

## Relevante Dateien
- `src/js/ui/setupCards.js` (neu): `SETUP_CARD_IDS`, `setSetupCardOpen`, `openAllSetupCards`, `bindSetupCards`, `getSetupCardSummaries`, `renderSetupCardSummaries`.
- `src/views/editor.html`: Setup-Karten mit Klapp-Kopf; Infozeilen entfernt; Notiz-Titel `<span>` + `aria-labelledby` am Textfeld.
- `src/js/ui/editor.js` (Stand-/Waffen-/Profil-Hinweise raus, Kurzinfos in `renderSetupUI`), `ui/discipline.js` (Hinweise raus, Kurzform Ablauf), `ui/ammo.js`, `ui/events.js` (Bindung), `ui/sessions.js` (Reset), `core/constants.js` (nameLabel).
- `src/js/ui/preview.js` (Chip-Text), `src/views/editor.html` (Knopf ohne SVG), `e2e/shotPlot.spec.js` (Chip-Text, kein Symbol) – dieser PR.
- Tests (#145): `tests/setupCards.test.js` (neu), `e2e/sessionTypes.spec.js` (neuer Test Klapp-Karten), `e2e/plates.spec.js`, `e2e/master.spec.js` angepasst.

## Entscheidungen & verworfene Ansätze
- Reset „alle offen“ explizit an den Öffnen-Stellen (statt Erkennung über Objekt-/ID-Wechsel in `renderAllEditorUI` – würde bei Trefferbild/Verschieben ungewollt zurücksetzen). „Fortsetzen“ eines Entwurfs setzt nicht zurück.
- Ein-/Ausblenden über CSS-Klasse `is-collapsed`, damit `hidden`-Logik (z. B. `#scoringMasterBtn`) unberührt bleibt; `:has()` verworfen (ältere Android-WebViews).
- Klapp-Zustand nicht gespeichert (nur Sitzung). Kurzinfo statt nur Titel (4B verworfen); Ablauf ganz entfernen / lang lassen verworfen (1B/1C).
- Keine Datenstruktur-Änderung → Datenkonsistenz-Checkliste nicht betroffen.
- Treffer-Leiste: Ablauf nur noch im Setup (Kurzform bei „Ablauf festlegen“) und in der Grafik; Knopf „Trefferbild“ ohne Symbol (Platz geht vor Stil-Standard „gold mit Symbol“).
- Bisherige gelten: Hauptknopf gold mit Symbol, Zweitknopf grau mit Rand; Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Warnungen in zugeklappten Karten (z. B. Munition passt nicht zum Kaliber) erst nach Aufklappen sichtbar.
- Ältere App-Versionen leeren die Distanz einer Siegerehrung beim Speichern – über Cloud-Abgleich übertragbar, bis alle aktualisiert sind.
- Setup-/Treffer-Tab am echten Handy ungeprüft (nur Pixel-7-Emulation); 320-px-Displays ungeprüft (Pillen kürzen mit „…“).
- Stil-Standard Teil 2 (vom Nutzer verschoben): 3 Verschachtelung, 4 Symbol-Kacheln, 5 Kartenfarbe 2. Ebene, 6 Pillen uneinheitlich, 9 Häkchen statt Schalter / Backup ohne ⓘ, 10 lange Erklärtexte statt ⓘ, 12 „Weiteres Gerät verbinden“, 13 Hub-Zeile Funktionen ohne Pille.
- Unverändert offen: Papierkorb-Zeile am Handy (lange Titel); keine Desktop-Liste/Detail-Ansicht; Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: Treffer-Leiste und Setup-Klappkarten am Handy prüfen, Rückmeldung; danach Stil-Standard Teil 2 klären.

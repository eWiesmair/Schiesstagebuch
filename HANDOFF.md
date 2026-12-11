# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/modest-fermat-jnzyrv` (PR #147 „Sicherung: Karten Backup/Stammdaten“, Basis main nach #146) | **Status:** `stabil`

## Aktueller Stand
- **Neu (#147): Einstellungen → Sicherung umbenannt** (Konzept-Karte, Nutzer-Entscheid).
  - Karten „JSON-Backup“ → **„Backup“**, „Stammdaten sichern“ → **„Stammdaten“**; Hub-Untertitel „Backup, Stammdaten, Importieren“.
  - Knöpfe „Backup speichern“ / „Stammdaten speichern“, beide `min-w-[12rem] justify-center` (gleich breit; E2E prüft Breite).
  - Pille „N Datensätze“ an der Stammdaten-Karte entfernt (Element + `setSectionSummary('backupShare', …)` in `ui/backup.js`); Backup-Pille „Zuletzt …“/„Backup fällig“ bleibt.
- **Aus #146: Treffer-Leiste einzeilig:** `#quickScoringLabel` nur Wertungsmodus-Name (ohne „• 8 × 3“, `ui/preview.js`), `#btnOpenShotPlot` ohne ◎-Symbol; 360 px: eine Zeile.
- **Aus #145: Setup aufgeräumt + Karten auf-/zuklappbar.**
  - Entfallen: `#rangeInfo`, „ (in der Grafik)“ in `nameLabel`, `#profileInfo`, `#distChipsHint`, `#formatHint`, `#competitionReportHint`, `#weaponInfo`; `#ammoInfo` nur Munitionsdaten.
  - Bleiben: `#sessionTargetInfo`, `#ammoCaliberWarning`, `#shotCountHint`, Hit-Factor-Hinweis, `#sensorHint`, `#sensorMoveHint`.
  - `#formatSummary` kurz über `describeFormat` („4 × 5 = 20 Schuss“ …).
  - Karten `generalCard`, `weaponCard`, `scoringCard`, `resultCard`, `sensorBlock`, `notesCard`: Kopf `.master-toggle` + `.master-summary`, Körper `#<id>Body`; `is-collapsed` blendet `.setup-open-only` aus (CSS `src/styles.css`).
  - Standard offen; `openAllSetupCards()` bei Laden, Vorlage, Neu, Erfassen-leer, Tagebuch leeren.
  - Kurzinfos `getSetupCardSummaries(st, {ranges, profiles})`.
- Verifiziert lokal (#147 vor Merge von main): Lint, 532 Unit-Tests, 156 E2E (desktop + pixel7); Screenshot vorher/nachher Sicherung (Pixel-7-Breite). CI auf PR #147 grün.

## Relevante Dateien
- `src/views/backup.html`: Karten `backupJson` / `backupShare` / `backupImport`; Knöpfe `#btnExportJson`, `#btnExportShared` (#147).
- `src/js/ui/backup.js`: `renderShareSelection` ohne Pille (#147).
- `e2e/backup.spec.js`, `e2e/share.spec.js` (Titel, keine Pille, Knopftexte, gleiche Breite), `e2e/backupReminder.spec.js` (#147).
- `src/js/ui/preview.js` (Chip-Text), `src/views/editor.html`, `e2e/shotPlot.spec.js` (#146).
- `src/js/ui/setupCards.js`, `ui/editor.js`, `ui/discipline.js`, `ui/events.js`, `ui/sessions.js`, `tests/setupCards.test.js`, `e2e/sessionTypes.spec.js` (#145).
- Doku: README, `docs/Speicherkonzept.md`, `docs/Firebase-Einrichtung.md` (Kartennamen #147).

## Entscheidungen & verworfene Ansätze
- Kartentitel ohne Verb, Knopf-Texte mit Verb („… speichern“); „JSON“ nur noch bei „JSON importieren“ und im Untertitel der Import-Karte.
- Stammdaten-Karte ohne Anzahl-Pille (Nutzer: kein Mehrwert); Zähler je Kategorie im Inneren bleiben.
- Klapp-Reset „alle offen“ explizit an Öffnen-Stellen (nicht über ID-Wechsel in `renderAllEditorUI`); `is-collapsed` statt `:has()` (ältere Android-WebViews); Klapp-Zustand nur je Sitzung.
- Treffer-Leiste: Ablauf nur im Setup und in der Grafik; „Trefferbild“ ohne Symbol (Platz vor Stil-Standard).
- Keine Datenstruktur-Änderung (#145–#147) → Datenkonsistenz-Checkliste nicht betroffen.
- Bisherige gelten: Hauptknopf gold mit Symbol, Zweitknopf grau mit Rand; Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Warnungen in zugeklappten Karten (z. B. Munition passt nicht zum Kaliber) erst nach Aufklappen sichtbar.
- Ältere App-Versionen leeren die Distanz einer Siegerehrung beim Speichern – über Cloud-Abgleich übertragbar, bis alle aktualisiert sind.
- Setup-/Treffer-Tab/Sicherung am echten Handy ungeprüft (nur Emulation); 320-px-Displays ungeprüft.
- Stil-Standard Teil 2 (vom Nutzer verschoben): 3 Verschachtelung, 4 Symbol-Kacheln, 5 Kartenfarbe 2. Ebene, 6 Pillen uneinheitlich, 9 Häkchen statt Schalter / Backup ohne ⓘ, 10 lange Erklärtexte statt ⓘ, 12 „Weiteres Gerät verbinden“, 13 Hub-Zeile Funktionen ohne Pille.
- Unverändert offen: Papierkorb-Zeile am Handy (lange Titel); keine Desktop-Liste/Detail-Ansicht; Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: Sicherung, Treffer-Leiste und Setup-Klappkarten am Handy prüfen, Rückmeldung; danach Stil-Standard Teil 2 klären.

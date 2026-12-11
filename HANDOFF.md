# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/intelligent-cerf-jc7ajr` (PR „Arbeitsweise: Rückfragen & grafische Konzept-Karten“, Basis main nach #136) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Arbeitsweise in `CLAUDE.md`** (neuer erster Abschnitt, Nutzerwunsch). Keine Code-/Datenänderung.
  - Bei Unklarheiten nachfragen, bis alles eindeutig ist; Fragen gebündelt als Auswahl mit Empfehlung.
  - Vor jeder Umsetzung (außer Tippfehler/eindeutiger Bugfix) grafische Konzept-Karte; bauen erst nach „ok“.
  - Format: PNG als Standard (Entwurf, Ziel, Ändert sich/Bleibt gleich, Optionen, Aufwand/Risiko); klickbarer HTML-Entwurf (privater Link) bei Abläufen über mehrere Schritte; nach UI-Änderungen Screenshot vorher/nachher.
- **Aus #136:** Einstellungen-Übersicht: Zeile „Funktionen“ (`#settingsRow-features`) zeigt **keine Pille mehr** (vorher „MantisX“, wenn aktiviert; Nutzer: „benötigt keiner“). Damit auch keine Pille mehr im Kopf von `#backupFeatures`. Nur Oberfläche, Datenstruktur unberührt (DB/Backup/Sync).
  - MantisX-Status bleibt an der Funktion selbst: Kopf-Pille `#featureMantis` „Aktiviert“ (grün) / „Aus“ (`renderMantisImport()`); KI „Verfügbar“ (`renderBackupView`).
- **Aus #135:** Funktionen-Seite: jede Funktion als aufklappbare Karte (`#featureMantis`, `#featureKi`), beim Öffnen alle zugeklappt (außer Zurück von ⓘ-Unterseite), je Funktion nur ein ⓘ. **Aus #134:** Cloud & Datenbank neu geordnet. **Aus #133/#132:** Bereinigung als Karten; Hub + Unterseiten (`ui/settingsNav.js`).
- Verifiziert (#136): Lint, 523 Unit-Tests, `e2e/backup.spec.js` (12, desktop + pixel7). Dieser PR: `tests/dataConsistency.test.js` grün, CI.

## Relevante Dateien
- `CLAUDE.md`: neuer Abschnitt „Arbeitsweise: erst klären, dann Konzept, dann bauen“ (vor Handoff-Protokoll).
- `src/views/backup.html`: `data-hub-summary="backupFeatures"`-Span entfernt (übrige Hub-Pillen unverändert).
- `src/js/ui/mantisImport.js`: `setSectionSummary('backupFeatures', …)` entfernt.
- `e2e/backup.spec.js`: prüft, dass `#settingsRow-features` keine `[data-hub-summary]` hat.
- Unverändert relevant: `ui/settingsNav.js` (`features.collapsed`, `fromChildInfo`), `ui/collapsible.js` (`setSectionSummary` spiegelt in `[data-hub-summary]`, falls vorhanden).

## Entscheidungen & verworfene Ansätze
- Konzept-Entwürfe grafisch (PNG/klickbar); ASCII-Skizzen verworfen (Nutzer: zu unübersichtlich). Schwelle: alles außer Tippfehler/eindeutige Bugfixes.
- Hub-Zeile „Funktionen“ ohne Kurzinfo; Status nur je Funktion auf der Unterseite (keine Dopplung).
- Aus #135: Pfeil rechts wie übrige Klapp-Unterpunkte; keine Symbole je Funktion; MantisX aus → Hinweis statt ausgegrautem Import; KI ohne Ein/Aus-Schalter.
- Neue Schnittstellen als weitere `<section id="feature…">` in `#backupFeaturesBody`; Pille per `setSectionSummary('feature…', …)`.
- Bisherige gelten: Datenkonsistenz-Regel + Konsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Funktionen-Seite (#135) und Cloud-Seite (#134) am echten Handy ungeprüft (nur Screenshots/Emulator).
- „Automatisch abgleichen“ weiterhin Häkchen (kein Schalter). Papierkorb-Zeile am Handy: Knöpfe rutschen bei langen Titeln um. Desktop: keine Liste/Detail-Ansicht.
- Unverändert offen: Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; 320-px-Displays; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Ab sofort: neue Aufgaben mit Rückfragen + PNG-Konzept-Karte beginnen (Regel in `CLAUDE.md`).
- Nutzer: App aktualisieren, Einstellungen am Handy prüfen (Übersicht ohne MantisX-Pille; Funktionen zugeklappt, MantisX ein/aus, KI-Bereich).
- Danach optional: „Über die App“ auf Kartenstil; „Automatisch abgleichen“ als Schalter; Desktop-Ansicht.

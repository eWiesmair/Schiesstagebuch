# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/kind-allen-pcoyxz` (PR „MantisX-Pille in Einstellungen-Übersicht entfernt“, Basis main nach #135) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR):** Einstellungen-Übersicht: Zeile „Funktionen“ (`#settingsRow-features`) zeigt **keine Pille mehr** (vorher „MantisX“, wenn aktiviert; Nutzer: „benötigt keiner“). Damit auch keine Pille mehr im Kopf von `#backupFeatures`. Nur Oberfläche, Datenstruktur unberührt (DB/Backup/Sync).
  - MantisX-Status bleibt an der Funktion selbst: Kopf-Pille `#featureMantis` „Aktiviert“ (grün) / „Aus“ (`renderMantisImport()`); KI „Verfügbar“ (`renderBackupView`).
- **Aus #135:** Funktionen-Seite: jede Funktion als aufklappbare Karte (`#featureMantis`, `#featureKi`), beim Öffnen alle zugeklappt (außer Zurück von ⓘ-Unterseite), je Funktion nur ein ⓘ. **Aus #134:** Cloud & Datenbank neu geordnet. **Aus #133/#132:** Bereinigung als Karten; Hub + Unterseiten (`ui/settingsNav.js`).
- Verifiziert lokal: Lint, 523 Unit-Tests, `e2e/backup.spec.js` (12, desktop + pixel7).

## Relevante Dateien
- `src/views/backup.html`: `data-hub-summary="backupFeatures"`-Span entfernt (übrige Hub-Pillen unverändert).
- `src/js/ui/mantisImport.js`: `setSectionSummary('backupFeatures', …)` entfernt.
- `e2e/backup.spec.js`: prüft, dass `#settingsRow-features` keine `[data-hub-summary]` hat.
- Unverändert relevant: `ui/settingsNav.js` (`features.collapsed`, `fromChildInfo`), `ui/collapsible.js` (`setSectionSummary` spiegelt in `[data-hub-summary]`, falls vorhanden).

## Entscheidungen & verworfene Ansätze
- Hub-Zeile „Funktionen“ ohne Kurzinfo; Status nur je Funktion auf der Unterseite (keine Dopplung).
- Aus #135: Pfeil rechts wie übrige Klapp-Unterpunkte; keine Symbole je Funktion; MantisX aus → Hinweis statt ausgegrautem Import; KI ohne Ein/Aus-Schalter.
- Neue Schnittstellen als weitere `<section id="feature…">` in `#backupFeaturesBody`; Pille per `setSectionSummary('feature…', …)`.
- Bisherige gelten: Datenkonsistenz-Regel + Konsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Funktionen-Seite (#135) und Cloud-Seite (#134) am echten Handy ungeprüft (nur Screenshots/Emulator).
- „Automatisch abgleichen“ weiterhin Häkchen (kein Schalter). Papierkorb-Zeile am Handy: Knöpfe rutschen bei langen Titeln um. Desktop: keine Liste/Detail-Ansicht.
- Unverändert offen: Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; 320-px-Displays; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: App aktualisieren, Einstellungen am Handy prüfen (Übersicht ohne MantisX-Pille; Funktionen zugeklappt, MantisX ein/aus, KI-Bereich).
- Danach optional: „Über die App“ auf Kartenstil; „Automatisch abgleichen“ als Schalter; Desktop-Ansicht.

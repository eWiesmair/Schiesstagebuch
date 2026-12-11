# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/ecstatic-clarke-42fykq` (PR „Funktionen als aufklappbare Karten“, Basis main nach #134) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Einstellungen → Funktionen neu geordnet** (Nutzer-Rückmeldung: zu groß/unübersichtlich für künftige Schnittstellen, MantisX-ⓘ doppelt). Nur Oberfläche, keine Datenstruktur geändert (DB/Backup/Sync unberührt).
  - Jede Funktion = eigener Klapp-Unterpunkt (`<section>` mit `.master-toggle`, Stil wie `#backupDbLocal`, **ohne Symbole** – Nutzerwunsch): **MantisX** (`#featureMantis`, Untertitel „Sensor-Daten & CSV-Import“) und **KI-Scheibenfoto** (`#featureKi`, „Auswertung mit Claude oder Gemini“).
  - Beim Öffnen der Seite **immer alle zugeklappt** (`SETTINGS_PAGES.features.collapsed`); Ausnahme: Zurück von einer ⓘ-Unterseite (`parent === page`) behält den Klapp-Zustand (`applySettingsPage`, `fromChildInfo`).
  - Kopf-Pille: MantisX „Aktiviert“ (grün) / „Aus“ (neutral), gesetzt in `renderMantisImport()` (aktualisiert sofort beim Umschalten, auch Hub-Pille „MantisX“); KI „Verfügbar“ (grün, in `renderBackupView`).
  - MantisX aufgeklappt: Zeile „MantisX verwenden“ + Schalter `#toggleMantis` + einziges ⓘ (`info-mantis`); darunter `#mantisImportLocked` (Hinweis, nur wenn aus) bzw. `#mantisImportCard` (CSV-Import, nur wenn an). Zweites ⓘ im Import entfernt.
  - KI aufgeklappt: Kurztext + ⓘ (`info-ki`), Auftrag kopieren/Anzeigen, Einfügefeld (`#photoEvalCard` bleibt als Container).
  - KI-Scheibenfoto bekommt bewusst **keinen** Ein/Aus-Schalter (Nutzerentscheidung).
- **Aus #134:** Cloud & Datenbank neu geordnet (Menüpunkte, Unterpunkte zugeklappt). **Aus #133/#132:** Bereinigung als Karten; Hub + Unterseiten (`ui/settingsNav.js`).
- Verifiziert lokal: Lint, 523 Unit-Tests, 157 E2E (desktop + pixel7, inkl. neuem Test „jede Funktion zugeklappt mit Status“), `npm run test:firebase` (14 + 11); Screenshots Pixel 7 (zu/auf × aus/an, KI auf).

## Relevante Dateien
- `src/views/backup.html`: `#backupFeaturesBody` → `#featureMantis`/`#featureMantisBody`, `#featureKi`/`#featureKiBody`; Info-Text KI-Seite (Pfad „→ KI-Scheibenfoto“).
- `src/js/ui/settingsNav.js` (`features.collapsed`, `fromChildInfo`), `ui/mantisImport.js` (Pillen + `#mantisImportLocked`), `ui/backup.js` (Pille `featureKi`).
- Tests: `e2e/helpers.js` (neu `openFeature(page, id)`; `enableMantis` klappt MantisX auf), `e2e/backup.spec.js`, `e2e/mantisImport.spec.js`, `e2e/sessionTypes.spec.js`, `e2e/shotPlot.spec.js`, `e2e-firebase/cloud.spec.js` (`openBackupSection(..., 'featureMantis')`).
- Doku: README (Funktionen-Aufbau, Pfade), `docs/Scheibenfoto-KI.md` (Pfade).

## Entscheidungen & verworfene Ansätze
- Pfeil rechts wie bei den übrigen Klapp-Unterpunkten der App (Cloud-Seite), nicht links wie im ersten Entwurf – einheitliches Bild.
- Symbole je Funktion verworfen (Nutzer: Text reicht).
- MantisX aus: Import-Karte bleibt ausgeblendet (Tests/Logik unverändert), stattdessen kurzer Hinweis statt ausgegrautem Knopf.
- Neue Schnittstellen künftig als weitere `<section id="feature…">` nach demselben Muster in `#backupFeaturesBody`; Pille per `setSectionSummary('feature…', …)`.
- Bisherige gelten: Datenkonsistenz-Regel + Konsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Neue Funktionen-Seite nur per Screenshot (Pixel 7) geprüft; am echten Handy ungeprüft.
- Cloud-Seite (#134) am echten Handy mit eingerichteter Cloud weiter ungeprüft.
- „Automatisch abgleichen“ weiterhin Häkchen (kein Schalter). Papierkorb-Zeile am Handy: Knöpfe rutschen bei langen Titeln um. Desktop: keine Liste/Detail-Ansicht.
- Unverändert offen: Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; 320-px-Displays; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: App aktualisieren, Einstellungen → Funktionen am Handy prüfen (zugeklappt, Pillen, MantisX ein/aus, KI-Bereich), Rückmeldung zu Texten.
- Danach optional: „Über die App“ auf Kartenstil; „Automatisch abgleichen“ als Schalter; Desktop-Ansicht.

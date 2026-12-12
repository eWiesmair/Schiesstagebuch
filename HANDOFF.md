# HANDOFF
- **Datum:** 2026-12-12 | **Branch/Tag:** `claude/sharp-mccarthy-zip0t1` (PR „Stammdaten-Vorlage + Import-Vorschau mit Auswahl“, Basis main nach #147) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Stammdaten-Vorlage + Vorschau „Stammdaten übernehmen“** (klickbarer Konzept-Entwurf, Nutzer-Entscheid 1A, 2A, 3A, nur online; Ablauf „wie im Entwurf“).
  - Vorlage `public/vorlagen/stammdaten.json` (Format = „Stammdaten speichern“, `kind: "stammdaten"`): derzeit **nur 7 Scheiben** aus der Datei des Nutzers (Stände/Munition/Vereine bewusst nicht – Nutzerwunsch; enthielten u. a. Personennamen).
  - Knopf „Vorlage laden“ in Einstellungen → Sicherung → Importieren (neben „JSON importieren“): lädt die Datei erst auf Knopfdruck (`getMasterTemplateUrl`: Webseite daneben, lokale Datei → GitHub-Seite), `cache: 'no-store'`; offline/Netzfehler → „Vorlage nur mit Internet abrufbar.“, 404 → „Keine Vorlage verfügbar.“, kein `kind: stammdaten` → „Vorlage ist ungültig.“
  - Service Worker lässt `/vorlagen/` aus dem Offline-Cache. Vorlage ändern = Datei im Git ersetzen + mergen (kein App-Update).
  - Vorschau-Dialog `#sharedImportModal` für Vorlage **und** Stammdaten-Dateien (ersetzt Ja/Nein-Rückfrage): Reiter je Art „Scheiben 3/7“ (ausgewählt/gesamt), Status Neu/Geändert/Gleich/Name vergeben, Felder alt → neu, Häkchen je Datensatz, Alle/Keine je Art, „Übernehmen (n)“. Neu + Geändert vorausgewählt; Gleich/Konflikt nicht wählbar. Zurück-Taste schließt ihn.
  - Backup-Import (vollständiges Backup) unverändert mit Rückfrage.
- Verifiziert lokal: Lint, 540 Unit-Tests, 158 E2E (desktop + pixel7); echte Vorlage über HTTP-Server in der gebauten App geladen (neuer Nutzer: 3 geändert, 4 gleich, keine Konsolenfehler); Screenshots vorher/nachher Pixel 7.

## Relevante Dateien
- `src/js/core/share.js`: `mergeSharedList(…, include)` liefert `items` (Status, `changes`); neu `describeRecordChanges`, `formatShareValue`, `shareItemKey`, `isSelectableShareItem`, `defaultShareSelection`, `applySharedSelection`; `planSharedImport` liefert zusätzlich `incoming`/`items`.
- `src/js/ui/sharedImport.js` (neu): Vorschau-Dialog; `src/views/dialogs.html` (`#sharedImportModal`).
- `src/js/ui/backup.js`: `importSharedMasterData` → Vorschau, `applySharedImport(plan, selection)`, `loadMasterTemplate`; `src/views/backup.html` (`#btnLoadMasterTemplate`, Hinweistext).
- `src/js/core/appinfo.js`: `MASTER_TEMPLATE_PATH`, `getMasterTemplateUrl`; `src/sw.template.js` (Ausnahme `/vorlagen/`).
- `src/js/main.js`, `ui/events.js`, `ui/backButton.js`: Bindung.
- `public/vorlagen/stammdaten.json` (neu).
- Tests: `tests/share.test.js` (Vorschau, Auswahl, Vorlage-Datei gültig + nur Scheiben), `tests/appinfo.test.js`, `e2e/share.spec.js` (neuer Test „Vorlage laden“), `e2e/ammo.spec.js` angepasst. Doku: README, `docs/Speicherkonzept.md`.

## Entscheidungen & verworfene Ansätze
- Vorlage als eigene Datei neben der App statt im App-HTML (App bleibt klein, Aktualisierung ohne Update); Laden nur auf Knopfdruck und nur online (Offline-Cache verworfen, Entscheid 4).
- Kein eigener Download-Knopf für die Vorlage (3A); kein Hinweis in den Stammdaten bei leerer Liste (2A, nur Sicherung).
- Vorauswahl Neu + Geändert (1A); Abgleich weiter über ID, sonst Name; eigene ID und private Vereinsfelder bleiben.
- Vorlage ist öffentlich abrufbar → keine Personennamen/Mitgliedsdaten; Unit-Test erzwingt derzeit „nur Scheiben“ (bei Erweiterung bewusst anpassen).
- Keine Datenstruktur-Änderung (kein Meta-Schlüssel, kein Schema) → DB, Backup, Cloud-Abgleich unverändert; Datenkonsistenz-Test grün.
- E2E testet offline über `setOffline` und ungültige Vorlage; Netzfehler/404 nicht, da der Browser sie als Konsolenfehler meldet (Test-Fixture verbietet Konsolenfehler).
- Bisherige gelten: Hauptknopf gold mit Symbol, Zweitknopf grau mit Rand; Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Vorlage enthält nur Scheiben; weitere Arten (Stände, Munition, Vereine) erst nach Nutzerentscheid und Prüfung auf persönliche Daten.
- „Vorlage laden“ am echten Handy und auf GitHub Pages nach dem Merge ungeprüft (lokal nur über HTTP-Server/Emulation).
- Beim Import einer Datei mit Umbenennung auf einen vergebenen Namen bleibt der Datensatz als „Name vergeben“ unverändert (keine Auflösung in der Vorschau).
- Aus früheren PRs: Treffer-Tab – im Wertungs-Chip „• 8 × 3“ und „◎“ vor „Trefferbild“ entfernen (Zeilenumbruch am Handy); Warnungen in zugeklappten Setup-Karten erst nach Aufklappen sichtbar; ältere App-Versionen leeren die Distanz einer Siegerehrung; Setup-/Treffer-Tab am echten Handy und 320-px-Displays ungeprüft.
- Stil-Standard Teil 2 (vom Nutzer verschoben): 3 Verschachtelung, 4 Symbol-Kacheln, 5 Kartenfarbe 2. Ebene, 6 Pillen uneinheitlich, 9 Häkchen statt Schalter / Backup ohne ⓘ, 10 lange Erklärtexte statt ⓘ, 12 „Weiteres Gerät verbinden“, 13 Hub-Zeile Funktionen ohne Pille.
- Unverändert offen: Papierkorb-Zeile am Handy (lange Titel); keine Desktop-Liste/Detail-Ansicht; Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: nach dem Merge auf der Seite „Vorlage laden“ am Handy testen; entscheiden, ob weitere Arten in die Vorlage sollen.
- Danach: Treffer-Tab Wertungs-Chip ohne Ablauf, „Trefferbild“ ohne Symbol (eigener PR).

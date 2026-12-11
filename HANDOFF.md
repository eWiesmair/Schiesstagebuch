# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/elegant-meitner-fg7zp4` (PR „Einstellungen: einheitlicher Stil für Unterseiten“, Basis main nach #137) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Stil-Standard für Einstellungs-Unterseiten, Teil 1** (Nutzer-Vergleich Funktionen · Sicherung · Cloud & Datenbank, 13 Abweichungen; umgesetzt: Punkte 1, 2, 7, 8, 11 nach Konzept-Karte, Variante A).
  - 1: kein Einleitungstext oben auf der Seite (Sicherung-Intro „Sichere dein Tagebuch …“ entfernt).
  - 2: Abstand zwischen Karten 10 px (`#settingsPages` `space-y-2.5`; betrifft sichtbar nur Cloud & Datenbank, Seitenanfang unverändert durch Margin-Collapse).
  - 7: Hauptknopf wie „Jetzt abgleichen“: gold, klein, Symbol + Text, links in `flex flex-wrap gap-2`; **je Karte genau ein goldener Hauptknopf** → `#btnExportShared`, `#inputImportJson`-Label, `#btnCloudCompare` jetzt gold. Neue Symbole: CSV-Dateien wählen, MantisX-Importieren, Auftrag kopieren, Cloud-Einrichtung (Übernehmen, Anmelden, Prüfen, Festlegen, Entsperren, Passwort ändern).
  - 8: Zweitknopf grau mit Rand (`bg-tactical-800 border-white/15`), gleiche Höhe, ohne Symbol: Abbrechen, Anzeigen, Übernehmen (KI, vorher gold umrandet), Regeln kopieren, Abmelden/Projekt entfernen (vorher volle Breite im Grid).
  - 11: erst Erklärtext, dann Knopf (JSON-Backup, Importieren).
  - Standard als Kommentar über `#settingsPages` in `src/views/backup.html`.
  - `ui/cloudSync.js`: Text von `#btnCloudCompare` jetzt im `<span>` (Symbol bleibt bei „Prüfe …“).
- **Aus #137:** Sicherung als Klapp-Karten (JSON-Backup inkl. Backup-Erinnerung, Stammdaten sichern, Importieren; ein Import für beide Dateiarten); „Nach dem Speichern Backup & PNG anbieten“ entfernt (`RETIRED_SYNC_SETTING_KEYS`).
- **Aus #139/#136/#135/#134–#132:** Cloud & Datenbank zugeklappte Karten, Funktionen als Klapp-Karten, Hub + Unterseiten, Bereinigung.
- **Aus #138:** `CLAUDE.md` „Arbeitsweise“ (Rückfragen gebündelt, PNG-Konzept-Karte, bauen nach „ok“, Screenshots vorher/nachher).
- Verifiziert lokal: Lint, 524 Unit-Tests, 156 E2E (desktop + pixel7), `npm run test:firebase` (14 + 11); Screenshots vorher/nachher Pixel 7 (Sicherung, Funktionen, Cloud & Datenbank).

## Relevante Dateien
- `src/views/backup.html`: Einstellungs-Ansicht; Stil-Standard-Kommentar, Knopf-Klassen, Reihenfolge Text/Knopf.
- `src/js/ui/cloudSync.js`: `btnCloudCompare`-Text über `span`.
- `src/js/ui/settingsNav.js`: Seiten/Abschnitte (`SETTINGS_PAGES`, `applySettingsPage`) – unverändert.
- Tests: `e2e/{backup,share,ammo,mantisImport,shotPlot}.spec.js`, `e2e-firebase/cloud.spec.js` (greifen über IDs zu, unverändert grün).

## Entscheidungen & verworfene Ansätze
- Hauptknopf-Standard = „Jetzt abgleichen“ (klein, gold, Symbol); breite Knöpfe in voller Breite verworfen. Gold = die Aktion der Karte, grau = Nebenaktion (Variante A; B „Farbe wie bisher“ verworfen).
- Zweitknopf-Standard grau mit Rand; gold umrandeter Stil verworfen (bleibt nur in „Über die App“ → Sonderstellung).
- Bereinigung (rote Knöpfe volle Breite) und Über die App bewusst ausgenommen (Nutzer: Sonderstellung).
- Keine Datenstruktur-Änderung → Datenkonsistenz-Checkliste nicht betroffen.
- Bisherige gelten: Klapp-Karten im Stil „Funktionen“; ein Import-Knopf für Backup + Stammdaten; entfernte Sync-Einstellung nicht als Grabstein löschen; Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Stil-Standard Teil 2 (vom Nutzer auf später verschoben): 3 Verschachtelung (Cloud & DB 2 Ebenen), 4 Symbol-Kacheln nur in Cloud-Unterkarten, 5 Kartenfarbe 2. Ebene heller, 6 Pillen uneinheitlich (Datenbank ohne, Importieren nie), 9 „Automatisch abgleichen“ Häkchen statt Schalter / Backup-Erinnerung ohne ⓘ, 10 lange Erklärtexte statt ⓘ-Infoseite, 12 „Weiteres Gerät verbinden“ sieht aus wie Klapp-Karte, öffnet aber Dialog, 13 Hub-Zeile Funktionen nie mit Pille.
- Cloud-Einrichtungsschritte mit neuen Symbolen nur über Firebase-E2E geprüft, nicht per Screenshot (lokale Datei hat keine Cloud).
- Sicherung/Funktionen/Cloud am echten Handy ungeprüft (Teilen-Menü beim JSON-Backup).
- Unverändert offen: Papierkorb-Zeile am Handy (lange Titel); keine Desktop-Liste/Detail-Ansicht; Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; 320-px-Displays; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: App aktualisieren, Einstellungen-Unterseiten am Handy ansehen, Rückmeldung.
- Stil-Standard Teil 2: Punkte 3–6, 9, 10, 12, 13 mit Nutzer entscheiden (Vergleichsbild-Tabelle als Grundlage), dann Konzept-Karte → „ok“ → PR.

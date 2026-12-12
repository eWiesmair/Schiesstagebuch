# HANDOFF
- **Datum:** 2026-12-12 | **Branch/Tag:** `claude/adoring-keller-p7ehfx` (PR „Doku-Bereinigung“, Basis main nach #148) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Doku gegen den Code geprüft und bereinigt** (reine Doku + ein Code-Kommentar, kein Verhalten geändert; Nutzerauftrag ohne Rückfrage/Konzept-Karte).
  - `docs/Firebase-Sync-Konzept.md`: Abschnitt 8 neu nummeriert (8.3a → 8.6 Pflege, 8.5a → 8.7 Geräte-Link; vorher außer Reihe); veraltet „`changePassphrase` noch ohne Oberfläche“ entfernt; §11: Konto/Projekt im Menü `#cloudStatus` (kein Statuskasten mehr im Kopf), „Cloud neu hochladen“ unter Bereinigung; Modul-Tabelle (`ui/cloud.js`, `ui/cloudSync.js`) ergänzt; Testtabelle + `deviceLink`, `dataConsistency`; HTML-Größe ≈ 1,5 MB.
  - `docs/Firebase-Einrichtung.md`: Pfade mit Bereich „Cloud-Abgleich“, Status ↻ ergänzt, „Sicherung → Backup“ statt „JSON-Backup“, Pflege-Ort korrigiert + im Inhalt verlinkt, Backup-Erinnerung als gerätebezogen.
  - `docs/Speicherkonzept.md`: „Cloud & Datenbank → Datenbank → Speicher“ statt „→ Lokal“; Scheiben in Stammdaten-Listen; echte Fehlertexte beim Speichern; Schnappschuss als offen markiert; Vorschau-Text wie `describeImportPlan`; Vereins-Privatfelder vollständig; Hinweis Android + Cloud.
  - `README.md`: Backup-Absatz entwirrt (Backup-Erinnerung, Stammdaten-Vorlage, Bereinigung, Einstellungen-Aufbau je eigener Punkt); Stammdaten-Reihenfolge mit Scheiben; Status ↻; Node 22; E2E-Umfang; Struktur (`master/targets`, `public/vorlagen/`, `tests/`).
  - `docs/Performance-Konzept.md`: E = PR #102; `docs/Scheibenfoto-KI.md`: Name LP 10 m, Hinweis „Vorlage laden“; `core/cloudRules.js`: Kommentar verweist auf Abschnitt 10.
- **Anonymisiert (Nutzerwunsch):** echte Daten aus Doku/Tests entfernt – Vereinsname/Ort (README-Beispiel, `tests/setupCards.test.js` → „SV Musterstadt“/„Musterort“), Geburtsdatum (`tests/people|record.test.js`, `e2e/record.spec.js` → 23.05.1980), MantisX-Export (`e2e/mantisCsv.js`, `tests/mantisImport.test.js` u. a.: Session-IDs → 10000100–10000500, Daten +14 Tage auf 30.10./10.–13.11.2026, Waffe „Titan 700“ → „Muster P1“). README-Regel: nur erfundene Testdaten.
- Verifiziert lokal: Lint, 540 Unit-Tests (inkl. `dataConsistency`), Build, E2E MantisX-Import + Nachweis (16/16).
- Stand aus #148 unverändert: Stammdaten-Vorlage (`public/vorlagen/stammdaten.json`, 7 Scheiben) + Vorschau „Stammdaten übernehmen“ (`ui/sharedImport.js`).

## Relevante Dateien
- `README.md`, `docs/*.md`: Doku (diese Bereinigung).
- `src/js/core/share.js`, `src/js/ui/sharedImport.js`, `src/js/ui/backup.js`, `src/js/core/appinfo.js`, `src/sw.template.js`: Stammdaten-Vorlage/Vorschau (#148).
- `tests/dataConsistency.test.js`: prüft Meta-Schlüssel ↔ Sync ↔ Backup ↔ Doku (Zeilen `| \`kind\` |` in Firebase-Sync-Konzept, Backup-Felder in Speicherkonzept).

## Entscheidungen & verworfene Ansätze
- Doku-Abschnittsnummern in Firebase-Sync-Konzept fortlaufend halten; externe Anker nur `#14-tests-und-lokale-entwicklung` (README) und `#7-…` (SQL-Sync-Konzept) – bei Umbenennung mitziehen.
- Entscheidung „Android → lokale Datei“ (Speicherkonzept §6) bleibt als Nutzerentscheid stehen, nur um Cloud-Hinweis ergänzt.
- Vorlage öffentlich → keine Personennamen/Mitgliedsdaten; Unit-Test erzwingt derzeit „nur Scheiben“.
- Bisherige gelten: Hauptknopf gold mit Symbol, Zweitknopf grau mit Rand; Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- **Git-Historie enthält die alten Werte weiter** (Vereinsname/Ort, Geburtsdatum, MantisX-Session-IDs/-Zeiten in früheren Commits und PR-Refs). Entfernen nur per History-Rewrite + Force-Push auf `main` und GitHub-Support für PR-Refs – nicht gemacht, Nutzerentscheid offen.
- Vorlage enthält nur Scheiben; weitere Arten (Stände, Munition, Vereine) erst nach Nutzerentscheid und Prüfung auf persönliche Daten.
- „Vorlage laden“ am echten Handy und auf GitHub Pages ungeprüft.
- Import mit Umbenennung auf vergebenen Namen bleibt „Name vergeben“ (keine Auflösung in der Vorschau).
- Treffer-Tab: im Wertungs-Chip „• 8 × 3“ und „◎“ vor „Trefferbild“ entfernen (Zeilenumbruch am Handy); Warnungen in zugeklappten Setup-Karten erst nach Aufklappen sichtbar; ältere App-Versionen leeren die Distanz einer Siegerehrung; Setup-/Treffer-Tab am echten Handy und 320-px-Displays ungeprüft.
- Stil-Standard Teil 2 (vom Nutzer verschoben): 3 Verschachtelung, 4 Symbol-Kacheln, 5 Kartenfarbe 2. Ebene, 6 Pillen uneinheitlich, 9 Häkchen statt Schalter / Backup ohne ⓘ, 10 lange Erklärtexte statt ⓘ, 12 „Weiteres Gerät verbinden“, 13 Hub-Zeile Funktionen ohne Pille.
- Speicherkonzept offen: Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis.
- Unverändert offen: Papierkorb-Zeile am Handy (lange Titel); keine Desktop-Liste/Detail-Ansicht; Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Treffer-Tab: Wertungs-Chip ohne Ablauf, „Trefferbild“ ohne Symbol (eigener PR).
- Nutzer: „Vorlage laden“ am Handy auf der Seite testen; entscheiden, ob weitere Arten in die Vorlage sollen.

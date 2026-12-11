# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/laughing-hawking-ru6lak` (PR #141 „Über die App: Klapp-Karten, Angaben untereinander, Knöpfe nach Stil-Standard“, Basis main nach #140) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): „Über die App“ im Stil-Standard** (Konzept-Karte, Nutzer-Entscheid A/A/A).
  - Drei Klapp-Karten wie Sicherung, Standard zugeklappt (`SETTINGS_PAGES.about.collapsed: true`): `#aboutVersionCard` „Version & Update“ (Pille `#aboutUpdateBadge` mit Update-Status, Untertitel `#aboutVersionSub` „Stand …“), `#aboutFormatCard` „Datenformat“, `#aboutEnvCard` „Umgebung & Hilfe“.
  - Je Angabe eine Zeile: Einträge/Backup/Datenbank (`#aboutFormatEntries|Backup|Db`), Browser/Läuft als/Offline/Quellcode (`#aboutBrowser`, `#aboutRunMode`, `#aboutOffline` – Zeile `#aboutOfflineRow` nur auf der Webseite, `#aboutRepoLink`). Alte IDs `#aboutDataFormat`, `#aboutEnvironment` entfernt.
  - `core/appinfo.js`: neu `environmentParts()` (browser, mode, offline|null) und `DATA_FORMAT_PARTS`; `describeEnvironment`/`DATA_FORMAT_LABEL` daraus abgeleitet, Text von „Infos kopieren“ unverändert.
  - Knöpfe: Hauptknopf gold mit Symbol; bei Update `#btnApplyUpdate` („Neu laden“/„Webseite öffnen“, Text in `#btnApplyUpdateText`) gold, `#btnCheckUpdate` grau ohne Symbol (`setButtonRole` in `ui/about.js`). „Infos kopieren“ gold in „Umgebung & Hilfe“, Erklärtext davor.
  - Einleitungstext „läuft komplett im Browser …“ entfernt; Hub-Pille (`data-hub-summary="aboutCard"`) unverändert.
- **Aus #140:** Stil-Standard Einstellungs-Unterseiten Teil 1 (kein Intro, 10 px Kartenabstand, ein goldener Hauptknopf je Karte, Zweitknopf grau mit Rand, erst Text dann Knopf); Kommentar über `#settingsPages` gilt jetzt auch für Über die App.
- **Aus #137/#139/#136/#135/#134–#132:** Sicherung/Cloud & Datenbank/Funktionen als Klapp-Karten, Hub + Unterseiten, Bereinigung.
- Verifiziert lokal: Lint, 525 Unit-Tests, 156 E2E (desktop + pixel7); Screenshots vorher/nachher Pixel 7 (zugeklappt, offen, Update verfügbar).

## Relevante Dateien
- `src/views/backup.html`: `#aboutCard` mit drei Klapp-Karten; Stil-Standard-Kommentar.
- `src/js/ui/about.js`: `renderAboutCard` (Zeilen, Pillen auf `aboutCard` + `aboutVersionCard`, Knopf-Rollen).
- `src/js/core/appinfo.js`: `environmentParts`, `DATA_FORMAT_PARTS`.
- `src/js/ui/settingsNav.js`: `about` jetzt `collapsed: true`.
- Tests: `e2e/about.spec.js` (Karten öffnen über `openCard`, Knopf-Klassen), `tests/appinfo.test.js`.

## Entscheidungen & verworfene Ansätze
- Über die App: Klapp-Karten (A) statt einer gruppierten Karte (B, verworfen); bei Update nur „Neu laden“ gold (beide gold verworfen); Einleitungstext entfernt (behalten verworfen).
- Hauptknopf-Standard = „Jetzt abgleichen“ (klein, gold, Symbol); Zweitknopf grau mit Rand, ohne Symbol; gold umrandeter Stil nirgends mehr.
- Bereinigung (rote Knöpfe volle Breite) bleibt bewusst Sonderstellung.
- Keine Datenstruktur-Änderung → Datenkonsistenz-Checkliste nicht betroffen.
- Bisherige gelten: ein Import-Knopf für Backup + Stammdaten; entfernte Sync-Einstellung nicht als Grabstein löschen; Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Stil-Standard Teil 2 (vom Nutzer verschoben): 3 Verschachtelung (Cloud & DB 2 Ebenen), 4 Symbol-Kacheln nur in Cloud-Unterkarten, 5 Kartenfarbe 2. Ebene heller, 6 Pillen uneinheitlich, 9 „Automatisch abgleichen“ Häkchen statt Schalter / Backup-Erinnerung ohne ⓘ, 10 lange Erklärtexte statt ⓘ-Infoseite, 12 „Weiteres Gerät verbinden“ sieht aus wie Klapp-Karte, öffnet Dialog, 13 Hub-Zeile Funktionen nie mit Pille.
- Über die App als Webseite (Offline-Zeile, „Neu laden“) nur per E2E geprüft, nicht per Screenshot; lange Update-Zeile („Neue Version verfügbar (Stand …)“) auf 320-px-Displays ungeprüft.
- Cloud-Einrichtungsschritte mit Symbolen nur über Firebase-E2E geprüft; Sicherung/Funktionen/Cloud am echten Handy ungeprüft.
- Unverändert offen: Papierkorb-Zeile am Handy (lange Titel); keine Desktop-Liste/Detail-Ansicht; Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: App aktualisieren, „Über die App“ am Handy ansehen, Rückmeldung.
- Stil-Standard Teil 2: Punkte 3–6, 9, 10, 12, 13 mit Nutzer entscheiden, dann Konzept-Karte → „ok“ → PR.

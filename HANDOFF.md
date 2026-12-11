# HANDOFF
- **Datum:** 2026-12-11 | **Branch/Tag:** `claude/cool-davinci-7o9ycr` (PR „Cloud & Datenbank neu geordnet“, Basis main nach #133) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR): Einstellungen → Cloud & Datenbank neu geordnet** (Nutzer-Rückmeldung: Passwort unten/Gerät oben, Knöpfe verstreut, alles aufgeklappt, doppelte Angaben). Nur Oberfläche, keine Datenstruktur geändert (DB/Backup/Sync unberührt).
  - Karte **Cloud-Abgleich**: oben Einrichtungsschritte bzw. „Jetzt abgleichen“ + Stand + „Automatisch abgleichen“ (zweizeilig). Einführungstext `#cloudIntro` nur bis zur Einrichtung; grüner „Eingerichtet“-Kasten entfernt (Pille reicht).
  - Darunter `#cloudMenu`: Menüpunkte untereinander als Karten-Zeilen (Symbol, Titel, Untertitel, Pfeil): **Cloud-Stand prüfen** (`#backupDbCloud`, nur `ready`, vorher unter Datenbanken), **Weiteres Gerät verbinden** (`#btnCloudDeviceLink`, Dialog), **Sync-Passwort ändern** (`#cloudPassword`, nur `ready`, vorher `<details>`), **Konto & Projekt** (`#cloudStatus`: Projekt, Benutzer, Abmelden/Projekt entfernen untereinander; Untertitel `#cloudAccountInfo` „Projekt · E-Mail“). Menü sichtbar ab hinterlegtem Projekt.
  - Karte **Datenbank (dieses Gerät)**: kurzer Text + **Gespeicherte Daten** (`#backupDbLocal`, Pille „N Datensätze“) + **Speicher** (`#backupDbStorage`, Pille Geschützt/Nicht geschützt/Unbekannt).
  - Entfernt (doppelt): „Letzter Cloud-Abgleich“ (`#dbLocalLastSyncRow`), „Datensätze gesamt“ (`#dbLocalRecords`), Kopf-Pille „N Einträge“ bei Datenbank, `#dbCloudNotReady`. **„Letztes Backup“** (`#backupLastExport`) jetzt unter Sicherung → JSON-Backup.
  - Unterpunkte der Cloud-Seite starten beim Öffnen zugeklappt (`SETTINGS_PAGES.cloud.collapsed`); andere Seiten unverändert (Unterpunkte offen).
- **Aus #133:** Bereinigung als einheitliche Karten. **Aus #132:** Hub `#settingsHub` + Unterseiten (`ui/settingsNav.js`). **Aus #127–#131:** Sync-Passwort ändern, Cloud neu aufbauen, Gerät per Link/QR, Cloud-Statussymbol, Konsistenz-Test.
- Verifiziert lokal: Lint, 523 Unit-Tests, 154 E2E (desktop + pixel7), `npm run test:firebase`; Screenshots Pixel 7 (eingerichteter Zustand per DOM nachgestellt, zu- und aufgeklappt, Sicherung).

## Relevante Dateien
- `src/views/backup.html`: `#backupCloud` (Schritte, `#cloudStepReady`, `#cloudMenu`), `#backupDb` (`#backupDbLocal`, `#backupDbStorage`); `#backupLastExport` in `#backupJson`.
- `src/js/ui/cloud.js` (`renderCloudSection`: Sichtbarkeit Intro/Menü/Menüpunkte, `#cloudAccountInfo`), `ui/cloudSync.js` (`renderDbLocal`/`renderDbCloud` vereinfacht), `ui/storage.js` (Pille `backupDbStorage`), `ui/backup.js`, `ui/settingsNav.js` (`collapsed`).
- Tests: `e2e/backup.spec.js`, `e2e-firebase/cloud.spec.js` (Helfer `expandCloudItem`, Kopf-Pille per `#backupCloud > h2 .master-summary`).
- Doku: README (Cloud & Datenbank), `docs/Firebase-Sync-Konzept.md` (Menüpunkte, IDs), `docs/Firebase-Einrichtung.md` (Pfad „Cloud-Stand prüfen“).

## Entscheidungen & verworfene Ansätze
- Reihenfolge Menü: Cloud-Stand prüfen · Gerät verbinden · Sync-Passwort · Konto & Projekt (nach Häufigkeit; seltene/trennende Aktionen zuletzt).
- Menüpunkte als einzelne Karten mit Abstand statt einer Liste mit Trennlinien (ausgeblendete Punkte würden Trennlinien verschieben).
- „Weiteres Gerät“ bleibt Dialog (QR); Sync-Passwort klappt in der Zeile auf (Fehler weiter in `#cloudError` unter dem Menü).
- Wegen verschachtelter `.master-summary` in `#backupCloud`: Kopf-Pille in Tests immer über `> h2` ansprechen (`setSectionSummary` nimmt das erste Vorkommen = Kopf).
- Bisherige gelten: Datenkonsistenz-Regel + Konsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Neue Cloud-Seite nur mit nachgestelltem Zustand per Screenshot geprüft; am echten Handy mit eingerichteter Cloud ungeprüft.
- „Automatisch abgleichen“ weiterhin Häkchen (kein Schalter wie in Sicherung) – Tests nutzen `check()/uncheck()`.
- Papierkorb-Zeile am Handy: Knöpfe rutschen bei langen Titeln in zweite Zeile. Desktop: keine Liste-links/Detail-rechts-Ansicht.
- Unverändert offen: Geräte-Link/QR auf echtem Handy; Cloud neu aufbauen nur im Emulator; Datensätze ≥ 700.000 Zeichen nur lokal; 320-px-Displays; Konsistenz-Test prüft nicht Export (PNG/Trainingsnachweis), MantisX-Import-Felder; CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer: App aktualisieren, Einstellungen → Cloud & Datenbank am Handy prüfen (zugeklappt, Menüpunkte, Konto & Projekt), Rückmeldung zu Reihenfolge/Texten.
- Danach optional: „Über die App“ auf Kartenstil; „Automatisch abgleichen“ als Schalter; Desktop-Ansicht.

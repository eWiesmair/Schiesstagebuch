# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/cool-rubin-48jqmf` (Doku-PR „Anleitungen prüfen, Firebase-Sync dokumentieren“, auf main nach #94) | **Status:** `stabil`

## Aktueller Stand
- **Neu – Doku überarbeitet (nur Doku + 3 Code-Kommentare, keine Logik):** alle Anleitungen gegen den Code geprüft.
  - `docs/Firebase-Sync-Konzept.md` neu als technische Doku des Ist-Stands: Module, Verschlüsselung, Firestore- und lokale Meta-Schlüssel, Journal-Zustände (`y`), voller Abgleich Schritt für Schritt, Entscheidungstabelle `compareSyncState`, Push-only, Auto-Auslöser, Erstabgleich, Einspielregeln, Sicherheitsregeln/Regelprüfung, Fehler, Kontingente (voller Abgleich liest alle Dokumente), Tests/Emulatoren, offene Punkte.
  - `docs/Firebase-Einrichtung.md`: veralteten Stand-Hinweis korrigiert; neu „Im Alltag“, „Abmelden/Projekt entfernen/Gerät wechseln“, Fehlermeldungstabelle (alle Texte aus `cloudSetup.js`/`cloudSync.js`), „Notfälle“ (Sync-Passwort vergessen = manueller Weg, da In-App-Funktion fehlt).
  - `docs/Speicherkonzept.md` (Ist-Zustand, erledigte Risiken, „Nach dem Speichern“ wie umgesetzt, Cloud), `docs/SQL-Sync-Konzept.md` als Archiv markiert, README: Abschnitt „Dokumentation“, Emulator-Hinweise, Projektstruktur vervollständigt.
  - Verifiziert: Lint, 371 Unit-Tests; Build 1197 KB.
- **Neu – Tagebuch seitenweise (#94):** je 50 Karten, Button „Weitere N anzeigen (noch M)“ unter der Liste. Suche/Filter/Sortierung wirken auf alle Einträge (im Speicher), nur die Karten werden seitenweise gebaut. Neue Suche, Filter, Sortierung, „Filter zurücksetzen“ und erneuter Wechsel ins Tagebuch → wieder Seite 1. Zähler: „120 Einträge · 50 angezeigt“ / „70 von 120 Einträgen · 50 angezeigt“.
- **Neu – Filter „Jahr“ (#94):** Jahre absteigend aus den Einträgen; zählt als aktiver Filter; Filterraster Handy 2×3, Desktop 6 Spalten.
- **Messung (#94, 4× gedrosselte CPU):** Tagebuch öffnen bei 5000 Einträgen 3,2 s → 0,4 s (2000: 1,4 → 0,2 s); Suche je Tastendruck 140–560 ms → meist 25–70 ms.
- **Datenbanken → Lokal kompakt (#93):** Karte mit 2-spaltiger Liste „Tagebuch“ (Einträge, Schüsse, Behördenkontakte) + „Stammdaten“; zweite Karte Backup/Abgleich/Speicher.
- **Einstellungen → „Daten“ (#92):** Überpunkt `#backupData` mit „JSON-Backup & Import“ (`#backupJson`) und „Stammdaten teilen“ (`#backupShare`).
- **App-Kopf ohne Statuszeile (#91).**
- **Setup-Reiter (#90), feste Kartenfolge:** Allgemein → Waffe & Munition → Wertung → Ergebnis → MantisX → Notiz/Bewerbsbericht. Art-Auswahl als Auswahlpunkte in 3 Spalten. MantisX nur nach Freischalten (Einstellungen → Funktionen, je Gerät).
- Verifiziert lokal nach Merge von main: Lint, 371 Unit-Tests, 108 E2E (Desktop + Pixel 7); Screenshot Tagebuch Pixel 7 geprüft.

## Relevante Dateien
- `docs/*.md`, `README.md`: überarbeitet (siehe oben); In-App-Link „Anleitung“ zeigt auf `docs/Firebase-Einrichtung.md` (Dateiname beibehalten).
- `src/js/ui/logbook.js`: `LOGBOOK_PAGE_SIZE` (50), `resetLogbookPaging`, `showMoreLogbookEntries`, `FILTER_IDS` (exportiert, inkl. `filterYear`), `fillSelect`; `renderLogbookView` berechnet `summarizeEntry` nur für angezeigte Karten bzw. Gleichstand am selben Tag (lazy `title`-Getter), `getSessionSummary` je Eintrag einmal (Map); Karten per `DocumentFragment`.
- `src/views/logbook.html`: `#filterYear`, `#btnLogbookMore` (außerhalb von `#logbookList`, Tests zählen `#logbookList > *`).
- `src/js/store.js`: `logbookLimit`. `src/js/ui/events.js`: Filter-Listener setzen Seite zurück, Reset über `FILTER_IDS`. `src/js/ui/editor.js` `switchView('logbook')` → `resetLogbookPaging()`.
- `e2e/logbook.spec.js` (neu): 120 Einträge per IndexedDB, Seiten, Suche, Jahresfilter, Reset, Wiedereintritt. README (Tagebuch).
- `src/views/backup.html`, `src/js/ui/backup.js`: Zähler Lokal (#93), Abschnitt „Daten“ (#92), `#toggleMantis`.
- `src/views/editor.html`, `src/js/ui/discipline.js`, `src/js/core/constants.js` (`SESSION_TYPE_PICKER_ORDER`), `src/js/ui/sensor.js`: Setup (#90).

## Entscheidungen & verworfene Ansätze
- Doku-Aufteilung: Nutzer-Anleitung `Firebase-Einrichtung.md`, Technik `Firebase-Sync-Konzept.md` (Dateinamen wegen Links in App/README beibehalten).
- Laden aus IndexedDB bleibt vollständig (`dbGetAllSessions`): Startseite, Analyse, Nachweis brauchen alle Einträge; Engpass war nur Kartenbau/Kartendaten, nicht das Lesen.
- Seitenweise mit Button statt Endlos-Scrollen/Virtualisierung (einfach, testbar, kein Scroll-Listener). `switchView` scrollt ohnehin nach oben → Seite 1 beim Wiedereintritt.
- Jahresfilter statt freiem Datumsbereich (eine Auswahl, am Handy bedienbar).
- Verworfen: Suche entprellen (nach Seitenumbruch nicht nötig), Kartendaten-Cache über Renders (Einträge werden teils in place aktualisiert → veraltete Karten).
- Bisherige gelten: feste Setup-Kartenfolge; MantisX-Freigabe je Gerät; Siegerehrungs-Schusszahl zählt nicht in Summen; Tagebuch-Sortierung am selben Tag nach Titel; ein Verlaufseintrag je Ansicht; eigenes Firebase-Projekt je Nutzer, Verschlüsselung Pflicht; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): „Wächter“-Verlaufseintrag, eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export, feste Navigationsleiste unten, Setup-Vorschlag B.

## Offene Punkte & bekannte Bugs
- `populateFilterDropdowns` läuft bei jedem Tastendruck über alle Einträge (bei 5000 noch ~25–70 ms gedrosselt; ggf. nur bei Datenänderung neu füllen).
- Analyse/Startseite/Nachweis rechnen weiter über alle Einträge; nicht gemessen.
- Neues Setup und Tagebuch-Seiten nur in Tests/Screenshots geprüft, nicht auf dem echten Handy; 320-px-Displays kürzen zwei Art-Namen.
- MantisX-Karte verschwindet nach Abwählen bei ausgeschalteter Freigabe erst beim nächsten Neuzeichnen.
- Training ohne Notizfeld; Bewerb ohne Ablauf: Grafik-Kasten „NOTIZ“, Ergebnis nicht in der Analyse.
- Zurück-Taste nicht auf echtem Android (PWA) geprüft; Dialog auf der Startseite + Zurück schließt die App.
- Siegerehrung: keine Munition wählbar; nicht mit Cup-Runden verknüpft.
- Auto-Abgleich nur mit Emulator getestet; voller Abgleich liest alle Cloud-Dokumente (manuell 2×; Lesekontingent 50.000/Tag bei großen Datenmengen knapp); kein Status-Symbol im App-Kopf; Abgleich zählt nicht als Backup.
- Namensgleiche Stammdaten mit verschiedener ID nur gemeldet. Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen. Papierkorb ohne „Rückgängig“; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- Unverändert offen: Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline (Service Worker), Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Tagebuch (Weitere anzeigen, Jahresfilter) und Setup auf dem Handy prüfen; Anleitung `docs/Firebase-Einrichtung.md` an echtem Projekt gegenlesen.
- Danach: Status-Symbol im App-Kopf (`ui/cloudSync.js`, `sync.pending`), Lesezeiger über `serverTime` in `listRecords`, Abgleich als Backup werten.

# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/lucid-thompson-u0w9de` (PR „Performance: Analyse-Verlauf als Jahresmittel“, inkl. main nach #100) | **Status:** `stabil`

## Aktueller Stand
- **Neu – Analyse-Verlauf als Jahresmittel (H):** ab 60 Einträgen (nach Filter) ein Punkt je Kalenderjahr mit Anzahl („2025 (50)“), ohne Klick; darunter wie bisher je Eintrag (anklickbar). Analyse bei 5000: 1,6 s → ~60 ms (4× gedrosselt).
- **Laufzeit-Test (F, #100):** `npm run test:perf` / CI-Schritt: 5000 Einträge, CPU 4× gedrosselt, Messung in der Seite. Lokal: Start ~0,5 s, Tagebuch ~70 ms, Suche ~50 ms, Speichern ~200 ms (CI-Rechner ähnlich).
- **Filter-Auswahllisten (D, #99):** `populateFilterDropdowns` nur bei neuer `store.sessions`-Liste; Suche/Filter kosten keine Neuberechnung mehr.
- **Datenbank-Version 2 (C, #98):** Stores `journal` (eine Zeile je Datensatz, Kopf in meta `syncJournalHead`) und `trash` (eine Zeile je Eintrag); Migration aus meta `syncJournal`/`trash` beim ersten Start (gleiche Transaktion, danach gelöscht). Geschrieben werden nur geänderte Zeilen; Ausschnitt-Abgleich liest nur betroffene Zeilen. Anderer Tab mit neuer Version → Verbindung zu, Hinweis „neu laden“.
- **Kennzahlen aller Einträge auf gleichem Stand (B2, #97):** beim Laden/Wiederherstellen `upgradeSessionSummary` (nur ältere Version; neuere bleiben), Rückschreiben mit unverändertem `updatedAt` → einmaliger Cloud-Upload der alten Einträge. `refreshSessionsFromDb` → `normalizeStoredSessions` (vorher `linkSessionsToMasterData`).
- **Analyse mit gespeicherten Kennzahlen (B, #96):** Analyse, Startseite (Trend) und Nachweis nutzen `getSessionSummary` statt `computeStatistics` je Eintrag; `summary` erweitert + `SUMMARY_VERSION`; veraltete/fehlende Kennzahlen (alle bisherigen Einträge) werden berechnet und je Objekt + `updatedAt` gemerkt, Datenbank unverändert. Messung 5000: 39 ms → 0,2 ms.
- **Performance-Konzept (#95):** `docs/Performance-Konzept.md` mit Messung, Entscheidungen, Plan A–G und Stand. Einstieg für alle weiteren Performance-Arbeiten.
- **Journal inkrementell (A1, #95):** Schreibfunktionen in `core/db.js` gleichen nur betroffene Datensätze ab (`scope`); voller Abgleich nur beim Start bzw. ohne Journal. `dbReadSyncState` hasht nicht mehr alles (wartet Journal-Warteschlange ab). Messung 5000 Einträge: 95 ms → 5 ms je Speichern.
- **Speichern ohne Neuladen (A2, #95):** Speichern/Papierkorb/Wiederherstellen ändern `store.sessions` direkt; Stammdaten-Verknüpfung des einen Eintrags vor dem Schreiben.
- Tagebuch seitenweise (50 Karten, „Weitere anzeigen“) + Jahresfilter (#94). Datenbanken → Lokal kompakt (#93). Einstellungen → „Daten“ (#92). Setup-Reiter mit fester Kartenfolge (#90).
- Verifiziert lokal: Lint, 386 Unit-Tests, 116 E2E (Desktop + Pixel 7, inkl. Migration 1 → 2), Laufzeit-Test; Firebase-Emulator (13 Unit + 4 E2E) zuletzt mit #98.

## Relevante Dateien
- `docs/Performance-Konzept.md`: Plan/Stand Performance (A1, A2, B, B2, C, D, F, H ✅; E offen).
- `src/js/core/session.js`: `SUMMARY_VERSION`, `buildSummary`, `getSessionSummary` (WeakMap-Merker), `summaryAvgPerShot`. Nutzer: `ui/statsView.js`, `ui/home.js`, `core/record.js`, `ui/logbook.js`, `ui/backup.js`.
- `src/js/core/journal.js`: `reconcileJournal(journal, records, nowIso, scope)` – `scope = { keys: ['session:<id>'], kinds: ['weapon', …] }`, Grabsteine nur im Ausschnitt.
- `src/js/core/db.js`: `openDatabase` (Stores + `migrateJournalAndTrash`, `onversionchange` → `DB_OUTDATED_EVENT`); `dbUpdateJournal(nowIso, scope)` mit `scope = { sessionIds, metaKeys }`; `readScopedJournalInputs` (Zeilen per Schlüssel bzw. `kind:`-Bereich), `writeJournalInTx`, `writeTrashInTx`; neu `dbGetJournal`, `dbGetTrash`, `dbSetTrash`.
- `src/js/core/constants.js`: `DB_VERSION` 2, `STORE_JOURNAL`, `STORE_TRASH`. `journal.js`: `journalHead`, `journalFromRows`, `changedJournalRows`, `LEGACY_JOURNAL_META_KEY`. `trash.js`: `diffTrash`, `LEGACY_TRASH_META_KEY`.
- `src/js/ui/sessions.js`: `prepareSessionForStore`, `upsertStoreSessions`, `removeStoreSessions`, `renderSessionViews`; `refreshSessionsFromDb` nur Start/Stammdaten/Import/Cloud.
- `src/js/ui/trash.js`, `ui/cloudSync.js`: Papierkorb/Journal über `dbGetTrash`/`dbSetTrash`/`dbGetJournal`. `main.js`: Hinweis bei `DB_OUTDATED_EVENT`.
- `e2e/trash.spec.js`: `readJournal` liest Kopf + Zeilen; Test Migration 1 → 2.
- `tests/journal.test.js`: 5 Tests „mit Ausschnitt (scope)“. `tests/backup.test.js`: Kennzahlen-Version/Merker/Upgrade. `e2e/logbook.spec.js`: Upgrade beim Start.
- `src/js/ui/statsView.js` `renderTrendChart` (Jahresmodus, `container.onclick`), `src/js/core/trend.js` (`aggregateYearly`, `TREND_CHART_YEARLY_FROM`); Tests `tests/trend.test.js`, `e2e/logbook.spec.js`.
- `e2e-perf/perf.spec.js` (`LIMIT_MS`, stats 500 ms, `timeInPage`), `playwright.perf.config.js`, `package.json` (`test:perf`), `.github/workflows/ci.yml` (Schritt nach E2E), `eslint.config.js` (e2e-perf).
- `src/js/ui/logbook.js`: `populateFilterDropdowns` (Merker `filterSource`), `fillSelect` (Merker `filledOptions`); Tagebuch-Seiten (#94). `e2e/logbook.spec.js`: Seiten, Kennzahlen-Upgrade, Filter-Auswahl.

## Entscheidungen & verworfene Ansätze
- **`SUMMARY_VERSION` erhöhen**, sobald sich `computeStatistics` oder `buildSummary` ändert (sonst veraltete Kennzahlen in Analyse/Tagebuch).
- Alte Einträge werden beim Laden mit aktuellen Kennzahlen zurückgeschrieben (Nutzer-Entscheidung: gleicher Stand aller Daten, einmaliger Cloud-Upload akzeptiert); neuere Versionen nie überschreiben.
- **Neue Stores/Felder → `DB_VERSION` erhöhen + Migration in `openDatabase`.** Ältere App-Versionen können eine Datenbank v2 nicht mehr öffnen (Fehler „IndexedDB blockiert“) – betrifft nur alte Kopien unter derselben Adresse (z. B. alte lokale HTML-Datei neben neuer).
- Verlauf ab 60 Einträgen als **Jahresmittel** (Nutzer-Entscheidung; Monatsmittel und „letzte N Einträge“ verworfen).
- Laufzeit wird in der Seite gemessen (performance.now bis zum nächsten Bild), nicht über Playwright-Wartezeiten (unter gedrosselter CPU selbst langsam, z. B. Tagebuch 1,1 s statt 70 ms). Nach Verbesserungen `LIMIT_MS` enger stellen.
- **`store.sessions` nie in place ergänzen/kürzen**, sonst neu setzen (`upsertStoreSessions`/`removeStoreSessions`) – Filter-Auswahllisten erkennen Änderungen an der neuen Liste.
- **Alle IndexedDB-Schreibzugriffe nur über `core/db.js`** – Voraussetzung für das inkrementelle Journal; neue Schreibwege müssen `scope` an `dbUpdateJournal` übergeben. Voller Abgleich beim Start bleibt Sicherheitsnetz.
- Verworfen: Aufzeichnungen je Jahr in eigenen Stores/Dateien (Lesen kein Engpass, Index `date` existiert, verkompliziert Sync/Backup/Nachweis über Jahresgrenzen); gespeicherte Gesamtanalyse (Filter frei kombinierbar, Summieren billig) → stattdessen Kennzahlen je Eintrag (`summary`).
- Laden aus IndexedDB beim Start bleibt vollständig (`dbGetAllSessions`).
- Seitenweise mit Button statt Endlos-Scrollen; Jahresfilter statt Datumsbereich (#94).
- Bisherige gelten: feste Setup-Kartenfolge; MantisX-Freigabe je Gerät; Siegerehrungs-Schusszahl zählt nicht in Summen; ein Verlaufseintrag je Ansicht; eigenes Firebase-Projekt je Nutzer, Verschlüsselung Pflicht; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): Suche entprellen, Kartendaten-Cache über Renders, „Wächter“-Verlaufseintrag, eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export, feste Navigationsleiste unten, Setup-Vorschlag B.

## Offene Punkte & bekannte Bugs
- Performance (siehe Konzept): Beobachter des Journals (Zähler „ausstehend“) lesen nach jeder Änderung alle Journal-Zeilen; E voller Cloud-Abgleich liest alle Dokumente.
- Performance-Änderungen und Migration 1 → 2 nur in Tests geprüft, nicht auf dem echten Handy (vorher Backup empfohlen).
- Neues Setup und Tagebuch-Seiten nur in Tests/Screenshots geprüft; 320-px-Displays kürzen zwei Art-Namen.
- MantisX-Karte verschwindet nach Abwählen bei ausgeschalteter Freigabe erst beim nächsten Neuzeichnen.
- Training ohne Notizfeld; Bewerb ohne Ablauf: Grafik-Kasten „NOTIZ“, Ergebnis nicht in der Analyse.
- Zurück-Taste nicht auf echtem Android (PWA) geprüft; Dialog auf der Startseite + Zurück schließt die App.
- Siegerehrung: keine Munition wählbar; nicht mit Cup-Runden verknüpft.
- Auto-Abgleich nur mit Emulator getestet; kein Status-Symbol im App-Kopf; Abgleich zählt nicht als Backup.
- Namensgleiche Stammdaten mit verschiedener ID nur gemeldet. Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen. Papierkorb ohne „Rückgängig“; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- Unverändert offen: Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline (Service Worker), Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: vor dem ersten Start der neuen Version JSON-Backup sichern; danach Speichern/Löschen/Wiederherstellen, Papierkorb und Cloud-Abgleich auf dem Handy prüfen.
- Danach Performance Schritt E laut `docs/Performance-Konzept.md`: Cloud-Abgleich liest nur Änderungen seit dem letzten Abgleich (`serverTime` in `listRecords`, `ui/cloudSync.js`/`cloud/firebase.js`).

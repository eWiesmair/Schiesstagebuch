# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/affectionate-ramanujan-7rypt8` (PR „Bugfixes: Tausenderpunkt, Escape in Stammdaten, MantisX-Karte“, inkl. main nach #103) | **Status:** `stabil`

## Aktueller Stand
- **Neu – Bugfixes:** Gesamtergebnis „1.200“/„1.024,5“ = Tausenderpunkt (Ringe/Punkte; Hit Factor „5.123“ bleibt dezimal, gespeicherte Zahlen unverändert). Escape schließt in den Stammdaten alle Formulare (Waffe, Munition, Schießstand, Wertungsmodus, Verein, Schütze). MantisX abgewählt bei ausgeschalteter Freigabe → Karte sofort weg.
- **Doku (#103, nur Doku + Code-Kommentare):** alle Anleitungen gegen den Code geprüft (Stand inkl. #102). `docs/Firebase-Sync-Konzept.md` = technische Doku des Ist-Stands (Module, Verschlüsselung, Firestore/Stores/Meta, Journal-Zustände, Abgleich Schritt für Schritt inkl. Lesezeiger, Auto-Auslöser, Erstabgleich, Einspielregeln, Sicherheitsregeln, Fehler, Kontingente, Tests/Emulatoren, offene Punkte). `docs/Firebase-Einrichtung.md` = Nutzer-Anleitung inkl. „Im Alltag“, Abmelden/Gerätewechsel, Fehlermeldungstabelle, Notfälle. Speicherkonzept aktualisiert, SQL-Konzept als Archiv, README: Abschnitt „Dokumentation“, Emulator-Hinweise, Struktur.
- **Neu – Cloud-Lesezeiger (E):** automatischer Abgleich (Start, Vordergrund, Netz zurück, Rückfall nach abgelehntem Hochladen) liest nur Dokumente mit `serverTime >` Lesezeiger − 10 min. Alles gelesen: erster Abgleich eines Geräts, „Jetzt abgleichen“, „Cloud-Stand prüfen“, spätestens alle 7 Tage. Nicht übernommene Cloud-Stände (nicht entschlüsselbar, Namensgleichheit, neuere App-Version) verwerfen den Lesezeiger.
- **Analyse-Verlauf als Jahresmittel (H, #101):** ab 60 Einträgen ein Punkt je Kalenderjahr mit Anzahl, ohne Klick. Analyse bei 5000: 1,6 s → ~60 ms (4× gedrosselt).
- **Laufzeit-Test (F, #100):** `npm run test:perf` / CI-Schritt: 5000 Einträge, CPU 4× gedrosselt, Messung in der Seite (Start ~0,5 s, Tagebuch ~70 ms, Suche ~50 ms, Speichern ~200 ms, Analyse ~60 ms).
- **Filter-Auswahllisten (D, #99):** nur bei neuer `store.sessions`-Liste neu berechnet.
- **Datenbank-Version 2 (C, #98):** Stores `journal` (Kopf in meta `syncJournalHead`) und `trash`; Migration aus meta beim ersten Start; nur geänderte Zeilen werden geschrieben. Anderer Tab mit neuer Version → Hinweis „neu laden“.
- **Kennzahlen (B #96, B2 #97):** Analyse/Startseite/Nachweis nutzen gespeicherte `summary` (`SUMMARY_VERSION`); alte Einträge werden beim Laden einmalig aktualisiert und zurückgeschrieben (einmaliger Cloud-Upload).
- **Journal inkrementell / Speichern ohne Neuladen (A1, A2, #95):** 95 ms → 5 ms je Speichern bei 5000 Einträgen.
- Tagebuch seitenweise + Jahresfilter (#94). Datenbanken → Lokal kompakt (#93). Einstellungen → „Daten“ (#92).
- Verifiziert lokal (dieser PR): Lint, 390 Unit-Tests, Build, 118 E2E. Firebase-Emulator (14 Regel-Tests + 5 E2E) und Laufzeit-Test zuletzt mit #102.

## Relevante Dateien
- `src/js/core/competition.js`: `normalizeAwardResult(value, { hitFactor })` (Tausenderpunkt nur bei Text, nicht bei Hit Factor); Aufrufer `ui/discipline.js` `updateCompetitionField`. Tests: `tests/competition.test.js`.
- `src/js/ui/events.js`: Escape → `MASTER_FORMS` (nur in Ansicht `master`, nicht bei offener Rückfrage). `ui/sensor.js` `setSensor`: Karte ausblenden. E2E: `e2e/master.spec.js` (Escape), `e2e/sessionTypes.spec.js` (MantisX).
- `docs/Firebase-Einrichtung.md` (Nutzer, In-App-Link „Anleitung“ – Dateiname beibehalten), `docs/Firebase-Sync-Konzept.md` (Technik) – bei Sync-Änderungen mitpflegen.
- `docs/Performance-Konzept.md`: Plan/Stand Performance – A1, A2, B, B2, C, D, E, F, H ✅; G Leitlinie; Regeln.
- `src/js/core/cloudSync.js`: neu `planCloudRead(last, { full, now })`, `nextReadCursor(previous, { remoteList, since, clean, at })`, `CLOUD_READ_OVERLAP_MS` (10 min), `CLOUD_FULL_READ_MS` (7 Tage); `compareSyncState(journal, remote, { partial })`.
- `src/js/cloud/firebase.js`: `listRecordsSince(uid, sinceIso)` (`where('serverTime', '>', …)`), `listRecords` liefert `serverTime` mit (`toRecord`).
- `src/js/ui/cloudSync.js`: `loadComparison(ctx, { full })`; `executeSync` speichert `cursor`/`fullAt` in meta `cloudSync`; automatisch `full: false`, manuell `full: true`.
- Tests: `tests/cloudSync.test.js` (Lesezeiger, Teilvergleich), `tests-firebase/rules.test.js` (Abfrage serverTime), `e2e-firebase/cloud.spec.js` (prüft `:runQuery`-Anfragen mit/ohne `serverTime`-Filter).
- `src/js/core/session.js`: `SUMMARY_VERSION`, `buildSummary`, `getSessionSummary`. `src/js/core/trend.js`: `aggregateYearly`.
- `src/js/core/db.js`: Stores/Migration, `dbUpdateJournal(nowIso, scope)`, `dbGetJournal`, `dbGetTrash`, `dbSetTrash`. `core/journal.js`: `reconcileJournal(…, scope)`, `journalFromRows`, `changedJournalRows`.
- `src/js/ui/sessions.js`: `prepareSessionForStore`, `upsertStoreSessions`, `removeStoreSessions`. `ui/logbook.js`: `populateFilterDropdowns`, `fillSelect`.
- `e2e-perf/perf.spec.js` (`LIMIT_MS`), `playwright.perf.config.js`, `.github/workflows/ci.yml`.

## Entscheidungen & verworfene Ansätze
- **Lesezeiger nie über nicht übernommene Cloud-Stände hinaus vorrücken** (sonst würden sie nie mehr gelesen) → bei Problemen Zeiger verwerfen, nächster Abgleich liest alles.
- Teilvergleich: fehlt ein Datensatz in der gelesenen Liste, heißt das nicht „nicht in der Cloud“; nur gelesene + lokal ausstehende werden verglichen. Eigene Uploads werden einmal zurückgelesen (Firestore liefert die serverTime beim Schreiben nicht) – harmlos, gleicher Stand.
- Manuell immer alles lesen (Sicherheit, Datenbank-Vergleich braucht vollständige Zahlen); Komplett-Abgleich spätestens alle 7 Tage als Sicherheitsnetz.
- Einzelfeld-Abfrage auf `serverTime` – kein eigener Firestore-Index, Regeln unverändert (`allow read` gilt auch für Abfragen).
- Tausenderpunkt-Regel: Punkt + genau 3 Ziffern („1.200“) bzw. Punkt mit Komma („1.024,5“) = Tausender; sonst Dezimalpunkt („512.5“, „1.2“). Hit-Factor-Felder (`manualHitFactor`, `awardResult` bei IPSC) nie Tausender.
- **`SUMMARY_VERSION` erhöhen**, sobald sich `computeStatistics`/`buildSummary` ändert. **Neue Stores/Felder → `DB_VERSION` + Migration.** Ältere App-Versionen können DB v2 nicht öffnen.
- **`store.sessions` nie in place ändern**, sondern neu setzen. **Alle IndexedDB-Schreibzugriffe nur über `core/db.js`** mit `scope`.
- Verlauf ab 60 Einträgen als Jahresmittel (Nutzer-Entscheidung; Monatsmittel/„letzte N“ verworfen). Laufzeit in der Seite messen, nicht über Playwright-Wartezeiten.
- Verworfen: Aufzeichnungen je Jahr in eigenen Stores/Dateien; gespeicherte Gesamtanalyse (→ Kennzahlen je Eintrag); Endlos-Scrollen; Datumsbereich statt Jahresfilter.
- Bisherige gelten: eigenes Firebase-Projekt je Nutzer, Verschlüsselung Pflicht; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): Suche entprellen, Kartendaten-Cache, eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive, Home Assistant, feste Navigationsleiste unten.

## Offene Punkte & bekannte Bugs
- Performance: Beobachter des Journals (Zähler „ausstehend“) lesen nach jeder Änderung alle Journal-Zeilen; kein Laufzeit-Test für den Cloud-Abgleich mit vielen Datensätzen.
- Performance-Änderungen, Migration 1 → 2 und Lesezeiger nur in Tests/Emulator geprüft, nicht auf dem echten Handy mit echtem Firebase-Projekt (vorher Backup empfohlen).
- „Sync-Passwort vergessen“ nur als manueller Weg dokumentiert (Konsole: Sammlung `users` löschen); In-App-Funktion fehlt.
- Kein Status-Symbol im App-Kopf; Abgleich zählt nicht als Backup; kein Timer „alle 5 min“, kein Wiederholen mit wachsendem Abstand.
- Namensgleiche Stammdaten mit verschiedener ID nur gemeldet (verwerfen jeweils den Lesezeiger). Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen. Papierkorb ohne „Rückgängig“; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- 320-px-Displays kürzen zwei Art-Namen.
- Training ohne Notizfeld; Bewerb ohne Ablauf: Grafik-Kasten „NOTIZ“, Ergebnis nicht in der Analyse. Siegerehrung: keine Munition, nicht mit Cup-Runden verknüpft.
- Zurück-Taste nicht auf echtem Android geprüft; Dialog auf der Startseite + Zurück schließt die App (Startseite hat keinen Verlaufseintrag dahinter; Lösung bräuchte eigene Verlaufseinträge für Dialoge – nicht trivial, nur auf echtem Gerät sinnvoll prüfbar).
- Unverändert offen: Nachweis lange Namen; Fallscheiben ohne Zeitnahme; Import-Duplikate bei Munition unter anderem Namen (Abgleich nur über ID, Namensgleichheit wird schon entfernt; „gleiche Munition“ unklar definiert); 2× „Speichern“ in Android-Chrome (nicht nachvollzogen); E2E ohne Offline (Service Worker), Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: vor dem ersten Start der neuen Version JSON-Backup sichern; danach auf dem Handy Speichern/Löschen, Papierkorb und Cloud-Abgleich (zwei Geräte, Änderung auf einem → Öffnen des anderen) prüfen.
- Performance-Plan A–H abgeschlossen; mögliche Folgeschritte in `docs/Performance-Konzept.md` Abschnitt 4 (Journal-Beobachter nur geänderte Zeilen). Sonst Cloud-Stufe C laut `docs/Firebase-Sync-Konzept.md`.

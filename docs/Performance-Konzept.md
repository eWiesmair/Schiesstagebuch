# Performance-Konzept – Schießtagebuch

Ziel: Die App bleibt auch nach Jahren mit **mehreren tausend Einträgen** flüssig (Speichern, Startseite,
Analyse, Tagebuch), ohne die Datenstruktur oder den Cloud-Abgleich unnötig zu verkomplizieren.

Dieses Dokument hält Analyse, Entscheidungen und den Umsetzungsplan fest, damit die Arbeit
jederzeit (auch in einer neuen Sitzung) fortgesetzt werden kann. Stand siehe Abschnitt 4.

---

## 1. Messung (Ausgangslage, 2026-12)

5000 erzeugte Einträge (≈ 6 MB JSON, ≈ 1,2 KB je Eintrag), Node am PC. Ein Mittelklasse-Handy ist
geschätzt 4–8× langsamer (nicht gemessen).

| Schritt | PC |
|---|---|
| Alle Einträge lesen (`getAll`, nachgestellt per `structuredClone`) | ~40 ms |
| Analyse: `computeStatistics` für jeden Eintrag | ~50 ms |
| **Journal-Abgleich bei jedem Speichern** (alle Einträge hashen) | **~110 ms**, dazu 0,5 MB Journal neu schreiben |
| `linkAllSessions` | ~5 ms |

Größenordnung: ~150 Einträge/Jahr → 5000 Einträge ≈ 30 Jahre. Kein akutes Problem, aber Aufwand je
Speichern wuchs linear mit der Gesamtzahl.

**Ablauf beim Speichern vorher:** Eintrag schreiben → Journal: *alle* Einträge lesen + hashen →
`refreshSessionsFromDb`: *alle* Einträge erneut lesen → alle mit Stammdaten verknüpfen (ggf. zurückschreiben
→ nochmals Journal) → sortieren → Ansicht neu zeichnen. Bei Cloud-Nutzern zusätzlich vor dem Hochladen
(`dbReadSyncState`) noch ein voller Journal-Abgleich.

---

## 2. Entscheidungen

- **Keine Aufteilung nach Jahren** (eigene Stores/Dateien je Jahr): Lesen ist nicht der Engpass, der Index
  `date` existiert bereits; Aufteilung würde Sync, Journal, Backup, Papierkorb und jahresübergreifende
  Auswertungen (Nachweis: 12 Monate) verkomplizieren. Höchstens später: Backup-Export je Jahr (Archiv).
- **Keine gespeicherte Gesamtanalyse:** Filter sind frei kombinierbar; Summieren von 5000 gespeicherten
  Kennzahlen kostet < 5 ms. Stattdessen **Kennzahlen je Eintrag** (`summary`, gibt es schon) überall nutzen.
- **Laden aus IndexedDB bleibt vollständig** (`dbGetAllSessions` beim Start): Startseite, Analyse, Nachweis
  brauchen alle Einträge.
- **Journal inkrementell:** Schreibfunktionen in `core/db.js` kennen die betroffenen Datensätze und gleichen
  nur diese ab. Voller Abgleich nur noch beim Start (Sicherheitsnetz, z. B. für Daten älterer Versionen
  oder direkt in IndexedDB geschriebene Testdaten).
- **Alle Schreibzugriffe laufen über `core/db.js`** – Voraussetzung für das inkrementelle Journal. Neue
  Schreibwege müssen den passenden Bereich (`scope`) an `dbUpdateJournal` übergeben.

---

## 3. Umsetzungsplan

| Schritt | Inhalt | Stand |
|---|---|---|
| A1 | Journal inkrementell: `reconcileJournal(…, scope)` gleicht nur Datensätze im Ausschnitt ab (Grabsteine nur dort); `dbUpdateJournal(nowIso, scope)` liest nur betroffene Einträge/Meta-Schlüssel (fehlt das Journal: voller Abgleich). `dbReadSyncState` ohne vollen Abgleich (wartet nur die Journal-Warteschlange ab). Messung 5000 Einträge: 95 ms → 5 ms je Speichern (Rest: Journal prüfen/kopieren, entfällt mit C). | ✅ umgesetzt |
| A2 | Nach Speichern/Löschen/Wiederherstellen nicht alles neu laden: `upsertStoreSessions` / `removeStoreSessions` (`ui/sessionStore.js`, früher `ui/sessions.js`) ändern `store.sessions` direkt; `prepareSessionForStore` verknüpft den einen Eintrag vor dem Schreiben mit den Stammdaten. `refreshSessionsFromDb` nur noch beim Start, nach Stammdaten-Änderung und nach Import/Cloud-Einspielen. | ✅ umgesetzt |
| B | Gespeicherte Kennzahlen (`summary`) in Analyse (`ui/statsView.js`), Startseite (`ui/home.js`) und Nachweis (`core/record.js`) statt `computeStatistics` je Eintrag. `summary` erweitert (`v`, `hitPoints`, `activeRoundsCount`, `performancePct`, `hitFactorManual`); `SUMMARY_VERSION` (`core/session.js`) – veraltete/fehlende Kennzahlen werden nicht verwendet, sondern berechnet und je Objekt + `updatedAt` gemerkt (WeakMap, höchstens einmal je App-Start). Messung 5000 Einträge: 39 ms → 0,2 ms je Analyse-Aufbau (alte Einträge: einmal ~55 ms, danach 0,3 ms). | ✅ umgesetzt |
| B2 | Beim Laden (`refreshSessionsFromDb` → `normalizeStoredSessions`) und beim Wiederherstellen: Einträge ohne/mit älterer `summary.v` bekommen neue Kennzahlen (`upgradeSessionSummary`) und werden zurückgeschrieben (`updatedAt` bleibt). Folge: einmaliges Hochladen dieser Einträge in die Cloud. Kennzahlen einer neueren Version (Gerät mit neuerer App) bleiben unangetastet – kein gegenseitiges Zurücksetzen über die Cloud. | ✅ umgesetzt (Nutzer-Entscheidung: alle Daten auf gleichem Stand) |
| C | Journal und Papierkorb als eigene Object-Stores (`DB_VERSION` 2): `journal` (`{ k: "kind:id", u, h, r, d?, y? }`, Kopf `{ version, deviceId, seq }` in meta `syncJournalHead`), `trash` (`{ id, deletedAt, session }`). Migration in `onupgradeneeded` (gleiche Transaktion) aus meta `syncJournal`/`trash`, danach gelöscht. Geschrieben werden nur geänderte Zeilen (`changedJournalRows`, `diffTrash`); Ausschnitt-Abgleich liest nur die Zeilen des Ausschnitts (Schlüssel bzw. Bereich `kind:`). Anderer Tab mit neuer Version → `onversionchange` schließt die Verbindung, Hinweis „neu laden“. Rest: Beobachter (`onJournalChange`, Zähler „ausstehend“) lesen nach einer Änderung das ganze Journal (nur Zeilen lesen, kein Hashen/Schreiben). | ✅ umgesetzt |
| D | `populateFilterDropdowns` (`ui/logbook.js`) rechnet nur neu, wenn `store.sessions` eine neue Liste ist (wird bei jeder Datenänderung neu gesetzt: Laden, Speichern, Löschen, Import, Cloud); `fillSelect` lässt das DOM bei gleichen Werten unverändert. Suche/Filter/Sortierung kosten dafür nichts mehr (vorher 25–70 ms je Tastendruck bei 5000, 4× gedrosselt). **Regel:** Einträge nie in place hinzufügen/entfernen, sondern `store.sessions` neu setzen (`upsertStoreSessions`/`removeStoreSessions`). | ✅ umgesetzt |
| E | Cloud-Lesezeiger: automatischer Abgleich (Start, Vordergrund, Netz zurück, Rückfall nach abgelehntem Hochladen) liest nur Dokumente mit `serverTime >` Lesezeiger − 10 min (`listRecordsSince`, Einzelfeld-Index, kein eigener Index nötig). Lesezeiger `cursor` (späteste gelesene `serverTime`) und `fullAt` (letzter Komplett-Abgleich) in meta `cloudSync` (je Projekt/Benutzer, `planCloudRead`/`nextReadCursor` in `core/cloudSync.js`). `compareSyncState(…, { partial: true })`: fehlt ein Datensatz in der Liste, heißt das nicht „nicht in der Cloud“ – verglichen werden nur gelesene und lokal ausstehende. Alles lesen: erster Abgleich eines Geräts, „Jetzt abgleichen“, „Cloud-Stand prüfen“, Komplett-Abgleich älter als 7 Tage. Nicht entschlüsselbare / nicht übernommene / neuere-App-Stände verwerfen den Lesezeiger (nächster Abgleich liest alles). **Seit 2026-12-26 geändert** (Überlappung nur noch einmal als Kontrolle, nicht Übernommenes einzeln statt Lesezeiger verwerfen): [Firebase-Sync-Konzept.md](Firebase-Sync-Konzept.md), 8.2. Bei 5000 Einträgen: statt 5000 Lesevorgängen je automatischem Abgleich nur die Änderungen (inkl. eigener Uploads seit dem letzten Lesen und 10 min Überlappung). | ✅ umgesetzt |
| F | Laufzeit-Test `e2e-perf/perf.spec.js` (`npm run test:perf`, eigene Config `playwright.perf.config.js`, ein Worker, Desktop-Chrome; CI-Schritt nach den E2E-Tests): 5000 Einträge per IndexedDB, CPU 4× gedrosselt (CDP), Messung in der Seite (performance.now bis zum nächsten Bild). Gemessen lokal: Start 480–780 ms, Tagebuch 60–90, Suche 43–64, Speichern 190–215, **Analyse 1550–1620**. Grenzen 3–5× darüber (`LIMIT_MS`). | ✅ umgesetzt |
| H | Analyse-Verlaufsdiagramm (`renderTrendChart`, `ui/statsView.js`): ab `TREND_CHART_YEARLY_FROM` (60) Einträgen (nach Filter) **Jahresmittel** je Kalenderjahr (`aggregateYearly`, `core/trend.js`) mit Anzahl unter dem Jahr; Jahrespunkte ohne Klick (Nutzer-Entscheidung: Jahresmittel). Darunter wie bisher je Eintrag, ein Klick-Listener am Container statt je Punkt. Messung 5000 (4× gedrosselt): 1550–1620 ms → 56–80 ms; `LIMIT_MS.stats` 5000 → 500. Seit der Analyse je Disziplin (2026-12-25) zählen die Einträge der geöffneten Disziplin; die Grenze gilt für die Übersicht. |
| I | Analyse je Disziplin (`core/disciplines.js`): Gruppierung und Werte aus `summary`, bei jedem Öffnen neu gerechnet, nichts gespeichert. Die Trefferlage liest die Übersicht nur aus den letzten Einträgen je Disziplin. Kein Streukreis über mehrere Einträge (Vergleich aller Paare), sondern mittlerer Abstand (`computeGroupCenter`). | ✅ umgesetzt |
| G | Große Daten (MantisX-CSV, Fotos) nie im Eintrag selbst, sondern eigener Store. | Leitlinie |

---

## 4. Stand / Fortsetzen

- A1 + A2 umgesetzt (PR #95), B (PR #96), B2 (PR #97), C (PR #98), D (PR #99), F (PR #100), H (PR #101), E (PR #102).
- **Regel:** Ändert sich `computeStatistics` oder `buildSummary`, `SUMMARY_VERSION` erhöhen.
- **Regel:** Neue Stores/Felder → `DB_VERSION` erhöhen und Migration in `openDatabase` (`core/db.js`) ergänzen; ältere App-Versionen können eine neuere Datenbank nicht mehr öffnen.
- **Regel:** Bei Performance-Änderungen `npm run test:perf` laufen lassen; nach Verbesserungen `LIMIT_MS` enger stellen.
- **Regel:** Neue Cloud-Felder/Abfragen mit dem Emulator testen (`npm run test:firebase`); rückt der Lesezeiger über nicht übernommene Datensätze hinaus vor, müssen sie in `open` stehen.
- Plan A–H abgeschlossen. Mögliche Folgeschritte: Beobachter (`onJournalChange`) nur geänderte Zeilen statt ganzes Journal; Laufzeit-Test für Cloud-Abgleich (Emulator) mit vielen Datensätzen.

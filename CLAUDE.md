## Sprache

- Kommunikationssprache ist **Deutsch**: Chat, Fragen, Konzept-Karten, Commit-Nachrichten,
  PR-Titel und -Beschreibungen, Kommentare, HANDOFF und Doku.

## Öffentliches Repository

- Repository und Seite sind öffentlich: Testdaten, Beispiele und Doku nur mit **erfundenen Daten** (keine echten Vereine,
  Personen, Geburtsdaten, MantisX-/Backup-Exporte, Session-IDs oder Zugangsdaten).

## Arbeitsweise: erst klären, dann Konzept, dann bauen

- Bei Unklarheiten nachfragen, bis Ziel, Umfang und Verhalten eindeutig sind. Nicht raten.
  Fragen gebündelt stellen, möglichst als Auswahl (A/B/C) mit Empfehlung.
- Empfehlung ist immer Option A (erste Option), als „(Empfehlung)“ gekennzeichnet; gilt überall, wo Optionen
  zur Wahl stehen: Fragen im Chat, Auswahldialoge, Konzept-Karten, HTML-Entwürfe.
- Vor jeder Umsetzung: Konzept-Karte zeigen. Gebaut wird erst nach Freigabe („ok“).
  Ohne Karte: Tippfehler, eindeutige Bugfixes und interne Umbauten, bei denen sich weder Aussehen, Verhalten noch Daten ändern.
- Konzept-Karte immer grafisch, kein ASCII:
  - Standard: Bild (PNG) mit Entwurf · Ziel (1 Satz) · Ändert sich / Bleibt gleich ·
    Entscheidungen als Optionen mit Empfehlung · Aufwand/Risiko.
  - Bei Abläufen über mehrere Schritte/Bildschirme: klickbarer HTML-Entwurf (privater Link).
- Nach UI-Änderungen: Screenshot vorher/nachher aus der echten App.
- Nach Fertigstellung eines Themas (PR gemergt bzw. Aufgabe erledigt, nichts mehr offen):
  nachfragen, ob die Sitzung archiviert werden soll. Archiviert wird erst nach „ja“.

## Entwicklung

- Einstieg: README, Abschnitte „Entwicklung“ (alle Befehle) und „Struktur“ (welche Datei was macht).
- Einrichten: `npm ci`. Vor jedem PR müssen bestehen: `npm run lint`, `npm test`, `npm run test:e2e`;
  bei Sync-Änderungen zusätzlich `npm run test:firebase`. Hinweise zur Claude-Umgebung: `docs/Entscheidungen.md`, letzter Abschnitt.
- `src/js/core/` ist reine Logik ohne DOM, neue Logik dort mit Unit-Test; Oberfläche in `src/js/ui/`, abgesichert über `e2e/`.
- App-Texte: sachlich, Anrede „du“, KI-Funktionen heißen immer „KI“ (nie nach Anbieter); Einzelheiten in `docs/Entscheidungen.md`,
  „Einstellungen, Sicherung und Cloud“.

## Handoff-Protokoll (HANDOFF.md)

`HANDOFF.md` im Root-Verzeichnis wird automatisch aktualisiert (vollständig überschreiben):
- in jedem PR als letzter Commit vor dem Merge, nachdem `main` in den Branch gemergt wurde (Stand inkl. dieses PRs),
- zusätzlich auf den Befehl `Update HANDOFF.md`.
Ohne Schreibzugriff: kompletten Inhalt als kopierbaren Markdown-Codeblock ausgeben.
Reine Fragen/Analysen ohne Code-Änderung lösen kein Update aus.

**Stil:** Rein faktisch, Stichpunkte, maximale Informationsdichte, kein Fülltext.

**Umfang** (geprüft durch `tests/handoff.test.js`; Grenze nicht anheben, um den Test grün zu bekommen):
- Höchstens **80 Zeilen und 8 KB**.
- Nur Laufendes und die **letzten 3 Themen**, je höchstens 2 Zeilen mit PR-Nummer.
- Kommt ein Thema dazu, fällt das älteste heraus. Vorher Dauerhaftes (Entscheidungen, Verworfenes, Bauregeln) nach
  `docs/Entscheidungen.md` und Offenes nach `docs/Offene-Themen.md` übertragen.
- Nichts doppelt: Steht es in `docs/` oder README, genügt ein Verweis.
- Vor Arbeiten an einem Bereich dessen Abschnitt in `docs/Entscheidungen.md` lesen.

**Pflichtstruktur:**
```markdown
# HANDOFF
- **Datum:** YYYY-MM-DD | **Branch/Tag:** `<name>` | **Status:** `<stabil | in Arbeit | defekt>`

## Aktueller Stand
- Letzte 3 Themen, lauffähig und verifiziert.

## Relevante Dateien
- Nur Dateien der letzten 3 Themen: `pfad/datei`: Rolle / letzte Änderung. Alles andere steht in der README, „Struktur“.

## Entscheidungen & verworfene Ansätze
- Nur zu laufenden Themen (inkl. Grund); alles Dauerhafte steht in `docs/Entscheidungen.md`.

## Offene Punkte & bekannte Bugs
- Konkrete Fehler; Übriges steht in `docs/Offene-Themen.md`.

## Nächster Schritt
- Exakter Einstiegspunkt für die nächste Sitzung, höchstens 5 Punkte; Übriges nach `docs/Offene-Themen.md`.
```

**Regeln:**
- Nur verifizierte Fakten aus Codebase und Chat übernehmen.
- Erledigte oder veraltete Punkte aus dem Vorzustand konsequent entfernen.
- Das HANDOFF-Update wird mit dem jeweiligen PR committet.

## Git & Pull Requests

- Nach Freigabe („ok“; ohne Konzept-Karte gilt der Auftrag) darf Claude committen, pushen, den PR anlegen und mergen.
  Ohne Freigabe oder Auftrag keine Commits/Pushes.
- Je Thema ein PR gegen `main`; Merge per Merge-Commit.
- Claude darf eigene PRs selbst mergen (Merge-Commit, kein Auto-Merge): erst wenn die CI auf dem aktuellen Stand des PRs grün ist und keine Konflikte bestehen.
- Merge in `main` veröffentlicht die Seite automatisch (GitHub Actions → GitHub Pages); nur nach bestandenen Tests.
- `dist/` ist Build-Ergebnis und wird nicht committet.

## Datenkonsistenz (Pflicht bei jeder Änderung an Datenstruktur)

Alle Datenquellen müssen immer denselben Informationsstand haben. Wird ein Feld, eine Liste, eine Einstellung oder ein Datensatz-Typ neu angelegt, umbenannt, geändert oder entfernt, sind **im selben PR** alle folgenden Stellen anzupassen (oder die Abweichung ist im PR + HANDOFF ausdrücklich begründet):
- **Lokale DB** (`src/js/core/db.js`, `core/constants.js`): neue Stores → `DB_VERSION` + Migration; Bestandsdaten migrieren.
- **JSON-Backup** (`src/js/core/backup.js`, `ui/backup.js`): Export **und** Import/Zusammenführen; ältere Backups weiter einlesbar (ggf. `BACKUP_SCHEMA_VERSION`).
- **Cloud-Abgleich** (`core/journal.js`: `SYNC_META_KEYS`/`collectSyncRecords`; geteilte Einstellungen: Tabelle `core/settings.js` `SHARED_SETTINGS`; `core/cloudSync.js`: `SYNC_KINDS`, `SYNC_KIND_LABELS`, `planRemoteApply`; Laden nach dem Abgleich und beim Start: `ui/storeLoad.js` `loadStoreFromDb`; `ui/cloudSync.js`: `reloadFromDb`, „Cloud-Stand prüfen“); Verhalten älterer App-Versionen bedenken (ggf. `SYNC_SCHEMA_VERSION`).
- **Weitere Ausgaben/Eingaben:** Papierkorb (`core/trash.js`), Teilen (`core/share.js`), Export/Trainingsnachweis, MantisX- und Laser-Academy-Import, Kennzahlen (`SUMMARY_VERSION`),
  GitHub-Ablage (`core/githubBackup.js`, `core/githubStore.js`), Demo-Daten (`scripts/demo.mjs`; nach Formatänderung `npm run demo` und `demo.json` committen).
- **Tests:** Unit-Tests für Backup-Rundreise und Sync (`tests/backup.test.js`, `tests/cloudSync.test.js`, `tests/journal.test.js`), bei Sync-Änderungen auch `e2e-firebase/`, bei Sicherheitsregeln `tests-firebase/`.
- **Automatische Prüfung:** `tests/dataConsistency.test.js` muss grün sein (prüft Meta-Schlüssel ↔ Sync ↔ Backup-Export/-Import ↔ Doku). Neue gerätebezogene Schlüssel dort in `LOCAL_ONLY_META_KEYS` mit Begründung eintragen; den Test nie abschwächen, um ihn grün zu bekommen.
- **Doku:** README, `docs/Firebase-Sync-Konzept.md` (Datensatz-Arten, „Nicht abgeglichen“), `docs/Firebase-Einrichtung.md`, `docs/Speicherkonzept.md`, `docs/GitHub-Ablage.md`.
- Bewusst nur gerätebezogene Daten (z. B. `autoSync`, Cloud-Schlüssel, `lastBackupAt`) als solche kennzeichnen und in der Doku unter „Nicht abgeglichen“ führen.
- Vor Abschluss eines solchen PRs ausdrücklich prüfen und in der PR-Beschreibung als Checkliste abhaken: DB · Backup (Export+Import) · Sync · weitere Ausgaben · Tests · Doku.

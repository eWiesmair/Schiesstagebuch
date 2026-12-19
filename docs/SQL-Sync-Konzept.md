# Konzept: SQL-Datenbank als Sync-Ziel (Offline-first)

> **Archiv – nicht umgesetzt.** Gültig ist nur noch Stufe 1 (Journal, Papierkorb; aktuelle Beschreibung des
> Journals inkl. Abgleich-Status `y` in [Firebase-Sync-Konzept.md](Firebase-Sync-Konzept.md#7-änderungsprotokoll-journal--corejournaljs)).
> Der Rest bleibt als Entscheidungsgrundlage erhalten.

Stand: 2026-12-09 – Stufe 1 (lokale Vorarbeiten) umgesetzt. **Stufen 2–5 zurückgestellt:** ein eigener Server je Nutzer ist zu viel Aufwand;
Hauptweg ist jetzt [Firebase-Sync-Konzept.md](Firebase-Sync-Konzept.md). Stufe 1 (Journal, Papierkorb) gilt dort unverändert. Ergänzt [Speicherkonzept.md](Speicherkonzept.md) (Stufe 7 „Cloud-Synchronisierung“).

## 1. Ziel & Anforderungen (Nutzer)

| Anforderung | Folgerung |
|---|---|
| Erfassen/Pflegen muss **immer** gehen, auch ohne Server | IndexedDB bleibt **Primärspeicher**; SQL ist nur **Sync-Ziel** |
| SQL-Server im **Heimnetz** (NAS, ohne Internet) **oder** im **Internet** | Gleicher Server-Code für beide; nur die Adresse unterscheidet sich |
| Zweck: **Geräte-Abgleich**, **zentrale Sicherung**, **Auswertung per SQL** | Sync aller Daten + lesbare SQL-Tabellen/Views |
| Sync **automatisch** | Beim Start, nach Speichern/Löschen, bei Netz-Rückkehr, periodisch |
| **Jeder Nutzer gibt seinen eigenen Server/seine eigene Datenbank an** | Keine fest eingebaute Server-Adresse; Adresse + Schlüssel werden je Gerät in der App eingetragen |
| Mehrere Schützen auf **einem** Server | nicht gefordert – Spalte `owner` wird trotzdem vorgesehen (z. B. Vereinsserver) |

**Antwort auf die Kernfrage:** Nein, die SQL-Datenbank muss **nicht** immer verfügbar sein. Die App arbeitet
weiterhin nur mit der lokalen Datenbank. Ist der Server erreichbar, werden Änderungen in beide Richtungen
abgeglichen; ist er es nicht, sammelt die App die Änderungen und schickt sie beim nächsten Kontakt.

### Wo liegen welche Daten?

| Ort | Enthält | Enthält **nicht** |
|---|---|---|
| **GitHub (Pages)** | nur das Programm (HTML/JS), für alle gleich | **keine** Trainings, Stammdaten, Server-Adressen oder Schlüssel |
| **Handy / PC (Browser-Datenbank)** | alle eigenen Daten (wie heute) + eigene Sync-Einstellung (Server-Adresse, Benutzername, vom Server ausgestellter Geräteschlüssel – **nicht** das Passwort) | – |
| **Eigener Server des Nutzers** (NAS zuhause oder Webhoster) | Sync-API mit Zugangsdaten zur eigenen SQL-Datenbank (`config.php`), Kopie aller Daten | – |

- Die App hat **keinen voreingestellten Server**. Ohne Eintrag arbeitet sie wie heute rein lokal.
- Jeder Nutzer richtet **seinen** Server ein (Anleitung + Server-Dateien aus dem Repo) und trägt in der App
  unter „Backup → Server-Sync“ **Server-Adresse, Benutzername und Passwort** ein – wie bei Mail- oder
  Nextcloud-Apps, auf jedem seiner Geräte. Das ist das **Sync-Konto** der API, nicht der Datenbank-Benutzer.
- Die **Datenbank-Zugangsdaten** (Host, Benutzer, Passwort, Datenbankname) stehen nur in der Konfiguration der
  API auf dem eigenen Server – **nie** in der App, weil ein Browser nicht direkt mit SQL sprechen kann
  (Abschnitt 2). Welche Datenbank (MariaDB/MySQL/PostgreSQL) genutzt wird, entscheidet diese Konfiguration.
- Zwei Nutzer mit zwei Servern sehen nie gegenseitig ihre Daten; GitHub sieht von keinem etwas.

## 2. Grundsatz: Warum nicht „direkt SQL“

- Ein Browser kann **keine** SQL-Verbindung öffnen (kein TCP zu MySQL/PostgreSQL). Es braucht immer eine
  kleine **HTTP-Schnittstelle (API)** vor der Datenbank.
- Zugangsdaten zur Datenbank dürfen nie in der App stehen (die Seite ist öffentlich auf GitHub Pages).
- Die App spricht daher nur mit **zwei Endpunkten** der API; die API spricht mit SQL.

```
 Handy / PC (Browser)                       Server (NAS im Heimnetz oder Webhoster/vServer)
 ┌──────────────────────────┐   HTTPS     ┌──────────────────────┐      ┌──────────────────────┐
 │ App  ──►  IndexedDB      │ ◄────────►  │ Sync-API (PHP, PDO)  │ ───► │ MariaDB/MySQL oder   │
 │ (immer, offline)         │  /api/sync  │ Token-Prüfung, Merge │      │ PostgreSQL           │
 │ Änderungsliste (Outbox)  │             └──────────────────────┘      │ + Views für Auswertung│
 └──────────────────────────┘                                            └──────────────────────┘
```

## 3. Architektur

### 3.1 Lokal (App)
- IndexedDB bleibt unverändert der Ort, aus dem die App liest und in den sie schreibt.
- In `meta` (✅ = vorhanden seit Stufe 1):
  - ✅ `syncJournal`: Änderungsprotokoll mit Geräte-ID (Abschnitt 4.2) – ersetzt die ursprünglich geplante Outbox.
  - ✅ `trash`: Papierkorb (gelöschte Einträge, 30 Tage).
  - `syncConfig`: `{ url, username, token, enabled }` (Stufe 3)
  - `syncState`: `{ pushedRev, cursor, lastSyncAt, lastError }` (Stufe 3) – `pushedRev` = höchste hochgeladene Änderungsnummer.
- Nicht synchronisiert (gerätebezogen): Entwurf (`localStorage`), `afterSaveOffer` (inzwischen entfernt),
  `lastBackupAt`, `recordOptions`, `syncConfig`.

### 3.2 Server (Empfehlung: PHP 8 + PDO)
- Läuft unverändert auf **Synology/QNAP (Web Station)**, **Raspberry Pi**, **vServer** und praktisch jedem
  **Webhoster mit MySQL** → deckt „lokal“ und „Internet“ mit demselben Code ab.
- PDO unterstützt MariaDB/MySQL, PostgreSQL und SQLite (SQLite für Tests in der CI).
- Ablage im Repo unter `server/` (wird nicht auf GitHub Pages veröffentlicht).
- Alternativen: Node-Container (Docker auf NAS/vServer); Supabase (fertiges PostgreSQL + API) über eine
  Datenbank-Funktion mit demselben Protokoll – später als Adapter möglich.

## 4. Datenmodell

### 4.1 Was wird synchronisiert („Datensatz-Arten“)

| `kind` | Quelle heute | Anmerkung |
|---|---|---|
| `session` | Store `sessions` | hat `id`, `updatedAt` |
| `weapon`, `ammo`, `range`, `profile`, `club` | `meta`-Listen | brauchen **`updatedAt` je Datensatz** (fehlt heute) |
| `authority` | `meta.authorityLog` | hat `updatedAt` |
| `shooter` | `meta.shooterProfile` (ein Objekt) | feste `id = "me"` |

### 4.2 Lokale Vorarbeiten (Stufe 1 – umgesetzt)

**Änderungsprotokoll (`core/journal.js`; seit Datenbank-Version 2: Kopf im Meta-Schlüssel `syncJournalHead`, eine Zeile je Datensatz im Store `journal`, vorher Meta-Schlüssel `syncJournal`)** – statt `updatedAt` in jedem
Stammdatensatz und einer eigenen Outbox:

```
{ version: 1, deviceId, seq, entries: { "kind:id": { u, h, r, d? } } }
  u = Änderungszeit · h = Fingerabdruck des Inhalts · r = Änderungsnummer (seq) · d = Löschzeit (Grabstein)
```

- `core/db.js` gleicht das Journal nach **jeder** Schreiboperation auf Einträge oder synchronisierte Stammdaten
  (`customWeapons`, `customAmmo`, `customRanges`, `scoringProfiles`, `clubs`, `authorityLog`,
  `shooterProfile`) mit dem Datenbestand ab, außerdem beim Start (erfasst auch Änderungen älterer Versionen).
- Geänderter Inhalt → neue Änderungsnummer; Zeit = eigene `updatedAt` des Datensatzes, wenn neuer als der
  bisherige Stand, sonst „jetzt“ (Stammdaten, nachgeführte Umbenennungen, Wiederherstellen/Import nach Löschung).
- Fehlt ein Datensatz → **Grabstein** mit Löschzeit; Grabsteine bleiben dauerhaft (klein).
- Hochladen später: alle Einträge mit `r > pushedRev` (`listChangesSince`).
- Vorteil: Datensätze, Backups und Stammdaten-Dateien bleiben unverändert; neue Speicherstellen werden
  automatisch erfasst. Die Geräte-ID entsteht beim ersten Start.

**Papierkorb (`core/trash.js`, `ui/trash.js`, Meta-Schlüssel `trash`):** Löschen und „Tagebuch leeren“
verschieben Einträge in den Papierkorb (eine Transaktion); 30 Tage wiederherstellbar (Backup → Papierkorb),
danach beim Start endgültig entfernt. Wiederhergestellt wird mit Bearbeitungszeit „jetzt“ (gilt damit beim Sync
als neuer als die Löschung). Stammdaten haben keinen Papierkorb (nur Grabstein im Journal).

### 4.3 SQL-Schema (Kern)

```sql
CREATE TABLE records (
  owner          VARCHAR(64)  NOT NULL DEFAULT 'default',
  kind           VARCHAR(20)  NOT NULL,
  id             VARCHAR(100) NOT NULL,
  rev            BIGINT       NOT NULL,          -- fortlaufende Änderungsnummer des Servers
  updated_at     TIMESTAMP(3) NOT NULL,          -- Bearbeitungszeit laut Gerät
  deleted_at     TIMESTAMP(3) NULL,              -- Grabstein
  schema_version INT          NOT NULL,
  device_id      VARCHAR(64)  NOT NULL,
  data           JSON         NOT NULL,          -- vollständiger Datensatz wie in IndexedDB
  PRIMARY KEY (owner, kind, id)
);
CREATE INDEX records_rev ON records (owner, rev);

CREATE TABLE users (                             -- Sync-Konten (Anmeldung in der App)
  owner VARCHAR(64) PRIMARY KEY, username VARCHAR(100) UNIQUE, password_hash VARCHAR(255), created_at TIMESTAMP
);

CREATE TABLE devices (                           -- Zugangsschlüssel je Gerät (bei der Anmeldung ausgestellt), einzeln sperrbar
  owner VARCHAR(64), device_id VARCHAR(64), name VARCHAR(100),
  token_hash CHAR(64), created_at TIMESTAMP, last_seen TIMESTAMP, revoked BOOLEAN DEFAULT FALSE
);
```

**Warum JSON + Views statt nur normalisierter Tabellen?** Der vollständige Datensatz bleibt verlustfrei
(neue Felder der App brauchen keine Server-Änderung). Für die Auswertung gibt es **Views**, die die
wichtigen Felder als Spalten zeigen – die App liefert dafür schon die Kennzahlen (`summary`) mit.

### 4.4 Auswertung (Views)

| View | Spalten (Auszug) |
|---|---|
| `v_sessions` | Datum, Art, Waffe, Kaliber, Munition, Stand, Distanz, Wertung, Gesamt, Maximum, Schuss, X, Ø/Schuss, Hit Factor, Bewerb, Platz, MantisX Ø Score |
| `v_weapons`, `v_ammo`, `v_ranges`, `v_clubs` | Stammdaten als Spalten |
| `v_shots` (optional, Stufe 4) | je Schuss eine Zeile: Eintrag, Runde, Schuss, Wert |

Beispiele: Schuss je Waffe und Jahr, Ø-Ergebnis je Monat und Stand, Munitionsverbrauch je Los,
Trainingstermine je Monat (Nachweis). Für MariaDB/MySQL (`JSON_VALUE`) und PostgreSQL (`->>`) gibt es je ein
eigenes SQL-Skript; Excel, LibreOffice, Grafana oder Metabase können die Views direkt lesen.

## 5. Sync-Protokoll

Anmeldung einmal je Gerät mit Benutzername + Passwort; danach jede Anfrage mit `Authorization: Bearer <Geräteschlüssel>`:

- `POST /api/login` `{ username, password, deviceName }` → `{ token, owner }` (Passwort wird nicht gespeichert, nur der Schlüssel)
- `POST /api/logout` → sperrt den Schlüssel dieses Geräts

- `GET  /api/ping` → `{ ok, serverVersion, minSchemaVersion }` (Verbindung testen)
- `POST /api/sync` → ein Hin-und-Zurück für Hochladen **und** Herunterladen:

```json
// Anfrage
{ "deviceId": "…", "appVersion": "…", "schemaVersion": 4, "since": 1532,
  "changes": [ { "kind": "session", "id": "…", "updatedAt": "…", "deletedAt": null, "data": { … } } ] }
// Antwort
{ "cursor": 1547,
  "accepted": ["session:…"],
  "rejected": [ { "kind": "session", "id": "…", "reason": "older" } ],
  "changes":  [ /* alle Datensätze mit rev > since, außer den gerade angenommenen */ ] }
```

**Regeln (wie beim früheren JSON-Import, vor dem Abgleich-Dialog):**
- Pro Datensatz gewinnt der neuere `updatedAt` („neuester gewinnt“). Gleich alt → unverändert.
- Server: nimmt nur an, wenn neuer als gespeichert; vergibt `rev`; Zeitstempel weit in der Zukunft werden auf
  „jetzt“ gekürzt (wie `clampFutureTimestamps`).
- Client: wendet heruntergeladene Änderungen in **einer** IndexedDB-Transaktion an, leert die Outbox für
  angenommene Datensätze, merkt sich `cursor`.
- Abgewiesene Datensätze (älter) werden durch den Stand aus `changes` ersetzt.
- **Ältere App-Versionen** dürfen neuere Datensätze nicht überschreiben: Ist `schemaVersion` der Anfrage
  kleiner als die des gespeicherten Datensatzes, lehnt der Server ab („App aktualisieren“). Grund: die App
  verwirft beim Laden unbekannte Felder (`cloneSessionToEditor`).
- Abbruch mitten im Sync ist unkritisch: Outbox und Cursor ändern sich erst nach Erfolg; Wiederholung ist
  folgenlos (gleiche Daten → „unverändert“).

**Erstverbindung:** Gerät leer → alles herunterladen. Server leer → alles hochladen. Beide mit Daten →
Vorschau wie beim Import („12 hoch • 30 herunter • 2 auf beiden Seiten geändert“) und vorher automatisch
JSON-Backup anbieten.

## 6. Auslösung (automatisch)

| Auslöser | Verhalten |
|---|---|
| App-Start | Sync nach dem Laden der Daten |
| Speichern/Löschen/Stammdaten geändert | Sync nach 2 s Pause (mehrere Änderungen → ein Sync) |
| Netz wieder da (`online`), App wieder im Vordergrund | Sync |
| App offen | alle 5 min |
| Fehler/Zeitüberschreitung (10 s) | stilles Wiederholen mit wachsendem Abstand; kein Fehler-Popup |

Kein „Background Sync“ des Browsers (Safari/iOS kann es nicht) – Sync nur, solange die App offen ist.

## 7. Oberfläche

- **Backup → neuer Abschnitt „Server-Sync“:** Server-Adresse, Benutzername, Passwort, „Anmelden“ (prüft zugleich die Verbindung),
  Status (zuletzt synchronisiert, ausstehende Änderungen, letzter Fehler), „Jetzt synchronisieren“, „Trennen“.
- **Status-Symbol** oben (dezent): ✓ synchron · ↑3 ausstehend · ⏸ Server nicht erreichbar (normal, kein Fehler) ·
  ⚠ Handlung nötig (Schlüssel ungültig, App veraltet).
- **Backup-Erinnerung:** erfolgreicher Sync in den letzten 14 Tagen gilt als Backup.
- JSON-Backup und Import bleiben unverändert erhalten (Notfallweg ohne Server).

## 8. Netzwerk & Sicherheit (wichtig für „Server im Heimnetz“)

- **HTTPS ist Pflicht:** Die GitHub-Seite läuft über `https://`; Browser blockieren Anfragen an `http://`
  (gemischte Inhalte). Ein NAS braucht daher ein gültiges Zertifikat, z. B. Synology-DDNS-Name +
  Let's Encrypt. Selbstsignierte Zertifikate funktionieren am iPhone nur mit Aufwand.
- **Zugriff aufs Heimnetz:** Neuere Chrome-Versionen fragen beim ersten Zugriff einer öffentlichen Seite auf
  eine Heimnetz-Adresse nach einer Erlaubnis („Lokales Netzwerk“) – einmal bestätigen.
- **CORS:** Die API jedes Nutzers erlaubt standardmäßig `https://ewiesmair.github.io` (und für die lokale
  Datei die Herkunft `null`); in `config.php` anpassbar, falls die App unter einer anderen Adresse läuft.
- **Zwei Arten Zugangsdaten:** (1) Datenbank-Zugangsdaten nur in `config.php` auf dem Server (Browser kann
  kein SQL; DB-Passwort darf nie aufs Handy). (2) Sync-Konto (Benutzername/Passwort) in der App – wie bei
  Mail-Apps (IMAP-Server + Konto), deren Server ebenfalls eine Datenbank dahinter hat, die man nie sieht.
- **Einrichtung:** Ein Setup-Skript der API legt die Tabellen und das Sync-Konto an. Bei der Anmeldung in der
  App stellt der Server einen Geräteschlüssel aus; die App speichert nur diesen (nicht das Passwort).
  „Abmelden“ oder Sperren am Server beendet den Zugriff eines Geräts.
- **Daten sind sensibel** (Waffen, Waffendokument-Nr., Adresse): Datenbank-Port nie ins Internet öffnen, nur
  die API; Geräteschlüssel einzeln sperrbar, nur als Hash gespeichert; Server-Backups einplanen.
- Ende-zu-Ende-Verschlüsselung ist **nicht** vorgesehen: sie schließt die SQL-Auswertung aus.

## 9. Umsetzung in Stufen (je Stufe ein PR)

| Stufe | Inhalt | Nutzen auch ohne Server |
|---|---|---|
| 1 ✅ | Änderungsprotokoll (Journal) mit Grabsteinen, Änderungsnummern und Geräte-ID; **Papierkorb** | ✅ Papierkorb (Speicherkonzept Stufe 4) |
| 2 | Server: SQL-Skripte (MariaDB/MySQL + PostgreSQL), PHP-API, Sync-Konto + Anmeldung + Geräteschlüssel, Einrichtungsanleitung (NAS, Webhoster); Tests mit SQLite in der CI | – |
| 3 | Sync-Client: `core/sync.js` (reine Logik, Unit-Tests), `ui/sync.js`, Abschnitt „Server-Sync“, Status-Symbol, Erstverbindung mit Vorschau; E2E mit simuliertem Server (Playwright `route`) | – |
| 4 | Auswertung: Views, optional `v_shots`, Beispielabfragen | – |
| 5 (optional) | zweite Adresse (intern/extern), Konfliktkopien statt „neuester gewinnt“, Mehrbenutzer, Supabase-Adapter | – |

## 10. Verworfene Ansätze

- **Browser direkt an SQL:** technisch nicht möglich, Zugangsdaten wären öffentlich.
- **SQL als einziger Speicher (Online-Pflicht):** bricht die Erfassung am Stand ohne Netz.
- **SQLite (WASM) im Browser:** ersetzt nur IndexedDB, löst den Abgleich nicht.
- **CouchDB/PouchDB:** fertiger Sync, aber kein SQL → Ziel „Auswertung mit SQL“ verfehlt.
- **Feldgenaues Zusammenführen (CRDT):** zu aufwendig für eine Person mit wenigen Geräten; Konflikte
  (gleicher Eintrag auf zwei Geräten offline geändert) sind selten → „neuester gewinnt“ je Datensatz.
- **`updatedAt` in jedem Stammdatensatz + eigene Outbox** (ursprünglicher Plan für Stufe 1): hätte alle
  Bereinigungsfunktionen, Formulare, Backups und Stammdaten-Dateien berührt und jede neue Speicherstelle
  hätte die Outbox vergessen können → zentrales Journal mit Fingerabdrücken in `core/db.js`.
- **Stammdaten als ganze Liste synchronisieren:** eine Änderung auf Gerät A würde eine gleichzeitige auf
  Gerät B komplett verdrängen → Sync je Datensatz.

## 11. Offene Entscheidungen

1. Server-Technik **PHP + PDO** (Empfehlung) oder Docker/Node?
2. **Ein** Sync-Server (Empfehlung; NAS bei Bedarf per DDNS auch von außen erreichbar) oder mehrere parallel?
3. Ist ein **HTTPS-Zertifikat** am NAS möglich (DDNS-Name)? Ohne das erreicht die GitHub-Seite den Heimserver nicht.
4. Konflikte: **neuester gewinnt** (wie Import, Empfehlung) oder Kopie des unterlegenen Stands behalten?

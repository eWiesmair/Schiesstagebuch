# Firebase-Sync: Konzept und technische Dokumentation

Stand: 2026-12-12. Einrichtung, manueller („Jetzt abgleichen“) und automatischer Abgleich, Pflege (Sync-Passwort ändern,
Cloud neu aufbauen), Geräte-Link/QR und Status-Symbol sind umgesetzt und per Unit-, Regel- und Emulator-Oberflächentests
abgedeckt. Offene Punkte: Abschnitt 15.

- **Anleitung für Nutzer** (Einrichtung, Bedienung, Fehlermeldungen): [Firebase-Einrichtung.md](Firebase-Einrichtung.md)
- Dieses Dokument: Entscheidungen, Architektur, Datenmodell, Ablauf des Abgleichs, Regeln, Tests – für die Entwicklung.

## 1. Entscheidungen (Nutzer, 2026-12-09)

| Frage | Entscheidung | Grund |
|---|---|---|
| Wer betreibt die Cloud? | **Jeder Nutzer sein eigenes Firebase-Projekt** | Der App-Herausgeber will nichts betreiben, pflegen oder verantworten |
| Gemeinsames Projekt für alle? | **Nein** (aktuell nicht vorgesehen) | Betreiberrolle, Datenschutz-Verantwortung, geteilte Kontingente |
| Verschlüsselung | **Immer an (Pflicht)** | Sehr private Daten (Waffen, Waffendokument-Nr., Adressen, Behördenkontakte) |
| Ohne Cloud nutzbar | **Ja**, wie zuvor | Abgleich ist freiwillig |
| Konflikte | ~~Neuester Stand gewinnt~~ → seit 2026-12-19: **keine automatische Entscheidung bei Strittigem** (Abschnitt 8.8) | Nutzer will volle Kontrolle; eindeutige Fälle (nur eine Seite geändert) laufen weiter automatisch |

## 2. Ziel

- Abgleich Handy ↔ PC und Sicherung außerhalb des Browsers – **ohne eigenen Server**, ohne Kosten.
- Erfassen geht **immer**: IndexedDB bleibt Hauptspeicher, Firebase ist nur Abgleich-Ziel (Offline-first).
- Inhalte verlassen das Gerät nur **verschlüsselt**; Google sieht nur unlesbare Daten und technische Zeitstempel.
- App bleibt einfach weiterzugeben: Wer den Abgleich will, richtet einmalig sein eigenes Projekt ein (ca. 15–20 min).

## 3. Architektur

```
Handy / PC (App im Browser)                                Eigenes Firebase-Projekt des Nutzers (Google-Konto)
┌───────────────────────────────────────┐                 ┌──────────────────────────────────────────────┐
│ Schießtagebuch                        │                 │ Firebase Authentication                      │
│  IndexedDB: Einträge, Stammdaten,     │  HTTPS, direkt  │   E-Mail + Passwort (ein Benutzer: man selbst)│
│  Journal, Papierkorb, Cloud-Meta      │ ◄─────────────► │ Firestore (z. B. Region Frankfurt)            │
│  Firebase-SDK (eingebettet)           │  (kein Server   │   users/{uid}/meta/keyring                    │
│  Verschlüsselung (Web Crypto)         │   dazwischen)   │   users/{uid}/records/{kind:id}  (verschl.)   │
│  Konfiguration des eigenen Projekts   │                 │   Sicherheitsregeln: nur diese uid            │
└───────────────────────────────────────┘                 └──────────────────────────────────────────────┘
```

- **Keine Zwischenschnittstelle:** npm `firebase` (`app`, `auth`, `firestore/lite`) wird beim Bauen in
  `Schiesstagebuch.html` eingebettet und spricht direkt mit Google.
- **Keine fest eingebaute Konfiguration:** Jeder Nutzer fügt das Konfigurations-Schnipsel **seines** Projekts ein.
  Die Werte sind laut Google kein Geheimnis; geschützt wird über Anmeldung und Sicherheitsregeln. Gespeichert nur
  auf dem Gerät (Meta `cloudConfig`).
- **Firestore Lite:** klein, ohne eigenen Offline-Speicher – den haben wir (IndexedDB + Journal). Kein Live-Abgleich.
- **Nur über die GitHub-Seite / installierte App.** Als lokale HTML-Datei (`file://`) ist der Abschnitt
  ausgeblendet (Schritt `unavailable`), weil Browser dort Netzwerk- und Krypto-Funktionen einschränken.

### Module

| Datei | Rolle | DOM/Netz |
|---|---|---|
| `src/js/cloud/firebase.js` | **einziges** Modul mit Firebase-SDK: verbinden, anmelden, Schlüsselbund, `listRecords` (alle), `listRecordsSince` (nur Änderungen), `readRecords` (einzelne), `putRecord` (mit Basis: Prüfung per Transaktion, `sync-conflict`), `probeRules`; `demo-…`-Projekte → Emulatoren | Netz |
| `src/js/core/firebaseConfig.js` | Schnipsel lesen (JSON oder JS), Felder prüfen, Geräte-Code `stb1.…` kodieren/lesen | rein |
| `src/js/core/deviceLink.js`, `core/qrCode.js` | Geräte-Link `<App-Adresse>#stb1.…` (nur Pflichtfelder, ≈ 300 Zeichen) bauen/lesen; QR-Code als SVG (`qrcode-generator`, beim Bauen eingebettet) | rein |
| `src/js/ui/deviceLink.js` | „Weiteres Gerät verbinden“: Dialog mit QR/Link/Teilen; Link beim Öffnen (`#stb1.…`) aus der Adresse nehmen, Rückfrage, Projekt übernehmen | DOM |
| `src/js/core/cloudSetup.js` | Einrichtungsschritt (`getCloudStep`), Kurzinfos, Fehlertexte (`describeCloudError`), Meta-Schlüssel | rein |
| `src/js/core/cloudRules.js` | Vorlage der Sicherheitsregeln (`RULES_TEMPLATE`, `buildRules(uid)`), Feldlisten, `MAX_ENC_LENGTH` | rein |
| `src/js/core/crypto.js` | Schlüsselbund, Ver-/Entschlüsseln, Passwort ändern (`changePassphrase`, Web Crypto) | rein |
| `src/js/core/journal.js` | Änderungsprotokoll: Fingerabdrücke, Grabsteine, Abgleich-Status (`y`), Basis (`c`), `keepLocalEntries` | rein |
| `src/js/core/cloudPlan.js` | Abgleich-Dialog: Posten je Art (`planCloudDialog`), gleiche Inhalte (`settleEqualConflicts`), Auswahl umsetzen (`resolveCloudSelection`) | rein |
| `src/js/core/cloudSync.js` | Vergleich (`compareSyncState`, wartende `waitingKeys`), Lesezeiger (`planCloudRead`, `nextReadCursor`), Einspielen (`planRemoteApply`), Hochlade-Plan, Entscheidung Auto-Abgleich | rein |
| `src/js/core/db.js` | IndexedDB; Journal nach jeder Änderung (nur betroffene Datensätze); `dbReadSyncState`, `dbGetJournal`, `dbApplyRemoteChanges`, `dbMarkSynced`, `dbKeepLocal`, `onJournalChange` | IndexedDB |
| `src/js/ui/cloud.js` | Seite Verbindungen → „Cloud“: Einrichtung, Sync-Passwort ändern, Abmelden, Projekt entfernen | DOM |
| `src/js/ui/cloudSync.js` | „Jetzt abgleichen“, automatischer Abgleich, Cloud neu aufbauen, Status-Symbol, „Cloud-Stand prüfen“ | DOM |
| `src/js/ui/dbView.js` | Anzeige „Gespeicherte Daten“ und Vergleich lokal ↔ Cloud (Seite Datenbank) | DOM |
| `src/views/backup.html` | Oberfläche (Abschnitte `#connCloud`, `#backupCloud`, `#backupDb…`) | – |

Reine Module (`core/`) sind per Vitest getestet; Netz/Oberfläche per Emulator (Abschnitt 14).

## 4. Anmeldung

- **E-Mail + Passwort** (ein Benutzer, in der Firebase-Konsole angelegt): kein OAuth-Zustimmungsbildschirm, keine
  Prüfung durch Google, keine Popups/Weiterleitungen (in installierten iPhone-Apps unzuverlässig).
- Anmeldung bleibt erhalten (`initializeAuth` mit `indexedDBLocalPersistence`, Ersatz `browserLocalPersistence`);
  Firebase erneuert das Token selbst. Beim Start wartet `connectCloud` auf `auth.authStateReady()`.
- Zwei Passwörter, klar getrennt benannt:
  - **Anmelde-Passwort** (Firebase-Benutzer) – in der Firebase-Konsole zurücksetzbar.
  - **Sync-Passwort** (Verschlüsselung) – kennt nur der Nutzer; **nicht** wiederherstellbar.
- **Abmelden** (`signOutCloud`): Firebase-Abmeldung + entsperrten Schlüssel (`cloudKey`) löschen; Konfiguration
  und alle Daten bleiben. **Projekt entfernen** (`removeProject`): zusätzlich Verbindung trennen und `cloudConfig`
  löschen. In beiden Fällen bleiben Journal (`y`-Marken) und `cloudSync` erhalten.

## 5. Verschlüsselung (Pflicht) – `core/crypto.js`

- Zufälliger **Datenschlüssel** (AES-GCM 256) verschlüsselt jeden Datensatz.
- Aus dem Sync-Passwort (NFC-normalisiert) wird mit **PBKDF2-SHA-256, 600.000 Iterationen** und 16 Byte Salz ein
  Schlüssel abgeleitet, der den Datenschlüssel verpackt (AES-GCM, 12 Byte IV). Nur dieser **Schlüsselbund**
  `{ v: 1, alg: 'PBKDF2-SHA256/AES-GCM-256', iterations, salt, iv, wrapped }` liegt in der Cloud
  (`users/{uid}/meta/keyring`, plus `updatedAt`). Angenommen werden 100.000–10.000.000 Iterationen.
- Je Datensatz: `enc = Base64(IV 12 Byte + AES-GCM-Chiffrat von JSON.stringify(record))`, Zusatzdaten (AAD)
  `kind:id` → in ein anderes Dokument kopiert nicht entschlüsselbar.
- Je Gerät einmal das Sync-Passwort eingeben; danach liegt der Datenschlüssel als **nicht exportierbarer**
  `CryptoKey` in IndexedDB (Meta `cloudKey`).
- Erstes Gerät: `createKeyringIfMissing` legt den Schlüsselbund in einer **Firestore-Transaktion** an. Hat ein
  anderes Gerät inzwischen einen angelegt, wird das eingegebene Passwort gegen diesen geprüft (gleiches Passwort →
  übernehmen, sonst Meldung „bitte dieses eingeben“).
- Mindestlänge Sync-Passwort: 10 Zeichen (`validatePassphrase`, nach `trim`).
- `changePassphrase` (gleicher Datenschlüssel, neu verpackt): Oberfläche „Sync-Passwort ändern“, Abschnitt 8.6.
- Unverschlüsselt bleiben nur technische Felder: Art, zufällige ID, Zeiten, Schema-Version, Geräte-ID.

## 6. Datenmodell

### Firestore

```
users/{uid}/meta/keyring          Schlüsselbund (Abschnitt 5)
users/{uid}/records/{kind:id}     {
  kind, id,                        // Art und ID des Datensatzes (Tabelle unten)
  updatedAt,                       // Timestamp: Änderungszeit aus dem Journal – entscheidet Konflikte
  deletedAt,                       // Timestamp oder null (Grabstein)
  serverTime,                      // serverTimestamp(): Lesezeiger „was ist seit dem letzten Abgleich neu?“ (8.2)
  schemaVersion,                   // Datenformat der schreibenden App (SESSION_SCHEMA_VERSION, derzeit 24)
  deviceId,                        // Geräte-ID aus dem Journal
  enc                              // Base64: IV + Chiffrat ('' bei Grabstein)
}
```

Ein Dokument **je Datensatz** (nicht die ganze Datenbank in einem Dokument: 1-MiB-Grenze, Konflikte).
Gelöschte Datensätze bleiben als Grabstein (`deletedAt`, `enc: ''`) dauerhaft stehen.

### Abgeglichene Datensatz-Arten

| `kind` | lokale Quelle (IndexedDB) | Anzeige |
|---|---|---|
| `session` | Store `sessions` (ab Schema 10 Scheibe nur mit Maßen, Punkte in `innerScoring`/`ringMax`; Laser-Academy-Durchgänge mit `laser`/`laserShots`, MantisX-Durchgänge mit `mantisShots`; ab Schema 12 `feeling` (Gefühl 1–5, fehlt ohne Angabe); ab Schema 13 bis 30 Schuss je Runde, ältere Versionen schneiden ab dem 21. ab; ab Schema 14 bei IPSC `stages` (je Stage Name, Schuss, Zeit, Ziele, Treffer, Strafen, Hit Factor) statt eines Ablaufs und `matchPercent`; ab Schema 15 bei IPSC `duration` (Dauer in Minuten, fehlt ohne Angabe); ab Schema 19 je Stage `hand` (Schießhand `both`/`strong`/`weak`/`mixed`, fehlt ohne Angabe); ab Schema 16 bei Langwaffen `position` (Körperhaltung), ab Schema 18 dazu `supportFront`, `supportRear` (Auflage) und `movingTarget` (nur `true`), Werte in `core/position.js`, fehlen ohne Angabe; ab Schema 17 `appointment` (Verknüpfung mit dem Termin: Kennung aus dem Kalender, Schlüssel, Stelle; fehlt ohne Termin); im Trefferbild je Lage `ok: true` für einen bestätigten Grenzfall (ohne neues Schema: ältere Versionen verlieren nur das Kennzeichen, der Treffer ist dort wieder gelb); ab Schema 24 Wertungsart `scoringMode: 'group'` (Streuung) mit Rasterscheibe in `target`, `T`/`0` in `rounds`, Lage in `shotPlots` und `avgSpread`/`bestSpread` in `summary`, ältere App-Versionen übernehmen solche Einträge nicht; ältere App-Versionen verwerfen diese Felder, wenn sie den Eintrag neu speichern) | Einträge |
| `weapon` | Meta `customWeapons` (mit Funktion „Ballistik“ zusätzlich `barrels`: Laufdaten je Kaliber; mit Wartung `maintenance`, `shotsBefore`, `cleanAfterShots`, `cleanAfterMonths`, ab Schema 8) | Waffen |
| `ammo` | Meta `customAmmo` (mit Funktion „Ballistik“ zusätzlich `ballistics`: BC, Modell, Geschoss, Testlauf, Temperatur-Einfluss, ab Schema 21 `geeM` = GEE laut Hersteller; ältere App-Versionen lassen es weg) | Munition |
| `optic` | Meta `customOptics` (Optiken der Funktion „Ballistik“; ältere App-Versionen melden die Art als unbekannt) | Optiken |
| `reticle` | Meta `customReticles` (eigene Absehen der Funktion „Ballistik“, seit Datenformat 20; ältere App-Versionen melden die Art als unbekannt und übernehmen Optiken mit Verweis darauf erst nach dem Aktualisieren) | Absehen |
| `combo` | Meta `customCombos` (Kombinationen der Funktion „Ballistik“: Waffe + Kaliber + Optik + Munition über deren IDs, Visierhöhe, Fleck, Fleck-Wetter, gemessene V0, Messpunkte `dope` und Abgleich `truing` ab Schema 7; ab Schema 21 `zeroGee` (auf GEE eingeschossen) und `geeCheckM` (Einschieß-Entfernung), nur wenn gesetzt – ältere App-Versionen lassen beides weg, der Fleck bleibt; ältere App-Versionen melden die Art als unbekannt) | Kombinationen |
| `range` | Meta `customRanges` | Schießstände |
| `target` | Meta `targets` (ab Schema 10 nur Maße; ältere Datensätze werden nach dem Einspielen umgewandelt, `core/scoringSplit.js`; ab Schema 23 auch Rasterscheiben `kind: 'grid'`, die ältere App-Versionen nicht übernehmen) | Scheiben |
| `profile` | Meta `scoringProfiles` (ab Schema 10 mit `innerScoring`, ohne Scheibe `ringMax`; ab Schema 24 auch `mode: 'group'` mit Rasterscheibe, ältere App-Versionen übernehmen ihn nicht) | Wertungsmodi |
| `card` | Meta `targetCards` (Scheibenkarten: Kürzel, seit Schema 9 fünfteilig, Stand, Waffe, Kaliber, Distanz (ab Schema 11 bei IPSC leer, Kürzel dann vierteilig), Wertungsmodus (`profileId`; bis Schema 9 Scheibe), optional Munition, optional `printedAs` = zuletzt gedrucktes Kürzel, ältere App-Versionen lassen es weg: die Karte gilt dann wieder als neu; optional Anschlag `position`, `supportFront`, `supportRear`, `movingTarget` mit Zusätzen im Kürzel (`/KH=LI/AV=BP`, ab Schema 22; ältere App-Versionen verwerfen den Anschlag und entfernen `/` und `=` aus dem Kürzel); Verweise über IDs; ältere App-Versionen melden die Art als unbekannt) | Scheibenkarten |
| `club` | Meta `clubs` | Vereine |
| `authority` | Meta `authorityLog` | Behördenkontakte |
| `shooter` | Meta `shooterProfile`, feste ID `me` (nur wenn ein Feld außer Land ausgefüllt ist) | Schützendaten |
| `mantis` | Meta `mantisDeletedIds` als `{ ids }`, feste ID `deleted` (nur wenn nicht leer); beim Einspielen **Vereinigung** mit dem lokalen Stand (sortiert: MantisX-IDs, dann Laser-Academy-IDs `la:…`; max. 5000; ältere App-Versionen kennen `la:` nicht und lassen solche IDs weg – neuere ergänzen sie beim nächsten Abgleich per Vereinigung wieder), ist sie größer als der Cloud-Stand → eigene Änderung, wird hochgeladen | Gelöschte MantisX-/Laser-Academy-Sessions |
| `setting` | je Einstellung ein Datensatz, ID = Meta-Schlüssel, Inhalt `{ value }`: `mantisEnabled` (bool), `laserEnabled` (bool; ältere App-Versionen melden ihn als unbekannt), `ballisticsEnabled` (bool, Funktion „Ballistik“; ältere App-Versionen melden ihn als unbekannt), `recordOptions` (Objekt), `homeOptions` (Objekt `{ appointments, entries, trends }`: Zeilen je Block der Startseite, 0/1/3/5; fehlt `appointments`, gilt 3 – App-Versionen vor #297 lassen es beim Ändern weg; ältere App-Versionen melden ihn als unbekannt), `analysisOptions` (Objekt `{ innerZone }`: `plot` | `plus` | `x`, Wertung der Innenzone in der Analyse; ältere App-Versionen melden ihn als unbekannt), `shortCodes` (Objekt `{ weapon, caliber, range, profile, ammo }`, bis Schema 9 `target` statt `profile`; `profile` auch für IPSC und Fallscheiben, je Datensatz-ID bzw. normalisiertem Kaliber ein Kürzel, ab Schema 9; ein Datensatz für alle Kürzel: auf zwei Geräten gleichzeitig geändert → Entscheidung im Dialog für alle zusammen), `appointmentsEnabled` (bool, Funktion „Termine“) und `calendarSource` (Objekt `{ url }`: Kalender-Link, nur https; wie alles Ende-zu-Ende-verschlüsselt; ältere App-Versionen melden beide als unbekannt). Alle geteilten Einstellungen stehen in einer Tabelle (`core/settings.js`: `SHARED_SETTINGS`; daraus `journal.js` `SYNC_SETTINGS` und die Backup-Standards). Entfernt: `afterSaveOffer` (ältere App-Versionen gleichen ihn noch ab; `RETIRED_SYNC_SETTING_KEYS`: wird still übergangen – nicht übernommen, nicht gemeldet, nie gelöscht; das Journal spiegelt nur den Cloud-Stand, damit „Cloud-Stand prüfen“ keine Abweichung zeigt). Neuerer Stand gewinnt; unbekannte Schlüssel/ungültige Werte → „nicht übernommen (in dieser App-Version unbekannt – bitte App aktualisieren)“; Löschung → Standardwert. Nur gesetzte Einstellungen werden übertragen. Offener Trainingsnachweis-Dialog: im Dialog unveränderte Optionen übernehmen den eingehenden Stand, eigene bleiben (`mergeRecordOptions`, Zeitraum als Ganzes) | Einstellungen |

**Nicht abgeglichen** (gerätebezogen bzw. entfernt): Entwurf (`localStorage`), `afterSaveOffer` (entfernte Einstellung, Meta wird beim Start gelöscht), `welcomeDone` (entfernter Merker „Leer starten“, wird beim Start gelöscht), `scoringReport` (Übersicht der Umstellung „Scheibe und Wertung trennen“, bis sie auf diesem Gerät bestätigt ist), `lastBackupAt`, `backupReminderEnabled` (Schalter „Backup-Erinnerung anzeigen“), `importNamesFilled` (Merker: Import-Namen einmal nachgetragen; die Einträge selbst werden abgeglichen), `importUndo` (Schnappschuss vor dem letzten Import für „Rückgängig“; das Rückgängigmachen selbst wirkt wie eine normale Änderung und wird abgeglichen), `demoData` (Merker „Demo-Daten geladen“: sperrt das Verbinden mit der Cloud; Entfernen leert die ganze lokale Datenbank samt Änderungsprotokoll), `ballisticsCalc` (letzte Eingaben des Ballistik-Rechners: Kombination, Entfernung, Wind, Wetter inkl. Luftfeuchte und Zeitpunkt des online geholten Wetters, Schussrichtung und Breitengrad auf ganze Grad (Erddrehung), Hinweis „Wetter abrufen“ bestätigt, je Kombination Ausgabe, Vergrößerung, Grenze „Absehen bis“ für „Kombiniert“ und Tafel-Raster, Darstellung des Absehens (Zahlen echte mrad/Aufdruck, Nacht), zuletzt gewählte Scheibe im Fleck-Assistenten; nie der Standort, nur der Breitengrad auf ganze Grad), `appointmentsCache` (geholte Termine mit Zeitpunkt, Link und Merker „direktes Laden geht nicht“: Kopie des Outlook-Kalenders, jedes Gerät holt sie selbst), `githubStore` (GitHub-Ablage: Repo, Schlüssel, Schalter, Backup-Schlüssel; Zugangsdaten bleiben am Gerät), `autoSync` (automatischer Abgleich),
Papierkorb-Inhalt (Löschungen von anderswo landen aber im Papierkorb), alle Cloud-Meta-Schlüssel (Konfiguration,
Schlüssel, Lesezeiger).

### Lokale Speicherorte des Abgleichs (IndexedDB, seit Datenbank-Version 2)

| Ort | Inhalt |
|---|---|
| Store `journal` + Meta `syncJournalHead` | Änderungsprotokoll: eine Zeile je Datensatz `{ k: "kind:id", u, h, r, d?, y? }`, Kopf `{ version, deviceId, seq }` (Abschnitt 7) |
| Store `trash` | Papierkorb: `{ id, deletedAt, session }` (30 Tage) |
| Meta `cloudConfig` | geprüfte Konfiguration `{ apiKey, authDomain, projectId, appId, storageBucket?, messagingSenderId? }` |
| Meta `cloudKey` | `{ projectId, uid, email, key (CryptoKey, nicht exportierbar), rulesOkAt }` |
| Meta `cloudSync` | letzter Abgleich `{ projectId, uid, at, uploaded, downloaded, waiting, cursor, fullAt, checkFrom, checkDue, open }`; `cursor` = späteste gelesene `serverTime`, `fullAt` = letzter Abgleich mit vollständigem Lesen, `checkFrom`/`checkDue` = ausstehende Kontrolle (ab wann lesen, wann fällig), `open` = nicht übernommene Datensätze (`kind:id`) |
| Meta `cloudAutoSync` | `false` = automatischer Abgleich auf diesem Gerät aus (Standard: an) |

Bis Datenbank-Version 1 lagen Journal und Papierkorb als je ein Meta-Wert (`syncJournal`, `trash`); das Upgrade auf
Version 2 überträgt sie in derselben Transaktion in die Stores und löscht die alten Werte. Die Firebase-Anmeldung
selbst speichert das SDK in seiner eigenen IndexedDB (`firebaseLocalStorageDb`).

## 7. Änderungsprotokoll (Journal) – `core/journal.js`

```
journal = { version: 1, deviceId, seq, entries: { "kind:id": { u, h, r, d?, y?, c? } } }   (im Speicher; gespeichert als Kopf + Zeilen)
  u = Änderungszeit (ISO) · h = Fingerabdruck (cyrb53 über stabil sortiertes JSON) · r = Änderungsnummer
  d = Löschzeit (Grabstein) · y = zuletzt mit der Cloud abgeglichene Änderungsnummer
  c = Basis: updatedAt des Cloud-Dokuments beim letzten Abgleich (seit 2026-12-19; „hat sich die Cloud seither geändert?“)
```

Ältere Journale ohne `c`: `sanitizeJournal` setzt für abgeglichene Einträge (`y = r`) `c = u`; bei ausstehenden
(`y ≠ r`) fehlt die Basis → der Vergleich nimmt „Cloud neuer als `u`“ als Cloud-Änderung (wie früher).

- `core/db.js` ruft nach **jeder** Schreiboperation auf Einträge oder abgeglichene Stammdaten `dbUpdateJournal`
  auf – mit Ausschnitt (`scope`: betroffene Schlüssel bzw. Arten), damit beim Speichern nicht alles gehasht wird;
  beim Start ohne Ausschnitt (erfasst auch Änderungen älterer Versionen). Aufrufe laufen nacheinander
  (`journalQueue`); geschrieben werden nur geänderte Zeilen (`changedJournalRows`). Details: Performance-Konzept.md.
- `reconcileJournal`: Inhalt neu/geändert → neue Nummer `r`; `u` = eigenes `updatedAt` des Datensatzes, wenn neuer
  als der bisherige Stand und nicht in der Zukunft, sonst „jetzt“. Fehlender Datensatz → Grabstein (`d = u = jetzt`).
  `y` und `c` bleiben bei neuen Änderungen erhalten (der Datensatz war schon in der Cloud – wichtig für Löschungen
  und um „beide geändert“ zu erkennen).
- Nach jeder Änderung meldet `notifyJournalChange` das neue Journal an Beobachter (`onJournalChange`) → Auto-Abgleich.

| Zustand eines Eintrags | Bedeutung |
|---|---|
| `y === r` | abgeglichen |
| `y` fehlt, kein `d` | neu, noch nie hochgeladen → ausstehend |
| `y` vorhanden, `y ≠ r` | seit dem letzten Abgleich geändert/gelöscht → ausstehend |
| `d` gesetzt, `y` fehlt | lokal angelegt und gelöscht, nie in der Cloud → nichts hochzuladen (nur markieren) |

- `markSynced(journal, [{kind, id, rev, cloudAt?}])` setzt `y = rev` und `c = cloudAt` (Standard `u`) nur, wenn `r`
  noch gleich ist (während des Hochladens erneut Geändertes bleibt ausstehend; `c` rückt trotzdem auf `cloudAt` nach,
  sonst sähe der eigene Upload beim nächsten Mal wie eine fremde Änderung aus).
- `applyRemoteEntry` trägt Cloud-Stände mit `y = r`, `c = u` ein → gelten sofort als abgeglichen (**kein Echo**).
- `keepLocalEntries(journal, [{kind, id, expectRev, cloudAt}])` – „Stand dieses Geräts gilt“ (Dialog ohne Häkchen):
  neue Nummer, `u` = max(jetzt, `cloudAt` + 1 ms) (die Regeln verlangen ein neueres `updatedAt`), `c = cloudAt`;
  Grabsteine bleiben Grabsteine (`d = u`). Nur wenn `r = expectRev` (seit dem Dialog unverändert).
- „Ausstehend“ in der Anzeige: `summarizeLocalJournal` (zählt `y ≠ r`, außer nie abgeglichene Löschungen).

## 8. Ablauf des Abgleichs – `ui/cloudSync.js` + `core/cloudSync.js`

### 8.1 Einrichtungsschritte (`getCloudStep`)

`unavailable` (file://) → `config` (keine Konfiguration) → `login` (nicht angemeldet) → `rules` (Regelprüfung ≠ ok)
→ `create` (kein Schlüsselbund) bzw. `unlock` (Schlüsselbund vorhanden) → `ready` (Datenschlüssel für dieses
Projekt + Benutzer vorhanden). Abgleichen geht nur in `ready`.

Beim Start (`initCloud`) wird im Hintergrund verbunden (blockiert den App-Start nicht). Passt ein gespeicherter
`cloudKey` nicht zu Benutzer/Projekt der Anmeldung, wird er verworfen (Schutz bei Kontowechsel).

**Rückfrage bei Kontowechsel** (`isAccountSwitch`, Nutzerentscheid 2026-12-18): Lief der letzte Abgleich dieses Geräts
(Meta `cloudSync`: `uid`/`projectId`) mit einem anderen Konto oder Projekt, gleicht die App nicht von selbst ab, sondern
fragt „Anderes Konto angemeldet – Daten dieses Geräts mit dem Konto … abgleichen?“ (automatisch höchstens einmal je
Sitzung und Konto; „Jetzt abgleichen“ fragt immer). „Nicht abgleichen“ (oder Schließen): nichts wird hochgeladen, auch
nicht nach dem Speichern; Anzeige „Abgleich angehalten – anderes Konto …“. „Ja, abgleichen“ gleicht ab, danach gilt das
neue Konto als zuletzt abgeglichen; was aus der Cloud kommt, zeigt danach der Abgleich-Dialog (8.8). Die erste Einrichtung (noch nie abgeglichen) ist kein Wechsel.

### 8.2 Abgleich hoch + herunter (`executeSync`)

1. **Lesen:** `dbReadSyncState()` (wartet laufende Journal-Abgleiche ab – das Journal ist nach jeder Änderung
   aktuell –, dann Einträge, Stammdaten, Journal, Papierkorb in einem Lesevorgang). Aus der Cloud – Entscheidung `planCloudRead(last, { full })`:
   - **alles** (`listRecords`): bei „Jetzt abgleichen“ und „Cloud-Stand prüfen“ (`full`), beim ersten Abgleich mit
     diesem Projekt/Benutzer, ohne Lesezeiger und wenn das letzte vollständige Lesen (`fullAt`) ≥ 7 Tage her ist;
     außerdem nach dem Einrichten/Entsperren und bei mehr als 20 offenen Datensätzen (`open`) höchstens 1× am Tag;
   - sonst **nur Änderungen** (`listRecordsSince`): Dokumente mit `serverTime >` `cursor`. Firestore legt den
     Einzelfeld-Index selbst an. **Kontrolle:** einmal, frühestens 10 min nach der letzten neu gelesenen Änderung
     (`checkDue`), wird ab `checkFrom` (10 min vor dieser Änderung) noch einmal gelesen, für verspätet sichtbare
     Schreibvorgänge; Doppelte sind harmlos. Auch ein großes Hochladen wird so höchstens zweimal gelesen;
   - dazu **einzeln** (`readRecords`) bis zu 20 offene und beim Hochladen abgelehnte Datensätze.
2. **Vergleichen:** `compareSyncState(journal, remote, { partial, waiting })` – je `kind:id`: **hier geändert**
   (`y ≠ r`) und **Cloud geändert** (`updatedAt ≠ c`; ohne `c`: nie abgeglichen → ja, sonst Cloud neuer als `u`).
   Mit `partial` (nur Änderungen gelesen) werden nur die gelesenen Dokumente und die **ausstehenden** lokalen
   Einträge verglichen; ein ausstehender Datensatz, der nicht in der Liste ist, wird hochgeladen (eine Löschung nur,
   wenn er schon einmal abgeglichen war) – außer er **wartet** auf eine Entscheidung (`waiting`); die Zähler je Art
   umfassen dann nur diese Datensätze.

   | Lokal (Journal) | Cloud | Ergebnis |
   |---|---|---|
   | vorhanden | fehlt | hochladen |
   | Grabstein | fehlt | nur als abgeglichen markieren |
   | fehlt | vorhanden oder Grabstein | herunterladen (`expectRev: 0`) |
   | Grabstein | Grabstein · gleiche Zeit und gleicher Lösch-Zustand | nur markieren (`c` = Cloud-Zeit) |
   | hier geändert | nicht geändert | hochladen (auch Löschung) |
   | nicht geändert | nicht geändert | gleicher Stand |
   | nicht geändert | geändert | herunterladen (`expectRev` = `r`); MantisX-Liste immer herunterladen (vereinigen) |
   | nicht geändert | gelöscht | **wartet** (`cloudDeleted`) – nie automatisch löschen |
   | hier geändert | geändert/gelöscht | **wartet** (`conflicts`, „beide geändert“); gleicher Inhalt (Fingerabdruck) → nur markieren (`settleEqualConflicts`) |
   | Cloud-`schemaVersion` > eigene | – | übersprungen, Zähler `newerApp` („App aktualisieren“) |

3. **Herunterladen** (`downloadAll`): Cloud-Stände entschlüsseln (AAD `kind:id`). Ist kein einziger lesbar →
   Fehler `decrypt-failed` (falscher Schlüssel). Einzelne unlesbare zählen als „fehlgeschlagen“.
4. **Entscheiden:** manuell („Jetzt abgleichen“) zuerst der Abgleich-Dialog (8.8); automatisch nur Eindeutiges,
   Strittiges wartet.
   **Einspielen** (`dbApplyRemoteChanges` → `planRemoteApply`): in **einer** IndexedDB-Transaktion, Plan wird
   erst darin mit dem dann aktuellen Stand berechnet. Regeln: Abschnitt 9. Danach Store/Ansichten neu laden.
5. **Hochladen** (`uploadAll`): je Datensatz verschlüsseln und mit `putRecord` schreiben, 8 parallel. **Prüfung vor
   dem Schreiben** (Nutzer D4 A): mit Basis (`base` = `c`; nie abgeglichen: `null` = „darf es noch nicht geben“) in
   einer Transaktion – 1 Lesevorgang je Datensatz; steht in der Cloud etwas anderes → Fehler `sync-conflict`, nichts
   geschrieben, Zähler `conflicted` („inzwischen in der Cloud geändert – folgt beim nächsten Abgleich“). Ältere
   Journale ohne Basis (`base` undefiniert) schreiben ohne Prüfung.
   `enc` ≥ 700.000 Zeichen → nicht hochgeladen, eigener Zähler `tooLarge` („zu groß für die Cloud – nur lokal“, Warnung; bleibt ausstehend, löst keinen
   Voll-Abgleich nach dem Speichern aus; Sicherung per JSON-Backup). Fehler `unavailable`, `deadline-exceeded`,
   `resource-exhausted`, `unauthenticated` brechen die Runde ab; andere (z. B. `permission-denied`, weil die Cloud
   inzwischen neuer ist) zählen als fehlgeschlagen. Erfolgreiche + „nur markieren“ → `dbMarkSynced` (auch bei Abbruch).
6. **Abschluss:** Meta `cloudSync` schreiben, inkl. neuem Lesezeiger (`nextReadCursor`: späteste gelesene
   `serverTime`; `fullAt` nur nach vollständigem Lesen neu). Nicht entschlüsselbare, nicht übernommene
   (Namensgleichheit), beim Hochladen abgelehnte Stände und solche einer neueren App-Version kommen nach `open` →
   der nächste Abgleich liest nur sie erneut; sind es mehr als 20, weist der Ergebnistext auf „Jetzt abgleichen“ hin.
   Ist gar nichts entschlüsselbar, wird der Lesestand trotzdem gemerkt (`rememberUnread`). Ergebnistext (`describeSyncResult`, z. B. „3 hochgeladen ·
   1 heruntergeladen · 1 in den Papierkorb“), Hinweis. Manuell: Der Vergleich für „Cloud-Stand prüfen“ wird aus dem Gelesenen und dem Hochgeladenen berechnet (`withUploaded`), nicht noch einmal gelesen.

### 8.3 Nur hochladen nach dem Speichern (`pushPending`)

`planPendingUpload(journal, waiting)`: alle Einträge mit `y ≠ r`, älteste zuerst, ohne wartende; nie abgeglichene
Löschungen nur markieren. Liest keine Liste aus der Cloud (nur die Prüfung je Datensatz, 8.2 Schritt 5). Lehnen
die Regeln einen Datensatz ab → sofort ein Abgleich (automatisch, mit Lesezeiger); dieser
Abgleich liest die abgelehnten Datensätze einzeln mit → „beide geändert“ wartet auf die Entscheidung.

### 8.4 Automatischer Abgleich (`requestAutoSync` → `decideAutoSync`)

Voraussetzungen: Häkchen „Automatisch abgleichen“ an (Meta `cloudAutoSync`), Schritt `ready`, `navigator.onLine`.

| Anlass | Auslöser | Modus |
|---|---|---|
| `start` | App-Start, nachdem die Verbindung steht | Abgleich (hoch + herunter) |
| `setup` | nach „Festlegen“/„Entsperren“ des Sync-Passworts | Abgleich |
| `enable` | Häkchen wieder eingeschaltet | Abgleich |
| `online` | Browser-Ereignis `online`, höchstens alle 2 min: sonst Ausstehendes gleich hochladen, Abgleich nach Ablauf nachholen (`later`) | Abgleich |
| `visible` | App wieder sichtbar (`visibilitychange`), höchstens alle 2 min | Abgleich |
| `change` | Journal geändert, Änderungen ausstehend | nur hochladen, 2 s gebündelt; erst nach dem ersten Abgleich mit diesem Projekt/Benutzer |

- „Abgleich“ heißt intern `full` (hoch + herunter); gelesen wird dabei per Lesezeiger nur Geändertes (8.2).
- Läuft gerade ein Abgleich, wird der neue vorgemerkt (Abgleich schlägt „nur hochladen“) und danach ausgeführt.
- Automatisch läuft „leise“: Hinweis nur, wenn Cloud-Stände übernommen wurden; kein zweites Lesen der Cloud.
  Übernommen wird nur Eindeutiges (Nutzer 1A); „beide geändert“ und Cloud-Löschungen **warten** (8.8). Wurde beim
  Hochladen ein `sync-conflict` gemeldet, werden einmal genau diese Datensätze gelesen.
- Scheitert ein Abgleich an der Verbindung, gilt die Sperre von 2 min nicht für den nächsten Versuch.
- Neu laden (am Handy: nach unten ziehen) ist ein App-Start und gleicht ab; ohne Neues kostet das 1 Lesevorgang.
- Während der Abgleich-Dialog offen ist, wird kein automatischer Abgleich ausgeführt (vorgemerkt, danach).
- Kein Timer, kein Hintergrund-Sync des Browsers: Abgleich nur, solange die App offen ist.

### 8.5 Erstes Verbinden eines Geräts

„Erstes Mal“ = kein `cloudSync` für dieses Projekt + diesen Benutzer (dann wird immer alles gelesen).

- Nur eine Seite hat Daten → ohne Rückfrage hoch- bzw. herunterladen. Eine **neue App** (auch nach dem Löschen der
  Browserdaten) hat keine Daten: Sie legt keine Standard-Wertungsmodi/-Scheiben mehr an (`resolveStartupMasterData`),
  holt also alles ohne Rückfrage und überschreibt keine geänderten Standards in der Cloud (Emulator-Test „Neues, leeres Gerät“).
  Gleiche Datensätze auf beiden Seiten (gleicher Fingerabdruck) gelten als abgeglichen, nichts wird übertragen.
- Beide Seiten haben Eigenes zu übertragen bzw. etwas wartet → der **automatische** Abgleich führt nichts aus und
  zeigt nur den Hinweis „Jetzt abgleichen“; dort zeigt der **Abgleich-Dialog** (8.8) alles (Nutzer D3 A: ersetzt die
  frühere Rückfrage „Hier und in der Cloud liegen bereits Daten“).

### 8.6 Pflege: Sync-Passwort ändern, Cloud neu aufbauen (`ui/cloud.js`, `ui/cloudSync.js`)

- **Sync-Passwort ändern** (`changeSyncPassword`): Schlüsselbund lesen → `changePassphrase` (prüft das alte Passwort,
  verpackt denselben Datenschlüssel mit neuem Salz) → `replaceKeyring` (Transaktion: nur wenn `wrapped` seit dem Lesen
  unverändert, sonst Hinweis „inzwischen auf einem anderen Gerät geändert“). Datensätze bleiben unberührt; Geräte mit
  entsperrtem Schlüssel arbeiten weiter, nur ein neues Entsperren braucht das neue Passwort.
- **Cloud neu aufbauen** (`startCloudReupload`, Rückfrage): `deleteAllRecords` (alle Dokumente unter
  `records`, in Stapeln zu 400; der Schlüsselbund bleibt) → `dbClearSyncedMarks` (entfernt `y` in allen Journal-Zeilen:
  alles gilt als nicht abgeglichen; Löschungen nie abgeglichener Datensätze entfallen) → Lesezeiger/`cloudSync`-Meta
  verwerfen → voller Abgleich (`executeSync`) lädt alles hoch. Andere Geräte: gleiche Stände gelten als gleich; nur
  dort vorhandene, hier fehlende Datensätze laden sie beim nächsten Abgleich wieder hoch („lokal vorhanden, Cloud fehlt“).
  Keine Datenstruktur geändert; gerätebezogen ist nur der Journal-/Lesezeiger-Stand (nicht im Backup/Abgleich).

### 8.7 Gerätelink/QR (`ui/deviceLink.js`)

- Sender (Menüpunkt „Weiteres Gerät verbinden“ `#btnCloudDeviceLink`, nur mit gespeicherter Konfiguration und über http/https): `buildDeviceLink(origin+Pfad, config)` →
  `…#stb1.<Base64URL der Pflichtfelder>`; QR als SVG. Enthält **nur** die Projektkonfiguration (laut Google nicht
  geheim): kein Passwort, kein Schlüssel, keine Daten.
- Empfänger: `takeDeviceLinkFromAddress` nimmt `#stb1.…` beim Start/bei `hashchange` aus der Adresse (nicht erneut beim
  Neuladen; `navHistory` ignoriert ihn wie den Treffer-Link). `acceptDeviceLink`: ungültig → Hinweis; gleiches Projekt →
  Hinweis „schon verbunden“; sonst **immer** Rückfrage mit Projekt-ID (ein Link bestimmt, mit welchem Projekt sich die App
  verbindet) → Konfiguration speichern und verbinden; danach wie gewohnt Anmelden + Sync-Passwort. Über `file://`
  nicht möglich (Hinweis). Verworfen: automatisches Übernehmen ohne Rückfrage; Scannen mit der In-App-Kamera
  (die Kamera-App des Geräts genügt).
- Keine Datenstruktur geändert (Konfiguration ist gerätebezogen, nicht im Backup/Abgleich).

### 8.8 Abgleich-Dialog (Nutzer 2026-12-19: 1A–6A, D1–D4 je A) – `core/cloudPlan.js`, `ui/sharedImport.js`

„Jetzt abgleichen“ liest alles, entschlüsselt, `settleEqualConflicts` und zeigt dann den gemeinsamen Abgleich-Dialog
(`#sharedImportModal`, Titel „Cloud abgleichen“), je Datensatz-Art ein Reiter (`planCloudDialog`):

| Zeile | Häkchen vorbelegt | Häkchen = | ohne Häkchen = |
|---|---|---|---|
| Neu (nur in der Cloud) | – (Info, immer übernommen) | – | – |
| Cloud neuer (nur dort geändert) | ja | Cloud-Stand übernehmen | Stand dieses Geräts gilt überall (D1 A) |
| Beide geändert · Cloud neuer / Gerät neuer | nur bei „Cloud neuer“ (3A) | Cloud-Stand | Gerätestand, wird hochgeladen |
| In der Cloud gelöscht (auch „· hier geändert“) | nie (4A) | hier löschen (Einträge → Papierkorb) | kommt in der Cloud wieder |
| Hier gelöscht · Cloud geändert | ja | Cloud-Stand wiederherstellen | bleibt gelöscht, auch in der Cloud |
| Name vergeben / Unbekannt | nicht wählbar | – | – |
| Reiter „Hochladen“ | – (Info) | – | – |

- MantisX-Löschliste: Zeile „Ergänzt“, immer vereinigt (6A). Grabsteine hier unbekannter Datensätze und entfernte
  Einstellungen laufen still mit (nur Journal).
- Nur Hochladen (kein Reiter außer „Hochladen“) → kein Dialog (E3 A). „Abbrechen“ ändert nichts; Wartendes bleibt.
- Umsetzung (`resolveCloudSelection`): angehakte bzw. nicht wählbare Posten → `planRemoteApply` mit `expectRev`
  (nur wenn seit dem Dialog unverändert); ohne Häkchen → `dbKeepLocal` (`keepLocalEntries`), danach Hochladen mit Basis.
- **Warten** (D2 A): rote Wolke im App-Kopf, Zeile in der Cloud-Karte („⚠ N Datensätze warten auf deine Entscheidung –
  „Jetzt abgleichen““), einmal je Sitzung ein Hinweis mit „Ansehen“; kein Fenster öffnet sich von selbst. Gemerkt
  in `sync.last.waiting` (nur Sitzung; der nächste Abgleich erkennt es aus Journal + Cloud neu).

## 9. Regeln beim Einspielen (`planRemoteApply`)

- Mit `expectRev` (aus Vergleich bzw. Dialog): nur, wenn der Journal-Eintrag noch diese Nummer hat (0 = fehlt) –
  auch wenn der Cloud-Stand älter ist (im Dialog gewählt). Ohne `expectRev`: nur, wenn der Cloud-Stand **neuer** ist
  als der Journal-Eintrag (inzwischen lokal geändert → bleibt lokal).
- **Eintrag in der Cloud gelöscht** (im Dialog angehakt) → hier in den **Papierkorb** (30 Tage), nicht endgültig.
  Wiederherstellen setzt `updatedAt = jetzt` → wird beim nächsten Abgleich hochgeladen.
- **Stammdaten gelöscht** → aus der Liste entfernt (kein Papierkorb für Stammdaten).
- **Stammdaten mit gleichem Namen, aber anderer ID** (offline auf zwei Geräten angelegt) → **nicht** übernommen,
  Meldung „gleicher Name, andere ID – bitte einen umbenennen“. Grund: die Bereinigung (`sanitize…List`) würde sonst
  einen davon stillschweigend verwerfen und als Löschung weitergeben.
- Schützendaten → ersetzt bzw. geleert. Unbekannte Art bzw. unbekannte/ungültige Einstellung (neuere App) →
  übersprungen (reason `kind`), Meldung „in dieser App-Version unbekannt – bitte App aktualisieren“ (`countSkipped`
  trennt die Gründe für `describeSyncResult`).
- Journal-Eintrag per `applyRemoteEntry` (abgeglichen, kein Echo).

## 10. Sicherheitsregeln – `core/cloudRules.js`

Die App zeigt die Regeln nach der Anmeldung **mit der eigenen Benutzer-ID** an („Regeln kopieren“). Die feste
Benutzer-ID sperrt das Projekt für alle anderen – auch falls jemand die (nicht geheime) Konfiguration kennt und
sich selbst ein Konto anlegen könnte. Kennung im Regeltext: `schiesstagebuch-regeln v1`.

- `users/{uid}/meta/keyring`: nur Besitzer; Felder genau `v, alg, iterations, salt, iv, wrapped, updatedAt` mit Typen.
- `users/{uid}/records/{kind:id}`: nur Besitzer; Felder genau `kind, id, updatedAt, deletedAt, serverTime,
  schemaVersion, deviceId, enc`; Dokument-ID = `kind + ':' + id`; `serverTime == request.time`;
  `updatedAt` ≤ jetzt + 5 min (falsch gestellte Geräte-Uhr); `enc` < 700.000 Zeichen.
- **Ändern** nur mit **neuerem** `updatedAt` und **nicht kleinerer** `schemaVersion` → Schutz vor veralteten Ständen
  und älteren App-Versionen (die Basis-Prüfung „beide geändert“ macht die App selbst per Transaktion, 8.2 Schritt 5;
  keine Regeländerung nötig). Löschen von Dokumenten erlaubt dem Besitzer (die App löscht nur bei „Cloud neu aufbauen“, sonst schreibt sie
  Grabsteine).
- **Regelprüfung** (`probeRules`): 1. eigener Schlüsselbund lesbar (sonst `missing`), 2. fremder Bereich
  (`users/stb-regelpruefung`) gesperrt und 3. absichtlich ungültiger Datensatz abgelehnt (sonst `too-open`).
  Weitere Ergebnisse: `offline`, `no-database` (keine Firestore-Datenbank), `error`.
- Regeln ändern: Vorlage anpassen, `RULES_VERSION_TAG` hochzählen, Regeltests erweitern; Nutzer müssen die neuen
  Regeln selbst veröffentlichen (es gibt keine automatische Verteilung).

## 11. Oberfläche (Einstellungen)

- Seite „Cloud-Abgleich“ (`#backupCloud`) unter „Daten & Sicherung“; die Zeile dort zeigt den letzten Abgleich bzw. den offenen Schritt.
  Eingerichtet wird unter „Verbindungen“ → „Cloud“ (`#connCloud`, Nutzer 2026-12-29). Das Status-Symbol öffnet den Cloud-Abgleich, vor dem Ende der
  Einrichtung die Verbindung; der Geräte-Link immer die Verbindung (`openSettings` in `ui/settingsLink.js`). „Jetzt sichern“ (`ui/dataPage.js`) stößt denselben Abgleich an (`syncNow`).
- **„Cloud“** (`#connCloud`): je Schritt ein Formular (`#cloudStepConfig`, `…Login`, `…Rules`, `…Create`, `…Unlock`). Nach dem letzten Schritt
  öffnet die App „Cloud-Abgleich“.
- **„Cloud-Abgleich“** (`#backupCloud`): vor der Einrichtung nur der Weg dorthin (`#cloudSetup`), in `ready` (`#cloudStepReady`): **„Jetzt abgleichen“** (`#btnCloudSync`), Stand (`#cloudSyncInfo`: „Zuletzt abgeglichen …“,
  „N Änderungen ausstehend“, „offline – Abgleich folgt bei Verbindung“), Ergebnis (`#cloudSyncResult`), Schalter
  „Automatisch abgleichen“ (`#inputCloudAutoSync`), „Cloud-Stand prüfen“ (`#backupDbCloud`, zugeklappt; `#btnCloudCompare`: Tabelle je Art lokal / Cloud /
  ↑ Hoch / ↓ Herunter; liest nur die unverschlüsselten Zeitstempel, entschlüsselt nichts).
- **Menüpunkte** der Verbindung (`#cloudMenu`, beim Öffnen der Seite zugeklappt; sichtbar ab hinterlegtem Projekt): „Weiteres Gerät verbinden“
  (`#btnCloudDeviceLink`, Dialog), „Sync-Passwort ändern“ (`#cloudPassword`, nur `ready`), „Konto und Projekt“
  (`#cloudStatus`: Projekt, Benutzer, Abmelden, Projekt entfernen).
- **„Cloud neu aufbauen“** (`#btnCloudReupload`) steht ganz unten in einer eigenen Karte (nur im Schritt `ready`, Rückfrage per
  Dialog; Abschnitt 8.6).
- **Daten dieses Geräts** stehen auf der Seite „Dieses Gerät“ (`#backupDevice`): „Gespeicherte Daten“ (`#backupDbLocal`, Kurzinfo: Anzahl Datensätze)
  und „Speicher“ (`#backupDbStorage`, Kurzinfo: geschützt/nicht geschützt).
- **Status-Symbol im App-Kopf** (`#syncBadge`, `describeSyncBadge` in `core/cloudSync.js`, `renderSyncBadge` in `ui/cloudSync.js`; nur mit
  gespeicherter Konfiguration und nicht über `file://`; Tippen → Cloud-Abgleich bzw. offene Einrichtung):
  Wolke, Zustand nur über die Farbe, keine Zahlen (Nutzer 2026-12-25; Anzahl und nächster Schritt im Titel):
  grün synchron · gelb ausstehend oder noch nicht abgeglichen, pulsiert beim Abgleichen · grau durchgestrichen offline bzw. Cloud nicht
  erreichbar (normal, kein Fehler; Abgleich folgt automatisch) · rot Handlung nötig (Datensätze warten auf eine Entscheidung (8.8),
  Einrichtung nicht abgeschlossen, Abgleich mit Hinweis wie „zu groß“/„App aktualisieren“, anderer Fehler). Zustand: `sync.pending` (Journal), `isOnline()`,
  `sync.busy`, `sync.resultTone`/`sync.unreachable` des letzten Abgleichs (nur in dieser Sitzung).
- Link „Anleitung“ im Abschnitt zeigt auf `docs/Firebase-Einrichtung.md` auf GitHub (Dateiname nicht ändern).

## 12. Fehlerbehandlung

- Firebase- und Krypto-Fehlercodes → verständliche Texte in `describeCloudError` (`core/cloudSetup.js`); die
  Nutzer-Tabelle steht in [Firebase-Einrichtung.md](Firebase-Einrichtung.md#fehlermeldungen-und-lösungen).
- Unbekannte Fehler: „Unerwarteter Fehler (code)“ + `console.error`; bekannte nur als Text.
- `sync-conflict` (Prüfung vor dem Hochladen): kein Fehler für den Nutzer; der folgende Abgleich zeigt „beide geändert“.
- Ein fehlgeschlagener Abgleich ändert nichts Lokales außer bereits erfolgreich hochgeladenen Markierungen; der
  nächste Abgleich wiederholt den Rest (idempotent: gleiche Zeit = gleicher Stand).
- Kein automatisches Wiederholen mit wachsendem Abstand – der nächste Auslöser (Start, online, sichtbar, Speichern)
  versucht es erneut.

## 13. Kosten, Kontingente, Datenschutz, Grenzen

- **Kosten:** keine. Spark-Tarif ohne Zahlungsmittel; Kontingente (u. a. 1 GiB, 20.000 Schreib- und 50.000
  Lesevorgänge pro Tag) gelten **je Projekt = je Nutzer**. Bei Erreichen pausiert der Abgleich bis zum nächsten Tag
  (Meldung `resource-exhausted`).
- **Lesevorgänge** (1 je gelesenem Dokument, inkl. Grabsteinen): Der automatische Abgleich liest nur Dokumente,
  die seit dem letzten Abgleich geschrieben wurden (eine leere Antwort zählt als 1 Lesevorgang), Neues nach 10 min
  einmal zur Kontrolle, nicht Übernommenes einzeln (8.2). Alles gelesen wird beim ersten Abgleich, spätestens alle
  7 Tage, bei „Cloud-Stand prüfen“ und bei „Jetzt abgleichen“ (je einmal). „Nur hochladen“ liest nur zur Prüfung
  1 je Datensatz.
- **Schreibvorgänge:** 1 je geändertem Datensatz; Erst-Upload ≈ 1 je Datensatz.
- **Datenschutz:** Daten liegen verschlüsselt im eigenen Google-Konto des Nutzers. Der App-Herausgeber betreibt
  nichts und hat keinen Zugriff.
- **Grenzen:** nur GitHub-Seite/installierte App; einmalige Einrichtung in der Firebase-Konsole; Sync-Passwort nicht
  wiederherstellbar; kein Live-Abgleich; Datensätze ≥ 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen (Warnung „zu groß für die Cloud“, Eintrag bleibt lokal und im JSON-Backup).
- **Größe:** firebase 13.x (`app` + `auth` + `firestore/lite`) wird beim Bauen minifiziert eingebettet
  (`scripts/build.mjs`, `MINIFIED_MODULES`); `Schiesstagebuch.html` ≈ 1,5 MB gesamt (Stand 2026-12-12).

## 14. Tests und lokale Entwicklung

| Ebene | Dateien | Start |
|---|---|---|
| Unit (rein) | `tests/cloudSync.test.js`, `cloudSetup`, `crypto`, `firebaseConfig`, `deviceLink`, `journal`, `trash`, `dataConsistency` (Meta-Schlüssel ↔ Abgleich ↔ Backup ↔ Doku) | `npm test` |
| Sicherheitsregeln | `tests-firebase/rules.test.js` (Firestore-Emulator, `@firebase/rules-unit-testing`) | `npm run test:firebase` |
| Oberfläche gegen Emulatoren | `e2e-firebase/cloud.spec.js` (Playwright, Desktop-Chrome, 1 Worker) | `npm run test:firebase` |

- `npm run test:firebase` = `npm run build` + `firebase emulators:exec --only auth,firestore --project
  demo-schiesstagebuch` mit Vitest (`vitest.firebase.config.js`) und Playwright (`playwright.firebase.config.js`).
- Voraussetzungen: **Java 21** (Emulatoren), `firebase-tools` kommt als devDependency mit; beim ersten Lauf lädt
  es die Emulatoren nach `~/.cache/firebase/emulators`. Ports: Auth 9099, Firestore 8080 (`firebase.json`).
- Projekt-IDs mit `demo-` gibt es bei Google nicht → `cloud/firebase.js` verbindet sie immer mit den lokalen
  Emulatoren (`isEmulatorProject`). Startregeln im Emulator: `firebase/emulator-start.rules` (alles gesperrt, wie ein
  neues Projekt im Produktionsmodus).
- Die E2E-Tests laden die App über `scripts/serve.mjs` (Port 4173), Service Worker blockiert; Benutzer und Regeln
  werden über die Emulator-REST-Schnittstellen angelegt/veröffentlicht, die Datenbank vor jedem Test geleert.
- Abgedeckt: Einrichtung inkl. zweitem Gerät, gleichzeitiges Festlegen des Sync-Passworts auf zwei Geräten,
  automatisches Hochladen, Herunterladen auf zweitem Gerät, Löschung → Papierkorb, Datenbank-Vergleich,
  automatischer Abgleich liest nur Änderungen / „Jetzt abgleichen“ alles (einmal), Neuladen liest nichts erneut, wackeliges Netz, offline → Abgleich erst bei Verbindung.
- CI (`.github/workflows/ci.yml`): Lint, Unit, E2E, Laufzeit-Test, dann Java 21 + Emulator-Cache +
  `npm run test:firebase` bei jedem PR.
- Manuell mit Emulatoren ausprobieren: `npm run build`, `npx firebase emulators:start --only auth,firestore
  --project demo-schiesstagebuch`, `node scripts/serve.mjs 4173`, in der App eine Konfiguration mit
  `projectId: "demo-schiesstagebuch"` einfügen; Benutzer im Auth-Emulator per REST anlegen (siehe `createUser` in
  `e2e-firebase/cloud.spec.js`) und Regeln veröffentlichen (`publishRules`).

## 15. Umsetzung und offene Punkte

| Stufe | Inhalt | Stand |
|---|---|---|
| 1 | Journal mit Grabsteinen, Geräte-ID; Papierkorb (PR #71) | ✅ |
| Vorarbeit | `crypto.js`, `firebaseConfig.js`, Journal-Abgleich-Status (`y`), Einrichtungsanleitung (PR #72) | ✅ |
| A | Firebase eingebettet, Anmeldung, Schlüsselbund, Regeln + Emulator-Tests in der CI, Einrichtung Schritte 1–4, Abmelden, Projekt entfernen, zweites Gerät per Sync-Passwort | ✅ |
| B | „Jetzt abgleichen“, Erstabgleich mit Rückfrage, Löschung → Papierkorb, „Datenbanken“ Lokal/Cloud, automatischer Abgleich, ausstehende Änderungen; Lesezeiger über `serverTime` (PR #102) | ✅ |
| B | Status-Symbol im App-Kopf (`#syncBadge`, Abschnitt 11) | ✅ |
| B | Abgleich-Dialog: keine automatische Entscheidung bei Strittigem, Basis `c`, Prüfung vor dem Hochladen, rote Wolke (Abschnitt 8.8) | ✅ |
| B-Rest | gleichnamige Stammdaten zusammenführen statt überspringen; Timer „alle 5 min“; Wiederholen mit wachsendem Abstand | offen |
| B | Backup-Erinnerung getrennt vom Cloud-Abgleich: Cloud zählt **nicht** als Backup; mit Cloud höchstens monatlich, ohne Cloud 14 Tage/5 Änderungen, Zählung über alle Daten (Journal), Schalter je Gerät (`core/storage.js`, `ui/backupReminder.js`) | ✅ |
| C | „Sync-Passwort ändern“, „Cloud neu aufbauen“ (Abschnitt 8.6) | ✅ |
| C | „Weiteres Gerät verbinden“ (Link/QR, Abschnitt 8.7) | ✅ |
| D (optional) | Live-Abgleich (volles SDK) | offen |

Bekannte Einschränkungen: nur mit Emulator getestet (nicht gegen ein echtes Projekt in der CI); Entscheidung je ganzem
Datensatz (kein feldweises Zusammenführen; auch Messpunkte einer Kombination werden im Cloud-Dialog nicht vereinigt);
ältere App-Versionen gleichen weiter nach „neuester gewinnt“ ab; kein Rückgängig für übernommene Cloud-Stände
(Papierkorb für Einträge bleibt).

## 16. Verworfene Ansätze

- **Eigener SQL-Server je Nutzer:** Server, Webserver, Zertifikat – zu viel Aufwand. Ein Browser kann
  nicht direkt mit SQL sprechen, es bräuchte immer eine eigene Schnittstelle (API) mit HTTPS davor. Aus diesem Weg stammen
  Änderungsprotokoll und Papierkorb (Stufe 1); das Konzept dazu steht nur noch in der Git-Historie.
- **Gemeinsames Firebase-Projekt des Herausgebers:** Betreiberrolle, Verantwortung für fremde Daten, geteilte Kontingente.
- **Google-Anmeldung (OAuth) im eigenen Projekt:** Zustimmungsbildschirm/Prüfung je Nutzer, Popups in installierten
  Apps unzuverlässig → E-Mail + Passwort.
- **Verschlüsselung optional:** zwei Wege in Code und Tests; Klartext privater Daten bei Google → Pflicht.
- **Firestore als Hauptspeicher** (eingebauter Offline-Cache): großer Umbau, ohne Anmeldung nicht mehr nutzbar.
- **Ganze Datenbank als ein Dokument:** 1-MiB-Grenze, Konflikte.
- **Google Drive / Tabellen, Home Assistant:** vom Nutzer zugunsten Firebase zurückgestellt.
- **CSV-Export, Direkt-Sync (verknüpfte Datei):** entfernt; Direkt-Sync ging nur am PC (Android-Chrome verweigert
  den Dateizugriff). JSON-Backup/Import bleibt als Notfallweg ohne Cloud.
- **„Neuester Stand gewinnt“ automatisch** (bis 2026-12-19): überschrieb still Änderungen eines anderen Geräts und
  löschte Cloud-Löschungen ohne Nachfrage → ersetzt durch Abgleich-Dialog (8.8).
- **Fenster öffnet sich von selbst, wenn etwas wartet:** verworfen (D2 A) – stört beim Erfassen; rote Wolke + Hinweis genügt.
- **Kontowechsel ohne Rückfrage:** früher verworfen (galt für Einzelnutzer als unbedeutend); seit 2026-12-18 fragt die
  App doch (Abschnitt 8.1), weil sonst ein neues, leeres Konto still die Daten des Geräts bekam.

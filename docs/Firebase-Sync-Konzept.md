# Konzept: Geräte-Abgleich über das eigene Firebase-Projekt (Offline-first, verschlüsselt)

Stand: 2026-12-09 – Vorarbeiten umgesetzt (Abschnitt 11), Abgleich selbst noch nicht.
Ersetzt [SQL-Sync-Konzept.md](SQL-Sync-Konzept.md) als Hauptweg. Einrichtung für Nutzer: [Firebase-Einrichtung.md](Firebase-Einrichtung.md).

## 1. Entscheidungen (Nutzer, 2026-12-09)

| Frage | Entscheidung | Grund |
|---|---|---|
| Wer betreibt die Cloud? | **Jeder Nutzer sein eigenes Firebase-Projekt** | Der App-Herausgeber will nichts betreiben, pflegen oder verantworten |
| Gemeinsames Projekt für alle? | **Nein** (aktuell nicht vorgesehen) | Betreiberrolle, Datenschutz-Verantwortung, geteilte Kontingente |
| Verschlüsselung | **Immer an (Pflicht)** | Sehr private Daten (Waffen, Waffendokument-Nr., Adressen, Behördenkontakte) |
| Ohne Cloud nutzbar | **Ja**, wie heute | Abgleich ist freiwillig |

## 2. Ziel

- Abgleich Handy ↔ PC und Sicherung außerhalb des Browsers – **ohne eigenen Server**, ohne Kosten.
- Erfassen geht **immer**: IndexedDB bleibt Hauptspeicher, Firebase ist nur Abgleich-Ziel.
- Inhalte verlassen das Gerät nur **verschlüsselt**; Google sieht nur unlesbare Daten und technische Zeitstempel.
- App bleibt einfach weiterzugeben: Wer den Abgleich will, richtet einmalig sein eigenes Projekt ein (ca. 15–20 min).

## 3. Architektur

```
Handy / PC (App im Browser)                                Eigenes Firebase-Projekt des Nutzers (Google-Konto)
┌───────────────────────────────────────┐                 ┌──────────────────────────────────────────────┐
│ Schießtagebuch (wie heute)            │                 │ Firebase Authentication                      │
│  IndexedDB: Einträge, Stammdaten,     │  HTTPS, direkt  │   E-Mail + Passwort (ein Benutzer: man selbst)│
│  Journal, Papierkorb                  │ ◄─────────────► │ Firestore (Region Frankfurt)                  │
│  Firebase-Bibliothek (eingebaut)      │  (kein Server   │   users/{uid}/meta/keyring                    │
│  Verschlüsselung (Web Crypto)         │   dazwischen)   │   users/{uid}/records/{kind:id}  (verschl.)   │
│  Konfiguration des eigenen Projekts   │                 │   Sicherheitsregeln: nur diese uid            │
└───────────────────────────────────────┘                 └──────────────────────────────────────────────┘
```

- **Keine Zwischenschnittstelle:** Die Firebase-Bibliothek (npm `firebase`: `app`, `auth`, `firestore/lite`) wird beim
  Bauen in `Schiesstagebuch.html` eingebettet und spricht direkt mit Google.
- **Keine fest eingebaute Konfiguration:** Jeder Nutzer fügt das Konfigurations-Schnipsel **seines** Projekts ein
  (`core/firebaseConfig.js` liest es). Die Werte sind laut Google kein Geheimnis; geschützt wird über Anmeldung
  und Sicherheitsregeln. Gespeichert wird die Konfiguration nur auf dem Gerät (IndexedDB-Meta `cloudConfig`).
- **Firestore Lite:** klein, ohne eigenen Offline-Speicher – den haben wir (IndexedDB + Journal).
- **Nur über die GitHub-Seite / installierte App.** In der lokalen HTML-Datei (`file://`) ist der Abgleich
  ausgeblendet (Hinweis), weil Browser dort Netzwerk- und Krypto-Funktionen einschränken.

## 4. Anmeldung

- Im eigenen Projekt genügt **E-Mail + Passwort** (ein Benutzer, in der Firebase-Konsole angelegt):
  kein Google-OAuth-Zustimmungsbildschirm, keine Prüfung durch Google, keine Popups/Weiterleitungen
  (die in installierten iPhone-Apps unzuverlässig sind).
- Firebase hält die Anmeldung selbst aktuell (kein regelmäßiges Neu-Anmelden).
- Zwei Passwörter, klar getrennt benannt:
  - **Anmelde-Passwort** (Firebase-Benutzer) – lässt sich in der Firebase-Konsole zurücksetzen.
  - **Sync-Passwort** (Verschlüsselung) – kennt nur der Nutzer; **nicht** wiederherstellbar.
- **Abmelden** trennt nur dieses Gerät; lokale Daten bleiben.

## 5. Verschlüsselung (Pflicht) – `core/crypto.js` ✅

- Zufälliger **Datenschlüssel** (AES-GCM 256) verschlüsselt jeden Datensatz.
- Aus dem Sync-Passwort wird mit **PBKDF2-SHA-256 (600.000 Iterationen)** ein Schlüssel abgeleitet, der den
  Datenschlüssel verpackt. Nur dieser **Schlüsselbund** `{ v, alg, iterations, salt, iv, wrapped }` liegt in der Cloud
  (`users/{uid}/meta/keyring`).
- Je Datensatz: zufälliger IV; Chiffrat an seinen Platz gebunden (`kind:id` als Zusatzdaten) → in ein anderes
  Dokument kopiert nicht entschlüsselbar.
- Je Gerät einmal das Sync-Passwort eingeben; danach bleibt der Datenschlüssel als **nicht exportierbarer**
  Schlüssel in IndexedDB.
- **Sync-Passwort ändern:** Datenschlüssel neu verpacken (Datensätze bleiben).
- **Sync-Passwort vergessen:** Cloud-Kopie unlesbar (gewollt). Lokale Daten bleiben; „Cloud-Daten löschen und
  neu hochladen“ startet frisch mit neuem Passwort.
- Mindestlänge Sync-Passwort: 10 Zeichen.
- Unverschlüsselt bleiben nur technische Felder (Art, zufällige ID, Zeiten, Schema-Version, Geräte-ID).

## 6. Datenmodell (Firestore)

```
users/{uid}/meta/keyring          Schlüsselbund (Abschnitt 5)
users/{uid}/records/{kind:id}     {
  kind, id,                        // session | weapon | ammo | range | profile | club | authority | shooter
  updatedAt,                       // Timestamp: Änderungszeit aus dem Journal – entscheidet Konflikte
  deletedAt,                       // Timestamp oder null (Grabstein)
  serverTime,                      // serverTimestamp(): Lesezeiger „was ist neu?“
  schemaVersion,                   // Format der App, die geschrieben hat
  deviceId,                        // Gerät aus dem Journal
  enc                              // Base64: IV + AES-GCM-Chiffrat des Datensatzes ('' bei Grabstein)
}
```

Ein Dokument **je Datensatz** (nicht die ganze Datenbank in einem Dokument: 1-MiB-Grenze, Konflikte).

## 7. Abgleich

**Auslöser** (nur angemeldet, entsperrt und online): Start · 2 s nach Speichern/Löschen/Stammdaten-Änderung ·
Netz wieder da · App wieder im Vordergrund · alle 5 min, solange offen. Fehler → stilles Wiederholen mit
wachsendem Abstand; Anzeige im Status.

**Eine Runde:**
1. **Hochladen:** `listPendingChanges(journal)` ✅ → je Datensatz verschlüsseln und einzeln schreiben. Die Regeln
   lassen nur **neuere** Stände zu; abgelehnte werden in Schritt 2 durch den Cloud-Stand ersetzt.
   Erfolgreiche → `markSynced` ✅ (während des Hochladens erneut Geändertes bleibt ausstehend).
2. **Herunterladen:** Dokumente mit `serverTime ≥` Lesezeiger (kleine Überlappung, Doppelte werden erkannt) →
   entschlüsseln → einspielen, wenn neuer als der lokale Stand („neuester gewinnt“, wie beim JSON-Import).
3. Daten **und** Journal (`applyRemoteEntry` ✅ – gilt sofort als abgeglichen, **kein Echo**) in **einer**
   IndexedDB-Transaktion schreiben; Lesezeiger merken.

**Regeln beim Einspielen:**
- Am anderen Gerät **gelöschter Eintrag** → hier in den **Papierkorb** (30 Tage), nicht endgültig.
  Wiederherstellen setzt „jetzt“ → gewinnt beim nächsten Abgleich gegen die Löschung.
- Stammdaten: Datensatz per ID ersetzen/ergänzen. **Gleicher Name, andere ID** (offline auf zwei Geräten
  angelegt) → zusammenführen: ältere ID auf die neuere umbiegen und Einträge neu verknüpfen – sonst würde die
  Bereinigung (`sanitize…List`) einen Datensatz stillschweigend verwerfen und als Löschung weitergeben.
- Ältere App-Version überschreibt keinen neueren Datenstand (Regel: `schemaVersion` nicht kleiner); die App
  meldet „App aktualisieren“.
- Änderungszeiten mehr als 5 min in der Zukunft lehnt die Regel ab (falsch gestellte Geräte-Uhr).

**Erstes Verbinden eines Geräts:**
- Cloud leer → Schlüsselbund anlegen, alles hochladen. Gerät leer → alles herunterladen.
- Beide mit Daten → Vorschau wie beim Import („12 hoch · 30 herunter · 2 auf beiden geändert“); vorher wird
  ein JSON-Backup angeboten.
- Anderes Projekt/Konto als zuletzt auf diesem Gerät → ausdrückliche Rückfrage (sonst Vermischung).

## 8. Sicherheitsregeln (Entwurf, Test mit Emulator in Stufe A)

Die App zeigt die Regeln nach der ersten Anmeldung **mit der eigenen Benutzer-ID** an („Kopieren“) und prüft,
ob sie veröffentlicht sind. Die feste Benutzer-ID sperrt das Projekt für alle anderen – auch falls jemand die
(nicht geheime) Konfiguration kennt und sich selbst ein Konto anlegen könnte.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner(uid) {
      return request.auth != null && request.auth.uid == uid && uid == 'EIGENE_BENUTZER_ID';
    }
    function validRecord(key) {
      let d = request.resource.data;
      return d.keys().hasOnly(['kind', 'id', 'updatedAt', 'deletedAt', 'serverTime', 'schemaVersion', 'deviceId', 'enc'])
        && key == d.kind + ':' + d.id
        && d.serverTime == request.time
        && d.updatedAt is timestamp && d.updatedAt <= request.time + duration.value(5, 'm')
        && d.schemaVersion is int
        && d.enc is string && d.enc.size() < 700000;
    }
    match /users/{uid}/meta/{doc} {
      allow read, write: if isOwner(uid);
    }
    match /users/{uid}/records/{key} {
      allow read: if isOwner(uid);
      allow create: if isOwner(uid) && validRecord(key);
      allow update: if isOwner(uid) && validRecord(key)
        && request.resource.data.updatedAt > resource.data.updatedAt
        && request.resource.data.schemaVersion >= resource.data.schemaVersion;
      allow delete: if isOwner(uid);
    }
  }
}
```

## 9. Oberfläche

- **Backup → neuer Abschnitt „Cloud-Abgleich (Firebase)“**, geführt in Schritten:
  1. Konfiguration einfügen (Schnipsel aus der Konsole oder Geräte-Code vom ersten Gerät) – sofortige Prüfung.
  2. Anmelden (E-Mail + Anmelde-Passwort).
  3. Regeln: anzeigen + kopieren + „Prüfen“ (bis sie wirken).
  4. Sync-Passwort festlegen (erstes Gerät) bzw. eingeben (weitere Geräte); Warnung „nicht wiederherstellbar“.
  5. Erstabgleich mit Vorschau.
- Danach: Projekt, Konto, zuletzt abgeglichen, ausstehende Änderungen, „Jetzt abgleichen“,
  **„Weiteres Gerät verbinden“** (Link/QR-Code mit der Konfiguration, `encodeConfigToken` ✅), „Sync-Passwort ändern“,
  „Abmelden“, „Cloud-Daten löschen“.
- **Status-Symbol** oben: ✓ abgeglichen · ↑3 ausstehend · ⏸ offline (normal) · ⚠ Handlung nötig.
- Backup-Erinnerung: erfolgreicher Abgleich in den letzten 14 Tagen zählt als Backup.
- JSON-Backup, Import, CSV und verknüpfte Datei bleiben unverändert (Notfallweg ohne Cloud).

## 10. Kosten, Grenzen, Datenschutz

- **Kosten:** keine. Spark-Tarif ohne Zahlungsmittel; die Kontingente (u. a. 1 GiB, 20.000 Schreib- und 50.000
  Lesevorgänge pro Tag) gelten **je Projekt = je Nutzer** und reichen um Größenordnungen. Erst-Upload ≈ ein
  Schreibvorgang je Datensatz. Bei Erreichen einer Grenze pausiert der Abgleich bis zum nächsten Tag.
- **Datenschutz:** Die Daten liegen im eigenen Google-Konto des Nutzers, verschlüsselt. Der App-Herausgeber
  betreibt nichts und hat keinen Zugriff → keine Datenschutzerklärung für einen Dienst nötig.
- **Grenzen:** nur GitHub-Seite/installierte App; einmalige Einrichtung in der Firebase-Konsole; Sync-Passwort
  nicht wiederherstellbar; kein Live-Abgleich (Änderungen erscheinen beim nächsten Auslöser).
- **Größe:** Gemessen (firebase 13.4.0, `app` + `auth` + `firestore/lite`, esbuild minifiziert): **≈ 263 KB**
  (gzip ≈ 70 KB) → `Schiesstagebuch.html` wächst von ≈ 836 KB auf ≈ 1,1 MB. Lädt nur beim Öffnen; offline aus dem Cache.

## 11. Umsetzung

| Stufe | Inhalt | Stand |
|---|---|---|
| 1 | Änderungsprotokoll (Journal) mit Grabsteinen, Geräte-ID; Papierkorb (PR #71) | ✅ |
| Vorarbeit | `core/crypto.js` (Schlüsselbund, Ver-/Entschlüsseln, Passwort ändern), `core/firebaseConfig.js` (Schnipsel lesen, prüfen, Geräte-Code), Journal: Abgleich-Status (`listPendingChanges`, `markSynced`, `applyRemoteEntry`); Einrichtungsanleitung | ✅ (dieser Stand) |
| A | Firebase einbinden (npm, Build), Anmeldung, Schlüsselbund in Firestore, Regeln als Datei + Emulator-Tests in der CI, Abschnitt „Cloud-Abgleich“ Schritte 1–4 | offen |
| B | Abgleich: `core/cloudSync.js` (reine Logik: Hochladen, Einspielen, Konflikte, Namensgleichheit, Löschung → Papierkorb), `ui/cloudSync.js`, Auslöser, Status-Symbol, Erstabgleich mit Vorschau; E2E gegen den Emulator | offen |
| C | Weiteres Gerät (Link/QR), Sync-Passwort ändern, Abmelden, Cloud-Daten löschen, Kontowechsel-Schutz, README | offen |
| D (optional) | Live-Abgleich (volles SDK) | offen |

## 12. Verworfene Ansätze

- **Eigener SQL-Server je Nutzer:** Server, Webserver, Zertifikat – zu viel Aufwand.
- **Gemeinsames Firebase-Projekt des Herausgebers:** Betreiberrolle, Verantwortung für fremde Daten, geteilte Kontingente.
- **Google-Anmeldung (OAuth) im eigenen Projekt:** Zustimmungsbildschirm/Prüfung je Nutzer, Popups in installierten
  Apps unzuverlässig → E-Mail + Passwort.
- **Verschlüsselung optional:** zwei Wege in Code und Tests; Klartext privater Daten bei Google → Pflicht.
- **Firestore als Hauptspeicher** (eingebauter Offline-Cache): großer Umbau, ohne Anmeldung nicht mehr nutzbar.
- **Ganze Datenbank als ein Dokument:** 1-MiB-Grenze, Konflikte.
- **Google Drive / Tabellen, Home Assistant:** vom Nutzer zugunsten Firebase zurückgestellt.

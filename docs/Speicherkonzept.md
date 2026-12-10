# Speicherkonzept – Schießtagebuch

Ziel: **Kein Datenverlust**, auch ohne Cloud-Konto, offline am Stand und auf mehreren Geräten.
Das Konzept beschreibt den Ist-Zustand, die Schwachstellen und einen Umsetzungsplan in Stufen.

---

## 1. Ist-Zustand

| Daten | Speicherort | Lebensdauer |
|---|---|---|
| Gespeicherte Trainings/Bewerbe | IndexedDB `SchiessTagebuchDB`, Store `sessions` | bis der Browser die Website-Daten löscht |
| Eigene Waffen, Munition, letztes Backup | IndexedDB, Store `meta` | wie oben |
| Papierkorb (30 Tage), Änderungsprotokoll für den Cloud-Abgleich | IndexedDB, Stores `trash` und `journal` (seit Datenbank-Version 2) | wie oben |
| Aktueller Entwurf (ungespeichert) | `localStorage` | wie oben |
| Sicherung | manuell: JSON-Datei | so lange die Datei existiert |

Alle Daten liegen **nur im Browser**. Es gibt keinen Server.

---

## 2. Wichtig: Wo liegt „die Datenbank“? (lokale Datei vs. GitHub-Seite)

Browser trennen gespeicherte Daten streng nach **Herkunft (Adresse)**, **Browser** und **Profil**.
Jede Kombination hat ihre **eigene, getrennte Datenbank**:

| Aufruf | Eigene Datenbank? |
|---|---|
| `https://ewiesmair.github.io/Schiesstagebuch/` | ja – Datenbank A |
| `Schiesstagebuch.html` als lokale Datei (`file://…`) | ja – Datenbank B, **nicht** dieselbe wie A |
| Gleiche Adresse, aber anderer Browser (Chrome ↔ Safari ↔ Firefox) | ja – je Browser eine eigene |
| Privates/Inkognito-Fenster | ja – wird beim Schließen **gelöscht** |
| Andere GitHub-Adresse (z. B. nach Änderung des Benutzernamens) | ja – neue, **leere** Datenbank; die alten Daten liegen weiter unter der alten Adresse |
| Handy und PC | immer getrennt |

**Folgen:**

- Wer einmal die lokale Datei und einmal die GitHub-Seite öffnet, sieht **zwei verschiedene Tagebücher**.
  Abgleichen geht nur über **JSON-Backup → Import**.
- Lokale Dateien sind je nach Browser unzuverlässig: Chrome teilt einen Speicher für *alle* lokalen
  HTML-Dateien, Firefox trennt je nach Einstellung, Safari/iOS öffnet lokale HTML-Dateien oft nur als Vorschau
  ohne dauerhaften Speicher.
- Nach einer Adressänderung (Benutzername, eigene Domain) sind die Daten nicht weg, aber nur unter der
  **alten** Adresse erreichbar → dort Backup exportieren, unter der neuen importieren.

**Empfehlung:** Eine **Hauptadresse** festlegen – die GitHub-Seite – und auf dem Handy über
„Zum Home-Bildschirm“ als App installieren. Die lokale Datei nur als Notfall-/Offline-Kopie verwenden.

> Geplante Hilfe in der App: Im Bereich „Einstellungen“ anzeigen, **wo** die aktuelle Datenbank liegt
> („GitHub-Seite“ / „lokale Datei“ + Browser), damit man die Trennung erkennt.

---

## 3. Risiken

1. **Browser löscht Daten**
   - Safari/iOS: Website-Daten werden nach ca. 7 Tagen ohne Nutzung gelöscht (Ausnahme: zum Home-Bildschirm hinzugefügt).
   - Chrome/Android: Aufräumen bei Speicherknappheit.
   - Manuell: „Browserdaten löschen“, Aufräum-Apps.
2. **Nur eine Kopie** – Backups entstehen nur, wenn man daran denkt.
3. **Import überschreibt** ältere/neuere Stände ohne Rückfrage; kein Alles-oder-nichts.
4. ~~**Löschen ist endgültig**~~ → Papierkorb (30 Tage), siehe Ebene 2.
5. **Getrennte Datenbanken** (Abschnitt 2) werden leicht verwechselt.

---

## 4. Zielbild: vier Schutzebenen

```
 Ebene 1  Primärspeicher     IndexedDB + "dauerhaft speichern" (persist)          automatisch
 Ebene 2  Schnappschüsse     letzte Stände intern + Papierkorb                    automatisch
 Ebene 3  Externe Sicherung  JSON-Backup außerhalb des Browsers                  automatisch / 1 Tipp
 Ebene 4  Geräte-Abgleich    Import mit Zusammenführen (Handy ↔ PC)              bei Bedarf
```

### Ebene 1 – Primärspeicher absichern
- Beim Start `navigator.storage.persist()` anfordern → Browser löscht nicht mehr von selbst.
- Status in „Einstellungen → Datenbanken → Lokal“ anzeigen: **Geschützt** (grün) / **Nicht geschützt** (gelb + Hinweis „Zum Home-Bildschirm hinzufügen“).
- Belegten Speicher anzeigen (`navigator.storage.estimate()`).
- Verständliche Fehlermeldung, wenn Speichern scheitert (privater Modus, Speicher voll) – mit Angebot, sofort ein Backup zu sichern.

### Ebene 2 – Interne Schnappschüsse & Papierkorb
- **Papierkorb** ✅: Löschen und „Tagebuch leeren“ verschieben Einträge in den Papierkorb (Einstellungen → Bereinigung → Papierkorb); 30 Tage wiederherstellbar, danach endgültig entfernt. (Noch offen: „Rückgängig“ direkt im Hinweis nach dem Löschen.)
- **Automatischer Schnappschuss** vor riskanten Aktionen (Import, „Alles löschen“): kompletter Stand wird intern abgelegt (die letzten 3 bleiben), Wiederherstellen mit einem Tipp.
- Schützt vor **Fehlbedienung**, nicht vor dem Löschen durch den Browser → dafür Ebene 3.

### Ebene 3 – Externe Sicherung (auch „Export beim Speichern“)

Die Idee, beim Speichern automatisch zu exportieren, ist richtig – die beste Umsetzung hängt vom Gerät ab:

| Variante | Gerät | Bewertung |
|---|---|---|
| **A) Verknüpfte Datei automatisch überschreiben** | Desktop Chrome/Edge | ❌ entfernt (2026-12): funktionierte nur am PC (Android-Chrome verweigert den Dateizugriff); Ersatz: Cloud-Abgleich (Firebase). |
| **B) Nach dem Speichern „Sichern & Teilen“ anbieten** | Handy (iOS/Android) | ✅ empfohlen: kleiner Hinweis „Gespeichert – Backup sichern?“ öffnet das Teilen-Menü (iCloud Drive, Google Drive, Mail, Messenger). Ein Tipp, keine Datei-Flut. |
| **C) Bei jedem Speichern JSON herunterladen** | alle | ⚠️ nur als bewusst gewählte Option: füllt den Download-Ordner, auf iOS erscheint jedes Mal ein Dialog. |
| **D) Erinnerung** | alle | ✅ zusätzlich: Hinweis, wenn das letzte Backup > 14 Tage alt ist oder ≥ 5 neue Einträge ungesichert sind. |

**Einstellung „Nach dem Speichern“** (in „Einstellungen“):

- `Nichts tun`
- `Backup anbieten` *(Standard am Handy)* – Variante B
- `Backup herunterladen` – Variante C
- zusätzlich ankreuzbar: `Grafik (PNG) teilen/speichern`, bei Bewerben auch `Bewerbsbericht`

Die Backup-Datei enthält immer **alles** (Einträge, Waffen, Munition) mit Zeitstempel im Namen,
z. B. `SchiessTagebuch_Backup_2026-12-07.json`.

### Ebene 4 – Abgleich zwischen Geräten/Adressen
- **Import führt zusammen statt zu überschreiben:** Gleiche ID → der Eintrag mit dem neueren `updatedAt` gewinnt; neue Einträge werden ergänzt; nichts wird gelöscht.
- **Vorschau vor dem Import:** „12 neu • 3 aktualisiert • 5 unverändert • 2 übersprungen (älter)“.
- **Alles-oder-nichts:** Import in einer einzigen Datenbank-Transaktion.
- **Prüfung der Daten:** Datum, Zahlen, Texte und Symbole werden validiert (schützt auch vor manipulierten Dateien).
- Damit funktioniert der Weg *Handy → Backup teilen → PC → Import* ohne Datenverlust in beide Richtungen.

**Stammdaten teilen** (Einstellungen → „Daten“ → „Stammdaten teilen“): eigene Datei (`kind: "stammdaten"`,
`SchiessTagebuch_Stammdaten_<Datum>.json`) nur mit den gewählten Listen (Schießstände, Munition, Wertungsmodi,
Vereine ohne Mitglieds-/Lizenznummer) – keine Trainings, Waffen, Schützendaten oder Behördenkontakte. Hier gilt
die Datei als maßgeblich: gleiche ID, sonst gleicher Name → Felder aus der Datei, eigene ID und eigene
Mitgliedsdaten bleiben; neue Datensätze werden ergänzt, nichts wird gelöscht. Beide Import-Knöpfe erkennen die Datei.

**Echte Synchronisierung** (automatisch, ohne Datei) bräuchte einen Cloud-Dienst mit Anmeldung
(z. B. Google Drive App-Ordner, WebDAV/Nextcloud oder einen eigenen Server). Das ist deutlich mehr
Aufwand und hebt „alles bleibt lokal“ auf – sinnvoll erst, wenn Ebene 1–4 nicht reichen.

---

## 5. Umsetzungsplan & Stand

| Stufe | Inhalt | Stand |
|---|---|---|
| 1 | `persist()` + Statusanzeige + Speicherort („GitHub-Seite“ / „lokale Datei“ + Browser) + Backup-Erinnerung | ✅ umgesetzt |
| 2 | Nach dem Speichern: **Backup sichern** (Handy: Teilen-Menü, PC: Download) **und Grafik teilen** anbieten; abschaltbar | ✅ umgesetzt |
| 3 | Import mit Zusammenführen, Vorschau, einer Transaktion und Validierung | ✅ umgesetzt |
| 4 | Papierkorb ✅ (auch für „Tagebuch leeren“); Schnappschuss vor Import offen | teilweise |
| 5 | Verknüpfte Datei dauerhaft merken (Desktop) | ❌ verworfen – Direkt-Sync entfernt |
| 6 | Installierbare App (Manifest + Offline-Cache) für die GitHub-Seite | ✅ umgesetzt |
| 7 | Geräte-Abgleich über das **eigene** Firebase-Projekt jedes Nutzers, Ende-zu-Ende-verschlüsselt – siehe [Firebase-Sync-Konzept.md](Firebase-Sync-Konzept.md) und [Firebase-Einrichtung.md](Firebase-Einrichtung.md) (Journal, Papierkorb, Verschlüsselung vorbereitet) | in Arbeit |

---

## 6. Entscheidungen

1. **Hauptadressen:** Android → lokale Datei, iPhone → GitHub-Seite als installierte App (siehe 7).
2. **Nach dem Speichern:** Backup **und** Grafik anbieten (Standard: an, abschaltbar unter „Einstellungen“).
3. **Beispieldaten:** komplett entfernt – jeder beginnt mit einem leeren Tagebuch.

---

## 7. Gerätehinweise

**iPhone/iPad (Safari):** Eine lokale HTML-Datei aus der Dateien-App öffnet iOS nur als Vorschau – ohne
dauerhaften Speicher. Deshalb die GitHub-Seite öffnen und **Teilen → „Zum Home-Bildschirm“** wählen.
Danach startet die App vom Home-Bildschirm, funktioniert **offline** (Offline-Cache) und Safari löscht die
Daten nicht nach 7 Tagen. Einmal online öffnen, damit der Offline-Cache geladen wird.

**Android (lokale Datei):** Funktioniert je nach Browser/Dateimanager, ist aber weniger verlässlich als die
installierte Webseite (Chrome kann lokale Dateien über eine wechselnde `content://`-Adresse öffnen – dann
erscheint jedes Mal ein leeres Tagebuch). Test: Eintrag speichern, Browser komplett schließen, Datei erneut
öffnen – ist der Eintrag noch da, passt es. Alternativ auch hier die GitHub-Seite über Chrome-Menü →
„App installieren“ nutzen.

**Abgleich zwischen den Geräten:** Nach dem Speichern „Backup sichern“ → z. B. in Google Drive/iCloud Drive
ablegen → am anderen Gerät „JSON importieren“. Der Import führt zusammen, nichts geht verloren.

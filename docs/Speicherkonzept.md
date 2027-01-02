# Speicherkonzept – Schießtagebuch

Ziel: **Kein Datenverlust**, auch ohne Cloud-Konto, offline am Stand und auf mehreren Geräten.
Das Konzept beschreibt den Ist-Zustand, die Schwachstellen und einen Umsetzungsplan in Stufen.

Stand: 2026-12-19. Cloud-Abgleich: [Firebase-Einrichtung.md](Firebase-Einrichtung.md) (Anleitung) und
[Firebase-Sync-Konzept.md](Firebase-Sync-Konzept.md) (Technik).

---

## 1. Ist-Zustand

| Daten | Speicherort | Lebensdauer |
|---|---|---|
| Gespeicherte Einträge (alle Arten) | IndexedDB `SchiessTagebuchDB`, Store `sessions` | bis der Browser die Website-Daten löscht |
| Stammdaten (Waffen, Munition, Scheiben, Wertungsmodi, Scheibenkarten, Kürzel, Schütze, Vereine, Schießstände), Behördenkontakte, Einstellungen, letztes Backup | IndexedDB, Store `meta` | wie oben |
| Papierkorb (30 Tage), Änderungsprotokoll für den Cloud-Abgleich (je Datensatz Änderungszeit, Fingerabdruck, Abgleich-Stand und Cloud-Basis zum Erkennen von „beide geändert“) | IndexedDB, Stores `trash` und `journal` (seit Datenbank-Version 2; Kopf des Protokolls in `meta` `syncJournalHead`) | wie oben |
| Cloud-Einrichtung (`cloudConfig`, `cloudKey`, `cloudSync`, `cloudAutoSync`) | IndexedDB, Store `meta` | wie oben |
| Aktueller Entwurf (ungespeichert) | `localStorage` | wie oben |
| Sicherung | manuell: JSON-Datei | so lange die Datei existiert |
| Verschlüsselte Kopie (optional) | eigenes Firebase-Projekt (Cloud-Abgleich) | bis man sie dort löscht |

Hauptspeicher ist immer der Browser. Einen Server des App-Herausgebers gibt es nicht; der Cloud-Abgleich nutzt
ausschließlich das **eigene** Firebase-Projekt des Nutzers.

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

> In der App: **Einstellungen → Daten & Sicherung → Dieses Gerät → Speicher** zeigt, **wo** die aktuelle Datenbank liegt
> („GitHub-Seite“ / „lokale Datei“ + Browser) und ob sie geschützt ist. Der Cloud-Abgleich hebt die Trennung
> zwischen Geräten/Browsern auf – aber nur für GitHub-Seite und installierte App, nicht für die lokale Datei.

---

## 3. Risiken

1. **Browser löscht Daten**
   - Safari/iOS: Website-Daten werden nach ca. 7 Tagen ohne Nutzung gelöscht (Ausnahme: zum Home-Bildschirm hinzugefügt).
   - Chrome/Android: Aufräumen bei Speicherknappheit.
   - Manuell: „Browserdaten löschen“, Aufräum-Apps.
2. **Nur eine Kopie** – Backups entstehen nur, wenn man daran denkt.
3. ~~**Import überschreibt** ältere/neuere Stände ohne Rückfrage~~ → Zusammenführen mit Vorschau in einer Transaktion, siehe Ebene 4.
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

### Ebene 1 – Primärspeicher absichern ✅
- Beim Start `navigator.storage.persist()` anfordern → Browser löscht nicht mehr von selbst.
- Status in „Einstellungen → Daten & Sicherung → Dieses Gerät → Speicher“ anzeigen: **Geschützt** (grün) / **Nicht geschützt** (gelb + Hinweis „Zum Home-Bildschirm hinzufügen“).
- Belegten Speicher anzeigen (`navigator.storage.estimate()`).
- Verständliche Fehlermeldung, wenn Speichern scheitert: „Speichern nicht möglich. Der Browser lässt hier keine
  Datenbank zu, zum Beispiel im privaten Modus.“ bzw. „Speichern fehlgeschlagen. Bitte erstelle ein Backup.“ (`ui/editorSession.js` `saveCurrentSession`).

### Ebene 2 – Interne Schnappschüsse & Papierkorb
- **Papierkorb** ✅: Löschen und „Tagebuch leeren“ verschieben Einträge in den Papierkorb (Einstellungen → Daten & Sicherung → Wiederherstellen → Papierkorb); 30 Tage wiederherstellbar, danach endgültig entfernt. „Rückgängig“ steht auch direkt im Hinweis nach dem Löschen.
- **Schnappschuss vor jedem Import** ✅ (`core/importUndo.js`, `ui/importUndo.js`): JSON-Backup, Stammdaten-Datei, Vorlage, MantisX und Laser Academy merken sich vorher nur die Datensätze, die sie ändern (Stand davor + Fingerabdruck danach; Meta `importUndo`, gerätebezogen, nur der letzte Import, höchstens 30 Tage). „Rückgängig“ im Hinweis nach dem Import und unter Daten & Sicherung → Wiederherstellen; zurückgesetzt werden nur seitdem unveränderte Datensätze, bearbeitete bleiben. Neue Einträge gehen in den Papierkorb (MantisX/Laser: entfernt, damit dieselbe CSV wieder importierbar bleibt). Bricht ein Import mittendrin ab, wird der Stand automatisch zurückgesetzt. (Offen: Schnappschuss vor „Tagebuch leeren“ – dort schützt der Papierkorb.)
- Schützt vor **Fehlbedienung**, nicht vor dem Löschen durch den Browser → dafür Ebene 3.

### Ebene 3 – Externe Sicherung (auch „Export beim Speichern“)

Die Idee, beim Speichern automatisch zu exportieren, ist richtig – die beste Umsetzung hängt vom Gerät ab:

| Variante | Gerät | Bewertung |
|---|---|---|
| **A) Verknüpfte Datei automatisch überschreiben** | Desktop Chrome/Edge | ❌ entfernt (2026-12): funktionierte nur am PC (Android-Chrome verweigert den Dateizugriff); Ersatz: Cloud-Abgleich (Firebase). |
| **B) Nach dem Speichern „Sichern & Teilen“ anbieten** | Handy (iOS/Android) | ❌ entfernt (2026-12, Nutzerwunsch): Dialog nach „Aktivität speichern“ samt Schalter `afterSaveOffer`. Ersatz: „JSON-Backup speichern“ öffnet am Handy selbst das Teilen-Menü (iCloud Drive, Google Drive, Mail …); PNG über die Eintrag-Ansicht. |
| **C) Bei jedem Speichern JSON herunterladen** | alle | ⚠️ nur als bewusst gewählte Option: füllt den Download-Ordner, auf iOS erscheint jedes Mal ein Dialog. |
| **D) Erinnerung** | alle | ✅ zusätzlich: Hinweis „Backup fällig“. Gezählt werden **alle Daten** (Einträge und Stammdaten) seit dem letzten Backup laut Änderungsprotokoll (`countChangesSince`; Einstellungen zählen nicht). **Ohne Cloud-Abgleich:** letztes Backup > 14 Tage alt oder ≥ 5 Änderungen. **Mit Cloud-Abgleich:** höchstens einmal im Monat (> 30 Tage, mindestens eine Änderung) – die Cloud ersetzt kein unabhängiges Backup. Noch nie gesichert: einmal (nur mit Einträgen; Standard-Vorlagen allein nicht). **Abschaltbar** (Einstellungen → Daten & Sicherung → Datei), je Gerät. |

**Umgesetzt:** Einstellungen → „Daten & Sicherung“: Zustand der Sicherung, **„Jetzt sichern“** (GitHub-Backup und Cloud-Abgleich in einem, ohne GitHub
eine Backup-Datei; Handy: Teilen-Menü, PC: Download) und **„Wiederherstellen“** (frühere Stände, Backup-Datei, Papierkorb, letzter Import); darunter
die Orte der Daten: Dieses Gerät, Cloud-Abgleich, GitHub, Datei (mit Schalter „Backup-Erinnerung“). Der frühere Schalter
„Nach dem Speichern Backup & PNG anbieten“ (Meta `afterSaveOffer`) ist entfernt; der Meta-Wert wird beim Start gelöscht
(`main.js`: `removeLegacyData`). Variante C (automatischer Download) wurde nicht umgesetzt.

Die Backup-Datei enthält immer **alles** (Einträge, alle Stammdaten, Schützendaten, Behördenkontakte, MantisX-IDs gelöschter
Einträge, Einstellungen wie im Cloud-Abgleich: MantisX-, Laser-Academy- und Ballistik-Freigabe, Nachweis-Optionen – Feld
`settings`) mit Zeitstempel im Namen,
z. B. `SchiessTagebuch_Backup_2026-12-07.json`.

**Felder der Backup-Datei** (`core/backup.js`: `buildBackupObject`; jedes Feld wird durch `tests/dataConsistency.test.js` geprüft):

| Feld | Inhalt | Import |
|---|---|---|
| `app`, `schemaVersion`, `sessionSchemaVersion` | Kennung `SchiessTagebuch`, Format-Versionen (Backup-Format 3 seit 2026-12-26: Scheiben nur mit Maßen, Punkte im Wertungsmodus) | Prüfung/Normalisierung; ältere Formate wandelt `core/scoringSplit.js` vor dem Dialog um |
| `appVersion`, `appBuildDate` | erstellende App-Version (fehlt bei älteren Backups) | nur Info |
| `exportedAt` | Zeitpunkt des Exports | nur Info |
| `sessions` | Einträge (Store `sessions`, inkl. Einzelschüsse `laserShots`/`mantisShots` der Durchgänge und Gefühl `feeling`; IPSC seit Datenformat 14 mit `stages` je Stage/Durchgang und `matchPercent`, seit Datenformat 15 mit Dauer `duration`, seit 19 je Stage mit Schießhand `hand`; bei Langwaffen seit Datenformat 16 mit Körperhaltung `position`, seit 18 mit `supportFront`, `supportRear`, `movingTarget`; seit Datenformat 17 mit `appointment`, der Verknüpfung mit dem Termin, aus dem er gestartet wurde; ältere IPSC- Einträge werden beim Einlesen zu einer Stage; Trefferbild `shotPlots` je Lage mit `ok: true` für einen bestätigten Grenzfall; seit Datenformat 24 Wertung „Streuung“ (`scoringMode: 'group'`, Rasterscheibe in `target`), ältere App-Versionen lesen sie als Ringwertung) | Abgleich-Dialog: neue angehakt; geänderte nach `updatedAt` („Backup neuer“ angehakt, „Gerät neuer“ nicht) |
| `customWeapons`, `customAmmo`, `customRanges`, `targets`, `scoringProfiles`, `clubs` | Stammdaten (Meta gleichen Namens; Waffen ggf. mit `barrels` und Wartung (`maintenance`, `shotsBefore`, `cleanAfterShots`, `cleanAfterMonths`), Munition mit `ballistics`, ab Datenformat 21 optional `ballistics.geeM`; Scheiben ab Datenformat 23 auch als Rasterscheibe `kind: 'grid'`, ältere App-Versionen lesen sie als Ringscheibe mit Standardmaßen; Wertungsmodi ab Datenformat 24 auch `mode: 'group'` (Streuung)) | Abgleich-Dialog (Zeiten aus `changedAt`; ohne Zeiten „Unterschied“, nicht angehakt) |
| `customOptics` | Optiken der Funktion „Ballistik“ (Meta gleichen Namens; fehlt bei älteren Backups) | Abgleich-Dialog |
| `customReticles` | Eigene Absehen der Funktion „Ballistik“ (Meta gleichen Namens; fehlt bei älteren Backups; ältere App-Versionen übergehen das Feld, die Optik behält dort den Namen des Absehens) | Abgleich-Dialog |
| `customCombos` | Kombinationen der Funktion „Ballistik“ mit Messpunkten `dope` und Abgleich `truing`, ab Datenformat 21 optional `zeroGee`/`geeCheckM` (GEE) (Meta gleichen Namens; fehlt bei älteren Backups) | Abgleich-Dialog für Name, Abgleich und „im Abgleich verwenden“; fehlende Messpunkte kommen immer dazu (auch ohne Häkchen) |
| `targetCards` | Scheibenkarten mit `profileId` (bis Format 2 `targetId`; `distance` bei IPSC leer, solche Karten lassen ältere App-Versionen beim Import weg; `printedAs` = zuletzt gedrucktes Kürzel, fehlt bei nie gedruckten; optional Anschlag `position`, `supportFront`, `supportRear`, `movingTarget` (ab Format 22, fehlen ohne Angabe; das Kürzel trägt ihn als Zusätze `/KH=…`, ältere App-Versionen verwerfen ihn); Meta gleichen Namens; fehlt bei älteren Backups) | Abgleich-Dialog |
| `shooterProfile` | Schützendaten (Meta `shooterProfile`) | Abgleich-Dialog (Unterschied je Feld) |
| `authorityLog` | Behördenkontakte | Abgleich-Dialog (Zeiten aus `updatedAt`) |
| `mantisDeletedIds` | MantisX-IDs gelöschter Einträge (Laser Academy mit Präfix `la:`) | immer Vereinigung (nur Info-Zeile) |
| `settings` | `mantisEnabled`, `laserEnabled`, `ballisticsEnabled`, `recordOptions`, `homeOptions` = Zeilen je Block der Startseite `{ appointments, entries, trends }`, `analysisOptions` = Wertung der Innenzone in der Analyse `{ innerZone }`, `shortCodes` = Kürzel der Stammdaten, `appointmentsEnabled`, `calendarSource` = Kalender-Link `{ url }` (steht im Klartext in der Datei: Wer ihn kennt, sieht den veröffentlichten Kalender) (wie Cloud-Abgleich); ältere Backups ggf. mit `afterSaveOffer` (entfernt, wird übergangen) | Abgleich-Dialog: hier nicht gesetzte, vom Standard abweichende angehakt; abweichende nach `changedAt` |
| `changedAt` | Änderungszeiten „Art:ID“ → ISO-Zeit aus dem Änderungsprotokoll (Stammdaten außer Behördenkontakte, Schützendaten, Einstellungen; ab Backup-Format 2, fehlt bei älteren Backups) | nur Vergleich („Backup neuer“ / „Gerät neuer“) |

Nicht im Backup (gerätebezogen): `lastBackupAt`, `backupReminderEnabled`, `importNamesFilled`, `importUndo` (Schnappschuss vor dem letzten Import), `scoringReport` (Übersicht der Umstellung „Scheibe und Wertung trennen“, bis sie bestätigt ist), `demoData` (Merker „Demo-Daten geladen“), `ballisticsCalc` (Eingaben des Ballistik-Rechners inkl. Wetter/Luftfeuchte, Schussrichtung, Breitengrad auf ganze Grad, Grenze „Absehen bis“ für „Kombiniert“, Absehen-Darstellung, Scheibe des Fleck-Assistenten; kein Standort), `appointmentsCache` (geholte Termine, Kopie des Outlook-Kalenders), `githubStore` (GitHub-Ablage: Repo, Schlüssel, Schalter, Backup-Schlüssel), Cloud-Konfiguration/-Schlüssel/-Lesezeiger, automatischer Abgleich,
Änderungsprotokoll, Papierkorb, Entwurf.

### Ebene 4 – Abgleich zwischen Geräten/Adressen
- **Abgleich-Dialog vor jedem Backup-Import** (`core/backupPlan.js`: `planBackupRestore`, `applyRestoreSelection`;
  Anzeige `ui/sharedImport.js`): je Bereich eine Liste mit Häkchen je Datensatz und „Alle/Keine“. Keine automatische
  Entscheidung: **neu** angehakt; **geändert** mit Kennzeichnung „Backup neuer“ (angehakt), „Gerät neuer“ oder
  „Unterschied“ (ohne Zeiten, nicht angehakt); **gleich** und **„Nur hier“** (nur auf diesem Gerät) nur zur Info – es wird
  nichts gelöscht. Name schon vergeben → nicht wählbar.
- **Vorauswahl umschalten** (`restoreModes`, nur wenn sie sich unterscheidet): „Fehlendes ergänzen“ (Vorgabe, wie oben) oder
  „Vollständig zurücksetzen“ (hakt auch „Gerät neuer“ und „Unterschied“ an). Setzt nur die Häkchen; Übernommenes gilt als Änderung
  von jetzt und geht mit dem Cloud-Abgleich auf die anderen Geräte.
- **Immer zusammengeführt** (ohne Häkchen, nur Info): fehlende Messpunkte der Kombinationen, MantisX-IDs gelöschter Einträge.
- **Zählung:** „12 neu · 3 geändert · 5 gleich · 2 nur auf diesem Gerät“ (`describePlanCounts`, `core/importPlan.js`, gleich für Stammdaten-Datei und Vorlage); nichts Neues → nur Hinweis, kein Dialog.
- **Gemeinsame Vergleichslogik** (`core/importPlan.js`): Feldnamen, Wertanzeige (auch Namen statt IDs für Waffe, Optik,
  Munition, Scheibe), Unterschiede je Datensatz, Sortierung (neu → geändert → … → nur hier) und Zählzeile – für Backup
  (`backupPlan.js`) und Stammdaten-Datei/Vorlage (`share.js`).
- **Alles-oder-nichts:** Einträge in einer einzigen Datenbank-Transaktion; scheitert danach ein Schritt (Stammdaten, Einstellungen), setzt der Schnappschuss alles Geschriebene zurück.
- **Rückgängig:** siehe Ebene 2 (Schnappschuss vor jedem Import).
- **Prüfung der Daten:** Datum, Zahlen, Texte und Symbole werden validiert (schützt auch vor manipulierten Dateien).
- Damit funktioniert der Weg *Handy → Backup teilen → PC → Import* ohne Datenverlust in beide Richtungen.

**Stammdaten teilen** (Einstellungen → Daten & Sicherung → „Teilen“): eigene Datei (`kind: "stammdaten"`,
`SchiessTagebuch_Stammdaten_<Datum>.json`) nur mit den gewählten Listen (Schießstände, Munition, Scheiben, Wertungsmodi,
Vereine ohne Mitglieds-Nr., „Mitglied seit“ und Lizenz-Nr.) – keine Trainings, Waffen, Scheibenkarten, Kürzel, Schützendaten oder Behördenkontakte. Hier gilt
die Datei als maßgeblich: gleiche ID, sonst gleicher Name → Felder aus der Datei, eigene ID und eigene
Mitgliedsdaten bleiben; neue Datensätze werden ergänzt, nichts wird gelöscht. Der gemeinsame Import (jeder Knopf „Datei auswählen“)
erkennt die Datei (`core/share.js`: `isShareFile`) und führt sie wie oben zusammen; ein eigener Stammdaten-Import-Knopf entfällt.
Vor dem Übernehmen zeigt die Vorschau „Stammdaten übernehmen“ (`ui/sharedImport.js`) je Datensatz Neu/Geändert/Gleich/
Name vergeben und die geänderten Felder; eigene Datensätze, die in der Datei fehlen (weder gleiche ID noch gleicher Name),
als „Nur hier“ (bleiben, nicht wählbar). Übernommen werden nur angehakte Datensätze (`applySharedSelection`).
**Stammdaten-Vorlage:** dieselbe Dateiart unter `public/vorlagen/stammdaten.json` (Scheiben und Wertungsmodi), auf
Knopfdruck („Vorlage laden“ unter „Vorlage und Demo-Daten“ bzw. „Mit Vorlage starten“ in der leeren App) von der Webseite geladen (lokale Datei: von
der GitHub-Seite), nur online, nicht im Offline-Cache; keine neue Datenstruktur, kein neuer Meta-Schlüssel.
**Demo-Daten:** `public/vorlagen/demo.json` (`kind: "demo"`, Einträge unter `entries`, Termine unter `appointments`, Datumswerte als `@-<Tage>` bzw. `@+<Tage>`), auf Knopfdruck
geladen (`core/demo.js`, `ui/demo.js`), nur in einer leeren App ohne Cloud-Verbindung. Geschrieben wird in einer Transaktion
(alles oder nichts), dazu der Merker `demoData`; solange er steht, lässt sich keine Cloud verbinden. „Entfernen“ leert alle
Stores (`dbClearAll`) samt Papierkorb, Änderungsprotokoll und Entwurf, damit nichts davon später in die Cloud gelangt.
**Neue Datenbank:** `scoringProfiles` und `targets` werden beim ersten Start als **leere Listen** gespeichert
(`resolveStartupMasterData` in `core/profiles.js`) – früher 3 Wertungsmodi und 8 Scheiben, die sofort im
Änderungsprotokoll standen und nach dem Löschen der Browserdaten mit neuem Zeitstempel geänderte Cloud-Stände
überschreiben konnten. Ältere Datenbanken mit Wertungsmodi, aber ohne `targets`, bekommen wie bisher die eingebauten Scheiben.

**Echte Synchronisierung** (automatisch, ohne Datei): umgesetzt als freiwilliger **Cloud-Abgleich** über das
eigene Firebase-Projekt jedes Nutzers, Ende-zu-Ende-verschlüsselt (Stufe 7). Die lokale Datenbank bleibt
Hauptspeicher; JSON-Backup und Import bleiben als Notfallweg.

---

## 5. Umsetzungsplan & Stand

| Stufe | Inhalt | Stand |
|---|---|---|
| 1 | `persist()` + Statusanzeige + Speicherort („GitHub-Seite“ / „lokale Datei“ + Browser) + Backup-Erinnerung | ✅ umgesetzt |
| 2 | Nach dem Speichern: **Backup sichern** **und Grafik teilen** anbieten | ❌ entfernt (2026-12); Backup-Knopf öffnet am Handy das Teilen-Menü |
| 3 | Import mit Zusammenführen, Vorschau, einer Transaktion und Validierung | ✅ umgesetzt |
| 4 | Papierkorb ✅ (auch für „Tagebuch leeren“); Schnappschuss vor jedem Import | ✅ umgesetzt |
| 5 | Verknüpfte Datei dauerhaft merken (Desktop) | ❌ verworfen – Direkt-Sync entfernt |
| 6 | Installierbare App (Manifest + Offline-Cache) für die GitHub-Seite | ✅ umgesetzt |
| 7 | Geräte-Abgleich über das **eigene** Firebase-Projekt jedes Nutzers, Ende-zu-Ende-verschlüsselt – siehe [Firebase-Sync-Konzept.md](Firebase-Sync-Konzept.md) und [Firebase-Einrichtung.md](Firebase-Einrichtung.md): Einrichtung, „Jetzt abgleichen“, automatischer Abgleich ✅; Sync-Passwort ändern, Cloud-Daten löschen und neu hochladen ✅; Gerät per Link/QR verbinden ✅; Status-Symbol im App-Kopf ✅ | weitgehend umgesetzt |

---

## 6. Entscheidungen

1. **Hauptadressen:** Android → lokale Datei, iPhone → GitHub-Seite als installierte App (siehe 7). Der Cloud-Abgleich
   geht nur über die GitHub-Seite/installierte App – wer ihn nutzt, verwendet auch am Android-Handy die GitHub-Seite.
2. **Nach dem Speichern:** nur Hinweis „Im Tagebuch gespeichert“; das frühere Backup-/PNG-Angebot ist entfernt (Nutzerwunsch 2026-12).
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

**Abgleich zwischen den Geräten:**
- Automatisch: **Cloud-Abgleich** mit eigenem Firebase-Projekt (nur GitHub-Seite/installierte App) –
  [Anleitung](Firebase-Einrichtung.md).
- Ohne Cloud: Einstellungen → Daten & Sicherung → „Jetzt sichern“ → z. B. in Google Drive/iCloud Drive ablegen → am anderen Gerät
  „Wiederherstellen → Datei auswählen“. Der Import führt zusammen, nichts geht verloren.

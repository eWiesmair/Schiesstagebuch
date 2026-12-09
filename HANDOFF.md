# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-da4fb113-d9q5qf` (PR „Datenbanken → Lokal kompakt“, inkl. main nach #92) | **Status:** `stabil`

## Aktueller Stand
- **Neu – Datenbanken → Lokal kompakt:** statt 6 großer Kacheln eine Karte mit 2-spaltiger Liste: „Tagebuch“ (Einträge, Schüsse, Behördenkontakte) und „Stammdaten“ in der Reihenfolge der Stammdaten-Ansicht (Waffen, Munition, Wertungsmodi, Schütze erfasst/leer, Vereine, Schießstände); zweite Karte: Letztes JSON-Backup, Letzter Cloud-Abgleich, Datensätze gesamt, Speicherort, Schutz, Belegter Speicher. Verifiziert: Lint, 371 Unit-Tests, 106 E2E, Screenshot Pixel 7.
- **Einstellungen → „Daten“ (#92):** Überpunkt (`#backupData`) mit Unterbereichen „JSON-Backup & Import“ (`#backupJson`) und „Stammdaten teilen“ (`#backupShare`), aufgebaut wie „Datenbanken“ (Lokal/Cloud); alle zugeklappt, unabhängig aufklappbar. Kurzinfo „Backup fällig“/„Zuletzt …“ steht am Überpunkt und am Unterbereich. Verifiziert: Lint, 371 Unit-Tests, 106 E2E, Screenshot Pixel 7.
- **App-Kopf ohne Statuszeile (#91):** „IndexedDB • N Einträge • N Schüsse“ unter dem Titel entfernt (alle Ansichten); Kopf zeigt nur Titel bzw. „‹ Home · Titel“. Schuss-Summe nur noch Startseite + Nachweis.
- **Setup-Reiter (#90) mit fester Kartenfolge für alle Arten** (nicht benötigte Felder/Karten fallen weg, Reihenfolge bleibt):
  Allgemein (Art, Datum, Schießstand, Name/Titel) → Waffe & Munition → Wertung (Wertungsmodus, Distanz, Ablauf; „Abgegebene Schuss“ immer am Ende; Weiterbildung: Karte „Schuss“) → Ergebnis (Platz/Teilnehmer, Gesamtergebnis, IPSC Hit Factor von Hand) → MantisX → Notiz bzw. Bewerbsbericht.
  - Vorher je Art verstreut: Schusszahl (oben bzw. unten), Ergebnis vor dem Wertungsmodus (Siegerehrung), Notiz vor der Waffe, MantisX bei DryFire als Umschalter „Ohne Wertung / MantisX“.
- **Art-Auswahl:** runde Auswahlpunkte (`role="radio"`, `aria-checked`), 3 Spalten spaltenweise: Training/DryFire | Bewerb/Siegerehrung | Weiterbildung; ohne Beschreibungstext. Pixel 7 und 360 px vollständig, 320 px (iPhone SE 1) kürzt „Weiterbild…“/„Siegerehr…“.
- **Waffe:** Zeile „Icon: … • Kaliber …“ entfernt (Kaliber steht im Auswahlfeld); `weaponInfo` nur noch für Hinweise (alte Waffe, keine Stammdaten).
- **MantisX:** Einstellungen → neuer Abschnitt „Funktionen“, Schalter „MantisX (Sensor-Daten)“, Standard aus, je Gerät (IndexedDB-Meta `mantisEnabled`). Karte nur bei Training/DryFire und nur wenn freigeschaltet oder der Eintrag schon `sensor` hat. DryFire jetzt ebenfalls per Häkchen; „Neu“/„Als Vorlage“ übernehmen `sensor` nur bei aktivem Schalter.
- Entwürfe (Ist vs. A vs. B) mit dem Nutzer abgestimmt: gewählt **A (Karten nach Thema)** + Auswahlpunkte links vom Namen, untereinander.

## Relevante Dateien
- `src/views/backup.html` (`backupDbLocalBody`): neue Zähler `backupCountAuthority`, `backupCountProfiles`, `backupCountShooter`, `backupCountClubs`; `src/js/ui/backup.js` `renderBackupView` (Zähler mit `toLocaleString('de-DE')`). E2E `share.spec.js` prüft alle Zähler.
- `src/views/backup.html`: `backupData`/`backupDataBody` umschließt `backupJson` + `backupShare` (jetzt `h3`, Karte `bg-tactical-950`); `src/js/ui/backup.js`: `setSectionSummary('backupData', …)`. Hinweise in `dialogs.html`, README, `docs/Speicherkonzept.md` auf „Einstellungen → Daten → …“. E2E: `backup`, `share`, `about`, `backupReminder` öffnen erst „Daten“.
- `src/index.html`: `headerDbStatus` entfernt; `src/js/ui/editor.js`/`ui/sessions.js`: `updateGlobalCounters` samt Aufruf entfernt (#91).
- `src/views/editor.html`: `#panelSetup` neu – Karten `weaponCard`, `scoringCard` (+ `scoringCardTitle`, `shotCountWrap`), `resultCard`, `sensorBlock` (Checkbox `#inputSensor`), `notesCard` (`competitionReportLabel` = Kartentitel). `competitionFields` ist nur noch das Namensfeld. Entfernt: `inputFormatShotCount`/`formatShotCountWrap`, `sensorButtons`, `sensorToggleWrap`, `inputSensorTraining`.
- `src/js/ui/discipline.js`: `ensureSessionTypeButtons` (Auswahlpunkte), `renderDisciplineUI` (Sichtbarkeit je Karte, Schuss-Hinweis je Fall), `pickDiscipline` (sensor nur mit Freigabe).
- `src/js/core/constants.js`: `SESSION_TYPE_PICKER_ORDER`; `SESSION_TYPES` ohne `hint`, `notesLabel` → `notesTitle` (Bewerbsbericht/Notiz).
- `src/js/ui/sensor.js`: nur Häkchen, einheitliche Rückfrage „MantisX-Daten entfernen?“.
- `src/js/ui/storage.js` (`setMantisEnabled`), `src/js/store.js` (`mantisEnabled`), `src/js/main.js` (laden), `src/js/ui/backup.js` + `src/views/backup.html` (Abschnitt `backupFeatures`, `#toggleMantis`).
- `src/js/ui/editor.js`: `weaponInfo` ohne Icon-Text.
- Tests: `e2e/helpers.js` (`enableMantis`), `e2e/sessionTypes.spec.js` (angepasst + „Setup: Art-Auswahl in 3 Spalten …“). README (Setup, MantisX).

## Entscheidungen & verworfene Ansätze
- „Daten“ bündelt Datei-Export/-Import (Backup, Stammdaten teilen); Cloud-Abgleich und Datenbanken bleiben eigene Überpunkte. IDs `backupJson`/`backupShare` unverändert.
- App-Kopf ohne Zähler/DB-Info (Wunsch des Nutzers, irrelevant).
- Feste Kartenfolge statt Felder je Art an eigener Stelle; ein einziges Schusszahl-Feld (`inputShotCount`) für alle Fälle.
- MantisX-Freigabe nur je Gerät (wie „Nach dem Speichern anbieten“), nicht im Backup/Cloud-Abgleich; vorhandene Daten bleiben immer sichtbar (kein Datenverlust).
- Reihenfolge `SESSION_TYPE_IDS` (Filter, Listen, Nachweis) unverändert; nur die Auswahl im Setup folgt `SESSION_TYPE_PICKER_ORDER`.
- Verworfen: Vorschlag B (kompakt, 2 Felder je Zeile), Art-Leiste mit Punkt über dem Namen, eine Zeile mit 5 Optionen (passt am Handy nur mit 10,5 px).
- Bisherige gelten: Siegerehrungs-Schusszahl zählt nicht in Summen; Tagebuch-Sortierung am selben Tag; ein Verlaufseintrag je Ansicht; eigenes Firebase-Projekt je Nutzer, Verschlüsselung Pflicht; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): „Wächter“-Verlaufseintrag, eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export, feste Navigationsleiste unten.

## Offene Punkte & bekannte Bugs
- Neues Setup nur in Tests/Screenshots geprüft, nicht auf dem echten Handy; 320-px-Displays kürzen zwei Art-Namen.
- MantisX-Karte verschwindet nach Abwählen bei ausgeschalteter Freigabe erst beim nächsten Neuzeichnen (z. B. Art-Wechsel).
- Training hat weiterhin kein Notizfeld (Grafik ohne Ablauf zeigt leeren Notiz-Kasten).
- Bewerb ohne Ablauf: Grafik-Kasten unten heißt „NOTIZ“; Ergebnis fließt nicht in die Analyse.
- Zurück-Taste nicht auf echtem Android (PWA) geprüft; Dialog auf der Startseite + Zurück schließt die App.
- Siegerehrung: keine Munition wählbar; nicht mit Cup-Runden verknüpft.
- Auto-Abgleich nur mit Emulator getestet; voller Abgleich liest alle Cloud-Dokumente; kein Status-Symbol im App-Kopf; Abgleich zählt nicht als Backup.
- Namensgleiche Stammdaten mit verschiedener ID nur gemeldet. Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen. Papierkorb ohne „Rückgängig“; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- Unverändert offen: Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline (Service Worker), Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Setup aller Arten auf dem Handy prüfen; MantisX unter Einstellungen → Funktionen einschalten, falls genutzt.
- Danach: Status-Symbol im App-Kopf (`ui/cloudSync.js`, `sync.pending`), Lesezeiger über `serverTime` in `listRecords`, Abgleich als Backup werten.

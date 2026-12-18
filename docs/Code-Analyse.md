# Code-Analyse: Doppelungen, Schönheitsfehler, verschiedene Lösungswege

Stand: 2026-12-18. Ganzer Code in `src/` (126 JS-Module, ca. 26.500 Zeilen) geprüft. Lint fehlerfrei, alle Unit-Tests
grün, wörtlich kopierte Blöcke nur 0,5 % (jscpd). Die Doppelungen stecken in kleinen Hilfsfunktionen und in Abläufen,
die an mehreren Stellen verschieden gelöst sind. Zeilenangaben beziehen sich auf den Stand der Analyse und können sich
verschoben haben.

Status: ✅ erledigt · ⏳ offen · ❓ Entscheidung nötig

## Übersicht der Pakete

| Paket | Inhalt | Status |
|---|---|---|
| A | Fehler F1–F5 | ✅ PR #181 |
| Löschen | Einheitlicher Ablauf (Sperre, Rückfrage, „Rückgängig“) – aus Punkt 3.2 | ✅ PR #182 (Stammdaten) + Folge-PR (Einträge, Messpunkt, Editor) |
| B | Hilfsfunktionen zusammenlegen (Abschnitt 2), tote Exporte entfernen | ⏳ |
| C | Eine Tabelle für die Stammdaten-Schlüssel + gemeinsame `sanitize…List` | ⏳ (berührt die Datenkonsistenz-Regeln) |
| D | Grafik-Bausteine: gemeinsame Box mit Reiter, `FONT`-Tabelle | ⏳ (Screenshots vorher/nachher nötig) |
| E | Stil und Begriffe: Tailwind-Klassen, „Aktivität“ oder „Eintrag“ | ⏳ |
| 3.1 | Backup-Import geänderter Stammdaten: X / Y / Z | ❓ |

Empfohlene Reihenfolge danach: Entscheidung 3.1 → B → C → D → E.

## 1. Echte Fehler – ✅ alle behoben (PR #181)

| # | Fehler | Lösung |
|---|---|---|
| F1 | Escape schloss die Formulare für Scheibe, Optik, Kombination nicht (`ui/events.js`) | Formular-Liste je Ansicht vollständig |
| F2 | Escape schloss die Stammdaten-Vorschau (`sharedImportModal`) nicht | Escape nutzt die Fenster-Liste aus `ui/backButton.js` |
| F3 | Escape dreimal verschieden (`backButton.js`, `events.js`, eigener Handler in `record.js`) | Nur noch `closeTopOverlay()`; sonst offene Formulare der Ansicht; `record.js`-Handler entfernt |
| F4 | Tausendertrennung uneinheitlich („12.345“ gegen „12 345“, `de-DE`/`de-AT`) | `formatCount()` in `core/format.js` überall |
| F5 | `escapeHtml(0)` lieferte leeren Text (`str \|\| ''`); eigene Kopie `esc` in `dopeCard.js` | `String(str ?? '')`; Kopie entfernt |

## 2. Doppelungen – ⏳ Paket B (bzw. C)

| Was | Kopien | Wo |
|---|---|---|
| `clean(v, max)` wortgleich | 7 | `core/`: `optics`, `combos`, `masterdata`, `authority`, `targets`, `ranges`, `people` |
| `sanitize…List` (doppelte Namen entfernen, doppelte IDs neu vergeben, sortieren), fast gleich | 7 | Waffen, Wertungsmodi, Stände, Vereine, Optiken, Munition, Scheiben → **Paket C** |
| Stammdaten aus der DB laden (8 Schlüssel samt Prüfung) | 2 | `src/js/main.js:86`, `src/js/ui/cloudSync.js:353` → **Paket C** |
| Speichern mit Fehler-Toast | 4 | `persist` (`ui/master/common.js`), `persistCustomAmmo` (`ui/ammo.js`), Kopie in `ui/entryDope.js:130`; `saveCombos` in `ui/ballistics/dope.js` nutzt seit dem Lösch-PR bereits `persist` |
| Heutiges Datum „JJJJ-MM-TT“ | 4 | `core/model.js:20`, `ui/ballistics/dope.js:21`, `core/ballistics/dopeCard.js:13`, `core/record.js:86` |
| Datum „TT.MM.JJJJ“ / „TT.MM.“ neben `formatShortDate` | 4 | `dope.js` (`dayText`), `dopeCard.js:12`, `setupCards.js` (`shortDate`), `home.js:108` |
| Zahl mit Komma einlesen (`replace(',', '.')`) | 14 | über `core/` verteilt; `optics.toNumberOrNull` gibt es schon |
| `num()` für CSV-Importe, dazu `round`/`mean` | 3 | `mantisImport.js:100`, `mantisShots.js:22`, `laserImport.js:17` |
| `clampInt` | 2 | `core/scoring.js:24` = `core/targets.js:22` (`int`) |
| ID erzeugen | 2 | `core/targets.js:28` baut `createId()` nach |
| `fillSelect()` mit vier verschiedenen Parameterlisten | 4 | `master/optics.js:53`, `master/combos.js:62`, `proof.js:179`, `logbook.js:44` |
| Auswahlfeld mit „(nicht in den Stammdaten)“ | 3 | `editor.js` (Waffe, Stand), `ammo.js` |
| `plural()` | 2 | `home.js:20`, `importUndo.js:106`; dazu 47 Stellen `n === 1 ? … : …` direkt im Text |
| Teilen-Menü, sonst Download | 2 | `ui/storage.js:98` (JSON), `ui/ballistics/dopeCardExport.js:82` (PNG) |
| Zahlen formatieren neben `format.js` | 3 | `competition.js:52` (wie `formatHitFactor`), `sensor.js:228` (wie `formatSeconds`), `setupCards.js` `decimal` (wie `formatPlain`) |
| Fehlertext im Formular | 2 | `setAmmoFormError` = `setError` aus `master/common.js` |
| Grafik-Box mit Reiter | 4 | `canvas/header.js:120`, `report.js:60`, `activity.js:46`, `plot.js:38`; schon auseinandergelaufen (nur `header.js` mit Glanzkante/Rahmen) → **Paket D** |

## 3. Gleiche Abläufe, verschieden gelöst

1. ❓ **Zusammenführen – was gewinnt, ist je Weg verschieden** (wichtigster Punkt):
   - Backup, Einträge: neuerer Stand gewinnt.
   - Backup, Stammdaten: Gerät gewinnt, nur neue Datensätze kommen dazu (`mergeMasterList`).
   - Backup, Abgleich: Auswahl von Hand (V4). Schütze: nur wenn auf dem Gerät keiner angelegt ist.
     Einstellungen: nur die auf dem Gerät noch nicht gesetzten.
   - Stammdaten-Datei: Vorschau mit Häkchen. Cloud: neuerer Stand laut Änderungsprotokoll.

   Folge: Eine auf einem anderen Gerät geänderte Waffe kommt über das Backup **nicht** an, ein geänderter Eintrag schon.
   **Entscheidung offen:** X = so lassen (Gerät gewinnt) · Y = neuerer Stand gewinnt wie bei Einträgen ·
   Z = Vorschau mit Häkchen wie bei der Stammdaten-Datei.
2. ✅ **Löschen** – jetzt überall gleich:
   - Stammdaten (PR #182, `core/masterRemoval.js`, `confirmRemoveMaster`): gesperrt nur, wenn sonst ein anderer
     Datensatz unbrauchbar würde (Waffe/Optik/Munition in Kombination, Scheibe in Wertungsmodus); sonst Rückfrage mit
     Anzahl betroffener Einträge, danach „Rückgängig“ im Hinweis (10 s).
   - Folge-PR: gemeinsamer Helfer `deleteWithUndo` (`ui/dialogs.js`) auch für Einträge, „Tagebuch leeren“
     (Rückgängig holt aus dem Papierkorb), Messpunkt, „Alle Treffer leeren“, MantisX-Durchgang (✕, ohne Rückfrage);
     Editor-Rückfragen mit Knopf „Treffer entfernen“.
   - Bewusst anders: endgültig löschen / Papierkorb leeren, Cloud-Daten löschen, Abmelden, Projekt entfernen.
3. ⏳ **Fehler beim Speichern:** mal Toast (`persist`), mal nur `console.warn` (`record.js:155`), mal stumm verschluckt
   (`calcState.js:30`); die Schalter in `ui/storage.js` fangen ihn gar nicht ab.
4. ⏳ **Dialoge:** 12 Fenster mit je eigenem `open…`/`close…`, mal Callback (`openConfirm`), mal Promise
   (Wetter-Dialog). Klick auf den Hintergrund schließt nicht alle gleich.
5. ⏳ **Formulare lesen/füllen:** mal Feldtabelle (`people`, `ranges`, `ammo`), mal Feld für Feld (`targets`, `optics`,
   `combos`, `weapons`). Bearbeitungs-ID mal im `store` (`weaponEditId` …), mal im Modul (`proof.js` `editId`).
6. ⏳ **Ereignisse verbinden:** teils zentral in `events.js` (auch Ballistik, Sensor, Import-Rückgängig), teils eigene
   `bind…Events` in `main.js`.
7. ⏳ **Grafiken teilen:** Schusstafel über Teilen-Menü; Trainingsgrafik, Bewerbsbericht, Trefferbild nur Download.

## 4. Schönheitsfehler – ⏳ Pakete B, D, E

- **11 tote Exporte** (nirgends verwendet): `VELOCITY_UNITS`, `FORMAT_PRESETS`, `describeLaserTarget`,
  `TWIST_DIRECTIONS`, `weaponTypeLabel`, `isCeremony`, `resetMantisImport`, `resetLaserImport`, `isMasterSectionOpen`,
  `setMasterSectionOpen`, `currentStack`. Dazu ca. 140 Exporte, die nur in ihrer eigenen Datei gebraucht werden. → B
- **Begriffe:** „Aktivität“ (132×) und „Eintrag“ (284×) meinen dasselbe; dazu „Session“ in Texten, teils beides in
  einem Satz. → E
- **Tailwind:** Feldbeschriftung 116-mal wortgleich im HTML; Eingabefeld-Klasse 7-mal kopiert mit eigenem Vorsatz
  (`ammo-form-input`, `optic-form-input` …); zwei Stile für Klapp-Köpfe (passt zu „Stil-Standard Teil 2“). → E
- **Canvas:** Schriften nur in `activity.js` als `FONT`-Tabelle, sonst über 40-mal als Text; Farben fest im Code statt
  Tailwind-Palette. → D
- **Ablage:** Munition in `ui/ammo.js` statt `ui/master/`; `shareOrDownloadJson` in `storage.js` statt neben
  `triggerBlobDownload` in `export.js`; Klasse `master-toggle` auch für Editor-Karten. → B

## Arbeitsweise für die nächsten Pakete

- Je Paket ein PR gegen `main` (CLAUDE.md), vorher Konzept-Karte (außer der Nutzer verzichtet ausdrücklich).
- Verhalten bleibt in B gleich; Prüfung über Lint, Unit-Tests, volle E2E-Suite.
- Paket C ändert, wie Stammdaten geladen werden → Datenkonsistenz-Checkliste (DB · Backup · Sync · Ausgaben · Tests · Doku).
- Diese Datei nach jedem Paket aktualisieren (Status-Spalte).

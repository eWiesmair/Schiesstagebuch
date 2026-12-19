# Code-Analyse: Doppelungen, Schönheitsfehler, verschiedene Lösungswege

Stand: 2026-12-18. Ganzer Code in `src/` (126 JS-Module, ca. 26.500 Zeilen) geprüft. Lint fehlerfrei, alle Unit-Tests
grün, wörtlich kopierte Blöcke nur 0,5 % (jscpd). Die Doppelungen stecken in kleinen Hilfsfunktionen und in Abläufen,
die an mehreren Stellen verschieden gelöst sind. Zeilenangaben beziehen sich auf den Stand der Analyse und können sich
verschoben haben.

Status: ✅ erledigt · ⏳ offen · ❓ Entscheidung nötig · ➖ bewusst so gelassen

**Stand der Umsetzung (2026-12-19, nach PR #197):** Pakete A, Löschen, B, C, E, D sowie 3.1, 3.4, 3.6 und 3.7 sind
umgesetzt, dazu die Reste „Exporte“ (#190), „Kaliber“ (#191), „Startseite + Zurück-Taste“ (#196) und „Kleinkram“ (#197).
3.1 (Variante Z, Abgleich-Dialog) ist für JSON-Backup (#192), Stammdaten-Datei/Vorlage (#194) und Cloud-Abgleich (#195)
fertig. 3.5 (Formulare) ist entschieden und geht im Umbau „Stammdaten: Detailseite und Formulare“ auf (3 PRs; ① #199 und ② erledigt). Die Liste steht am Ende unter
[Offene Punkte](#offene-punkte).

## Übersicht der Pakete

| Paket | Inhalt | Status |
|---|---|---|
| A | Fehler F1–F5 | ✅ PR #181 |
| Löschen | Einheitlicher Ablauf (Sperre, Rückfrage, „Rückgängig“), aus Punkt 3.2 | ✅ PR #182 (Stammdaten) + #183 (Einträge, Messpunkt, Editor) |
| B | Hilfsfunktionen zusammenlegen (Abschnitt 2), tote Exporte entfernen, Speicherfehler (3.3) | ✅ PR #184 |
| C | Eine Tabelle für die Stammdaten-Schlüssel + gemeinsame `sanitize…List` | ✅ PR #185 |
| E | Stil und Begriffe: Tailwind-Bausteine; Begriff **„Eintrag“ überall** (Nutzer, 2026-12-18) | ✅ PR #186 |
| D | Grafik-Bausteine: eine Box mit Reiter **im Stil der Kopf-Grafik** (Nutzer, 2026-12-18), Schriften/Farben an einer Stelle | ✅ PR #187 |
| 3.1 | Zusammenführen: Z = Abgleich-Dialog mit Häkchen (Nutzer, 2026-12-19) | ✅ JSON-Backup (#192), Stammdaten-Datei/Vorlage (#194), Cloud-Abgleich (#195) |
| 3.6 | Ereignisse verbinden: jeder Bereich `bind…Events`, Liste in `main.js` | ✅ PR #188 |
| 3.7 | Grafiken teilen: PNG-„Speichern“ wie Backup (Handy Teilen-Menü, PC Download; Nutzer, 2026-12-18) | ✅ PR #189 |
| 3.4 | Dialoge: `ui/modal.js` für alle Fenster; Hintergrund schließt nicht, ✕ überall, Zurück/Escape = Abbrechen (Nutzer, 2026-12-19) | ✅ PR #193 |
| 3.5 | Formulare lesen/füllen, öffnen/speichern → Umbau „Stammdaten: Detailseite und Formulare“ (Nutzer F1–F5, G1–G4) | ⏳ ① Vorschlagsliste ✅ · ② Feld-Anordnung ✅ · ③ Detailseite + Formular-Baustein |
| Reste | Exporte nur für die eigene Datei · Scheiben-Kaliber fehlend = 9 mm · Startseite + Zurück-Taste · Kleinkram (Hinweis „Stand der Vorlage“, „Aktivität“ in Kommentaren/Testnamen) | ✅ PR #190 · #191 · #196 · #197 |

Reihenfolge laut Nutzer (2026-12-18): **B → C → E → D**, danach **3.6 → 3.7 → Exporte → Kaliber**, ohne Konzept-Karte; Fragen nur bei Unklarheit.
Danach (2026-12-19): 3.1 und 3.4 mit Konzept-Karte und Nutzerentscheiden; dann Cloud-Abgleich → Zurück-Taste (C) → Kleinkram (D).

## 1. Echte Fehler – ✅ alle behoben (PR #181)

| # | Fehler | Lösung |
|---|---|---|
| F1 | Escape schloss die Formulare für Scheibe, Optik, Kombination nicht (`ui/events.js`) | Formular-Liste je Ansicht vollständig |
| F2 | Escape schloss die Stammdaten-Vorschau (`sharedImportModal`) nicht | Escape nutzt die Fenster-Liste (seit 3.4: offene Fenster in `ui/modal.js`) |
| F3 | Escape dreimal verschieden (`backButton.js`, `events.js`, eigener Handler in `record.js`) | Nur noch das oberste Fenster (heute `dismissTopModal()` in `ui/modal.js`, 3.4); sonst offene Formulare der Ansicht; `record.js`-Handler entfernt |
| F4 | Tausendertrennung uneinheitlich („12.345“ gegen „12 345“, `de-DE`/`de-AT`) | `formatCount()` in `core/format.js` überall |
| F5 | `escapeHtml(0)` lieferte leeren Text (`str \|\| ''`); eigene Kopie `esc` in `dopeCard.js` | `String(str ?? '')`; Kopie entfernt |

## 2. Doppelungen – ✅ Pakete B, C und D

Umsetzung Paket B:
- `core/util.js` (neu): `createId`, `parseDecimal` (Komma/Punkt), `csvNumber`, `roundTo`, `mean`, `clampInt`.
- `core/format.js`: `cleanText`, `plural`, `toIsoDate`, `formatDayMonth` (dazu vorhandene `formatShortDate`, `formatPlain`, `formatHitFactor`, `formatFixed`).
- `ui/dom.js`: `addOption`, `fillSelect`, `addCurrentOption`/`CURRENT_OPTION` („… (nicht in den Stammdaten)“).
- `ui/persist.js` (neu): `persist(key, value)` – Speichern mit Fehlerhinweis überall (auch Einstellungen, Trainingsnachweis-Optionen, Rechner-Eingaben, vorher teils still).
- `ui/export.js` `shareOrDownload(blob, name, title)` für JSON-Backup, Stammdaten-Datei und Schusstafel-Bild.
- Munition: Liste/Formular nach `ui/master/ammo.js`; `ui/ammo.js` nur noch Auswahl im Editor.
- 37 Mehrzahl-Texte `${n} ${n === 1 ? … : …}` → `plural()`; übrige Fälle (z. B. „bleibt/bleiben“) bewusst so gelassen.
- Bewusst nicht zusammengelegt: Parser mit eigener Vorverarbeitung (Gewicht „gr“, Geschwindigkeit mit Tausendertrennung, Bewerbsergebnis mit Tausenderpunkt, Kaliber-Text); `round` über `toFixed` in `combos.js`/`truing.js` (andere Rundung bei ,5).
- ✅ Nachgezogen (PR #191, Nutzer 2026-12-18): `sanitizeTarget` machte aus fehlendem Kaliber 4 mm (leer = Untergrenze); jetzt Standard 9 mm. Gespeicherte Werte (auch 4 mm) bleiben.

Umsetzung Paket C:
- `core/masterLists.js` (neu): `MASTER_LISTS` (Meta-Schlüssel = Feld im store → `sanitize`), `readMasterData(getMeta)`.
  (Das Zusammenführen beim Backup-Import, `mergeBackupMasterList`, ist seit 3.1/PR #192 durch den Abgleich-Plan `core/backupPlan.js` ersetzt.)
- Start (`main.js`) und Cloud-Neuladen (`ui/cloudSync.js` `reloadFromDb`) lesen über `readMasterData`; Backup-Import (`ui/backup.js` `applyImport`) schreibt je Liste aus der Tabelle.
- Wertungsmodi/Scheiben werden beim Start jetzt zusammen mit den übrigen Stammdaten gelesen (vorher erst nach den Einträgen; die Einträge brauchen sie dabei nicht).
- `tests/dataConsistency.test.js`: prüft jetzt Tabelle ↔ `SYNC_LIST_KINDS` und je Liste mit einem gültigen Datensatz, dass der Backup-Import ihn übernimmt (vorher nur Text-Suche nach `dbSetMeta('…'`; seit #192 über Plan und Auswahl des Abgleich-Dialogs).
- Bewusst nicht in der Tabelle: Schützendaten (ein Datensatz, eigener Meta-Schlüssel), Teilen-Kategorien (`share.js`, eigene Auswahl und private Felder), Import-Rückgängig (arbeitet generisch über `SYNC_LIST_KINDS`).

Umsetzung Paket D:
- `core/canvas/style.js` (neu): `FONT` (feste Schriften der Kästen), `font(weight, size, family)`, `COND`/`SANS`, `COLOR`
  (die wiederkehrenden Farben mit Bedeutung: Text, Zusatz, Beschriftung gold/grau, Ergebnis, Hervorhebung, Titel, Eckdaten, Strafe),
  `drawPanel(c, { x, y, w, h, label, tabWidth })` (Kasten mit Reiter, Glanzkante, Rahmen am Reiter) und `drawValue` (Kennzahl-Spalte).
- Alle vier Kästen nutzen `drawPanel`: Gesamtstatistik (`header.js`), Bewerbsbericht (`report.js`), Eckdaten/Durchgänge (`activity.js`),
  Trefferbild (`plot.js`, schmalerer Reiter). Kennzahl-Spalten in `header.js` und `activity.js` über `drawValue`.
- Keine Schriftangabe mehr als Text in `core/canvas/` (vorher über 40-mal), alles über `FONT`/`font()`.
- Pixelvergleich vorher/nachher: Ergebnisgrafik (Training, Bewerb) gleich; Bewerbsbericht, Trefferbild, Siegerehrung,
  Weiterbildung, DryFire ändern sich nur im Reiter-Streifen (Glanzkante + Rahmen am Reiter, wie gewünscht).
- ➖ Schusstafel (`core/ballistics/dopeCard.js`) bleibt eigen: Druckvorlage mit eigener Schrift und hellem Hintergrund.
- ➖ Farben bleiben Canvas-Werte in `COLOR`, nicht die Tailwind-Palette (Canvas kann Tailwind-Klassen nicht lesen; Werte stimmen nicht 1:1 überein).
  Einmalige Farben (Scheibe, Icons, Treffer-Kacheln, Rundenfarben) bleiben bei ihrem Bild.

Ausgangslage (Spalte Status = heute):

| Was | Kopien | Wo | Status |
|---|---|---|---|
| `clean(v, max)` wortgleich | 7 | `core/`: `optics`, `combos`, `masterdata`, `authority`, `targets`, `ranges`, `people` | ✅ B `cleanText` |
| `sanitize…List` (doppelte Namen entfernen, doppelte IDs neu vergeben, sortieren), fast gleich | 7 | jetzt `sanitizeList` in `core/util.js` (Kombinationen ohne Namensprüfung) | ✅ C |
| Stammdaten aus der DB laden (8 Schlüssel samt Prüfung) | 2 | jetzt `readMasterData` (`core/masterLists.js`) in `main.js` und `ui/cloudSync.js` `reloadFromDb`; Backup-Import seit #192 über `core/backupPlan.js` | ✅ C |
| Speichern mit Fehler-Toast | 4 | `persist` (`ui/master/common.js`), `persistCustomAmmo` (`ui/ammo.js`), Kopie in `ui/entryDope.js:130`; `saveCombos` in `ui/ballistics/dope.js` nutzt seit dem Lösch-PR bereits `persist` | ✅ B `persist` |
| Heutiges Datum „JJJJ-MM-TT“ | 4 | `core/model.js:20`, `ui/ballistics/dope.js:21`, `core/ballistics/dopeCard.js:13`, `core/record.js:86` | ✅ B `getTodayIso` |
| Datum „TT.MM.JJJJ“ / „TT.MM.“ neben `formatShortDate` | 4 | `dope.js` (`dayText`), `dopeCard.js:12`, `setupCards.js` (`shortDate`), `home.js:108` | ✅ B |
| Zahl mit Komma einlesen (`replace(',', '.')`) | 14 | über `core/` verteilt; `optics.toNumberOrNull` gibt es schon | ✅ B `parseDecimal` (➖ Parser mit eigener Vorverarbeitung) |
| `num()` für CSV-Importe, dazu `round`/`mean` | 3 | `mantisImport.js:100`, `mantisShots.js:22`, `laserImport.js:17` | ✅ B `csvNumber` |
| `clampInt` | 2 | `core/scoring.js:24` = `core/targets.js:22` (`int`) | ✅ B |
| ID erzeugen | 2 | `core/targets.js:28` baut `createId()` nach | ✅ B |
| `fillSelect()` mit vier verschiedenen Parameterlisten | 4 | `master/optics.js:53`, `master/combos.js:62`, `proof.js:179`, `logbook.js:44` | ✅ B `ui/dom.js` |
| Auswahlfeld mit „(nicht in den Stammdaten)“ | 3 | `editor.js` (Waffe, Stand), `ammo.js` | ✅ B `addCurrentOption` |
| `plural()` | 2 | `home.js:20`, `importUndo.js:106`; dazu 47 Stellen `n === 1 ? … : …` direkt im Text | ✅ B (37 Stellen; ➖ Rest wie „bleibt/bleiben“) |
| Teilen-Menü, sonst Download | 2 | `ui/storage.js:98` (JSON), `ui/ballistics/dopeCardExport.js:82` (PNG) | ✅ B `shareOrDownload` |
| Zahlen formatieren neben `format.js` | 3 | `competition.js:52` (wie `formatHitFactor`), `sensor.js:228` (wie `formatSeconds`), `setupCards.js` `decimal` (wie `formatPlain`) | ✅ B |
| Fehlertext im Formular | 2 | `setAmmoFormError` = `setError` aus `master/common.js` | ✅ B |
| Grafik-Box mit Reiter | 4 | `canvas/header.js:120`, `report.js:60`, `activity.js:46`, `plot.js:38`; schon auseinandergelaufen (nur `header.js` mit Glanzkante/Rahmen) | ✅ D `drawPanel` |

## 3. Gleiche Abläufe, verschieden gelöst

1. ✅ **Zusammenführen – was gewinnt, war je Weg verschieden** (wichtigster Punkt). Entschieden: **Z**, Abgleich-Dialog
   mit Häkchen, grundsätzlich keine automatische Entscheidung (Nutzer, 2026-12-19; MantisX/Laser-Import außen vor).
   - ✅ **JSON-Backup (PR #192):** `core/backupPlan.js` + gemeinsamer Dialog `ui/sharedImport.js`, je Bereich (Einträge,
     alle Stammdaten, Schütze, Einstellungen): neu angehakt, „Backup neuer“ angehakt, „Gerät neuer“/„Unterschied“ nicht,
     „Nur hier“ bleibt, nichts wird gelöscht. Messpunkte und MantisX-Löschliste immer ergänzt. Backup-Format 2 mit
     Änderungszeiten `changedAt`.
   - ✅ **Stammdaten-Datei und Vorlage:** gemeinsame Vergleichslogik `core/importPlan.js` (Feldnamen, Werte, Unterschiede,
     Sortierung, Zählzeile) für `share.js` und `backupPlan.js`; „Nur hier“-Zeilen, gleiche Zählzeile wie beim Backup;
     geänderte bleiben vorausgewählt (E1).
   - ✅ **Cloud-Abgleich (PR #195):** automatisch nur Eindeutiges; „beide geändert“ und Cloud-Löschungen warten (⚠N, Hinweis einmal
     je Sitzung) auf den Dialog bei „Jetzt abgleichen“ (`core/cloudPlan.js`). Basis `c` im Änderungsprotokoll erkennt
     „beide geändert“; Hochladen prüft die Cloud vorher (Transaktion, `sync-conflict`). Ohne Häkchen gilt der Stand dieses
     Geräts überall (D1–D4 je A).

   Vorher: Backup-Einträge neuerer gewinnt, Backup-Stammdaten Gerät gewinnt (eine anderswo geänderte Waffe kam **nicht**
   an), Abgleich der Kombinationen eigener Dialog (V4), Schütze nur wenn leer, Einstellungen nur ungesetzte; Stammdaten-Datei
   mit Häkchen; Cloud neuerer Stand laut Änderungsprotokoll.
2. ✅ **Löschen** – jetzt überall gleich:
   - Stammdaten (PR #182, `core/masterRemoval.js`, `confirmRemoveMaster`): gesperrt nur, wenn sonst ein anderer
     Datensatz unbrauchbar würde (Waffe/Optik/Munition in Kombination, Scheibe in Wertungsmodus); sonst Rückfrage mit
     Anzahl betroffener Einträge, danach „Rückgängig“ im Hinweis (10 s).
   - Folge-PR: gemeinsamer Helfer `deleteWithUndo` (`ui/dialogs.js`) auch für Einträge, „Tagebuch leeren“
     (Rückgängig holt aus dem Papierkorb), Messpunkt, „Alle Treffer leeren“, MantisX-Durchgang (✕, ohne Rückfrage);
     Editor-Rückfragen mit Knopf „Treffer entfernen“.
   - Bewusst anders: endgültig löschen / Papierkorb leeren, Cloud-Daten löschen, Abmelden, Projekt entfernen.
3. ✅ **Fehler beim Speichern** (Paket B, `ui/persist.js`) – vorher: mal Toast (`persist`), mal nur `console.warn` (`record.js:155`), mal stumm verschluckt
   (`calcState.js:30`); die Schalter in `ui/storage.js` fangen ihn gar nicht ab.
4. ✅ **Dialoge** (PR #193, Nutzerentscheide 1C, 2A, 3A, E1 A, E2 A, 2026-12-19): ein Baustein `ui/modal.js` (`showModal`,
   `hideModal`, `dismissTopModal`) für alle 13 Fenster. Tippen auf den Hintergrund schließt keines mehr (vorher 9 von 13);
   geschlossen wird über ✕ oben rechts (in jedem Fenster, Klasse `modal-close`), Abbrechen, Zurück-Taste oder Escape.
   Zurück-Taste/Escape/✕ einer Rückfrage = „Abbrechen“ (`onCancel`, z. B. „Fortsetzen“ → Editor; vorher nur der Knopf).
   Fokus geht nach dem Schließen auf den öffnenden Knopf zurück (vorher nur in 4 Ballistik-Fenstern). Die feste Liste
   `OVERLAYS` in `ui/backButton.js` ist durch den Stapel offener Fenster ersetzt. Callback statt Promise bleibt –
   die Analyse irrte: kein Fenster nutzt Promise (der Wetter-Dialog wartet nur intern auf den Standort).
5. ❓ **Formulare lesen/füllen, öffnen/speichern:** Details und Entscheidung unter [Offene Punkte](#offene-punkte).
6. ✅ **Ereignisse verbinden** (PR #188): Regel „jeder Bereich verbindet seine Bedienelemente selbst“ – `bind<Bereich>Events()`
   im Modul des Bereichs, `main.js` ruft alle aus einer Liste (`BIND_EVENTS`) auf; Unterbereiche ruft ihr Bereich auf
   (Stammdaten → Waffen …, Eintrag → MantisX-Schüsse, Cloud → Abgleich). Die Sammeldatei `events.js` (vorher Editor,
   Tagebuch, Statistik, Backup, Export, Rückfrage und Tastatur gemischt) ist aufgeteilt: `editorEvents.js` (Editor inkl.
   Tastatur und Warnung beim Schließen), `bindExportEvents` (`export.js`), `bindDialogEvents` (`dialogs.js`),
   `bindLogbookEvents`, `bindStatsEvents`, `bindBackupEvents`; `events.js` behält Navigation und Escape. Verhalten gleich.
   Vorher: teils zentral in `events.js` (auch Ballistik, Sensor, Import-Rückgängig), teils eigene `bind…Events` in `main.js`.
7. ✅ **Grafiken teilen** (PR #189, Nutzerentscheid „Speichern wie Backup“): „Speichern“ für Ergebnisgrafik, Bewerbsbericht
   und Trefferbild (PNG-Dialog und Vollbild) läuft über `shareOrDownload` – am Handy Teilen-Menü (z. B. „Bild sichern“,
   Fotos, Drive, Messenger), am PC Download-Ordner; gleich wie JSON-Backup, Stammdaten-Datei und Schusstafel. Keine neuen
   Knöpfe. Die Bilder werden beim Öffnen vorbereitet, damit das Teilen-Menü noch im Antippen startet (iPhone).
   Vorher: Schusstafel über Teilen-Menü, die übrigen Grafiken nur als Download (Test verlangte „kein Teilen“).

## 4. Schönheitsfehler – B ✅, E ✅, D ✅

- ✅ **11 tote Exporte** entfernt (B): `VELOCITY_UNITS`, `FORMAT_PRESETS`, `describeLaserTarget`,
  `TWIST_DIRECTIONS`, `weaponTypeLabel`, `isCeremony`, `resetMantisImport`, `resetLaserImport`, `isMasterSectionOpen`,
  `setMasterSectionOpen`, `currentStack`. → B
- ✅ **Exporte nur für die eigene Datei** (PR #190): 151 Funktionen/Konstanten ohne `export` (werden nur in ihrer
  Datei gebraucht, auch nicht in Tests), `isAuthorityFormOpen` und `isAmmoFormOpen` entfernt (gar nicht benutzt).
  Prüfung: Skript sucht jeden exportierten Namen in `src/`, `tests/`, `e2e*/`, `scripts/`; Lint meldet keine unbenutzten Funktionen.
- ✅ **Begriffe** (E): alle sichtbaren Texte, README und KI-Anleitung sagen „Eintrag“ (z. B. „Neuer Eintrag“, „dieses Eintrags“); MantisX-„Sessions“ bleiben (Begriff von MantisX); im Trainingsnachweis „die oben aufgeführten Termine“ statt „Aktivitäten“ (Einträge kann man nicht „wahrnehmen“). Code-Kommentare und Testnamen seit PR #197 ebenfalls (109 Stellen; nur ein historischer Knopfname in `docs/Speicherkonzept.md` bleibt). Vorher: „Aktivität“ (132×) und „Eintrag“ (284×) meinen dasselbe; dazu „Session“ in Texten, teils beides in
  einem Satz. → E
- ✅ **Tailwind** (E): `@layer components` in `src/styles.css`: `field-label` (116×), `field-input` + Hintergrund `bg-tactical-900/950` (101×), `collapse-head` (Abschnitt, 14×) und `collapse-row` (Zeile, 17×); Haken `master-toggle/-chevron/-summary` → `collapse-toggle/-chevron/-summary` (auch Editor-Karten und Einstellungen). Pixelvergleich vorher/nachher: gleich (außer Texten). `hover:text-gold-200` entfernt (Farbe gibt es nicht, war wirkungslos). Seltene Feld-Varianten (andere Schrift/Platzhalterfarbe) bewusst so gelassen. Vorher: Feldbeschriftung 116-mal wortgleich im HTML; Eingabefeld-Klasse 7-mal kopiert mit eigenem Vorsatz
  (`ammo-form-input`, `optic-form-input` …); zwei Stile für Klapp-Köpfe (passt zu „Stil-Standard Teil 2“). → E
- ✅ **Canvas** (D): Schriften und wiederkehrende Farben an einer Stelle (`core/canvas/style.js`). Vorher: Schriften nur in
  `activity.js` als `FONT`-Tabelle, sonst über 40-mal als Text; Farben fest im Code.
- ✅ **Ablage** (B, außer `master-toggle` → E): Munition in `ui/ammo.js` statt `ui/master/`; `shareOrDownloadJson` in `storage.js` statt neben
  `triggerBlobDownload` in `export.js`; Klasse `master-toggle` auch für Editor-Karten (→ E: jetzt `collapse-toggle`).

## Offene Punkte

Einziger offener Punkt der Analyse – ⏳ **3.5 Formulare**, entschieden (Nutzer 2026-12-19, Entwurf
https://claude.ai/artifact/U5WozX4WpqnmYah7xv7rRi): F1 A eigene Detailseite je Datensatz, „Bearbeiten“ auf derselben Seite;
F2 A für alle 9 Listen (gemeinsamer Formular-Baustein); F3 A Feld-Regel (Beschriftung einzeilig, Einheit im Feld, Erklärung
darunter, ausgrauen statt ausblenden; Optik „Vergrößerung von – bis ×“); F4 A eigene Vorschlagsliste; G1 A Liste nur „›“,
Löschen auf der Detailseite; G2 A nach Speichern zurück zu den Details; G3 A Rückfrage „Änderungen verwerfen?“; G4 A
„Verwendet in“ auf der Detailseite, zuklappbar, zu. Umsetzung in 3 PRs: ① Vorschlagsliste ✅ (`ui/suggest.js` statt
`<datalist>`, 8 Felder) · ② Feld-Anordnung ✅ (`.field-affix`/`.field-suffix`/`.field-hint`/`.field-off`, `setFieldOff`;
Optik-Zeile „Vergrößerung“, Einheiten im Feld, Erklärungen darunter, ausgrauen statt ausblenden) · ③ Detailseite + Formular-Baustein. Befund (Stand 2026-12-19 nachgeprüft): Betroffen sind 9 Formulare
mit gleichem Ablauf „öffnen → füllen → prüfen → speichern → Liste neu → Hinweis → sichern“: Waffen, Optiken, Munition,
Kombinationen, Scheiben, Wertungsmodi, Schießstände, Vereine/Schütze (`ui/master/*.js`) und Behördenkontakte (`ui/proof.js`).
- **Lesen/Füllen verschieden:** Feldtabelle in `people`, `ranges`, `ammo`, `proof`; Feld für Feld in `weapons`, `optics`,
  `targets`, `combos`, `profiles`. Waffen (Kaliber-Chips, Läufe) und Optiken (Zahlen/Winkel mit Einheit) passen nicht in eine
  einfache Tabelle.
- **Ablauf je Formular nachgebaut:** `open…Form`/`close…Form`/`save…Form` je ~15–25 Zeilen fast gleich (Datensatz suchen,
  Bearbeitungs-ID merken, Titel „Neu/bearbeiten“, Fehler leeren, Bereich aufklappen, Formular zeigen, Fokus; beim Speichern
  Namensdoppel prüfen, Liste ersetzen/ergänzen, schließen, neu zeichnen, Hinweis, `persist`).
- **Bearbeitungs-ID:** 8× im `store` (`weaponEditId` …), 1× im Modul (`proof.js` `editId`).
- **Kleine Verhaltensunterschiede (sichtbar):** Enter speichert in 7 Formularen, nicht bei Scheiben und Wertungsmodi; ins Bild
  gescrollt wird nur bei Munition, Schießständen, Vereinen/Schütze, Behördenkontakten (sonst kann das Formular am Handy
  außerhalb des Bildes aufgehen).

Erledigt (bei 3.4 gefunden, älter):
- ✅ **Startseite + Zurück-Taste** (PR #196, Nutzer C1 A / C2 A, 2026-12-19): solange dort ein Fenster offen ist, liegt ein
  vorübergehender Verlaufseintrag dahinter (`guardModal`/`releaseModalGuard` in `ui/navHistory.js`, aufgerufen aus
  `ui/modal.js`); Zurück schließt das Fenster wie ✕/Abbrechen. Ohne Fenster verlässt Zurück die App wie bisher.

Kleinere Reste:
- ➖ Bewusst so gelassen: Parser mit eigener Vorverarbeitung, `toFixed`-Rundung in `combos.js`/`truing.js`, seltene
  Eingabefeld-Varianten, Schützendaten/Teilen-Kategorien außerhalb von `MASTER_LISTS`, eigene Schusstafel-Gestaltung.

Weitere offene Punkte außerhalb dieser Analyse (Funktionen, Prüfung am Handy) stehen in `HANDOFF.md`.

## Arbeitsweise

- Je Paket ein PR gegen `main` (CLAUDE.md), vorher Konzept-Karte (außer der Nutzer verzichtet ausdrücklich).
- Umbauten ohne Verhaltensänderung prüfen über Lint, Unit-Tests, volle E2E-Suite; bei Oberfläche/Grafik Pixelvergleich vorher/nachher.
- Änderungen an Datenstrukturen → Datenkonsistenz-Checkliste (DB · Backup · Sync · Ausgaben · Tests · Doku).
- Diese Datei nach jedem Paket aktualisieren (Status-Spalte, Offene Punkte).

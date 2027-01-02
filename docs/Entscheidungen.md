# Entscheidungen

Was dauerhaft gilt: Entscheidungen, Verworfenes und Bauregeln, nach Bereich sortiert. **Vor Arbeiten an einem Bereich dessen
Abschnitt lesen.** Der aktuelle Arbeitsstand steht in [HANDOFF.md](../HANDOFF.md), Offenes in [Offene-Themen.md](Offene-Themen.md),
welche Datei was macht in der [README](../README.md#struktur).

- Neues in den passenden Abschnitt, mit Grund und Datum. Gilt etwas nicht mehr: ändern oder löschen, nicht beides stehen lassen.
- „Verworfen“ und „abgelehnt“ heißt: dem Nutzer nicht erneut anbieten, außer es gibt einen neuen Grund.
- Steht es schon in einem anderen Dokument unter `docs/`, genügt ein Verweis.

## Allgemein und Bedienung

- Verworfen: Tailwind 3 → 4 (kein Nutzen, große Umstellung); JS/CSS in Einzeldateien ausliefern; Auto-Merge.
- Konzepte grafisch, keine ASCII-Skizzen.
- Vorschläge abgelehnt (Nutzer 2026-12-25): Munitionsbestand (Pflege zu aufwendig, bei IPSC keine genauen Schusszahlen); Bestleistung/Ziel je
  Disziplin (eher uninteressant).
- Neuer Auswahl-Knopf = Klasse `chip` + `setChipOn` (`ui/dom.js`), Kachel mit Häkchen = `check-tile`; keine eigenen Farben. Volles Gold nur für
  Aktionen. Ausgenommen: Status-Farben, Reiter „Treffer/Angaben“, Eintragsart, Wind-Uhr, Tabellenzeilen (Nutzer 2026-12-25).
- Knöpfe (Nutzer 2026-12-29, A): Höchstens ein goldener Knopf je Karte (`.set-card`/`.set-list`), keine Pflicht. Golden mit Symbol = Hauptaktion der Karte
  (wofür man sie öffnet: abrufen, kopieren, sichern, importieren, verbinden). Grau ohne Symbol = Ausweichweg („Manueller Import“, „Antwort einfügen“), Nebenaktion
  (Anzeigen, Abbrechen, Erledigt, Text kopieren), Prüfen/Fehlerbehebung, „Verbindung beenden“. Wechselt die Rolle je Zustand: `setButtonRole`, Beschriftung mit
  Symbol: `setButtonText` (`ui/dom.js`). Geprüft: `tests/buttons.test.js`, `expectButtonRule` (`e2e/helpers.js`). Verworfen: ein goldener Knopf je Seite (die
  Karte „KI-Auftrag“ sah je Seite anders aus), Entscheidung von Fall zu Fall.
- Fenster immer über `showModal(id, { dismiss })`/`hideModal(id)`, ✕ mit `class="modal-close"`. Tippen auf den Hintergrund schließt nicht
  (Fehltipps verwerfen Eingaben); eine Rückmeldung beim Tippen daneben ist verworfen.
- Escape = Zurück-Taste. Verworfen: feste Navigationsleiste unten; ein einzelner „Wächter“-Eintrag im Verlauf (Chrome überspringt ihn).
- Neue Ansicht = Titel in `VIEW_TITLES` (`ui/router.js`) + `registerView` im `bind…Events` des Moduls. „Wenn offen, neu zeichnen“ immer über
  `refreshView`, nie über Import der Ansicht.
- App-Kopf (Nutzer 2026-12-25): Cloud-Status als Wolke, Zustand nur über die Farbe (grün/gelb/rot, offline grau durchgestrichen, weil das am Stand
  ohne Netz normal ist). Keine Zahlen und keine Zeichen in den Symbolen, „klein und kompakt“; Einzelheiten stehen im Titel. Stil
  `.header-icon` (`styles.css`). Verworfen: Zeichen in der Wolke.
- App-Symbol im Kopf 32 px wie das Cloud-Symbol (Nutzer 2027-01-02). Erste Karte 12 px unter dem Kopf: Ansichten mit ausgeblendeten
  Kästen vor der ersten Karte (Startseite, Ballistik) nutzen `flex flex-col gap-4` statt `space-y-4`, sonst zählt der Abstand des
  ausgeblendeten Kastens mit.
- Neuer Hinweis im App-Kopf = `registerHeaderHint` im `bind…Events` des Bereichs, nur solange etwas ansteht; `ui/headerHints.js` importiert keinen
  Bereich. Hinweise erscheinen erst nach dem Start (`startHeaderHints`), sonst schaltet der Start nach dem Antippen auf die Startseite zurück.
- Rechtliches (Nutzer 2026-12-26): Alle Rechte vorbehalten, private Nutzung kostenlos. Im Vermerk steht nur „eWiesmair“, Kontakt über GitHub, kein Name oder
  Wohnort. Wortlaut in App (`views/backup.html`), `LICENSE` und README gleich halten. Verworfen: Open Source (MIT); privates Repo (GitHub Free schaltet die
  Seite ab, Tests kosten Kontingent, der App-Code bleibt im Browser lesbar).
- Neue Bibliothek oder Schrift = Eintrag in `scripts/licenses.mjs` + Zeile in „Verwendete Software“, sonst bricht der Build ab. Neuer Dienst, der Daten bekommt =
  Zeile in „Datenschutz“. Bei Wetterwerten steht der Link zu Open-Meteo (CC BY 4.0); auf Bildern der Name.
- Bewusst nicht umgebaute Stellen im Code: [Code-Analyse-2.md](Code-Analyse-2.md), Einträge mit ➖.

## Startseite

- Reihenfolge: Erfassen (+ Ballistik) · Termine · Tagebuch · Analyse · Nachweis · Verwalten. Erfassen zuerst, Kennzahlen als Zeilen statt
  Spalten und unter der Analyse (Nutzer 2026-12-25).
- Gruppe „Auswerten“ entfernt (Nutzer 2026-12-25): Tagebuch, Analyse und Nachweis öffnet „Alle ›“, nie eine Kachel oben. Deshalb bleiben die Überschriften
  immer stehen, auch in der leeren App und bei „Aus“. Fällige Fristen zeigt nur das Symbol im App-Kopf. Titel der Einträge einzeilig (zweizeilig abgelehnt).
- Analyse-Block: zuletzt geschossene Disziplinen mit genug Daten statt „meiste Daten“; Kurve statt kleiner Scheibe; Disziplinen nicht selbst wählbar
  (bei Bedarf in `core/homeOptions.js` ergänzen).
- Noch keine Einschätzung: nur der Hinweis. Verworfen: einzelne Waffe mit „noch x Einträge“ (verwirrte), „Am weitesten: … 2 von 6“,
  Block ausblenden.
- Zeile „Stammdaten“: fester Text, was drin ist (Nutzer 2026-12-26). Verworfen: Anzahl Waffen und Stände (braucht keiner), Text nur bei fälliger Reinigung,
  gar kein Text.

- Einstellungen → Startseite (Nutzer 2026-12-29): Termine, Tagebuch und Analyse sind einstellbar; Nachweis ausblendbar verworfen. Die Anleitung erklärt alle Blöcke und die
  Symbole im App-Kopf: Kommt ein Block oder Symbol dazu, dort (`settingsInfoHome`) ergänzen.

## Einträge und Treffer

- `importShotLink` behält seinen eigenen Ablauf: Er setzt den offenen Eintrag oft fort und springt im Editor nicht nach oben.
- `ui/editorChange.js` bleibt getrennt von `ui/editorSession.js`: Setup und Ablauf brauchen nur die Bausteine, nicht das Speichern.
- Trefferbild: Rechnen und Texte in `core/plotEdit.js` (Unit-Tests), der Dialog zeichnet nur und meldet Eingaben. Tastenfeld und
  Tastatur-Zuordnung liegen beide im Kern, damit sie nicht auseinanderlaufen.
- **Grenzfälle durchklicken** (Nutzer 2026-12-29, E1–E3 je A): Kachel mit offenem Grenzfall gelber Rahmen und Punkt, bestätigt grün, Ringfarbe
  bleibt (verworfen: ganze Kachel einfärben; nur den Punkt). Auswahl-Rahmen weiß statt gold. „Grenzfälle prüfen“ + nach jeder Wertwahl zum
  nächsten offenen, auch in die nächste Runde. Bestätigung gespeichert als `shotPlots[].ok` (nur `true`, nur bei Grenzfällen, damit sich
  bestehende Einträge für den Abgleich nicht ändern); kein neues Datenformat, weil ältere Versionen nur das Kennzeichen verlieren.
- **Fehlende Treffer nachtragen** (Nutzer 2026-12-30, E1–E3 je A): Nach dem Foto-Import schafft ein Tipp in einer vollen Runde selbst Platz (`makeRoom` in
  `core/plotEdit.js`): erst freie Felder der Runden des Fotos, dann wächst der Ablauf, aber nur, wenn der Eintrag vorher leer war. Der Treffer bleibt in seiner
  Serie: Eine einzelne Runde wächst, statt in die nächste leere Runde auszuweichen, denn die gehört zur nächsten Serie. Verworfen: jedes Mal nachfragen.
  „+ Neuer Treffer“ gilt für einen Tipp (verworfen: Fadenkreuz mit „Hier setzen“). Zoom bis 6× (`core/plotView.js`), der Fangbereich vorhandener Treffer
  schrumpft mit; keine Pfeile zur Feinkorrektur. Zoom, Ausschnitt und Knopf werden nicht gespeichert.
- **Runde löschen** (Nutzer 2027-01-01, F1–F2 je A): Knopf „Runde 03 löschen“ im Tastenfeld für die gewählte Runde, statt des Hinweises „Automatisch weiter“.
  Anlass: Die KI hängt bei vollem Eintrag eine Runde an, „Ablauf verkleinern“ entfernt aber immer die letzte. Verworfen: einzelnen Schuss aus dem Ablauf nehmen;
  ✕ an jeder Runde (schmalere Kacheln, Fehltipps). „Rückgängig“ fügt nur die Runde wieder ein, inzwischen eingetragene Treffer bleiben (`core/rounds.js`).
- **Fehlschuss** (Nutzer 2026-12-30): Wert 0 ohne Lage (`countMisses` in `core/shotPlot.js`), kein neues Feld; gilt deshalb auch für ältere Einträge und das Tastenfeld.
  0 mit Lage ist ein Loch neben den Ringen und zählt als Treffer mit Lage. Leeres Feld = undefiniert, keine Nachfrage beim „Übernehmen“. Angabe auch im
  Eintrag und auf dem Trefferbild-PNG, weil „1 ohne Lage“ den Fehlschuss als Treffer mitzählte. Treffpunkt und Streuung rechnen nur mit Löchern.
- **Wertung „Streuung“ mit Rasterscheibe** (Nutzer 2027-01-02, E1–E8 je A): eigene Wertungsart `group` mit Streukreis statt Punkten (`core/spread.js`), nur mit
  Rasterscheiben (E2; verworfen: auch auf Ringscheiben). Ergebnis ist der Ø Streukreis aller Runden, dazu die beste Runde (E1; verworfen: nur die beste Runde,
  ein Streukreis über alle Treffer). Eingabe nur auf der Scheibe, kein Tastenfeld (E3): In `rounds` steht `T` für einen Treffer genau dann, wenn es eine Lage in
  `shotPlots` gibt (`syncGroupRounds`), `0` = Fehlschuss ohne Lage. mm groß, MOA klein, mrad in den Eckdaten; ohne lesbare Distanz nur mm (E4).
  Ein Ergebnisbild mit Scheibe und allen Runden statt Trefferbild-PNG (E7). Keine Umrechnung zwischen Streuung und den anderen Wertungsarten: Beim Wechsel werden
  Treffer und ein eingetragenes Gesamtergebnis geleert. Fehlt die Rasterscheibe im Eintrag, gilt die Vorlage.
  - Datenformat 24: ältere App-Versionen übernehmen solche Einträge und Wertungsmodi aus der Cloud erst nach dem Update, aus einem Backup lesen sie sie als Ringwertung.
  - Analyse (E5): mittlerer Abstand zum Treffpunkt der Runde, je Runde × √(n/(n−1)), nach Treffern gewichtet (`measureRounds`), kleiner = besser
    (`lowerIsBetter`), „gleich“ bis 10 % Unterschied. Verworfen: Streukreis, weil er mit der Schusszahl wächst. Der „Ø Abstand“ in den Eckdaten des Eintrags
    ist dieselbe Zahl. Beim Zeichnen gerechnet, nichts Neues gespeichert. Jede Rasterscheibe ist eine eigene Disziplin.
  - Angetippter KI-Link mit Raster (`isGridLink`) öffnet das Trefferbild im Tagebuch (E6), im Fleck-Assistenten wird er eingefügt. Ringe und Streuung stehen nie
    im selben Eintrag: Hat der offene Eintrag schon Treffer der anderen Art, entsteht ein neuer (`acceptsLinkShots`).
  - Scheibenkarten auch mit Streuung, Kürzel `STR`; der KI-Auftrag nennt sie mit der Kennung der Rasterscheibe.
- Die ID des Wertungsmodus wird in Einträgen nicht nachgeführt (anders als Waffe/Munition/Schießstand in `core/refs.js`): Zuordnung immer über
  `findProfileForState`, Zählen nur über `countSessionsWithProfile`. DryFire/Weiterbildung zählen nur bei gleicher ID (zeigen keine Wertung).
- Ablauf bis 20 Runden × 30 Schuss (Nutzer 2026-12-26, vorher 20). Höchstens 10 Schuss je Zeile, in der Eingabe und im Ergebnisbild. Verworfen: im Ergebnisbild
  bei vielen Runden eine Zeile zu lassen, obwohl die Kacheln dort größer wären (z. B. 6 × 20). Datenformat 13, weil ältere App-Versionen ab dem 21. Schuss abschneiden.
- **IPSC-Stages** (Nutzer 2026-12-28): ein Eintrag je Match oder Training, darin `stages` (`core/stages.js`; Bewerb „Stage“, Training „Durchgang“). Schuss und
  Zeit genügen, Ziele, Treffer und Strafen sind freiwillig. Schüsse laut Zielen sind ein Vorschlag; eine eingetragene Zahl (von Hand oder von der Uhr) gilt überall.
  - E1 A: Hit Factor je Stage auch von Hand, geht vor. E3 A: Ergebnisbild eine Zeile je Stage, bei einer Stage mit Treffern das Raster (verworfen: zusätzlich
    ein Bild je Stage). E4 A: getrennt erfasste Einträge bleiben, kein Zusammenlegen.
  - Kein „Ablauf festlegen“ bei IPSC: Eine Stage ohne Ziele ersetzt es. Alte Einträge: eine Stage mit ihren Werten, ohne Ablauf die Zeile „Gesamt“ mit der
    Schusszahl. Umgewandelt wird beim Lesen (`getStages`), gespeichert erst beim nächsten Speichern des Eintrags: keine Änderung aller Einträge auf einmal.
    Unvollständig eingetragene alte Treffer behalten ihre alte Schusszahl (Feld `shots`), damit sich Summen und Nachweis nicht ändern.
  - `ipscTime`, `ipscNoShoots`, `ipscProcedurals` bleiben leer in jedem Eintrag stehen, sonst änderten sich alle anderen Einträge für den Abgleich.
  - „Neuer Eintrag“ und Karten übernehmen Ziele nur, wenn es genau eine Stage gibt: Die Ziele eines Matches zählten sonst gleich als Schüsse.
    „Als Vorlage“ übernimmt alle Stages.
  - Datenformat 14, weil ältere App-Versionen die Stages verwerfen.
- **Schießhand je Stage** (`HANDS` in `core/stages.js`, Nutzer 2026-12-31, E1–E2 je A): freiwillige Auswahl Beidhändig, Strong Hand, Weak Hand, Gemischt; Feld `hand`,
  fehlt ohne Angabe. Datenformat 19. Neue Werte nur ergänzen, IDs nie ändern.
  - E1 A: Bezeichnungen wie im Match, verworfen „Starke Hand / Schwache Hand“. E2 A: „Letzte wiederholen“ und „Als Vorlage“ übernehmen sie, „Neuer Eintrag“ und
    Karten nicht (sonst stünde nach einem Weak-Hand-Training ungewollt wieder „Weak Hand“); verworfen: nie übernehmen.
  - Ergebnisbild: hinter dem Namen der Stage, bei drei Spalten als Kürzel (SH, WH), bei einer Stage mit Zielen im Kopf. Verworfen: Vergleich in der Analyse nach Schießhand.
- **Anschlag bei Langwaffen** (`core/position.js`, Nutzer 2026-12-30, E1–E4 je A): Liegend, Sitzend, Kniend, Stehend, freiwillig, unter der Munition.
  - E2 A: ein Anschlag je Eintrag, bei einem Wechsel ein neuer Eintrag. Verworfen: Anschlag je Runde (mehr Eingabe, größerer Umbau). Der Nachweis zählt
    Trainings mit derselben Waffe am selben Tag weiter als einen Termin.
  - E4 A: im Ergebnisbild neben der Distanz. Nicht bei IPSC und nicht im Nachweis. Auf Scheibenkarten seit 2027-01-01 als Zusatz (siehe „Scheibenkarten und Scheibenfoto“, „Zusätze am Schlüssel“); vorher ausgeschlossen.
  - Das Feld `position` fehlt ohne Angabe ganz (wie `feeling`, siehe Analyse). Datenformat 16, weil ältere App-Versionen es beim Speichern verwerfen.
- **Auflage und bewegtes Ziel** (Nutzer 2026-12-31, E1–E4 je A): eigene Karte „Anschlag & Auflage“ mit Dropdowns statt Knöpfen (Listen des Nutzers in `core/position.js`).
  Datenformat 18. Neue Werte dort nur ergänzen, IDs nie ändern.
  - E1 A: Tagebuch-Liste mit eigener Zeile „Sitzend · Aufgelegt“, nur mit Angabe. Verworfen: Zeile 1 neben der Art (bei 360 px in 71 von 84 Fällen abgeschnitten),
    im Titel (ebenso bei langen Namen). Startseite unverändert.
  - Auflage hinten nur mit Auflage vorne (nicht bei Frei und Riemen). Kurzformen („Dreibeinstock“) für Liste, Bild und Analyse.
  - E3 A: ein Häkchen „Bewegtes Ziel“, ohne gilt statisch (verworfen: Auswahl „Statisch / Bewegt“). E4 A: „Zweipunkt-Stütze (Tripod)“ heißt „Dreibein / Stativ (Heckauflage)“.
- **Schüsse von der Uhr** (`core/watchLink.js`, Nutzer 2026-12-29): Link `#uhr?…`, nur IPSC. Statisches Training kommt nur über die KI-Bilderkennung
  (Treffer-Link); verworfen: ein Kennzeichen „Dynamisch/Statisch“ im Link.
  - E9 B: Steht im Eintrag schon eine Schusszahl, überschreibt die Uhr sie, mit „Rückgängig“ (verworfen: nur leere Stages füllen). Das Fenster sagt vorher,
    wie viele. Zuordnung nach der Reihenfolge, die Uhr kennt keine Namen.
  - Eine unlesbare Zahl verwirft den ganzen Link, sonst rückten die folgenden Schüsse zur falschen Stage.
  - Einstellungen → Funktionen → **Garmin** ist die Gruppe für alles zur Uhr, je Uhr-App eine Zeile mit eigener Seite („IPSC“, „Ballistik“ nur mit der Funktion Ballistik); weitere Apps kommen dort dazu.
    „Beispiel ansehen“ (IPSC) gibt es nur, solange Demo-Daten geladen sind (Nutzer 2026-12-29).
  - Die gewertete Zeit je Stage kommt vom Shot-Timer, nicht aus dem Link. Neu ist nur die Dauer des Eintrags (`duration`): Datenformat 15.

## Analyse

- IPSC mit mehreren Stages: ein Wert je Eintrag, alle Punkte ÷ alle Zeiten der Stages mit Hit Factor und Zeit (Nutzer 2026-12-28, E2 A). Verworfen: ein Wert je Stage,
  weil Stages zu verschieden sind.
- Disziplin = Waffe + Kaliber + Distanz + Scheibe + Punkte (1–10 + X und 1–11 getrennt), beim Anzeigen aus dem Eintrag gebildet, keine eigenen Datenfelder (Nutzer 2026-12-25).
- Innenzone als X bzw. als eigene Zahl (Nutzer 2027-01-01, E1–E4 je A): Die Lage hängt nicht von der Wertung ab, die Trefferlage zählt deshalb immer beide
  (gleicher Zeitraum: ab dem ersten gewählten bis vor den nächsten nicht gewählten Eintrag). Einstellungen › App › Analyse (`analysisOptions`, geteilt über Cloud und
  Backup): „Nur Trefferlage gemeinsam“ (Standard, Zahlen wie auf dem Zettel) · „Alles gemeinsam, Innenzone als eigene Zahl“ · „… als X“ (eine Disziplin,
  X ↔ höchster Ring + 1 umgerechnet, Hinweis „inkl. …, umgerechnet“). Texte ohne feste Zahlen (es gibt auch 1–11 + X und 1–12). Verworfen: Umschalter auf der
  Analyse-Seite (Liste springt um), Stufe „ganz getrennt“ (die Lage ist dieselbe).
- Übersicht (Nutzer 2027-01-02): Kacheln „Einträge“ und „Schüsse“ entfallen (zu viel Platz für wenig Info), dort steht eine Auswahl „Waffe + Kaliber“ wie die
  Überschriften (gerätebezogen nur bis zum Neustart, nicht gespeichert; „Schüsse je Waffe“ zeigt immer alle). Zeile: Distanz mit Anzahl, Anschlag, Scheibe mit beiden
  Wertungen „Präzision 1–11 | 1–10 + X“ (E1 C); „inkl. …, umgerechnet“ nur auf der Detailseite. Verworfen: eine kompakte Karte je Waffe, Titel über die volle Breite,
  Filter für Distanz und Scheibe, Waffen zum Antippen, Filter-Knopf wie im Tagebuch, Filter nach Kombination (die Optik steht nicht im Eintrag).
- Bei Langwaffen trennt auch der Anschlag die Disziplinen (Nutzer 2026-12-30, E3 A), sonst drückt stehend den Schnitt von liegend. Einträge ohne Angabe bleiben
  eine eigene Disziplin mit dem bisherigen Schlüssel. Verworfen: gemeinsame Disziplin mit Tabelle „Anschlag im Vergleich“.
- Dazu trennen Auflage vorne und bewegtes Ziel; die Auflage hinten nicht, sie steht als Vergleichstabelle (Nutzer 2026-12-31, E2 A). Verworfen: alle vier Angaben
  trennen (jede Kombination bräuchte wieder 6 Einträge).
- Streuung: Ø Abstand zum Treffpunkt der Runde, kleiner = besser (Nutzer 2027-01-02, E5 A; Abschnitt „Einträge und Treffer“, „Wertung Streuung“).
- Kein Gesamt-% über Waffen oder Disziplinen. Munition sowie Training und Bewerb zählen zur selben Disziplin (Vergleichstabelle bzw. Umschalter).
- Vergleich letzte 5 gegen 5 davor (6–9 Einträge: je die Hälfte).
- Trefferlage: mittlerer Abstand statt Streukreis (der wächst mit der Schusszahl). „Gewandert“ und „mittig gesetzt“ erst ab 15 Treffern und über
  dem Zufallsbereich (2,5 Standardfehler inkl. Schwankung zwischen Einträgen). Keine Ursachen nennen (z. B. „verrissen“). Einträge mit
  anderen Scheibenmaßen bleiben außen vor.
- Gefühl (Nutzer 2026-12-26, alles nach Empfehlung): Karte unter den Treffern, nur die fünf Gesichter, Anzeige in Eintrag und Analyse. Nicht gewählt:
  Frage beim Speichern, Karte im Setup, Stichworte (müde, nervös …), Anstrengung 1–10, Gesicht in der Tagebuch-Liste. Nicht auf Bildern und im
  Nachweis. Das Urteil „besser/schwächer“ bleibt davon unberührt; Texte nennen einen Zusammenhang, keine Ursache.
- Feld `feeling` fehlt ohne Angabe ganz: Ein leerer Wert würde die Prüfsumme aller älteren Einträge ändern (Abgleich hielte sie für geändert).

## Termine (Outlook-Kalender)

- Alles läuft über Outlook, die App liest nur (Nutzer 2026-12-25: nichts doppelt pflegen). Kein Anlegen, Ändern oder Erinnern in der App.
- Zugang über den veröffentlichten ICS-Link eines eigenen Kalenders. Verworfen: Microsoft-Anmeldung (braucht ein Entra-Verzeichnis, Zugang im
  Browser hält rund 24 Stunden). Kein fremder Zwischenserver (Proxy) für den Abruf: Er würde den ganzen Kalender sehen. Microsoft sperrt das Laden im Browser
  (kein CORS, am echten Link geprüft 2026-12-25), also kommt der Kalender über die GitHub-Ablage oder als gewählte Datei. Auch Firebase holt nichts ab (Cloud Functions nur im Blaze-Tarif).
- Titel `Typ - Schießstand - Name`, nur die ersten beiden „ - “ trennen; statt des Stands geht der ganze Schlüssel. Unbekanntes mit Hinweis zeigen, nie weglassen.
- Ohne scharfen Schuss (Weiterbildung, DryFire, Siegerehrung) darf der Stand fehlen: `Weiterbildung - Jagdkurs` (Nutzer 2026-12-26). Steht vor dem Namen ein unbekannter Ort,
  bleibt der Hinweis. Verworfen: ihn wie bei der Veranstaltung frei zu zeigen, dann fiele ein vertipptes Kürzel nicht mehr auf.
- Allgemeines (Weihnachtsfeier, Reinigungstag) heißt `Veranstaltung - Ort - Name`: steht nur da, startet keinen Eintrag, der Ort darf frei sein. Keine
  Sonderlösung für Titel ohne diese Schreibweise (Nutzer 2026-12-25). Datei wählen bleibt in den Einstellungen.
- Notiz (Nutzer 2026-12-26): je Eintrag ein durchgängiger Schlüssel mit Ablauf (`CS2-K-FSV-25-P10-3x10`); was dazwischen steht, ist egal. Grund: Die Zeilenumbrüche der
  Notiz kommen aus dem Kalender nicht an. Jeder Schlüssel zählt, auch zwei gleiche; jeder erfasste Eintrag deckt nur einen davon ab. Steht der Schlüssel aus dem Titel auch in der Notiz, ist es einer.
  Anderer Text in `/* … */`, Kürzel darin zählen nicht. Verworfen: `//` (ohne Zeilenumbruch bliebe offen, wo der Kommentar endet). Text ohne Zeichen bleibt stehen, mit
  Hinweis nur beim Termin, nicht in der Liste. Bisherige Schreibweise (`… 3x10`, `Bewerb 2:`, `Feld: Wert`) gilt weiter.
- Felder der Notiz gelten für alle Schlüssel, was im Schlüssel steht, geht vor. Gelesen wird beim Anzeigen, keine eigenen Datenfelder. Verstandenes verschwindet aus der Notiz,
  alles andere bleibt stehen und wird genannt. `Ablauf:` gilt für alle ohne eigenen. Verworfen: eigene Zeile unter dem Bewerb, dann gälte ein `Ablauf:` am Ende nur noch für den letzten.
- Zusätze in Titel und Notiz (Nutzer 2027-01-01, F1 B, F3 A, F5 A): Der Ablauf ist ein Zusatz (`…-P10/AB=3x10`, IPSC `/AB=8+4`); `…-P10-3x10` liest die App weiter. Ein Zusatz allein
  in der Notiz (`KH=LI AV=BP`, `AB=3x10`) gilt für alle Schlüssel ohne eigenen, einer am Schlüssel geht vor. Ein unzulässiger Zusatz (Anschlag bei Kurzwaffe oder IPSC, AH ohne Auflage vorne,
  unbekannter Wert) wird genannt und gilt nicht, der Rest des Schlüssels schon. Der KI-Auftrag für den Kalender schreibt nur noch die neue Form und nennt die festen Werte.
  `Wertung:` nimmt Kürzel oder Namen des Wertungsmodus; `Scheibe:` bleibt gleichbedeutend, weil es schon in Terminen steht.
- Oberfläche sagt „Kalender“, nicht „Outlook“ (die App kennt nur die .ics); Ausnahme: Weg zum Link (Outlook als Beispiel). Titel und Ort des Kalenders nur zeigen,
  wenn etwas nicht passt bzw. der Ort abweicht. Farbe der Art wie im Tagebuch: Bewerb und Siegerehrung gold, übrige `slate-400` (Nutzer 2026-12-26).
- Der Auftrag für die KI nennt nur Schießstände, keine Waffen oder Munition.
- Die Schreibweise erklärt eine eigene Seite hinter ⓘ (Nutzer 2026-12-26: als Kleintext in der Einstellung nicht lesbar). Feste Beispiele mit den Kürzeln der Demo-Daten;
  `tests/demo.test.js` prüft, dass die App jedes davon versteht. Verworfen: Beispiele aus den eigenen Kürzeln (mehr Aufwand, ohne Kürzel leer).
- Startseite: die nächsten Termine der Reihe nach, Anzahl einstellbar, Standard 3 (Nutzer 2026-12-29, E1/E2 je A). Verworfen: nächster Termin und nächster Bewerb
  (ein Training am selben Tag fehlte), letzte Zeile für den nächsten Bewerb freihalten. Zeile öffnet den Termin, am Tag selbst startet sie den Eintrag.
- Ein Termin, ein Eintrag (Nutzer 2026-12-30, E1/E2 je A): Der Eintrag merkt sich seinen Termin (Feld `appointment`, Datenformat 17, weil ältere App-Versionen es
  verwerfen). Neu angelegt wird nur, wenn es keinen gibt; Begonnenes geht im Editor weiter, Gespeichertes öffnet die Ansicht. Grund: Am Eintrag wurden Scheibe und
  Rundenzahl ausgebessert, der Termin bot dann einen neuen an. Ist die Notiz im Kalender geändert, zählt der passende Schlüssel, sonst die Stelle. Kopien, Vorlagen und
  gelöschte Einträge sind nicht verknüpft. Verworfen: nur besser raten (kein Datenfeld), vom Termin gleich in den Editor eines gespeicherten Eintrags.
- Einträge ohne Verknüpfung (früher, von Hand oder über eine Karte angelegt) erkennt die App an Tag, Art, Stand oder Name; bei mehreren Schlüsseln genügt für einen
  sonst offenen die gleiche Waffe. Dafür gilt ein zusätzliches freies Training mit dieser Waffe am selben Tag und Stand als der geplante Eintrag.
- Link und Schalter sind geteilte Einstellungen, die geholten Termine nicht: Sie sind eine Kopie, und jeder Abruf würde sonst alle Geräte abgleichen.
- Vergangene Termine bleiben 14 Tage im Zwischenspeicher, nur für Fotos von früher (Nutzer 2026-12-30); Liste, Startseite und Anzahl zeigen sie nicht.
- Termine werden bei jedem Abruf ganz ersetzt. Verschobenes und Gelöschtes stimmt damit ohne eigenen Abgleich.
- Zwei Anleitungen (Nutzer 2026-12-29): „Kalender verbinden“ (Outlook und Google Kalender) und „Termine eintragen“ (Schreibweise). Die Beispiele prüft `tests/demo.test.js`
  mit den Demo-Daten. Verworfen: eine lange Seite für beides.

## GitHub-Ablage

- Eigenes privates Repo je Nutzer (Nutzer 2026-12-25): So laufen keine Termine anderer über das Konto des Nutzers (Datenschutz). Öffentliche Repos lehnt die App ab.
- Verworfen: gemeinsames Google-Skript (Daten anderer im eigenen Konto), geheimer Gist (jeder mit dem Link liest mit), Automagic (nicht mehr gepflegt,
  Link öffnet die App sichtbar, Webserver öffnet einen Port), Raspberry Pi (Gerät muss laufen, GitHub holt selbst).
- Der Zeitplan läuft einmal am Tag, öfter ist nicht nötig (Nutzer 2026-12-25: der Kalender ändert sich selten).
- Auf Knopfdruck sofort (Nutzer 2026-12-26): Alle Knöpfe zum Holen schreiben einen Zeitstempel in `kalender.json`, das startet den Zeitplan. Gesperrt, solange der Lauf
  aussteht, keine weitere Pause. Von selbst (Öffnen der App) wird nur gelesen. Verworfen: Start über die Actions-Schnittstelle (`workflow_dispatch`), der Schlüssel bräuchte
  „Actions: write“ und müsste auf jedem Gerät neu gemacht werden. Der Zeitplan legt nur Geändertes ab; ob ein Lauf nichts fand oder fehlschlug, sieht die App daher nicht.
- Der Schlüssel darf nur *Contents* schreiben, keine Zeitpläne: Den Zeitplan legt der Nutzer über eine vorausgefüllte GitHub-Seite an. Ein Vorlage-Repo entfällt damit.
- Repo und Schlüssel sind gerätebezogen (`githubStore`), nie in Backup oder Cloud. Der Kalender-Link bleibt die geteilte Einstellung, die App legt ihn im Repo ab.
- Backup (Nutzer 2026-12-25): verschlüsselt mit dem Sync-Schlüssel, der aktuelle Schlüsselbund der Cloud liegt in der Datei bei, ohne Cloud eigenes Passwort;
  von selbst nach Änderungen, höchstens einmal am Tag; zählt für „Backup fällig“ als Backup; frühere Stände (Verlauf bei GitHub) über den Abgleich-Dialog.
- Neues Gerät (Nutzer 2026-12-25): Im Repo liegt nur die Firebase-Konfiguration. E-Mail, Anmelde-Passwort, Sync-Passwort, Repo und Schlüssel gibt man selbst ein.
  Verworfen: Zugangsdaten verschlüsselt im Repo, Schlüssel im QR-Code.
- Die App liest nur `termine.ics`, egal wer sie ablegt; ohne Kalender-Link löscht oder überschreibt sie die Datei nie.
- Eine Datei, die jedes Mal überschrieben wird: Der Verlauf hebt alle Stände auf. Vor dem Verschlüsseln wird gepackt, damit das Repo klein bleibt.
- Ohne Cloud gibt es keinen Knopf zum Ändern des Backup-Passworts; der Weg steht in `docs/GitHub-Ablage.md`.

## Scheibenkarten und Scheibenfoto

- Eine Karte = eine fertige Kombination. Gleicher Eintrag = gleicher Tag, Stand, Waffe, **Kaliber**, Distanz, Scheibe, Punkte; **Munition zählt nicht**
  (Nutzer 2026-12-23). Zweites Training am selben Tag: vorhandener Eintrag, Knopf „Stattdessen neuer Eintrag“.
- **Karte findet den Termin** (Nutzer 2026-12-30, E1–E4 je A; `core/cardEntry.js`): offener Eintrag → Tagebuch → Termin des Tages mit diesem Schlüssel → neues Training. Vorher
  wurde aus dem Bewerb ein Training ohne Namen und Ablauf. Passen mehrere und ist ein Termin dabei, fragt die App; der offene Eintrag geht ohne Frage weiter, bis seine
  Runden voll sind (verworfen: bei jedem Foto fragen; nie fragen und der Reihe nach füllen). Vom Foto gestartete Einträge sind mit dem Termin verknüpft wie von Hand gestartete. „Anderen Eintrag wählen“ im Trefferbild ist der Ausweg.
  Ein gestarteter, unveränderter Eintrag wird beim Wechsel nicht gespeichert: Das nächste Foto startet ihn neu aus dem Termin, leere Einträge bleiben nicht im Tagebuch.
  Termine ohne Schlüssel zählen nicht (verworfen: bei gleichem Stand Art und Name übernehmen, das wäre geraten).
- **Ein Schlüssel für alles** (Nutzer 2026-12-25): Waffe-Kaliber-Stand-Distanz-Wertungsmodus, fünf Teile (z. B. CS2-K-FSV-25-P10), aus Stammdaten →
  Kürzel zusammengesetzt, nicht von Hand änderbar. Ein Kürzel je Kaliber für alle Waffen; Wertungsmodi mit Scheibe P10, P11, S10, S11, LP10, LP11, LP12 (ein zweiter mit gleicher Wertung P10B). Munition hat ein Kürzel,
  gehört aber nicht zum Schlüssel. Keine QR-Etiketten für Waffe oder Munition.
- **Zusätze am Schlüssel** (Nutzer 2027-01-01, `core/keyExtras.js`): Anschlag und Ablauf als `KÜRZEL=WERT` hinter dem Schlüssel, getrennt mit `/`:
  `DB-308-DS-100-P10/AB=3x10/KH=LI/AV=BP`. Der Schlüssel selbst bleibt fünfteilig. Verworfen: fester sechster Teil (nicht erweiterbar), Trenner `|` (am Foto wie I/1, bricht
  Markdown-Tabellen) und `#` (beginnt im Link einen neuen Abschnitt), `:` (leicht verlesen, kollidiert mit `Feld:`). `/` und `=` gehen durch Link, QR-Code, Kalender und Foto.
  - Feste Kürzel der App, unter Stammdaten → Kürzel → „Zusätze“ zu lesen, nicht änderbar: KH Körperhaltung (LI SI KN HO ST RL), AV Auflage vorne (FR RI AU BA AN BR EG BP SG SS Z1–Z4),
    AH Auflage hinten (FR RB MP ST Z4), BZ bewegtes Ziel (J), AB Ablauf (nur in Terminen). Weitere Schlüssel und Werte kommen nach Bedarf dazu. Reihenfolge beim Lesen egal, geschrieben
    und verglichen wird in fester Reihenfolge; O/0 und I/1 gelten auch hier als gleich.
  - F2 A: Karte ohne Anschlag passt zu jedem Eintrag, Karte mit Anschlag nur zu Einträgen mit demselben Anschlag, je Feld, das die Karte festlegt. Gleiche Kombination mit
    anderem Anschlag ist eine eigene Karte. Anschlag nur bei Langwaffen und nicht bei IPSC, freiwillig (Formular „Anschlag & Auflage“).
  - F4 D (Druck): Zusätze als eine Zeile unter dem Schlüssel, beginnt mit `/` (die KI hängt sie so ohne Leerzeichen an), kleiner; Schlüssel und Zeile linksbündig; Klartext neben dem
    QR-Code, der dann 26 statt 31 mm groß ist. Ohne Zusatz bleibt die Karte wie bisher. Verworfen: Zusätze neben dem QR-Code (Variante A), in derselben Zeile wie der Schlüssel.
  - Datenformat 22: ältere App-Versionen verwerfen den Anschlag der Karte und entfernen `/` und `=` aus dem Kürzel.
- Stammdaten → Kürzel (Nutzer 2026-12-26): fehlende aller Arten oben und immer offen, vergebene je Art in einer Gruppe; Gruppen beim Öffnen der App zugeklappt,
  der Zustand wird nicht gespeichert. Jeder Wertungsmodus hat ein Kürzel (Vorschläge `IPMI`, `IPMA`, `FS`, `R10`); Ringe ohne Scheibe (`R10`) gelten nur in der
  Notiz eines Termins.
- **Karten auch für IPSC und Fallscheiben** (Nutzer 2026-12-26; vorher verworfen): Fallscheiben fünfteilig (CS2-K-FSV-10-FS), IPSC ohne Distanz (CS2-K-FSV-IPMI),
  weil die App dort keine speichert; eine trotzdem geschriebene Distanz zählt nicht. Kein Trefferbild: Der KI-Auftrag nennt diese Karten nicht, ein Treffer-Link
  öffnet nur den Eintrag. Datenformat 11, weil ältere App-Versionen Karten ohne Distanz verwerfen.
- Kürzel liegen in einer geteilten Einstellung (`shortCodes`), nicht als Feld an den Datensätzen: Sonst würden Vorlage, Stammdaten-Datei und
  die Formulare sie überschreiben. Die „Kennung“ der Scheibe (`code`, für `scheibe=` im Link) ist etwas anderes und nicht eindeutig.
- Kürzel, die sich nur durch O/0 oder I/1 unterscheiden, sind je Art gesperrt. Importierte doppelte bleiben, werden aber nicht geraten.
- Neue Runde bei vollem Eintrag und „Stattdessen neuer Eintrag“ nur mit Karte; ohne Karte bleibt der Ablauf des Treffer-Links.
- **Mehr Treffer als eine Runde** (Nutzer 2026-12-29, Sammelscheibe mit 61 Treffern, vorher nur die ersten 5 übernommen; 1–4 je A): Eintrag ohne Treffer → Frage
  „Auf N Schuss erhöhen (K Runden)“ (N = Treffer, höchstens 30) / „Bei 5 Schuss bleiben (M Runden)“; Rundenzahl genau wie nötig, auch kleiner. Der Reihe nach
  verteilt (letzte Runde unvollständig; verworfen: gleichmäßig). Mit Treffern keine Frage: in die folgenden leeren Runden, vorhandene nie überschrieben, ohne Karte
  keine neuen Runden. Link bis 600 Treffer (20 × 30), vorher 30; „ungültig“ heißen nur noch wirklich ungültige Angaben.
- Vor dem Wechsel zum Eintrag der Karte wird der offene Eintrag gespeichert, auch wenn er geändert, aber ohne Treffer ist. `datum=` ohne Karte sucht
  nicht im Tagebuch, sondern legt einen neuen Eintrag an, wenn der offene nicht von diesem Tag ist.
- Die KI liest das gedruckte Kürzel, nicht den QR-Code (Chat-KIs lesen QR-Codes nicht verlässlich). Der KI-Auftrag nennt nur Kürzel und Scheibe,
  nie Waffe oder Stand. Nach jeder neuen oder geänderten Karte muss er neu kopiert werden.
- **Karten drucken** (Nutzer 2026-12-26): Auswahl wie beim Trainingsnachweis, nur neue vorgewählt. „Neu“ = nie oder mit einem anderen Kürzel gedruckt (`printedAs`);
  gemerkt ab „Drucken / PDF“ bzw. PNG, weil der Browser einen Abbruch nicht meldet. Vorher kam Bogen 2 nur über den Knopf im Hinweis (10 Sekunden).
- **Kartengröße 85 × 55 mm nicht ändern** (Nutzer 2026-12-26: passt genau in seine Laminierfolie für Visitenkarten). Gedruckt wird nur der 170 mm breite Kartenblock,
  damit kein Browser die Seite verkleinert. Die Skalierung im Druckdialog kann die App nicht erzwingen, deshalb bleibt die PNG-Datei als zweiter Weg.
- Karten werden nicht geteilt (Stammdaten-Datei), weil persönlich.
- Name der Funktion: „KI-Trefferauswertung“ (Nutzer 2026-12-29, vorher „KI-Scheibenfoto“). Verworfen: „KI-Trefferanalyse“ (Verwechslung mit dem Bereich „Analyse“).
- Auftrag für die KI (Nutzer 2026-12-29, E2 A): Aufgabe · Scheiben · Vorgehen · Antwort · Link · Kontrolle. Genauigkeit vor Vollständigkeit: schlechtes Foto ohne Link zurückweisen,
  Unsicheres getrennt nennen, nichts ergänzen, um auf die Schusszahl zu kommen. Das Link-Format blieb gleich, ältere Aufträge gelten weiter.
- Foto über eine beliebige KI-App und einen Link. Verworfen: Aufruf der KI-Schnittstelle (Kosten, Schlüssel), eigener Server als Posteingang
  (bricht die Verschlüsselung), eigene Bilderkennung (fragil bei Pflastern).

## Stammdaten und Wartung

- **Scheibe und Wertung getrennt** (Nutzer 2026-12-26): Eine Scheibe beschreibt nur die Maße, die Punkte legt der Wertungsmodus fest: Innenzone als X oder als eigene
  Zahl, keine freien Punkte je Ring. Ohne Scheibe nur ein Höchstwert. Vorher gab es dieselbe Scheibe je Wertung einmal.
- Umstellung alter Daten (`core/scoringSplit.js`), an jedem Eingang: Start und nach dem Cloud-Abgleich (`ui/storeLoad.js`, vor dem Prüfen der Listen), Backup, Stammdaten-Datei,
  Papierkorb, Entwurf. Das Ergebnis hängt nur an Maßen und alten IDs, nicht an Reihenfolge oder Uhrzeit: Zwei Geräte kommen zum selben Stand, der Abgleich fragt nicht
  nach. `updatedAt` der Einträge bleibt. Der Schnappschuss „Import rückgängig“ wird dabei verworfen (alte Form). Der Code bleibt, solange es alte Backups gibt.
- Fehlte einer Karte der Wertungsmodus, wurde er angelegt; Kürzel ohne Wertungsmodus entfielen (stehen in der Übersicht).
- Wartung (Nutzer 2026-12-25): je Kaliber getrennt; nur „Reinigung“ setzt den Zähler zurück; Schüsse vom Tag der Wartung zählen als davor; immer
  „ca.“. Waffe mit einem Kaliber: alle Einträge zählen; Wechselsystem: Einträge ohne passendes Kaliber werden genannt, nicht mitgezählt.
- „Schüsse je Waffe“ in der Analyse und die Wartung zählen gleich, beide über `getWearShots` (`core/maintenance.js`): Training, Bewerb (auch ohne
  Ablauf) und Weiterbildung.
- **Übersicht und Seiten** (Nutzer 2026-12-31, E1 A, E2 B, E3 A): gegliedert wie die Einstellungen, je Liste eine Seite; Optiken, Absehen und Kombinationen in
  „Waffen und Munition“; „+ Neu“ nur auf der Seite der Liste. „Zurück“ führt dorthin, woher man kam. Verworfen: Sammelseiten mit Klapp-Karten (ein Schritt mehr),
  eine lange Seite mit Überschriften, eigene Gruppe „Ballistik“, „+ Neu“ in jeder Zeile der Übersicht.
- Detailseite (Nutzer 2026-12-19): Bearbeiten auf derselben Seite, nach dem Speichern zurück zu den Details, Rückfrage bei ungespeicherten
  Änderungen, „Verwendet in“ zugeklappt, in der Liste nur „›“.
- **KI-Munitionsdaten** (Nutzer 2026-12-29, E1–E7 A): Link `#munition?…` statt Importdatei (kein Herunterladen und Importieren). Der Link füllt nur das
  Formular, gespeichert wird mit „Speichern“ (verworfen: Abgleich-Dialog, sofort speichern). Gleiche Bezeichnung → Rückfrage „Vorhandene ergänzen“ / „Als
  neue Munition anlegen“; ohne Los im Link zählt auch die einzige Munition, die sich nur im Los unterscheidet. Ein Link je Munition. Die KI nimmt nur
  Herstellerangaben, nichts Geschätztes; die Quelle kommt als „Daten: … (KI)“ in die Bemerkung. Der Auftrag nennt die eigenen Kaliber und Hersteller
  (keine Waffen); die App übernimmt bekannte Schreibweisen zusätzlich selbst (`adoptSpelling`), damit ein älterer Auftrag weiter passt. Keine neue
  Datenstruktur: alle Felder gab es schon.
- **KI-Optikdaten** (Nutzer 2026-12-31): Link `#optik?…`, Ablauf wie KI-Munitionsdaten, Gemeinsames in `core/kiLink.js` und `ui/kiLink.js`. Verworfen: Optik-Katalog
  als JSON im Repository (jeder Nutzer soll seine Optik selbst anlegen können); die 4 Optiken im Code bleiben. Regeln, weil falsche Werte falsche Treffer ergeben:
  - Winkel ohne Einheit werden nicht übernommen; fehlen Bildebene oder Einheit, nennt sie der Hinweis (das Formular hat dort immer eine Vorgabe).
  - Ein eingebautes Absehen wird nur ausgewählt, wenn Hersteller, Einheit und Bildebene passen, bei Abdeckmaßen (4A-I) auch der Vergrößerungsbereich (`matchReticle`). Sonst bleibt der Name.
  - Vorhandene Optik: gleicher Name oder alle Wörter des kürzeren im längeren Namen; mehrere Treffer = keine. Beim Ergänzen bleiben Name und bekanntes Absehen.
  - Ballistik ausgeschaltet: Der Link fragt, ob sie eingeschaltet werden soll; die Zeile unter Funktionen ist dann ausgeblendet (wie Garmin → Ballistik).
- **Absehen als Stammdaten** (Nutzer 2026-12-31, E1–E5 A): eigene Liste `customReticles`, mehrfach verwendbar (E1), Datenformat 20; Zeichnung aus Bausteinen Skala, Fallpunkte, Windpunkte,
  Kreis, Balken, Punkt, sonst Hilfsraster (E2); eigener KI-Link neben dem für Optiken (E3); Häkchen „Mit der Herstellerzeichnung verglichen“, bis dahin zeigt der Rechner
  „Absehen ungeprüft“ (E4); die 4 eingebauten bleiben fest in der App und stehen in der Liste, „Als Kopie bearbeiten“ (E5).
  - Alle Maße ab der Mitte in der Einheit des Absehens; Höhe und Seite haben eigene Teilungen (Herstellerzeichnungen unterscheiden sich dort), damit „Kombiniert“ nur auf
    Striche rundet, die es gibt. Bildebene und Kalibrier-Vergrößerung stehen bei der Optik. Ohne Baustein: Entfernungsmesser, 1×-Ring; auch in Kopien eingebauter Absehen.
  - Optik → Absehen: `reticleId` (`ret_…`) und zusätzlich der Name. Löschen sperrt nicht (die Rückfrage nennt die Optiken), der Name bleibt; der Verweis bleibt stehen, damit
    „Rückgängig“ und ein späterer Abgleich ihn wieder auflösen. Beim Speichern werden Optiken, die nur diesen Namen haben (gleiche Einheit), verknüpft (`linkOptics`).
  - Der Rechner bekommt das Absehen über `resolvedOptic` (`ui/comboStore.js`, Feld `optic.reticle`, nie speichern); eingebaute weiter über `findReticle`. Fallpunkte gehen nur in mrad an die Uhr.
- **KI-Absehen** (Nutzer 2026-12-31, Teil 3, E3 A): eigener Link `#absehen?…` (`core/reticleLink.js`), die KI liefert ihn mit dem Optik-Link in einer Antwort; verbunden wird über den Namen
  (`absehen` im Optik-Link = `name` hier), die Reihenfolge ist egal. Kennt die App das Absehen schon (eingebaut oder eigenes, im Auftrag genannt), genügt der Optik-Link.
  - Nur Maße aus einer Maßzeichnung, nie aus einem Bild abgemessen oder von einem ähnlichen Absehen übertragen; ohne Zeichnung kein Absehen-Link. Maße ohne `einheit` werden ausgelassen.
  - Der Auftrag geht die Bauteile der Reihe nach durch; ein sichtbares, aber nicht bemaßtes Bauteil nennt die KI unter „Nicht gefunden“ (Nutzer 2026-12-31: der Leuchtpunkt fehlte still). Den Mittelpunkt nennt er auch „Leuchtpunkt“.
  - Das Häkchen „verglichen“ setzt nie der Link; ergänzt der Link ein vorhandenes Absehen mit abweichenden Werten, ist es wieder ungeprüft. Eingebaute Namen legen nichts an.
  - „Antwort einfügen“ mit beiden Links: erst das Absehen, nach dem Speichern die Optik (findet es dann über den Namen); „Abbrechen“ beim Absehen öffnet die Optik nicht.
- IDs der Detailseite heißen `item*`, nicht `record*` (kollidiert mit dem Trainingsnachweis). Gemeinsam ist nur der Ablauf (`ui/itemPage.js`); Lesen,
  Füllen und Prüfen der Felder bleibt je Formular.
- Ein-/Ausblenden nur für ganze Abschnitte, einzelne abhängige Felder ausgrauen. Einheit im Feld statt in der Beschriftung (brach zweizeilig um).
- Neue Stammdaten-Liste, alle Stellen (Vorlage: `targetCards`, #235):
  - Kern: `store.js`, `journal.js` (`SYNC_LIST_KINDS`), `masterLists.js` (`MASTER_LISTS`), `cloudSync.js` (Art + Beschriftung), `backup.js`,
    `backupPlan.js`, `importPlan.js` (Feldnamen), `cloudPlan.js` (`buildRefs`), `masterRemoval.js`.
  - Oberfläche: `ui/masterNav.js` (`MASTER_PAGES`), `ui/master.js`, `ui/master/common.js` (`DEPENDENTS`), `views/master.html` (Zeile, „+ Neu“, Seite), `item.html`, `backup.html` (`data-db-count`, Test).
  - Tests: `journal`, `masterRemoval`, `dataConsistency`, `e2e/record.spec.js` (Reihenfolge der Zeilen). Doku laut `CLAUDE.md`.

## Einstellungen, Sicherung und Cloud

- Eine Seite „Daten & Sicherung“ (Nutzer 2026-12-26) statt Sicherung, Cloud & Datenbank, GitHub-Ablage und Bereinigung: oben Zustand und „Jetzt sichern“,
  darunter die Bereiche. Verworfen: drei Zeilen nach Zweck in der Übersicht (kein Gesamtbild), nur das Backup zusammenlegen (Cloud und
  Bereinigung blieben verstreut).
- „Jetzt sichern“ macht alles Eingerichtete auf einmal. Ohne GitHub-Backup speichert es immer eine Datei, auch mit Cloud: Die Cloud zählt nicht als Backup,
  sonst bliebe „Backup fällig“ stehen. Die Datei kommt zuerst, das Teilen-Menü öffnet sich nur direkt nach dem Tippen.
- Früheren Stand zurückholen (Nutzer 2026-12-26): „Fehlendes ergänzen“ (Vorgabe) oder „Vollständig zurücksetzen“ (auch Geändertes angehakt). Später Angelegtes bleibt
  immer, gelöscht wird nichts; mit Cloud gilt der Stand danach auf allen Geräten (Hinweis im Dialog).
- „Daten & Sicherung“ neu geordnet (Nutzer 2026-12-29, E1–E4 je A): „Wiederherstellen“ und „Teilen“ sind zwei eigene Zeilen und heißen auch so, „Vorlage und Demo-Daten“ hat
  eine eigene Zeile, der Schalter der Backup-Erinnerung steht direkt auf der Seite, die Anleitungen stehen kurz in der App. Grund: „Weitergeben und laden“ mischte Teilen, Vorlage
  und Demo-Daten; die Erinnerung war unter „Datei“ nicht zu finden. Eine Backup-Datei spielt man nur unter „Wiederherstellen“ ein (kein zweiter Knopf bei „Backup-Datei“).
- Reihenfolge und Namen der Seite (Nutzer 2026-12-29, E1–E3 je A): Zustand · Speicherorte · Datenverwaltung (Wiederherstellen, Teilen, Vorlage) · Erinnerung · Hilfe.
  Verworfen, weil umgangssprachlich: „Wo deine Daten liegen“, „Zurückholen und weitergeben“, „Zum Einstieg“, „Das Original“, „Alles wie damals“.
- „Bereinigung“ aufgelöst (Nutzer 2026-12-26): Papierkorb unter Wiederherstellen, Tagebuch leeren bei „Dieses Gerät“, Cloud-Daten löschen beim Cloud-Abgleich.
- Wörter: sichern = Backup, abgleichen = Cloud, teilen = Stammdaten für andere, übernehmen = Stammdaten von anderen. „GitHub-Ablage“ heißt es nur noch in Doku und Code; in der App heißt die Verbindung
  „GitHub“ bzw. „Cloud“, die Verwendung „GitHub-Backup“ bzw. „Cloud-Abgleich“.
- „Verbindungen“ (Nutzer 2026-12-29, E5/E6 je A): eigener Punkt in der Übersicht, dort richtet man GitHub und Cloud einmal ein. Grund: GitHub gehört zu Backup und Terminen,
  stand aber nur unter Daten & Sicherung. Die Verbindungsseite kennt nur Konto, Schlüssel, Prüfen, Trennen und „Verwendet für“; Schalter und Zeitplan stehen bei der Funktion.
  Der Kalender-Link bleibt bei „Termine“, er dient nur dieser Funktion. Nach dem Verbinden geht es zu der Seite weiter, von der man kam. Verworfen: Einrichtung
  bei jeder Funktion einzeln (doppelt), bei Daten & Sicherung lassen (für Termine nicht zu finden).
- Jede Einstellungsseite ist genau ein Bereich (`<section>`); der Titel steht im Seitenkopf, zuklappbar sind nur Unterpunkte (`SETTINGS_PAGES`).
- Seite „Funktionen“ (Nutzer 2026-12-29, E1–E3 je A): Liste mit Gruppen (Allgemein, Mantis DryFire, Garmin), rechts „An“/„Aus“, ohne Schalter kein Status. Jede Funktion
  hat eine eigene Seite: Schalter · Verwenden · Ausweichweg · Hilfe („Anleitung“ statt ⓘ). Knöpfe nach der Regel unter „Allgemein und Bedienung“, keine Karte in einer Karte, Überschrift
  über der Karte. Bausteine `.set-…` und `.btn-gold`/`.btn-grey` (`styles.css`) statt eigener Klassenlisten. Verworfen: Klapp-Punkte in Klapp-Punkten, Schalter in der Liste,
  „Verfügbar“ als Status.
- Texte und Hilfe (Nutzer 2026-12-29, E1–E4 je A):
  - KI-Funktionen heißen immer „KI“, nie nach einem Anbieter (`tests/help.test.js`). Die Karte zum Kopieren heißt überall „KI-Auftrag“ (Nutzer 2026-12-29; verworfen: „Einrichten“, „KI“). In App-Texten nur neutrale Beispiele (Kürzel der Demo-Daten), keine eigenen Namen oder Kürzel.
  - Jede Funktion hat unten „Hilfe“ mit „Anleitung“ (Zweck · Einrichten · Verwenden · Fehlerbehebung); wo es Links, Kopiertexte oder Dateien gibt, zusätzlich „Schnittstelle“
    (Zweck · Beispiel · Angaben · Bei Fehlern). Alle Schnittstellen gesammelt unter „Über die App“. Verworfen: nur eine Sammelseite, nur Doku im Repo.
  - Wortwahl in Seiten, Anleitungen und Meldungen: sachlich, Anrede „du“, ganze Sätze ohne Gedankenstrich. „automatisch“ statt „von selbst“, „manuell“ statt „von Hand“,
    „fehlgeschlagen“ statt „klappt nicht“, „wiederherstellen“ statt „zurückholen“, „Repository“ statt „Repo“, „Frühere Backups“ statt „Stände“,
    „Ausgewählt / Nicht ausgewählt“ statt „Häkchen / Ohne Häkchen“, „Angaben“ statt „Setup“, „Startseite“ statt „Home“ (Nutzer 2026-12-29, gilt in der ganzen App).
    Fehlermeldung: was passiert ist, dann was zu tun ist („Bitte versuche es erneut.“).
  - Neues oder geändertes Link- oder Textformat: Schnittstellenseite in `src/views/help.html` im selben PR anpassen. Die Formate darf jeder verwenden (App, LICENSE, README gleich).
    Der Geräte-Link `#stb1.…` ist nicht dabei, er enthält Cloud-Angaben des Nutzers.
  - Seiten, die man von mehreren Stellen erreicht (`anywhere` in `SETTINGS_PAGES`, `openSettings`), führen mit „Zurück“ dorthin, woher man kam.
- Verworfene Cloud- und Speicherwege: [Firebase-Sync-Konzept.md](Firebase-Sync-Konzept.md), Abschnitt 16.
- Abgleich bei Backup, Datei, Vorlage und Cloud: keine automatische Entscheidung, Löschungen nie vorausgewählt (Nutzer 2026-12-19).
- Cloud lesen (Nutzer 2026-12-26): so wenig wie nötig, Kontingent 50.000 je Tag. „Jetzt abgleichen“ liest alles, aber nur einmal (verworfen: nur Änderungen).
  Keine Anzeige der Lesevorgänge in der App (steht in der Firebase-Konsole). Regeln: [Firebase-Sync-Konzept.md](Firebase-Sync-Konzept.md), 8.2.
- Neue geteilte Einstellung = Zeile in `SHARED_SETTINGS` + Startwert in `store.js` (Test).
- Einstellungsseiten zeichnen nur, wenn sie offen sind; E2E prüft Werte dort, wo sie sichtbar sind.
- `ui/cloudSync.js` erreicht `ui/dbView.js` nur über Anmeldung (`onCompareChange`), damit kein neuer Import-Kreis entsteht.
- Wiederherstellungs-Link gestrichen (Nutzer 2026-12-25): Der Link aus „Weiteres Gerät verbinden“ reicht dafür.
- Die Cloud zählt nicht als Backup; die Erinnerung ans Backup bleibt auch mit Cloud.
- Start der leeren App (Nutzer 2026-12-25): Auswahl „Willkommen“ ersetzt die Startseite, bis Daten da sind oder „Leer starten“ gewählt ist. Kein Hinweis
  mehr auf einen fehlenden Wertungsmodus. Verworfen: Auswahl über der leeren Startseite.
  „Leer starten“ gilt nur bis zum nächsten Öffnen (Nutzer 2026-12-26): Wer nur reinschaut, bekommt die Auswahl wieder, solange die App leer ist.
  Verworfen: dauerhaft merken (`welcomeDone`, wird beim Start gelöscht).
- Demo-Daten (Nutzer 2026-12-25): Knopf unter „Vorlage und Demo-Daten“ und in der Auswahl „Willkommen“; nur in leerer App ohne Cloud; Importieren bleibt während der
  Demo erlaubt; Entfernen löscht alles („nur Demo-Daten löschen“ und Nachfrage verworfen). Ändert sich das Format der Einträge: `npm run demo` und
  die Datei committen. Termine (Nutzer 2026-12-26): verschiedene Arten, einer am Tag des Ladens zum Starten, keiner mit Schreibfehler. Sie liegen ohne
  Kalender-Link im Zwischenspeicher (`appointmentsCache`).
- „Über die App“ (Nutzer 2026-12-29, E1–E4 je A): oben Stand und Update mit genau einem goldenen Knopf, darunter Hilfe, Rechtliches und Technik, je Zeile eine eigene Seite statt
  Klapp-Karten. Technische Angaben stehen ganz unten. „Problem melden“ führt zu GitHub Issues und weist darauf hin, dass Meldungen öffentlich sind.

## Ballistik

- Texte gehören nach `core/ballistics/text.js` (mit Unit-Test), nicht in die Oberfläche. Teilmodule importieren nie `view.js`; neu zeichnen über
  `refreshView('ballistics')`.
- `shotConditions` (`ui/ballistics/calcState.js`) liefert die Grundlage; die Abgleich-Vorschau rechnet mit zwei eigenen Grundlagen.
- Texte zur Seite nennen beim Absehen die Lage des **Treffers**, nicht die Korrektur der Waffe (Nutzer 2026-12-27): Marke, „Ohne Korrektur …“ und
  „Grund Seite“ zeigen in dieselbe Richtung. Verworfen: „wahr … hoch, … links“ neben „Marke … rechts“ (verwirrte), Drall-Abdrift abschaltbar.
- Gründe für Höhe und Seite als Liste (Nutzer 2027-01-02, E1–E4 A): je Grund eine Zeile „Name … Wert Pfeil“, Pfeile im Stil der App (▲ ▼ ◀ ▶),
  Grund mit Wert 0 ohne Pfeil; Turm: je im eigenen Kasten, Absehen/Kombiniert: zwei Spalten; bleibt in den Details (zugeklappt). Verworfen: Emoji-Pfeile
  (sehen je Handy anders aus), Fließtext unter den Kästen. Daten: `sideCauses`/`heightCauses` in `core/ballistics/text.js`, Anzeige `causeBlock` in `ui/ballistics/view.js`.
- Grund Höhe steht immer da (Nutzer 2027-01-02): erste Zeile „Flugbahn“ (Fall gegenüber der Visierlinie, mit Fleck und Montagehöhe), dann Sprung und
  Coriolis ohne Schwelle; zusammen = Treffer ohne Korrektur. Wert 0 als „0 cm“. Verworfen: nur Sprung/Coriolis ab 0,05 mrad (Höhe stand oft ohne Grund da), „Fall“
  als Name (passt nicht vor dem Fleck, wo das Geschoss über der Visierlinie liegt).
- Kombiniert in drei Kästen (Nutzer 2027-01-02): Höhe · Turm und Seite · Turm wie im Modus Turm (Gründe je Kasten, „Wind je 1 m/s“ bei der Seite), darunter
  „Absehen · Rest der Höhe“ wie im Modus Absehen (Zahlen nach dem Schalter „Zahlen“, „… cm höher halten“). Verworfen: eine große Zeile
  („▲ 37 Kl. + Marke 4,0 mrad · L 2 Kl.“, brach um und war schwer lesbar), ein Kasten mit drei Schritten.
- Richtungszeichen am Turm (▲/▼ und L/R) bleiben vorerst (Nutzer 2027-01-02): ◀/▶ für die Seite verworfen, Buchstaben U/D wie auf den Türmen zurückgestellt.
- Rechner am Handy ohne Scrollen (Nutzer 2027-01-02, E1–E6): Reihenfolge Kombination · Entfernung · Ausgabe · Ergebnis · Absehen
  (Name und „Groß ›“ unter dem Bild) · Wetter-Zeile · Vergrößerung · Hinweise; am PC zwei Spalten wie bisher. Entfernung in einer Zeile,
  Knöpfe 36 px wie Turm/Absehen/Kombiniert (44 px und zwei Zeilen verworfen). Zeile „X aufs Ziel legen …“ unter dem Absehen entfällt
  auch im Vollbild (Angaben stehen in großer Zeile und Schild am X; Warnung „außerhalb der Teilung“ unter den Kästen).
- Ergebnis-Kästen einheitlich (Nutzer 2027-01-02): Pfeil ▾/▴ statt „Details ▾“ in jedem Kasten mit Details, jeder klappt alle (E1 B; nur den
  eigenen Kasten verworfen). „Wind je 1 m/s“ bei Kombiniert entfällt (E2 B, steht in der Schusstafel). Wetter zugeklappt als Kasten „Wetter · Quelle“
  mit Tabelle in zwei Spalten (E3 A; eine Spalte verworfen, Quelle neben der Überschrift statt eigener Zeile). Reihenfolge am Handy: Absehen ·
  Vergrößerung · Absehen bis · Warnungen · Wetter · V0/Hinweise (E4 A), damit Absehen und Vergrößerung beisammen bleiben.
- Kombinations-Auswahl bleibt, wie sie ist (Nutzer 2026-12-27): Gegen lange Namen hilft „Name (optional)“ an der Kombination.
- Abgleich mit einem Wert (V0 **oder** BC). Verworfen: beide gemeinsam, auf den geschossenen Distanzen nicht trennbar.
- Abgelehnt (Nutzer 2026-12-18): Warnhinweis bei unplausibel niedrigem G1-BC, Fallpunkt-Beschriftung am X.
- Garmin-Uhr (Nutzer 2026-12-29): eigene Uhr-App mit Aufzeichnung, getrennt vom Schusszähler; Daten per „Für Uhr kopieren“ (Einstellungen ›
  Funktionen › Garmin › Ballistik), Format „STB1“. Ändert sich ein Wert, den die Uhr braucht, `core/ballistics/watchExport.js` und das Format in
  [Garmin-Ballistik-Konzept.md](Garmin-Ballistik-Konzept.md) mitziehen (neue Kennung). Alle Entscheidungen und Verworfenes dort, Abschnitt 2.
- Erddrehung und Sprung (Phase 4, Nutzer 2026-12-29: E1, E3–E7 je A, E2 = A + B): Coriolis als −2 Ω × v in der Flugbahn (geprüft gegen
  py-ballisticcalc 3.1.1), auf der Fleck-Entfernung 0 wie der Drall; ohne Breitengrad aus, ohne Schussrichtung nur seitlich. Schussrichtung
  von Hand (8 Richtungen + Grad) und per Kompass des Handys (flach, Oberkante zum Ziel; nur beim Tippen, nur die Richtung gemerkt). Breitengrad
  auf ganze Grad, gerätebezogen (`ballisticsCalc`), „vom Standort“ und „Wetter abrufen“ setzen ihn. Sprung nach Litz nur mit Drall-Angaben, auch
  bei KK (Hinweis „nur genähert“); nicht vom Fleck abgezogen (eingeschossen ohne Wind). „Wetter abrufen“ bietet mit Schussrichtung die Windrichtung
  als Uhrzeit an (Haken, Standard aus). Verworfen: Breitengrad je Schießstand in den Stammdaten (Datenstruktur, Backup, Cloud), fester 48°.
- Rechner kompakt (Nutzer 2026-12-29, E1–E5 je A): ohne Überschrift „Rechner“, Feldnamen bleiben („lieber ein paar Überschriften“);
  Entfernung nur − / + und Eintippen (Schnellwahl entfernt, die Tafel-Zeile setzt die Entfernung weiter). Wind, Wetter, Winkel und Erddrehung
  in einer zugeklappten Zeile direkt unter der Entfernung (gold bei Wind/Winkel ≠ 0). Wind 0 aus 12 Uhr und Winkel 0 bei jedem App-Start
  (`sessionStartState`), Wetter, Schussrichtung und Breitengrad bleiben gemerkt. Ausgabe-Wahl schmal über dem Ergebnis; SFP-Vergrößerung und
  Turm-Klicks unter dem Absehen, Feinstellung und SFP-Tabelle eingeklappt. VPA-2 „echte mrad“: alle Zahlen mittig am Strich; X hinter den Strichen.
  Verworfen: Wind bei jedem Öffnen des Rechners auf 0 (E2 B), Leiste ganz unten (E1 B).
- Rechner schlanker (Nutzer 2026-12-29, E1–E5 je A): Ergebnis-Kasten zeigt Überschrift + große Zeile, „Details ▾“ (rechts oben, im Modus
  Turm ein Pfeil für beide Kästen; Tippen auf den Kasten) zeigt den Rest, bei jedem App-Start zu; Zero-Stop-Rest bleibt stehen. Das Absehen
  bleibt immer sichtbar (zuerst als „Absehen einklappen“ missverstanden), im Rechner fest Haltebereich in Nacht ohne Knöpfe; Ansicht,
  Zahlen und Nacht/Tag nur im Vollbild (Nacht Standard, Tag gilt nur dort, Zahlen überall). 4A-I (`freeHold`): Zeichnung aus den
  Abdeckmaßen (A Strich, B Balken, W Abstand der Spitzen, D Punkt – laut Zeichnung im Handbuch, vom Nutzer 2026-12-29 geliefert), Modus „Absehen“ frei halten in
  echten mrad, Kombiniert aus; Vergrößerung 3–18× (Start 18×) nur für die Zeichnung. Verworfen: Wahl in „Groß“ auch für den Rechner (E3 B),
  Details auf dem Gerät merken (E2 B).
- **Kombiniert** (Nutzer 2026-12-29, 1A–5A, Wind A): Höhe im Absehen bis zur Grenze „Absehen bis“ (je Kombination, Start 6 mrad
  bzw. 20 MOA, gezählt in Strichen im Glas, also bei SFP abhängig von der Vergrößerung), immer auf den Strich bzw. Fallpunkt darunter;
  Rest ▲ am Turm (unter einem halben Klick wird nicht gedreht), über der Grenze auf dem Grenz-Strich halten. Seite ganz am Turm, dazu
  „Wind je 1 m/s“ im Kasten. Ersetzt die festen Turm-Klicks (Regler „Turm-Klicks“, gemerkt `clicks`, entfällt). Kein „ohne Korrektur“
  im Bild (läge dicht am X). Verworfen: nächster Strich mit ▼-Klicks (1B), über der Grenze alles am Turm (2B), Grenze in echten mrad
  (3B), feste 6 (4B), eigener Modus neben dem alten (5B); Wind gemischt (Drall/Coriolis klicken, Wind auf einem Windpunkt halten), weil
  das VPA-2 Windpunkte nur in den Reihen 1/3/5/7/9 hat und die Anzeige je Entfernung wechseln würde; Wind frei halten (C).
- **Fleck vergleichen** (Nutzer 2026-12-31, E1 C, E2–E5 A, E6 B, E7 B, E9 A): eigene Unterseite `ballistics:fleck` (verworfen: Kasten unter der
  Schusstafel, Teil des Kombinations-Formulars), Absprung als Link „Fleck vergleichen ›“ neben „Kombination“ im Rechner (verworfen: Zeile unter der
  Schusstafel, Zeile auf der Startseite). Eigener Fleck + bis zu 2 weitere, Vorschlag kurz 25/50/75, sonst 50/100/200 m; Kurve, Trefferbild und
  Tabelle; Ziel ±1…±15 cm, Start ±5. Nur ansehen, kein Knopf „Als Fleck übernehmen“. Nichts gemerkt (verworfen: je Kombination auf dem Gerät).
  Kombination und Entfernung starten wie im Rechner und sind auf der Seite eigens wählbar, ohne den Rechner zu ändern (E8, Nutzer). Gerechnet mit
  `computeShots` und dem Abgleich, Wetter vom Fleck, ohne Wind, Winkel und Erddrehung. Farben je Fleck fest (eigener orange), auf Farbschwäche geprüft.
- **GEE (Jagd)** (Nutzer 2026-12-31, F1 A, F2 A, G1–G4 A, G5 B, E1 A, E3 A): nicht immer aktiv, sondern per Häkchen „Auf GEE eingeschossen“
  an der Kombination (`zeroGee`); dann ist der Fleck die gerechnete GEE und gilt überall (Rechner, Tafel, Uhr, Messpunkte). Der Wert bleibt
  fest, bis „Übernehmen“ (Rechner, Fleck vergleichen) oder Speichern im Formular ihn ersetzt (verworfen: nur Anzeige; Fleck folgt still den
  Daten, weil die Waffe gleich eingeschossen bleibt). Hochschuss fest 4 cm (verworfen: wählbar 3–6), GEE auf ganze Meter abgerundet (verworfen:
  auf 5 m), Einschieß-Entfernung `geeCheckM` wählbar, vorbelegt 100 m bzw. 50 m bei GEE unter 100 m; Klicks gegenüber einem Fleck dort.
  Munition: optional „GEE laut Hersteller“ (`ballistics.geeM`) nur zum Vergleich, Hinweis ab 10 m Unterschied (verworfen: ersetzt die
  Rechnung; kein Feld); KI-Munitionslink `gee`. Fleck vergleichen: GEE-Kasten nur mit Häkchen, folgt der Zielgröße, Start dann ±4 cm.
  Datenformat 21 (ältere Versionen verwerfen die neuen Felder; der eingetragene Fleck bleibt richtig).
- **Kurz einschießen, weit treffen** (Nutzer 2027-01-01, F1–F4 A): Fleck bleibt die kurze Entfernung (z. B. 25 m), der Rechner zeigt die
  Klicks für die weite. Die Kontrollzeile in den Rechner-Details („Kontrolle auf 25 m: nach ▲ 24 Klicks …“) hat der Nutzer am 2027-01-02
  wieder entfernen lassen: Der Fleck-Assistent zeigt dasselbe Schritt für Schritt. „Fleck auf … m
  umstellen“ mit Rückfrage (Türme auf 0) und „Rückgängig“, nicht bei „Auf GEE eingeschossen“; die Messpunkte gelten gegenüber dem alten Fleck
  und werden ausgeschaltet (`use: false`), der Abgleich bleibt; die Entfernung des Rechners bleibt stehen (verworfen: kein Knopf). Im Eintrag
  „Kontrolle nach dem Drehen“ unter „Für die Ballistik“: Sollpunkt im Trefferbild (gold), Lage der Gruppe und Nachdrehen in Klicks, die
  Visierkorrektur zur Mitte entfällt dann; „gedreht für … m“ (Start 100 m) nur solange der Eintrag offen ist, Fleck-Wetter ohne Wind
  (verworfen: im Eintrag speichern, neues Datenformat). Datenstruktur unverändert.
- **Fleck-Assistent** (Nutzer 2027-01-02, E1–E8 A): ersetzt den Knopf „Fleck auf … m umstellen“ in den Details. Zwei Symbole neben
  „Kombination“ (Fleck vergleichen, Fleck-Assistent; verworfen: Text-Link), Symbol immer da (E7), Start mit Hinweis bei GEE, ohne Fleck
  und ohne Klickwert. Vier Schritte, auch bei 0 Klicks Seite (E3). Ziel-Entfernung aus dem Rechner, im Assistenten änderbar (E8; auf dem
  Fleck Vorschlag 100 bzw. 300 m); eine Änderung verwirft Serien und Nachgedrehtes. Treffer nur im Assistenten, nichts gespeichert (E1);
  Bedienung der Scheibe gemeinsam mit dem Trefferbild (`ui/plotGestures.js`, „+ Neuer Treffer“, höchstens 10 je Serie). Nachdrehen: Klicks
  der Abweichung zählen mit, neue Serie, frühere blass (E2); der Sollpunkt bleibt. Scheibe aus den Stammdaten, zuletzt gewählte nur auf
  diesem Gerät (`ballisticsCalc.wizardTargetId`, E4); „+ Neue Scheibe …“ öffnet das Formular, danach geht der Assistent bei Schritt 3
  weiter (✕ verwirft). Umstellen erst nach Häkchen „Türme stehen auf 0“ (ohne weitere Rückfrage). Schild am Sollpunkt („Soll (Fleck 100 m)“)
  auch im Eintrag.
- **Rasterscheibe** (Nutzer 2027-01-02, E5 A, E6 A: eigener PR nach dem Assistenten): Scheibenart `kind: 'grid'` in den Stammdaten
  (`halfMm`, `stepMm`, `boldEvery`, `diamondMm`, `diamondInnerMm`, `ringMm`, `caliber`, `code`), Vorlage „MRAD-Raster 26 × 26 cm“ nach
  X-Targets „MRAD Target“, vom Nutzer an der echten Scheibe nachgemessen (Raster ±9 cm, 1 cm, dicke Linien bei 0 und ±5 cm, Raute 5,2 cm,
  Innenraute 2,3 cm, Ring Ø 3,0 cm, Raster läuft weiß durch das Schwarze). Im Fleck-Assistenten steht sie zuerst („+ Neue
  Rasterscheibe …“), im Tagebuch gehört sie zur Wertung „Streuung“ (Abschnitt „Einträge und Treffer“); die Ringwertung
  nimmt nur Ringscheiben (`ringTargets`). Die Art einer gespeicherten Scheibe bleibt (Wertungsmodi verweisen auf sie); die letzte Ringscheibe lässt sich nicht löschen.
  Datenformat 23: ältere Versionen übernehmen sie aus der Cloud nicht, aus Backup oder Datei als Ringscheibe mit Standardmaßen
  (verworfen: Rasterscheibe als Ringscheibe ohne Maße tarnen, damit ältere sie verwerfen – verwirrt die Umwandlung alter Scheiben).
- **Fleck-Assistent „Neu einschießen“** (Nutzer 2027-01-02, E1–E7 A): Der Assistent beginnt mit der Wahl „Neu einschießen“ oder „Für
  eine weitere Entfernung umstellen“; ohne Fleck und bei „Auf GEE eingeschossen“ gleich „Neu einschießen“ (es sperren nur fehlende
  Kombination und fehlender Klickwert). Drei Schritte: Entfernung (vorbelegt: Fleck, bei GEE die Einschieß-Entfernung, sonst 25 m),
  Serien auf dieselbe Scheibe wie beim Umstellen, Speichern. Korrektur = Klicks zur Mitte (Winkel der Abweichung ÷ Klickwert, gerundet),
  „Sitzt“ unter einem halben Klick je Richtung (E2); gedrehte Klicks zählen mit, frühere Serien blass. Bei GEE liegt der Sollpunkt um den
  Hochschuss auf der Einschieß-Entfernung höher (`geeInfo` mit `checkM`), gespeichert wird die GEE, steht sie schon: „Abschließen“ (E3).
  Nur der Fleck wird gespeichert (`switchZero`, mit „Rückgängig“; Messpunkte des alten Flecks aus), die Treffer nicht (E6); danach „Weiter:
  auf … m umstellen“ (nicht bei GEE). Datenstruktur unverändert. Treffer per KI-Foto-Link einfügen: eigener PR (E7).
- **Fleck-Assistent „Link einfügen“** (Nutzer 2027-01-02, E4 A, E5 A): Bei den Treffern beider Wege ein Feld für die ganze KI-Antwort
  (`extractShotLink`, `parseShotLink`); die Treffer ersetzen die aktuelle Serie (höchstens 10), Scheibe mit dem Kürzel des Links
  (Rasterscheibe zuerst) und Kaliber werden vorgewählt, fehlt die Scheibe, bleibt die gewählte (`wizardLinkShots`). Der Foto-Auftrag nennt
  Rasterscheiben mit Maßen (ohne Ringe, „Raster“ statt Ring, keine Summe), nur wenn es welche gibt. Ein angetippter Link mit
  Rasterscheibe öffnet das Trefferbild im Tagebuch (Abschnitt „Einträge und Treffer“, „Wertung Streuung“; verworfen: direkt den Assistenten öffnen, E5 B).
- Constantine 1-8x24 (`core/optics.js`, #272): Sehfeld 4,5 m/100 m bei 8× laut Hersteller; Absehen VCO-1 anhand der Maßzeichnung nachgemessen.

## Sensor und Import

- Laser Academy und MantisX sind zwei verschiedene Programme (Nutzer 2026-12-23): Importe und Einträge getrennt halten, eigene Karten. Schon
  vermischte Einträge bleiben stehen, nicht automatisch trennen. In den Einstellungen stehen beide als eigene Zeilen in der Gruppe
  „Mantis DryFire“ (Nutzer 2026-12-29), jede mit eigenem Schalter.
- Eingetragene Durchgänge immer über `filledRuns`; Datensätze nach einer Änderung im Kern über `rebuildSession`.
- Durchgang verschieben nur im Editor, bei offenen Änderungen gesperrt. Verworfen: vorher automatisch speichern.
- CSV direkt in der App. Verworfen: Umweg über ein KI-Projekt (Rechenfehler, Daten verlassen das Gerät).

## Grafiken

- Umbauten lokal per Bildvergleich vorher/nachher prüfen, nicht in der CI (Schriftglättung je Rechner verschieden); Vorgehen in
  [Offene-Themen.md](Offene-Themen.md), Abschnitt 4.
- Der Zoom liegt in `ui/export.js`, nicht in einem eigenen `zoom.js`: `openZoomModal` braucht die Export-Ziele.

## Prüfen in der Claude-Cloud-Umgebung

- Volle E2E: `npx playwright test --workers=4 --trace off`, rund 3 Minuten; `dist/` währenddessen nicht neu bauen. `e2e-perf` läuft dort auch.
- Firebase-Emulatoren laufen dort (einzelne Tests mit `-g`), der volle Lauf in der CI.
- `ewiesmair.github.io` ist gesperrt: Veröffentlichung über den CI-Lauf auf `main` prüfen.

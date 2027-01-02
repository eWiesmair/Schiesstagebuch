# Schießtagebuch & Grafik-Generator

Single-File Web-App (`Schiesstagebuch.html`) zum Erfassen von Schießtrainings und zum Erzeugen einer
Ergebnisgrafik im Format 1920×1080 (PNG).

## Benutzung

Online über GitHub Pages: <https://ewiesmair.github.io/Schiesstagebuch/>

**Am Handy als App (offline):** Seite einmal online öffnen, dann iPhone: *Teilen → Zum Home-Bildschirm*,
Android: *Chrome-Menü → App installieren*. Danach startet sie vom Home-Bildschirm auch ohne Internet.

Oder als einzelne Datei: <https://ewiesmair.github.io/Schiesstagebuch/Schiesstagebuch.html> öffnen und im Browser
speichern (*Seite speichern unter*). Die gespeicherte Datei läuft ohne Installation, Server und **Internetverbindung**,
z. B. direkt vom Handy-Speicher. Für die installierte App ist sie **nicht** nötig.
Alle Daten bleiben lokal im Browser (IndexedDB). Über **Einstellungen → Daten & Sicherung** lassen sie sich
sichern und auf ein anderes Gerät übertragen.

**Achtung:** GitHub-Seite und lokale Datei haben **getrennte** Datenbanken (ebenso jeder Browser).
Details: [docs/Speicherkonzept.md](docs/Speicherkonzept.md); Performance bei vielen Einträgen:
[docs/Performance-Konzept.md](docs/Performance-Konzept.md). Automatischer Abgleich zwischen Handy und PC:
**Cloud-Abgleich** mit eigenem Firebase-Projekt – [Anleitung](docs/Firebase-Einrichtung.md).

## Dokumentation

| Dokument | Für | Inhalt |
|---|---|---|
| [docs/Firebase-Einrichtung.md](docs/Firebase-Einrichtung.md) | Nutzer | Cloud-Abgleich einrichten, im Alltag nutzen, Fehlermeldungen, Notfälle (Passwort vergessen, Gerät verloren) |
| [docs/Firebase-Sync-Konzept.md](docs/Firebase-Sync-Konzept.md) | Entwicklung | Cloud-Abgleich: Architektur, Verschlüsselung, Datenmodell, Ablauf, Konfliktregeln, Sicherheitsregeln, Tests, offene Punkte |
| [docs/Speicherkonzept.md](docs/Speicherkonzept.md) | beide | Wo die Daten liegen, Risiken, Schutzebenen (Backup, Papierkorb, Import), Gerätehinweise |
| [docs/Performance-Konzept.md](docs/Performance-Konzept.md) | Entwicklung | Performance bei vielen Einträgen: Analyse, Entscheidungen, Messungen (`npm run test:perf`) |
| [docs/Garmin-Konzept.md](docs/Garmin-Konzept.md) | Entwicklung | Idee, nicht gebaut: Garmin Connect anbinden (Bild hochladen, Puls und Dauer holen), Wege, Risiken, offene Fragen |
| [docs/Garmin-Ballistik-Konzept.md](docs/Garmin-Ballistik-Konzept.md) | Entwicklung | Konzept: Ballistik-Rechner auf der Garmin-Uhr, Entscheidungen, Garmin-Befunde, Textformat „STB1“ (gebaut: „Für Uhr kopieren“; Uhr-App fehlt) |
| [docs/Garmin-Schusszaehler-Konzept.md](docs/Garmin-Schusszaehler-Konzept.md) | Entwicklung | Übernahme per Link gebaut, Uhr-App nicht: Schusszähler auf der Garmin-Uhr, Entscheidungen, geprüfter Bauweg, Vorbereitung, offene Fragen |
| [docs/Code-Analyse-2.md](docs/Code-Analyse-2.md) | Entwicklung | Code-Analyse 2: Wartbarkeit je Bereich (Aufteilung, Wiederverwendung, Sonderlösungen) mit Befunden, Entscheidungen und Status |
| [docs/Scheibenfoto-KI.md](docs/Scheibenfoto-KI.md) | beide | Scheibenfoto mit einer KI-App auswerten: Einrichtung, Ablauf am Stand, Link-Format, Ringberechnung, Trefferbild-PNG |
| [docs/Offene-Themen.md](docs/Offene-Themen.md) | Entwicklung | Offene Themen mit Einzelheiten: am Gerät zu prüfen, mögliche nächste Schritte, Umbauten prüfen |
| [docs/Entscheidungen.md](docs/Entscheidungen.md) | Entwicklung | Entscheidungen, Verworfenes und Bauregeln je Bereich |
| [HANDOFF.md](HANDOFF.md) | Entwicklung | aktueller Arbeitsstand (letzte Themen), nächster Schritt |

## Funktionen

Beim Start erscheint ein **Home-Screen**: oben groß **Erfassen** (mit der Funktion „Ballistik“ daneben **Ballistik**), mit der Funktion „Termine“
darunter die nächsten **Termine** der Reihe nach, dann drei
Blöcke mit gleich aufgebauten Zeilen: **Tagebuch** (die neuesten Einträge, antippen öffnet den Eintrag, „Zurück“ führt zur
Startseite), **Analyse** (zuletzt geschossene Disziplinen ab 6 Einträgen mit Kurve, Ø der letzten Einträge und Ø davor, antippen
öffnet die Disziplin; hat noch keine so viele Einträge mit Treffern, steht dort ein Hinweis, was dafür fehlt) und **Nachweis · 12 Monate** (Einträge, Schuss und Termine mit Balken je Monat, Ø im Monat und Summe über
alle Jahre). „Alle ›“ öffnet den jeweiligen Bereich; die Überschriften stehen deshalb immer da, auch ohne Einträge. Wie viele Zeilen Termine, Tagebuch und Analyse
zeigen (Aus, 1, 3, 5), steht unter **Einstellungen → Startseite** (`homeOptions`, mit Cloud-Abgleich und Backup; „Aus“: nur die Überschrift). Darunter
**Verwalten** (Stammdaten, Einstellungen) mit Abzeichen „⚠ Reinigung“ und „⚠ Backup“; eine fällige Behörden-Frist zeigt das Symbol im App-Kopf. Eine Navigationsleiste gibt es nicht – das Logo links oben
führt aus jedem Bereich zurück zum Home-Screen (mehr Platz für die Inhalte). Die Zurück-Taste des Handys bzw.
Browsers schließt zuerst einen offenen Dialog und führt dann zur vorherigen Ansicht; erst auf dem Home-Screen
ohne offenes Fenster verlässt sie die App (ist dort ein Fenster offen, liegt solange ein vorübergehender Verlaufseintrag
dahinter – Zurück schließt dann das Fenster). Escape (Tastatur) schließt ebenfalls das oberste offene Fenster, ist keines offen, geht es auf der Datensatz-Seite
einen Schritt zurück (Bearbeiten → Details → Liste). **Fenster – überall gleich** (`ui/modal.js`): jedes hat oben rechts ein ✕;
Tippen neben das Fenster schließt es nicht (ein Fehltipp verwirft keine Eingaben). Zurück-Taste, Escape und ✕ wirken wie
„Abbrechen“ – bei einer Rückfrage z. B. „Fortsetzen“. Danach steht der Fokus wieder auf dem Knopf, der das Fenster öffnete.
**Vorschläge** bei Freitextfeldern (Munition: Hersteller, Produktlinie, Kaliber, Geschosstyp; Waffen-Kaliber; Behörde;
Bewerbsname; MantisX-Übung) erscheinen als Liste direkt unter dem Feld (`ui/suggest.js`, keine `<datalist>`: deren
Popup blieb am Handy beim Scrollen mitten im Formular hängen) – beim Tippen, Antippen des Felds oder Pfeil runter;
antippen bzw. Pfeiltasten + Enter übernimmt, Escape schließt zuerst nur die Liste.
**Formularfelder – überall gleich** (`styles.css`: `.field-affix`/`.field-suffix`/`.field-hint`/`.field-off`): Beschriftung
einzeilig, Einheit im Feld (z. B. „mm“, „×“, bei Optiken mrad/MOA je nach Einheit), Erklärung darunter; Felder, die gerade
nicht gelten, bleiben stehen und werden ausgegraut statt ausgeblendet (`setFieldOff` in `ui/dom.js`, z. B. „Kalibriert bei“
nur bei SFP, „Verstellweg über Null“ nur mit Zero-Stop, Scheibe nur bei Ringwertung) – so springt das Formular nicht.
**Auswahl – überall gleich** (`styles.css`: `.chip`/`.chip-on`, `.check-tile`; `setChipOn` in `ui/dom.js`): gewählt = goldener Rand,
goldene Schrift, leicht goldene Fläche; nicht gewählt = graue Fläche; mindestens 40 px hoch. Gilt für Auswahl-Knöpfe und Kacheln mit
Häkchen; volles Gold bleibt den Aktionen (Speichern, Übernehmen) vorbehalten.
**Datensätze – eigene Seite** (`ui/itemPage.js`, `views/item.html`; alle Stammdaten-Listen, Schützendaten und
Behördenkontakte): Die Liste zeigt je Datensatz eine Zeile mit „›“; Antippen öffnet die **Details** (nur lesen: alle
Angaben, bei Scheiben/Optiken die Grafik, Links wie Navigation/Homepage/Telefon). Dort **Bearbeiten** – dieselbe Seite wird
zum Formular – und **Löschen**. „+ Neu“ öffnet direkt das Formular. Nach dem Speichern stehen wieder die Details offen.
Zurück (Knopf, Zurück-Taste, Escape) geht Bearbeiten → Details → Liste; mit ungespeicherten Änderungen fragt die App
erst „Änderungen verwerfen?“. **Verwendet in** (zugeklappt, Zählung als Pille; aus `core/masterRemoval.js`): Waffe und
Munition – Kombinationen und Anzahl der Einträge, Optik – Kombinationen, Scheibe – Wertungsmodi, Wertungsmodus und
Schießstand – Anzahl der Einträge; Waffe, Wertungsmodus und Schießstand auch Scheibenkarten. Einträge zählen beim
Wertungsmodus wie im Tagebuch zugeordnet (auch mit alter ID, wenn der Modus neu angelegt wurde). Schützendaten lassen sich nicht löschen.

- **Erfassen** – Training, Bewerb, DryFire, Weiterbildung oder Siegerehrung erfassen (Tabs *Treffer* und *Angaben*). Vom Home-Screen startet immer eine
  leerer Eintrag (bei ungespeichertem Eintrag: *Fortsetzen* oder *Verwerfen & neu*). Aktionen als Icons oben in der
  Statusleiste: Speichern, PNG erstellen, Neu, Als Kopie, Löschen
  - Angaben mit **fester Kartenfolge für alle Arten** (nicht benötigte Felder fallen weg, die übrigen behalten ihre
    Reihenfolge): **Allgemein** (Art als Auswahlpunkte in 3 Spalten – Training/DryFire, Bewerb/Siegerehrung,
    Weiterbildung –, Datum, Schießstand aus den Stammdaten, Name/Titel) → **Waffe & Munition**
    (Auswahl aus den Stammdaten; es wird **nur Munition im Kaliber der Waffe** angeboten, beim Waffenwechsel wird
    unpassende Munition entfernt) → **Wertung** (Wertungsmodus, Distanz – Schnellauswahl aus den Distanzen des
    Schießstands –, Ablauf; am Ende „Abgegebene Schuss“, wo manuell; Weiterbildung: Karte „Schuss“) →
    **Ergebnis** (Platz/Teilnehmer, Gesamtergebnis, IPSC Match-Prozent und Hit Factor manuell) → **MantisX** → **Notiz** bzw. Bewerbsbericht
  - Jede Karte unter „Angaben“ ist per Kopf **auf- und zuklappbar** (Pfeil); zugeklappt zeigt der Kopf eine Kurzinfo
    (z. B. „Bewerb · 01.06. · SV Musterstadt“, „Ringwertung · 25m · 4 × 5“, „Platz 3 / 20“), offen den
    „Stammdaten“-Knopf. Beim Öffnen oder Neuanlegen eines Eintrags sind alle Karten offen; beim Wechsel Treffer ↔ Angaben
    bleiben zugeklappte Karten zu. Ablauf-Kurzform im Kopf von „Ablauf festlegen“: „4 × 5 = 20 Schuss“
  - **Einstellungen → Funktionen**: Liste mit den Gruppen Allgemein (Ballistik, Termine, KI-Trefferauswertung, KI-Munitionsdaten, mit Ballistik auch KI-Optikdaten), Mantis DryFire (MantisX, Laser Academy) und Garmin (IPSC,
    Ballistik), rechts „An“/„Aus“; jede Funktion hat eine eigene Seite mit gleichem Aufbau: Schalter, Verwenden, Ausweichweg, Anleitung
  - **MantisX** (Training und DryFire, Häkchen „MantisX-Daten“) erst nach Freischalten unter **Einstellungen →
    Funktionen → Mantis DryFire → MantisX** (Standard: aus; mit Cloud-Abgleich auf allen Geräten gleich); Einträge mit MantisX-Daten zeigen die Karte immer
  - **MantisX-Export importieren** (Einstellungen → Funktionen → Mantis DryFire → MantisX, bei freigeschaltetem MantisX): beide CSV-Dateien des
    MantisX-Exports (`…-sessions.csv`, `…-shots.csv`) wählen → Waffe je MantisX-Waffe zuordnen (Vorschlag über den
    Namen) → Vorschau je Tag → Importieren. Je Tag und Waffe ein DryFire-Eintrag (neu angelegt mit „Übung / Programm“ = „MantisX“); Sessions „live fire“ kommen zum
    Training des Tages mit dieser Waffe (sonst neues Training ohne Ablauf, Schusszahl = Summe). Je MantisX-Session ein
    Durchgang: Ø Score aus den Einzelschüssen (der Session-Score der Liste ist bei Ziehübungen 0,0 und bei
    „1-Nachladen-1“ ein anderer Wert), bei Ziehübungen beste und Ø Ziehzeit, sonst Dauer bis zum letzten Schuss,
    Fehlerbilder (Problem je Schuss, deutsch) und jeder Schuss (`mantisShots`, höchstens 1000 je Durchgang: Score, Fehlerbild,
    Split, Winkel, Ziehzeit; bei „live fire“ Erholzeit, Rückstoß-Winkel/-Breite, Mündungshub). Eintragsansicht: Karte
    „MantisX · Einzelschüsse“ mit einer aufklappbaren Tabelle je Durchgang (nur Spalten mit Werten; ein Durchgang → offen).
    Datum in der Zeitzone des Geräts. Schon importierte Sessions (MantisX-ID) bekommen beim erneuten Import nur fehlende
    Einzelschüsse nachgetragen (Vorschau „Einzelschüsse bei N Durchgängen nachgetragen“; im Editor offen → nicht) und
    bleiben sonst unverändert – auch wenn der Eintrag danach geändert wurde (z. B. Training → DryFire, Datum, Werte), ein
    Durchgang entfernt (✕, gemerkt im Eintrag als `mantisSkipped`) oder der Eintrag gelöscht wurde (Papierkorb bzw.
    Liste `mantisDeletedIds`, per Cloud-Abgleich auf allen Geräten und im JSON-Backup; Import vereinigt, entfernt nie); ein von Hand eingetragener Durchgang mit gleicher Übung und Schusszahl wird ersetzt; nichts
    wird gelöscht; ein im Editor offener Eintrag wird übersprungen
  - **Laser Academy** (eigene Funktion unter **Einstellungen → Funktionen → Mantis DryFire → Laser Academy**, Standard: aus; Freigabe
    `laserEnabled` mit Cloud-Abgleich und Backup): beide CSV-Dateien des Exports der Mantis Laser Academy
    (`…-sessions.csv`, `…-shots.csv`) wählen → Waffe zuordnen → Vorschau je Tag → Importieren. Eigene
    DryFire-Einträge (neu angelegt mit „Übung / Programm“ = „Laser Academy“), getrennt von MantisX-Einträgen am selben Tag (je Tag und Waffe ein Eintrag, je Session ein
    Durchgang mit ID `la:<Session-ID>`, Dauer Start → Ende). Am Durchgang gespeichert: Scheiben (`laser.targets`,
    IDs wie `4-7`), Entfernung in m und jeder Schuss (`laserShots`: Zeit, Score, Lage x/y als Anteil des Scheibenbilds).
    Kennzahlen: Punkte, Ringtreffer mit Ø Ring (Score 2–10 = Ring der Ringscheibe `4-7`), Treffer auf Formen-/
    Zahlenscheibe (Score 1), daneben, nicht erkannt (ohne Lage). Liste, Eckdaten und Bild zeigen „Laser Academy“ und
    „Ø Ring“. **Scheiben:** Die App kennt alle 27 Scheiben, die die Laser Academy anbietet (Kennungen 4-7 bis 152-155;
    Ring-, Formen- und Zahlenscheibe vermessen und mit echten Treffern geprüft, die übrigen in `core/laserCatalog.js` als
    eigene, vereinfachte Nachzeichnung mit Trefferflächen – Fotos/Zeichnungen nur als Silhouette, ohne Logos und
    Eckmarken). Übersicht unter **Stammdaten → Laser-Scheiben** (nur mit eingeschalteter Funktion, nur ansehen).
    **Unbekannte Scheiben** (neu bei der Laser Academy) werden vor dem Import gemeldet (Sessions/Schüsse, Kennung bitte
    melden, dann wird sie eingebaut); sie werden mit allen Schüssen importiert und erscheinen nach dem Einbau. Tutorials werden standardmäßig übersprungen (Häkchen). Erneuter Import, gelöschte
    Einträge und entfernte Durchgänge wie bei MantisX (`mantisDeletedIds` enthält auch `la:`-IDs). Die Ringscheibe ist fest eingebaut (ISSF-Präzisionsscheibe verkleinert: 10er Ø 19,6 mm, Ringbreite 9,8 mm), keine Vorlage in den Stammdaten.
    Ältere App-Versionen verwerfen beim Speichern eines solchen Eintrags die Laser-Felder.
  - **Import-Name zum Suchen:** Der Import trägt bei neu angelegten DryFire-Einträgen die Quelle ins Feld „Übung /
    Programm“ ein (Tagebuch-Suche „laser“ bzw. „mantisx“; auch im Bild, Trainingsnachweis und Dateinamen); bestehende
    Einträge behalten ihren Namen. Ältere Import-Einträge ohne Namen werden je Gerät **einmal** beim Start ergänzt
    (Merker `importNamesFilled`, nur auf dem Gerät; geänderte Einträge gehen per Cloud-Abgleich mit, ohne neues
    `updatedAt`). Ein danach von Hand geleerter Name bleibt leer.
  - **Laser-Ansicht im Eintrag** (Bereich „Laser Academy“, nur mit Laser-Schüssen; alle Durchgänge zusammen, keine
    Auswahl je Durchgang – Nutzerwunsch): **Scheibenwand** mit allen aufgestellten Scheiben (Reihenfolge wie im Export,
    Querformat-Scheiben in eigenen Maßen) und ihren Treffern, Legende (Ringtreffer, Treffer, Scheibe unklar, daneben,
    nicht erkannt) und **Zeit zum vorigen Schuss** als Balken.
    Kein eigenes Laser-Trefferbild (Nutzerwunsch; die Ringscheibe steht in der Wand). Der Export nennt die getroffene
    Scheibe nicht (Spalte `Targets` listet alle aufgestellten, `Image` immer die erste), darum ordnet `core/laserWall.js`
    zu: eine einzelne Scheibe bekommt alle Treffer; bei mehreren entscheidet die Lage auf den Feldern bzw.
    Trefferflächen (Score 2–10: Ringscheibe oder weitere Scheiben, Score 1: Formen-/Zahlen-/weitere Scheiben).
    1-Punkt-Treffer: vermessene Felder der Formen-/Zahlenscheibe (überdecken sich im Bild), Abstand zur Feldmitte nach Herausrechnen
    der Gruppenlage auf der Ringscheibe, dazu ein Aufschlag je Scheibenwechsel zwischen aufeinanderfolgenden Treffern
    (Serien auf eine Scheibe; günstigste Folge). Geprüft gegen die Anzeige der Laser Academy. „Scheibe unklar“ nur,
    wenn eine unbekannte Scheibe in Frage kommt; unbekannte Scheiben erscheinen als Platzhalter. Nichts davon wird
    gespeichert.
  - **Laser-Academy-Einträge bearbeiten:** eigene Karte „Laser Academy“ statt „MantisX“, je Durchgang Übung, Schuss und
    Dauer (kein Ø Score), kein „+ Durchgang hinzufügen“ – Durchgänge kommen nur aus dem Import. Schon vermischte Einträge
    behalten die Karte „MantisX“; ihre Durchgänge lassen sich per Verschieben trennen
  - **Durchgang verschieben** (Bearbeiten → Karte MantisX bzw. Laser Academy → „Durchgang verschieben …“ unter
    den Durchgängen): Durchgang und Ziel wählen (anderer Trainings-/DryFire-Eintrag ohne Durchgänge des anderen Programms,
    nach Datumsnähe; voll bei 30 Durchgängen oder gleicher MantisX-ID). Beide Einträge werden zusammen gespeichert (Journal → Cloud-Abgleich); die MantisX-ID wandert
    mit (der CSV-Import legt den Durchgang nicht erneut an). Training ohne Ablauf: entsprach die Schusszahl der Summe
    der Durchgänge, wird sie nachgeführt. Gesperrt (Hinweis „Speichere den Eintrag vor dem Verschieben.“), solange der Eintrag
    neu ist oder ungespeicherte Änderungen hat; der Editor zeigt danach sofort den neuen Stand
  - Ablauf Ringe/Punkte: Runden × Schuss (Standard 10 × 5, höchstens 20 × 30; ab 11 Schuss je Runde mehrere Zeilen zu höchstens 10,
    in der Eingabe und im Ergebnisbild); Scheibe und Punkte (Höchstwert, Innenzehner) kommen aus dem
    **Wertungsmodus** (Anzeige unter „Angaben“ mit Bild, z. B. „Präzision · Wertung 1–10 + X“);
    IPSC: Ziele je Stage, siehe unten – ohne Distanz und ohne „Ablauf festlegen“; **Fallscheiben**: Runden × Fallscheiben je Runde, je Scheibe
    S = getroffen (1 Treffer) oder M = Fehler (0, ohne Abzug) – Ergebnis in Treffern, Fehler und Trefferquote
  - **Streuung** (Wertungsmodus mit Rasterscheibe): keine Punkte, je Runde der Streukreis in mm (größter Abstand zweier Treffer, Mitte zu Mitte, ab 2 Treffern),
    dazu MOA und mrad bei lesbarer Distanz. Ergebnis: Ø Streukreis aller Runden und beste Runde. Eingabe nur im Trefferbild (Runde antippen, kein Tastenfeld);
    ein Fehlschuss zählt als Schuss, aber nicht im Streukreis. Ein Ergebnisbild: links die Scheibe, rechts jede Runde.
    Analyse (Ø Abstand, kleiner ist besser), Scheibenkarten (`…-STR`) und KI-Link gibt es auch hier
  - **IPSC-Stages**: Ein Eintrag enthält das ganze Match bzw. Training. Der Reiter „Treffer“ heißt dann **„Stages“** (Bewerb) oder
    **„Durchgänge“** (Training) und zeigt je Zeile Schuss, Zeit und Hit Factor, darüber die Summen; bis zu 30 je Eintrag. „+ Stage“ legt eine
    leere an, „Letzte wiederholen“ dieselbe Übung mit denselben Zielen und derselben Schießhand. Antippen öffnet eine Stage (↑ ↓ blättert, Zurück führt zur Liste):
    Name, **Schuss und Zeit genügen**; Hit Factor von Hand (z. B. aus der Ergebnisliste) geht dem berechneten vor
  - **Schießhand** je Stage (freiwillig): Beidhändig, Strong Hand, Weak Hand oder Gemischt. Steht in der Liste, im Eintrag und im Ergebnisbild; „Als Vorlage“
    übernimmt sie, „Neuer Eintrag“ nicht. Kein Vergleich in der Analyse, nicht im Nachweis
  - Je Stage aufklappbar und freiwillig: **Papierziele** (je 1–3 Treffer A/C/D/M), **Stahlziele** (je 1 Treffer: S = fällt, M = Fehler),
    No-Shoots, Verfahrensfehler und Treffer. Aus den Zielen schlägt die App die Schusszahl vor; eine eingetragene Zahl gilt überall
    (Startseite, Analyse, Nachweis). Je Fehler (M), No-Shoot und Verfahrensfehler 10 Punkte Abzug (je Stage nie unter 0),
    **Hit Factor** = Punkte ÷ Zeit. Für den Eintrag: alle Punkte ÷ alle Zeiten der Stages mit Hit Factor und Zeit. Beim Bewerb dazu
    **Match-Prozent** von Hand. Ergebnisbild: eine Zeile je Stage, mit nur einer Stage deren Treffer
  - **Dauer** (nur IPSC, freiwillig): Minuten des ganzen Trainings oder Matches, unter der Liste der Stages; steht im Eintrag, nicht auf
    Bildern und nicht im Nachweis; „Als Vorlage“ übernimmt sie nicht
  - **Schüsse von der Uhr** (nur IPSC; vorbereitet für den [Schusszähler auf der Garmin-Uhr](docs/Garmin-Schusszaehler-Konzept.md), die Uhr-App
    gibt es noch nicht): Ein Link `…/Schiesstagebuch.html#uhr?v=1&datum=2026-12-29&dauer=42&s=24,12,32,19` öffnet ein Fenster mit den Schüssen je
    Stage bzw. Durchgang. Von dort in einen neuen Eintrag (Training oder Bewerb; Waffe, Munition, Schießstand und Wertung vom letzten IPSC-Eintrag)
    oder in einen IPSC-Eintrag desselben Tages: Dort überschreibt die Uhr die Schusszahlen, mit „Rückgängig“; Name, Zeit, Ziele und Treffer
    bleiben. Gespeichert wird nichts von allein. Einfügefeld und (nur mit Demo-Daten)
    „Beispiel ansehen“: **Einstellungen → Funktionen → Garmin → IPSC**
  - Bewerb: Name und Platzierung erscheinen in der Grafik; der Bewerbsbericht ist ein eigenes PNG
  - **Ohne Ablauf** (Häkchen „Ablauf festlegen“ aus, Training/Bewerb, nicht bei IPSC): keine Treffer, Schusszahl von Hand; beim
    **Bewerb** zusätzlich Gesamtergebnis von Hand wie bei der Siegerehrung (optional „von max.“) –
    in Grafik (Kasten „Ergebnis“ mit Platzierung), Tagebuch, Ansicht und Nachweis
  - **DryFire** (Übung, Waffe, Notiz), **Weiterbildung** (Titel, Waffe, Schusszahl von Hand, Notiz) und **Siegerehrung**
    (Cup/Gesamtwertung: Platz/Teilnehmer, Gesamtpunkte (optional „von max.“) bzw. bei IPSC Hit Factor,
    Schusszahl von Hand, Wertungsmodus, Distanz wie beim Bewerb (nicht bei IPSC), Waffe, Notiz) haben
    keine Schussdaten: ohne Treffer-Tab, Munition und Ablauf (DryFire/Weiterbildung auch ohne Distanz); Treffer werden
    beim Wechsel nach Rückfrage entfernt. Die Grafik zeigt Name, Eckdaten und Notiz (Siegerehrung zusätzlich
    Platzierung & Gesamtergebnis; „DISTANZ“ im Kopf nur, wenn eingetragen).
    DryFire und Weiterbildung zählen als Termin, die **Siegerehrung nicht** (die Cup-Runden sind schon als Bewerbe
    erfasst); ihre Schusszahl (Gesamtzahl des Cups) ist nur Info in Eintrag und Grafik und zählt **nicht** zu den
    Schüssen (Nachweis, Startseite) – sonst doppelt mit den Runden. Schuss je Cup-Runde im Bewerb pflegen. Die Analyse wertet nur Training und Bewerb aus.
  - **Anschlag & Auflage** (eigene Karte bei Training, Bewerb, DryFire mit AR- oder Präzisionsgewehr, nicht bei IPSC; alles freiwillig): Körperhaltung
    (Liegend, Sitzend, Kniend, Hockend, Stehend, Rückenlage), Auflage vorne (Frei, Riemen, Zweibein, Stativ, Zielstock, Benchrest …), Auflage hinten (nur mit
    Auflage vorne) und „Bewegtes Ziel“ (ohne Häkchen: statisch). Ein Anschlag je Eintrag, bei einem Wechsel ein neuer Eintrag. Alles steht im Eintrag; Körperhaltung und
    Auflage vorne auch in der Tagebuch-Liste und im Ergebnisbild neben der Distanz. „Neuer Eintrag“ und „Als Vorlage“ übernehmen alles. Nicht im Nachweis
  - **Gefühl** (Training, Bewerb, DryFire; freiwillig): „Wie hast du dich gefühlt?“ mit fünf Gesichtern von „Sehr schwach“ bis
    „Sehr stark“, unter dem Tastenfeld (IPSC: unter der Liste der Stages) bzw. ohne Treffer am Ende der Angaben; nochmal tippen löscht die Angabe. Steht im Eintrag und in der
    Analyse, nicht auf Bildern und nicht im Nachweis; „Als Vorlage“ übernimmt es nicht
  - Treffer per Touch-Tastenfeld oder Tastatur (0–9, T = 10, E = 11, X; IPSC: A/C/D/M bzw. S/M;
    Fallscheiben: S/T/1 = Treffer, M/F/0 = Fehler)
  - **Runde löschen** (Ringe/Punkte, Fallscheiben und Streuung): Runde antippen, im Tastenfeld „Runde 03 löschen“. Die folgenden Runden rücken samt Trefferbild
    nach, der Ablauf hat eine Runde weniger; Rückfrage nur bei eingetragenen Treffern, danach „Rückgängig“. Die einzige Runde bleibt
  - **Trefferbild** (Training und Bewerb mit Ablauf; Ringwertung mit einer Scheibe aus den Stammdaten, z. B.
    Präzision/Schnellfeuer „1–10 + X“ oder „1–11“, Luftpistole „1–11 + X“ oder „1–12“): Treffer auf einer maßstabsgetreuen Scheibe
    antippen bzw. verschieben – die App rechnet den Ring aus Lage und **Kaliber** (Linienberührung zählt); Grenzfälle
    (< 1/10 Ringbreite, höchstens 2 mm an der Linie) gelb, auf der Scheibe und als Rahmen der Kachel; **„Grenzfälle prüfen“** wählt
    den ersten offenen, jede Wertwahl bestätigt ihn (Kachel grün) und springt zum nächsten, auch in die nächste Runde. Die Bestätigung
    wird mit der Lage gespeichert (`shotPlots[].ok`). Blauer Punkt auf der Kachel: Treffer liegt auf der Scheibe.
    **Zoom** bis 6× mit zwei Fingern oder − / +, freie Fläche ziehen verschiebt den Ausschnitt; **„+ Neuer Treffer“** setzt den nächsten
    Tipp immer als neuen Treffer, auch auf einem vorhandenen; **„+ Fehlschuss (0)“** trägt einen Schuss ohne Loch ein (rote Kachel, eigene
    Angabe im Eintrag und auf dem Trefferbild-PNG), ein leeres Feld bleibt offen
    Zeigt mittleren Treffpunkt und Streuung, auch in der Ansicht des Eintrags.
    **Winkel:** Ist die Distanz lesbar („50m“, „50 m“, „25“, „100 yd“; sonst keine Winkel), zeigen Trefferbild, Eintrag und
    Trefferbild-PNG die Streuung zusätzlich in mrad und MOA (mrad = mm ÷ m, 1 MOA = 1/60°) und – ab 3 Treffern, bei
    Langwaffen (AR, Präzision) und Einträge ohne Waffe – die **Visierkorrektur** in mrad und MOA, z. B. „Visier (50 m):
    ↑ 0,50 mrad (1,7 MOA) · → 0,36 mrad (1,2 MOA)“ (Pfeile: wohin der Treffpunkt verlegt wird, wie die Turm-Beschriftung).
    Klicks für eine Entfernung rechnet der Ballistik-Rechner (Optik aus den Stammdaten). Mit der Funktion „Ballistik“
    zeigt der Eintrag darunter **„Für die Ballistik“**: Kombination (passende Waffe zuerst), bei diesem Training gedrehte
    Klicks (vorbelegt mit dem Rechnerwert) → **Als Messpunkt übernehmen** (Distanz und Lage der Gruppe aus dem Eintrag,
    Fleck-Wetter der Kombination; ab 3 Treffern; ein zweites Mal ersetzt den Punkt dieses Eintrags).
    Öffnen über den goldenen Knopf **Trefferbild** in der Wertungs-Zeile des Treffer-Tabs (neben „Treffer leeren“;
    die Zeile zeigt nur den Wertungsmodus, der Ablauf steht unter „Angaben“)
  - **Scheibenfoto mit KI auswerten**: Foto je Serie an eine beliebige KI-App schicken, in der der Auftrag als feste Anweisung
    hinterlegt ist, die Antwort enthält einen Link „Im Schießtagebuch übernehmen“ (`…/Schiesstagebuch.html#treffer?…`) – er
    öffnet das Trefferbild mit den Treffern zum Prüfen (mehr Treffer als eine Runde: auf die folgenden leeren Runden verteilt, bei einem Eintrag ohne Treffer mit Frage nach der Schusszahl je Runde; fehlende Treffer antippen, eine volle Runde wächst dabei mit); Rückfallweg: Antwort/Link unter **Einstellungen → Funktionen →
    KI-Trefferauswertung** einfügen ([Anleitung](docs/Scheibenfoto-KI.md); Auftrag ebenda). Rasterscheiben nennt der Auftrag mit; angetippt öffnet
    ihr Link das Trefferbild in einem Eintrag mit **Streuung**, zum Einschießen fügst du die Antwort im **Fleck-Assistenten** ein („Link einfügen“ bei den Treffern, sie ersetzen die Serie)
  - **KI-Munitionsdaten**: Munition nennen oder die Packung fotografieren, die KI (Auftrag unter **Einstellungen → Funktionen →
    KI-Munitionsdaten**, auch über **Stammdaten → Munition → „Mit KI anlegen“**) sucht die Herstellerangaben und antwortet mit dem Link
    „Im Schießtagebuch anlegen“ (`…/Schiesstagebuch.html#munition?…`). Er öffnet das Formular „Neue Munition“ vorausgefüllt, die Werte der KI
    gold umrandet, gespeichert wird erst mit „Speichern“; bei gleicher Bezeichnung zuerst „Vorhandene ergänzen“ oder „Als neue Munition
    anlegen“. Eigene Schreibweisen von Kaliber, Hersteller und Geschosstyp übernimmt die App selbst, die Quelle steht in der Bemerkung
  - **KI-Optikdaten** (nur mit der Funktion Ballistik): dasselbe für Zielfernrohre, Auftrag unter **Einstellungen → Funktionen → KI-Optikdaten** oder über
    **Stammdaten → Optiken → „Mit KI anlegen“**, Link `…/Schiesstagebuch.html#optik?…`. Er öffnet das Formular „Neue Optik“ mit Bildebene, Kalibrierung,
    Vergrößerung, Klickwert, Verstellwegen und Absehen; ein Absehen, das die App kennt, wird ausgewählt, sonst bleibt sein Name. Fehlen Bildebene oder
    Einheit, weist das Formular darauf hin; Winkel ohne Einheit werden nicht übernommen. Bei gleicher Optik zuerst „Vorhandene ergänzen“ oder „Als neue Optik anlegen“
  - **KI-Absehen**: Mit einer Maßzeichnung liefert die KI in derselben Antwort den Absehen-Link `…/Schiesstagebuch.html#absehen?…` (auch über
    **Stammdaten → Absehen → „Mit KI anlegen“**). Er öffnet „Neues Absehen“ mit Skalen, Fall- und Windpunkten, Kreis und Balken; verbunden wird über den Namen, die Reihenfolge
    der Links ist egal. „Antwort einfügen“ mit beiden Links öffnet erst das Absehen, nach dem Speichern die Optik. Das Häkchen „verglichen“ setzt nur der Nutzer
  - **Hilfe an jeder Funktion**: „Anleitung“ und, wo es Links oder Kopiertexte gibt, „Schnittstelle“ mit Aufbau, Beispiel und Grenzwerten; gesammelt unter
    **Über die App → Schnittstellen**, damit auch andere Programme Daten übergeben können (`src/views/help.html`, geprüft durch `tests/help.test.js`)
  - **Scheibenkarten** (Stammdaten → Scheibenkarten): gedruckte Karte mit Kürzel und QR-Code für Waffe, Kaliber, Stand, Distanz und
    Wertungsmodus (z. B. CS2-K-FSV-25-P10, zusammengesetzt aus **Stammdaten → Kürzel**: fehlende oben mit Vorschlag, vergebene je Art in einer zugeklappten Gruppe; `shortCodes`, mit Cloud-Abgleich und Backup). Bei Langwaffen optional mit **Anschlag** (Körperhaltung, Auflage vorne/hinten, bewegtes Ziel) als Zusätze hinter dem Schlüssel: `DB-308-DS-100-P10/KH=LI/AV=BP`, gedruckt als zweite Zeile mit Klartext neben dem QR-Code; die Karte passt dann nur zu Einträgen mit diesem Anschlag. Die festen Kürzel der Zusätze stehen unter Stammdaten → Kürzel → „Zusätze“ (nicht änderbar; `core/keyExtras.js`). Auch für Streuung mit Rasterscheibe (DB-308-DS-100-STR), Fallscheiben (CS2-K-FSV-10-FS) und IPSC (ohne Distanz: CS2-K-FSV-IPMI), bei den letzten beiden ohne Treffer aus dem Foto. Liegt sie im Foto, kommen die Treffer in den passenden Eintrag des Tages, sonst startet der Termin mit diesem Schlüssel oder es entsteht ein neuer; der
    QR-Code bereitet den Eintrag auch ohne Foto vor ([Regeln](docs/Scheibenfoto-KI.md)). Der Kopieren-Knopf (Liste und Seite der Karte) legt den Schlüssel in die Zwischenablage, zum Einfügen in die Notiz eines Termins.
    **Karten drucken**: Karten anhaken (neue und solche mit geändertem Kürzel sind vorgewählt), Vorschau aller A4-Bögen zu je 10 Karten, dann Drucken / PDF in einem Zug oder je Bogen eine PNG-Datei. Karte 85 × 55 mm, im Druckdialog 100 % wählen
  - **PNG erstellen**: Ergebnis-Grafik, Bewerbsbericht bzw. **Trefferbild** (Scheibe mit Treffern je Runde, Treffpunkt,
    Streuung) – **Speichern** wie beim Backup: am Handy Teilen-Menü (z. B. „Bild sichern“, Fotos, Drive, Messenger),
    am PC Download-Ordner; **Ansehen** zeigt das Bild groß (lange drücken → „Bild herunterladen“, kopieren oder teilen)
- **Tagebuch** – kompakte Liste (Datum, Art, Ergebnis; Bewerbsname bzw. beim Training die Disziplin „Wertung · Distanz“; darunter Waffe und Stand); Suche immer sichtbar, Filter (Jahr, Waffe,
  Distanz, Modus, Art) und Sortierung einklappbar (Standard: eingeklappt); zeigt je 50 Einträge, „Weitere anzeigen“ lädt
  die nächsten 50 (Suche/Filter wirken immer auf alle Einträge); mehrere Einträge eines Tages nach Titel (natürlich, „Runde 4“ über
  „Runde 3“ bei neu → alt), die Siegerehrung nach den Bewerben des Tages. Antippen öffnet die **Ansicht** des Eintrags – schreibgeschützt
  mit Grafik, Eckdaten, Bewerbsbericht und Treffern; dort Bearbeiten, PNG, Als Vorlage und Löschen
- **Hinweise rechts oben im App-Kopf** – kleine Symbole ohne Zahlen, nur solange etwas ansteht: Reinigung fällig (Waffe),
  Backup fällig (Daten & Sicherung), Behörden-Frist fällig (Eintrag bzw. Nachweis), GitHub-Schlüssel abgelaufen. Tippen führt gleich dorthin; daneben die
  Wolke für den Cloud-Abgleich
- **Termine** (Funktion unter Einstellungen → Funktionen, Standard: aus; `appointmentsEnabled` und Kalender-Link `calendarSource` mit
  Cloud-Abgleich und Backup) – aus einem veröffentlichten Kalender (ICS-Link, z. B. Outlook); die App liest nur, angelegt, verschoben und
  erinnert wird im Kalender. Titel `Typ - Schießstand - Name` (nur die ersten beiden „ - “ trennen), Typ = Training, Bewerb,
  Weiterbildung, Siegerehrung, DryFire oder **Veranstaltung** (Weihnachtsfeier, Reinigungstag …: steht nur da, startet keinen Eintrag,
  der Ort darf frei sein), Schießstand als Kürzel oder Name, statt des Stands auch der ganze Schlüssel
  (`Training - CS2-K-FSV-25-P10`). Bei Weiterbildung, DryFire und Siegerehrung darf der Stand fehlen (`Weiterbildung - Jagdkurs`). Unbekanntes wird mit Hinweis gezeigt. Startseite: die nächsten Termine (Anzahl einstellbar), „Alle ›“ öffnet
  die Liste nach Monaten (400 Tage voraus). Ein Termin startet den Eintrag mit Tag, Art, Stand und Name, mit Schlüssel auch Waffe, Kaliber,
  Distanz und Wertungsmodus; am Tag selbst gleich aus der Zeile. Der Eintrag bleibt mit dem Termin verknüpft (Feld `appointment`): Begonnen und nicht gespeichert heißt
  die Zeile „Fortsetzen“ und führt zurück in den Editor, gespeichert „Erfasst“ und öffnet ihn; neu angelegt wird nur, wenn es keinen gibt. **Notiz des Termins:** Jeder Eintrag ist ein
  durchgängiger Schlüssel mit Zusätzen (`CS2-K-FSV-25-P10/AB=3x10` = Runden x Schuss, IPSC `CS2-K-FSV-IPMI/AB=8+4` = Papier + Stahl, bei Langwaffen der Anschlag
  `/KH=LI/AV=BP`; alle dürfen fehlen, die ältere Form `…-P10-3x10` gilt weiter). Ein Zusatz allein (`KH=LI`) gilt für alle Schlüssel ohne eigenen. Leerzeichen und Zeilenumbrüche dazwischen sind egal, manche Kalender liefern die Umbrüche nicht mit. Jeder Schlüssel wird ein Eintrag zum
  Starten, auch zwei gleiche; `Bewerb 2: <Schlüssel>` gibt ihm eine Bezeichnung. Anderer Text steht in `/* … */` und bleibt als Notiz beim Termin; ohne die Zeichen
  bleibt er auch, mit Hinweis. Ein zu großer Ablauf nennt die Grenze (`2x40`: „max. 30 Schuss je Runde“). Weiter verstanden: Ablauf mit Leerzeichen (`… 3x10`) und einzelne Angaben `Waffe:`, `Kaliber:`, `Distanz:`, `Munition:`,
  `Wertung:` (Kürzel oder Name, auch IPSC und Fallscheiben, z. B. `IPMI`; `Scheibe:` versteht dasselbe und den Namen der Scheibe) und `Ablauf: 3x10` für alle Schlüssel ohne eigenen. Geladen wird mit „Termine aktualisieren“ und automatisch
  beim Öffnen der App, wenn der Stand älter als 6 Stunden ist. Lässt der Kalender-Server das Laden im Browser nicht zu: Datei
  herunterladen und wählen, oder über das eigene Repo bei **GitHub** automatisch aktualisieren. „KI-Auftrag“ erklärt ihr die Schreibweise, die Kürzel der Stände und die festen Zusätze. Die geholten Termine bleiben auf
  dem Gerät (`appointmentsCache`), vergangene 14 Tage lang und nur, damit ein Foto mit Scheibenkarte seinen Termin findet
- **Verbindungen** – Einstellungen → Verbindungen: GitHub und Cloud einmal einrichten, prüfen und trennen, dazu je eine Anleitung.
  Verwendet werden sie dort, wo sie wirken: Daten & Sicherung → GitHub-Backup und Cloud-Abgleich, Funktionen → Termine
- **GitHub-Ablage** (Einstellungen → Verbindungen → GitHub, anfangs aus, Einrichtung: [docs/GitHub-Ablage.md](docs/GitHub-Ablage.md)) – eigenes privates
  Repo des Nutzers: Ein Zeitplan holt dort einmal am Tag den Kalender, die App liest ihn beim Öffnen, wenn ihr Stand älter als 6 Stunden
  ist. „Aktualisieren“ bei den Terminen lässt GitHub sofort holen, Neues erscheint von selbst. Repository und Schlüssel bleiben auf dem Gerät (`githubStore`), öffentliche Repos werden abgelehnt.
  **Backup dorthin** von selbst nach Änderungen, höchstens einmal am Tag, dazu „Jetzt sichern“; frühere Stände stehen unter „Wiederherstellen“ (öffnen den Abgleich-Dialog).
  Verschlüsselt mit dem Sync-Schlüssel der Cloud, ohne Cloud mit eigenem Passwort; das Passwort allein öffnet die Datei. Zählt als Backup,
  „Backup fällig“ erscheint dann nur, wenn es seit 3 Tagen fehlschlägt.
  **Neues Gerät:** Nach dem Verbinden kommt das Firebase-Projekt aus dem Repo, mit E-Mail, Anmelde- und Sync-Passwort ist alles eingerichtet.
  Ohne Kalender-Link zeigt die App eine selbst abgelegte `termine.ics`
- **Stammdaten** – Übersicht in drei Gruppen (Waffen und Munition mit Optiken, Absehen, Kombinationen · Scheiben und Wertung · Schießstände und Vereine) mit Anzahl
  bzw. „⚠ Reinigung“ und fehlenden Kürzeln; je Liste eine eigene Seite mit „+ Neu“ (`ui/masterNav.js`). Listen: Waffen (Name, ein oder mehrere Kaliber – z. B. Wechselsystem 9×19 + .22lr, unter „Angaben“ per
  Schnellauswahl; Waffenart → Waffen-Icon; nach Waffenart gruppiert; **Wartung** auf der Detailseite, siehe unten), Munition
  (Hersteller, Produktlinie, Kaliber, Geschosstyp, Gewicht in gr mit Umrechnung in g, **Geschwindigkeitsklasse**
  Subsonic/SV/HV/Hyper, V0 in fps oder m/s mit Umrechnung, Stück je Packung, Artikel-Nr., **Los-Nr.** – das Los
  gehört zur Bezeichnung, „Als neue Munition speichern“ legt ein neues Los an; nach Kaliber gruppiert),
  **Ballistik** (Funktion unter Einstellungen → Funktionen, Standard: aus; Freigabe `ballisticsEnabled` mit Cloud-Abgleich
  und Backup; ausgeschaltet bleiben alle Angaben erhalten): **Optiken** (Katalog mit Herstellerangaben – Vector Optics Paragon
  3-15x50 SFP Gen II (SCOM-25) mit VPA-2 MIL, Constantine 1-8x24 VCO-1 MIL, Paragon 1x18 Prism (SCPS-M10) mit VEP-CDR MOA,
  Steiner Ranger 6 3-18x56 4A-I –, per KI (KI-Optikdaten) oder eigene Eingabe: Bildebene FFP/SFP mit
  Kalibrier-Vergrößerung, Vergrößerung, Einheit mrad/MOA, Klickwert, Verstellweg Höhe/Seite, Türme mit Kappen, Zero-Stop mit
  Weg über Null, Absehen aus der Liste oder nur sein Name; Winkel auch als „1 cm/100 m“, „1/10 MIL“ oder „170 cm“),
  **Absehen** (eigene Liste, ein Absehen für mehrere Optiken: Strichskala Höhe und Seite, Fallpunkte, Windpunkte, Kreis, Punkt und Balken als Maße
  aus der Herstellerzeichnung, mit Vorschau beim Ausfüllen; bis zum Häkchen „Mit der Herstellerzeichnung verglichen“ zeigt der Rechner „Absehen ungeprüft“;
  die 4 eingebauten sind fest, „Als Kopie bearbeiten“ legt ein eigenes an; Optiken mit nur diesem Namen werden beim Speichern verknüpft),
  **Laufdaten je Kaliber** an der Waffe (Lauflänge in mm oder Zoll, Drall 1:x″ rechts/links) und ein Block **Ballistik**
  bei der Munition (Luftwiderstand G1/G7/KK-Modell, BC, Geschosslänge, Ø, Testlauf, Temperatur-Einfluss der V0, GEE laut Hersteller) sowie
  **Kombinationen** (Waffe + Kaliber + Optik + Munition mit Visierhöhe, Fleck, optional Fleck-Wetter, gemessener V0 und „Auf GEE eingeschossen“;
  Kontrolltabelle aus dem Rechenkern: Höhe in mrad/MOA, Klicks, Geschwindigkeit; Hinweise zu Drallstabilität,
  Schallgrenze und kurzem Lauf; unter Einstellungen → Funktionen → Garmin → Ballistik kopiert **Für Uhr kopieren** alle vollständigen
  Kombinationen samt Abgleich als kurzen Text für die geplante Uhr-App, mit Anzahl, Größe und den fehlenden Angaben der übrigen – Format und
  Stand der Uhr-App: [Garmin-Ballistik-Konzept.md](docs/Garmin-Ballistik-Konzept.md)), **Schießstände** (Adresse mit Länderauswahl – Standard Österreich –, Homepage,
  Telefon, E-Mail, Distanzen als Checkboxen 25m/50m/100m/200m/300m/IPSC, Öffnungszeiten je Wochentag mit
  Von/Bis – in den Details jeder Tag eine Zeile –, Checkboxen „An Feiertagen geschlossen“ und „Nur nach Voranmeldung“ plus weitere Hinweise; „Navigation“ öffnet die Route in Google Maps), **Scheiben** (Maße – höchster Ring, Ø, Ringbreite, Ø Innenzone, Spiegel, übliches Kaliber 4–13 mm, leer = 9 mm; gezeichnetes Bild;
  Vorlagen Präzision, Schnellfeuer (Duell-Maße), Luftpistole, Luftpistole 10 m ISSF; Art **Raster** für die Wertung „Streuung“ und den Fleck-Assistenten – Rasterweite,
  Raster von der Mitte, dicke Linie alle n Felder, Raute mit Innenraute und Ring in der Mitte, Vorlage „MRAD-Raster 26 × 26 cm“ mit 1 cm
  Raster; eine von einem Wertungsmodus
  verwendete Scheibe lässt sich nicht löschen) und Wertungsmodi (Ringe/Punkte mit **Scheibe** und **Punkten** – Innenzone als X, z. B. „1–10 + X“, oder
  als eigene Zahl, z. B. „1–11“; ohne Scheibe nur ein Höchstwert, kein Trefferbild –, IPSC Minor/Major, Fallscheiben oder Streuung mit Rasterscheibe, Zielscheiben-Icon
  inkl. „Fallscheibe“, Darstellung). Im Eintrag wird nur noch ausgewählt; er speichert eine Kopie der Scheibe und die Punkte. **Umstellung (2026-12-26):** Bis dahin wertete die Scheibe selbst. Ältere Daten – lokal, aus der
  Cloud, Backup, Stammdaten-Datei – wandelt die App von selbst um (gleiche Scheiben zusammengelegt, `core/scoringSplit.js`) und zeigt einmal eine Übersicht.
  **Neue App startet leer:** Es werden keine Wertungsmodi oder Scheiben mehr automatisch angelegt (nichts zum Abgleichen,
  nach dem Löschen der Browserdaten überschreibt nichts den Cloud-Stand). Solange nichts angelegt ist, steht statt der
  Startseite die Auswahl **„Willkommen“**: mit GitHub oder der Cloud verbinden, Backup-Datei öffnen, mit Vorlage starten (s. u.), Demo-Daten
  ansehen oder „Leer starten“ (gilt bis zum nächsten Öffnen; sie kommt wieder, solange nichts angelegt ist). Erfassen geht auch ohne (Ringe 0–10). Treffer-Links nutzen ohne eigene Scheibe der Art
  die eingebaute Vorlage (nur im Eintrag). Bestehende Wertungsmodi und Scheiben bleiben unverändert.
  Ältere Wertungsmodi und Einträge (Art der Zielscheibe + Höchstwert) werden der passenden Vorlage zugeordnet;
  Sonderwerte ohne Vorlage fallen auf die Standardwertung der Art zurück (höhere Treffer entfallen).
  **Wartung einer Waffe** (Karte auf der Detailseite): „+ Wartung eintragen“ mit Art (Reinigung, Teil getauscht, Service,
  Sonstiges), Kaliber bei Wechselsystemen, Datum und Notiz. Die App zählt aus dem Tagebuch die Schüsse seit der letzten Reinigung
  je Kaliber (Training, Bewerb und Weiterbildung; DryFire nicht; Einträge ohne Schusszahl werden genannt, darum „ca.“) und seit
  jeder Wartung. Schüsse vom Tag der Wartung zählen als davor. Nur „Reinigung“ setzt den Zähler zurück. Im Waffen-Formular
  (freiwillig): **Reinigung fällig nach** Schuss und/oder Monaten – was zuerst eintritt – und **Schuss vor der App** je Kaliber.
  Ist eine Reinigung fällig, erscheinen ein **Symbol rechts oben im App-Kopf** (Tippen öffnet die Waffe, bei mehreren die Liste)
  und „⚠ Reinigung“ auf der Startseite bei den Stammdaten; ohne eingetragene Reinigung gibt es keinen Hinweis.
  Einträge sind über **eindeutige IDs** mit Waffe, Munition, Schießstand und Wertungsmodus verknüpft: Wird ein Datensatz
  umbenannt (oder die Waffenart geändert), übernehmen alle Einträge die Änderung automatisch. Ältere Einträge ohne ID
  werden beim Start einmalig über den Namen zugeordnet. **Stammdaten löschen** (alle Arten gleich, `core/masterRemoval.js`):
  gesperrt, solange ein anderer Datensatz davon abhängt (Waffe/Optik/Munition in einer Kombination, Scheibe in einem
  Wertungsmodus, Waffe/Schießstand/Wertungsmodus in einer Scheibenkarte – der Hinweis nennt ihn); sonst Rückfrage (nennt die Anzahl betroffener Einträge, die ihre Angaben
  behalten) und danach „Rückgängig“ im Hinweis (10 s). Beim Backup-Import gilt gleiche ID = gleicher Datensatz.
  **Import rückgängig:** Vor jedem Import (JSON-Backup, Stammdaten-Datei, Vorlage, MantisX, Laser Academy) merkt sich die
  App die betroffenen Datensätze; „Rückgängig“ im Hinweis danach oder unter Daten & Sicherung → Wiederherstellen (letzter Import,
  30 Tage; seitdem bearbeitete Datensätze bleiben, neue Einträge gehen in den Papierkorb – bei MantisX/Laser werden sie
  entfernt, damit die CSV erneut importierbar bleibt). Meta `importUndo`, gerätebezogen (nicht abgeglichen, nicht im Backup).
  **Backup wiederherstellen – Abgleich-Dialog** (`core/backupPlan.js`): vor dem Übernehmen je Bereich (Einträge, Waffen, Munition,
  Optiken, Absehen, Kombinationen, Schießstände, Scheiben, Wertungsmodi, Scheibenkarten, Vereine, Behördenkontakte, Schütze, Einstellungen) alle
  Datensätze mit Status und kurzem Unterschied (Einträge: Datum, Disziplin); Häkchen je Datensatz und „Alle/Keine“.
  Keine automatische Entscheidung: neu angehakt, geändert mit „Backup neuer“ (angehakt) / „Gerät neuer“ / „Unterschied“
  (ältere Backups ohne Zeiten; nicht angehakt), „Nur hier“ bleibt, gelöscht wird nichts. Ist hier etwas neuer, stehen oben
  zwei Vorauswahlen: **„Fehlendes ergänzen“** (Vorgabe) und **„Vollständig zurücksetzen“** (hakt auch Geändertes an). Immer ergänzt (nur Info):
  neue Messpunkte der Kombinationen und MantisX-IDs gelöschter Einträge. Ab Backup-Format 2 mit Änderungszeiten (`changedAt`).
  Außerdem **Schütze** (Name, Geburtsdatum, Waffendokument-Nr., Adresse & Kontakt) und **Vereine** (mehrere möglich;
  wie bei den Schießständen Adresse, Homepage, Telefon, E-Mail, Ansprechperson mit Navigation, dazu Mitglieds-Nr.,
  Mitglied seit, Verband, Lizenz-Nr.) für den Trainingsnachweis (Nachweis) – Formulare einspaltig (eine Zeile je Feld).
  Reihenfolge: Munition, Waffen, Scheiben, Wertungsmodi, Schütze, Vereine, Schießstände.
- **Ballistik** (nur mit der Funktion „Ballistik“; Kachel neben Erfassen auf der Startseite, ohne Kombination führt sie zu Stammdaten →
  Kombinationen) – **Rechner** (kompakt: oben Kombination und Entfernung, gleich darunter Ausgabe, Ergebnis und Absehen, am Handy
  ohne Scrollen): Kombination wählen, Entfernung in einer Zeile (Zahl mit − / + im Schritt des Tafel-Raster, Zahl eintippbar).
  Am Handy unter dem Absehen, bei SFP unter Vergrößerung, „Absehen bis“ und Warnungen (am PC rechts bei den Eingaben) der zugeklappte
  Kasten **Wetter** („Wetter · Fleck“ bzw. „· online 14:30“) mit den Werten als Tabelle in zwei Spalten (Wind, Temperatur, Luftdruck,
  dazu Luftfeuchte, Winkel, Richtung, Breite, wenn belegt) und **Ändern** (Rahmen gold, sobald Wind oder Winkel nicht 0 sind); aufgeklappt mit den
  Überschriften Wind, Wetter und Winkel, Erddrehung: Wind in m/s mit Richtung als Uhrzeit (3 Uhr = von rechts), Wetter
  (Temperatur, Luftdruck am Ort, Luftfeuchte; Start mit dem Fleck-Wetter) und Schusswinkel. Wind und Winkel beginnen bei jedem
  App-Start bei 0 (12 Uhr), damit die Entfernung allein schnell eine Verstellung ergibt; Wetter, Schussrichtung und Breitengrad
  bleiben gemerkt. **Erddrehung (Coriolis)**: **Schussrichtung** (Schnellwahl N … NW, Grad-Feld
  oder **Mit Kompass messen**: Handy flach, Oberkante zum Ziel, Live-Anzeige, „Übernehmen“ nur flach gehalten; ohne Kompass bzw.
  Freigabe ein Hinweis) und **Breitengrad** auf ganze Grad (N/S, **vom Standort** ohne Übertragung; leer = ohne Coriolis,
  ohne Schussrichtung nur seitlich). Gerechnet in der Flugbahn (−2 Ω × v), auf der Fleck-Entfernung 0. **Aerodynamischer
  Sprung** bei Seitenwind nach Litz (aus Sg und Geschosslänge, nur mit Drall-Angaben; Rechtsdrall + Wind von rechts = tiefer;
  bei KK bzw. unter Schall mit Hinweis „nur genähert“). **Wetter abrufen** (nur auf Knopfdruck): beim ersten Mal ein Hinweis, dann Standort des
  Handys, auf 2 Nachkommastellen (~1 km) gerundet an den freien Wetterdienst Open-Meteo; Anzeige von Temperatur, Luftdruck
  am Ort, Feuchte und Wind in 10 m Höhe (Stärke, Himmelsrichtung, Böen) – „Übernehmen“ setzt Temperatur, Luftdruck und
  Feuchte und den Breitengrad (ganze Grad), die Windstärke nur per Haken; mit Schussrichtung zusätzlich per Haken die Windrichtung
  als Uhrzeit („kommt etwa von 3 Uhr“). Der Ort wird nicht gespeichert; ohne Freigabe,
  ohne Netz oder nach 10 s ein Hinweis, die Felder bleiben. Ausgabe **Turm** (Klicks ▲/▼ und R/L, Winkel, cm), **Absehen** (Haltepunkt; bei SFP
  für die eingestellte Vergrößerung umgerechnet, Start bei der Kalibrier-Vergrößerung; bei Fallpunkt-Absehen wie VCO-1
  der nächste Punkt plus Rest – VCO-1 nach der Maßzeichnung des Herstellers: 0,7 mil = Querstrich ohne Zahl, Fallpunkte
  4 = 1,63 · 5 = 2,76 · 6 = 4,25 · 7 = 5,56 · 8 = 7,33 mil) oder **Kombiniert** (Höhe im Absehen
  bis zur Grenze **Absehen bis** – Start Strich 6, bei MOA 20, Schritt 0,5, gemerkt je Kombination, gezählt in Strichen im Glas –,
  immer auf dem Strich darunter bzw. dem Fallpunkt darunter, den Rest ▲ am Turm; über der Grenze auf dem Grenz-Strich halten, Rest drehen;
  die **Seite ganz am Turm** (für Böen: Spalte „je 1 m/s“ der Schusstafel); mit Zero-Stop höchstens bis zum Anschlag, darüber
  bzw. unter dem Fleck ohne Runden halten; bei Absehen ohne bekannte Striche ohne Runden); voreingestellt nach der Optik:
  Türme mit Kappe und Absehen mit Haltemarken → Absehen, sonst Turm; Jagdabsehen ohne Haltemarken (4A-I) Turm oder Absehen (frei halten), nie Kombiniert.
  Bei Turm zwei Kästen (Höhe/Seite, „▲ 30 Klicks“), bei Absehen eine große Zeile („Marke 3,1 · 0,6 links“), darunter der Treffer
  ohne Korrektur („112 cm zu tief, 2 cm zu weit rechts“); bei Kombiniert drei Kästen: Höhe und Seite am Turm wie bei Turm, darunter
  „Absehen · Rest der Höhe“ wie bei Absehen („Marke 5,0“, „100 cm höher halten“).
  Zu sehen sind zuerst nur Überschrift und große Zeile; der Pfeil **▾** in jedem Kasten (bzw. Tippen auf einen Kasten) zeigt die Zeilen aller Kästen
  (bei jedem App-Start zugeklappt, Zero-Stop-Rest bleibt immer stehen).
  In den Details die Gründe als Liste mit Pfeil in Richtung des Treffers (▲ ▼ ◀ ▶): bei seitlichem Versatz „Grund Seite“ (Wind 0 cm, Drall 2 cm ▶,
  Coriolis 1 cm ▶), immer „Grund Höhe“ (Flugbahn 150 cm ▼, Sprung 5 cm ▼, Coriolis 3 cm ▲); bei Turm und Kombiniert im Kasten Höhe bzw. Seite, bei Absehen zwei Spalten. SFP: **Vergrößerung** unter dem Absehen per Schnellwahl
  aus dem Bereich der Optik in einer Reihe (Kalibrierung markiert) mit der Zeile „1 Strich = … mrad · … cm/100 m · Skala unten bis …“;
  eingeklappt „Feinstellung und SFP-Tabelle“ mit ±0,5, Regler und der **SFP-Tabelle** (echter Wert der Striche 1–10 je Vergrößerung, Spaltenkopf setzt die Vergrößerung).
  In allen drei Modi zeigt eine **Absehen-Grafik** (immer sichtbar; am PC links fest neben den Eingaben) das echte Absehen
  (VPA-2 nach der Werkszeichnung wie die Vorlage: Mitte offen mit Leuchtpunkt, Zahlen rechts der Achse, 0,2-mil-Striche
  zwischen den Wind-Punkten ab dem 2. Punkt, Balken 1 mil nach der Skala; VCO-1 komplett mit Hufeisen, Stamm,
  Fallpunkten 4–8 und Wind-Punkten, Seitenskala 3–10 mil, Entfernungsmesser für 45 cm Schulterbreite und 1×-Ring; 4A-I
  nach den Abdeckmaßen der Anleitung mit feinem Kreuz, drei Balken und Leuchtpunkt – SFP ohne Marken: die Schnellwahl
  3×–18× (Start 18×) verschiebt nur die Balkenspitzen („Balkenspitzen bei 4,0 mrad“), die Haltewerte bleiben gleich; eigenes
  Absehen nach seinen Maßen, ist nur der Name bekannt, als beschriftetes Hilfsraster in mrad/MOA) mit einem **X** und Schildern im Bild: Absehen = „Marke …“ am X
  (Fall → unter der Mitte, Wind von rechts → links); Kombiniert = grüner Kreis „Turm ▲ 2 · R 14“ in der Mitte, X auf dem
  Strich (ohne „ohne Korrektur“, es läge dicht am X); Turm = X in der Mitte mit den Klicks und grau „ohne Korrektur“. VPA-2 schreibt
  an die Striche wahlweise die **echten mrad** bei der eingestellten Vergrößerung oder den **Aufdruck** (2, 4 … 10);
  die Beschriftung folgt diesem Schalter: bei „echte mrad“ nennen große Zeile und Schild am X die
  Marke in echten mrad (Strich-Ablesung dazu, z. B. „Marke 2,1 mrad“ · „Strich 3,2“), bei „Aufdruck“ in Strichen
  („Marke 3,2“); eine Zeile unter dem Bild gibt es nicht (Name und „Groß ›“ stehen dort); die Zahlen stehen mittig neben ihrem Strich und über dem X, das X liegt hinter den Strichen, das Schild steht links der Achse.
  Im Rechner steht das Absehen immer im Haltebereich und in **Nacht** (dunkles Glas, helle Striche), ohne Knöpfe; die Knöpfe
  gibt es im Vollbild „Groß“: Zahlen echte mrad/Aufdruck (gilt auch im Rechner), Nacht/Tag (nur Vollbild, Standard Nacht,
  beides gemerkt auf dem Gerät) und die Ansicht VPA-2: **Haltebereich** (ganzer Vorhalte-Baum), **Strichplatte**, **Gesamt**, **Mitte**. Liegt der Haltepunkt außerhalb der Teilung: X rot am
  Rand mit Pfeil und Hinweis „passt bis 11,5×“ bzw. „oder „Kombiniert“ ab 20 Klicks am Turm“. Bei FFP-Optiken mit Sehfeld
  im Katalog (Constantine, 4,5 m/100 m bei 8× laut Hersteller) wählt im Vollbild
  **Ansicht „Auto · 1× · 2× · 4× · 6× · 8×“** den Ausschnitt wie im Glas (Auto = um das X); die Haltewerte bleiben gleich,
  die Ansicht gilt nur für die laufende Sitzung. Antippen bzw. „Groß“ öffnet das Vollbild (zwei Finger zoomen, ziehen verschiebt, Doppeltipp zeigt
  alles, + / −, Vergrößerung; Zurück-Taste und Escape schließen). Die Optik-Stammdaten zeigen das gewählte Absehen als Vorschau.
  Absehen „nur halten“ (**VEP-CDR** des Prismas 1×: Punkt 2 MOA, Ring Ø 62/68 MOA, Marke unten 7 yd, nach dem Herstellerbild):
  keine Wahl Turm/Absehen/Kombiniert und keine Klicks – nur das ganze Absehen mit dem X und „X 4,0 MOA tief · 2,8 L“ samt
  „≈ 35 cm höher / 25 cm rechts halten“; die Schusstafel (auch Bild/Druck) zeigt Höhe und Seite zum Halten (▲/▼, R/L) ohne Klick-Spalten.
  Dazu V0, Geschwindigkeit, Energie, Flugzeit; Zero-Stop: reicht der Weg über Null nicht, Klicks bis zum Anschlag plus
  Rest zum Halten (Tafel: „+“); Warnungen (unter dem Fleck mit Zero-Stop, mehr als die Hälfte des Verstellwegs, Schallgrenze), Hinweise zu Drallstabilität und Kombination. **Schusstafel**: Raster nach
  Fleck (bis 75 m: 25–200 m alle 25 m, sonst 100–600 m alle 50 m; von/bis/Schritt änderbar, je Kombination), Höhe und
  Seite in mrad/MOA mit Klicks, Geschwindigkeit und Energie für den eingegebenen Wind und das Wetter; Antippen übernimmt
  die Entfernung. **Bild teilen** (Handy: Teilen-Menü, PC: PNG-Download) und **Drucken** (Kartengröße oben auf A4, mit
  Schnittkante) geben die Tafel mit Kopfzeile (Kombination, Fleck, Wetter samt Quelle, Wind, Winkel, Schussrichtung und Breitengrad,
  Datum) und der
  Zusatzspalte „je 1 m/s“ aus (Seite für 1 m/s Wind voll von der Seite, ohne Drall-Abdrift – für Windwechsel am Stand
  mal Windstärke nehmen). **Messpunkte**: „Treffer bestätigen“ speichert zur gewählten Entfernung die tatsächlich
  nötige Höhe (gedrehte Klicks bzw. Winkel, vorbelegt mit dem Rechnerwert, plus Lage der Gruppe in cm hoch/tief) samt
  Datum, Wetter und Winkel an der Kombination (Liste, Löschen mit Rückfrage und Rückgängig; abgeglichen und im Backup). Optiken ohne
  Klicks (Prisma mit Absehen „nur halten“, z. B. VEP-CDR) fragen auch hier keine Klicks, sondern die Korrektur als Winkel
  (gedreht + gehalten). Punkte aus einem später gelöschten Eintrag bleiben und zählen weiter („aus gelöschtem Eintrag“). **Abgleich**:
  passt genau einen Wert an die Messpunkte an – die wirksame V0, bei gemessener V0 einen Faktor auf den BC (auf
  Stand-Entfernungen sind V0 und BC aus Treffern nicht trennbar); Vorschau mit Rest je Punkt („bisher“/„danach“, Haken
  = Punkt verwenden) und Schusstafel vorher/nachher, Warnung bei mehr als 10 % (V0) bzw. 20 % (BC) Abweichung,
  **Übernehmen** / **Rückgängig** (eine Stufe zurück). Rechner, Tafel, Bild und Druck rechnen dann damit („abgeglichen
  am … aus n Messpunkten“); die Kontrolltabelle der Kombination zeigt weiter die Ausgangswerte. **Fleck vergleichen** („Fleck vergleichen ›“
  neben „Kombination“, eigene Seite mit Zurück): welche Fleck-Entfernung passt – der eigene Fleck und bis zu zwei weitere (Vorschlag kurz 25/50/75 m,
  sonst 50/100/200 m; entfernen, aus einer Liste oder frei hinzufügen), ohne Wind mit dem Fleck-Wetter: Kurve zur Visierlinie mit Zielband, je Fleck
  „trifft … m · höchstens … cm“ für ein Ziel ±1…±15 cm (Start ±5), Trefferbild ohne Korrektur auf einer Entfernung (Start aus dem Rechner, − / +,
  Tippen in Kurve oder Tabelle) und Tabelle in cm. Kombination und Entfernung starten wie im Rechner, sind hier eigens wählbar und ändern ihn
  nicht; nichts wird gemerkt. **GEE (Jagd):** Häkchen **„Auf GEE eingeschossen“** an der Kombination trägt die gerechnete günstigste
  Einschießentfernung als Fleck ein (größter Fleck in ganzen Metern mit höchstens 4 cm über der Visierlinie, Feld gesperrt) und zeigt
  die Einschießhilfe („auf 100 m 4,0 cm hoch treffen (▲ 4 Klicks gegenüber Fleck 100 m)“, Entfernung wählbar, vorbelegt 100 m bzw. 50 m bei
  GEE unter 100 m), den Fleckschuss-Bereich ±4 cm und den Vergleich mit **„GEE laut Hersteller“** der Munition (ab 10 m Unterschied ein Hinweis).
  Ändern sich die Daten (Munition, V0, Abgleich), bleibt der Fleck stehen: Rechner, „Fleck vergleichen“ und Formular zeigen „GEE jetzt … m,
  eingetragen … m“, **Übernehmen** speichert den neuen Fleck. Auf „Fleck vergleichen“ steht dann oben die GEE für die Zielgröße (Start ±4 cm). **Kurz einschießen, weit treffen:** Das goldene Symbol neben „Kombination“ öffnet den **Fleck-Assistenten** (daneben „Fleck vergleichen“). Er fragt zuerst nach dem Weg (ohne Fleck und bei GEE gleich „Neu einschießen“). **Neu einschießen:** Entfernung (Fleck, bei GEE die Einschieß-Entfernung, sonst 25 m), Serie auf die Mitte (bei GEE auf den Hochschuss) antippen oder mit **„Link einfügen“** die Antwort der KI-Foto-Auswertung einfügen (Scheibe und Kaliber aus dem Link), ab 3 Treffern „Drehen: ▲ 7 Klicks · R 4 Klicks“, „Gedreht – neue Serie“ bis „Sitzt“, dann Häkchen „Türme stehen auf 0“ und **„Fleck … m speichern“** (bzw. die GEE; „Rückgängig“, Treffer werden nicht gespeichert), danach auf Wunsch „Weiter: auf … m umstellen“. **Umstellen:** 1 Höhe und 2 Seite drehen (Klicks mit Richtung, Ziel-Entfernung aus dem Rechner, änderbar), 3 Kontrollschüsse auf dem Fleck – Treffer auf einer Scheibe aus den Stammdaten antippen wie im Trefferbild (Zoom, Ziehen, „+ Neuer Treffer“), Sollpunkt beschriftet, ab 3 Treffern Lage zum Soll und „Nachdrehen“ mit neuer Serie (nichts gespeichert; „+ Neue Rasterscheibe …“ legt eine an, danach geht es bei den Kontrollschüssen weiter), 4 Häkchen „Türme stehen auf 0“ und **„Fleck auf … m umstellen“** (die Messpunkte zum alten Fleck zählen danach nicht mehr für den Abgleich; „Rückgängig“). Im Eintrag zeigt **„Kontrolle nach dem Drehen“** (unter „Für die Ballistik“, „gedreht für … m“, Start 100 m, nichts gespeichert) den Sollpunkt im Trefferbild, die Lage der Gruppe dazu und die Klicks zum Nachdrehen. Die Eingaben merkt sich nur dieses Gerät (Meta `ballisticsCalc`, nicht abgeglichen, nicht im Backup)
- **Analyse** – immer je **Disziplin**: Waffe + Kaliber + Distanz + Scheibe, bei Langwaffen + Körperhaltung, Auflage vorne und bewegtes Ziel (ohne Angabe eine eigene Disziplin; Fallscheiben ohne Scheibe, IPSC je Waffe,
  Kaliber und Faktor). Die Disziplin ergibt sich aus dem Eintrag, es ist nichts anzulegen; Werte verschiedener
  Disziplinen werden nie gemischt.
  - **Innenzone als X bzw. als eigene Zahl** (z. B. 1–10 + X und 1–11 auf derselben Scheibe): Die Trefferlage (Streuung, Treffpunkt, Visier, Streuung je Munition)
    zählt immer beide Wertungen, im gewählten Zeitraum. Unter **Einstellungen → Analyse** (`analysisOptions`, mit Cloud-Abgleich und Backup) wählst du:
    „Nur Trefferlage gemeinsam“ (Standard: Ringe, Verlauf und Urteil je Wertung), „Alles gemeinsam, Innenzone als eigene Zahl“ (ein X zählt einen Ring
    mehr) oder „Alles gemeinsam, Innenzone als X“. Dann ist es eine Disziplin („Präzision 1–11 | 1–10 + X“, auf der Detailseite „inkl. …, umgerechnet“); die Einträge bleiben unverändert.
  - **Übersicht:** oben die Auswahl der Waffe samt Kaliber (ab zwei Waffen, gilt bis zum Neustart der App), darunter die Disziplinen (zuletzt geschossene zuerst)
    mit Distanz und Anzahl, Anschlag, Scheibe, Treffpunkt auf kleiner Scheibe, Ø und
    „besser / gleich / schwächer“; darunter die Schüsse je Waffe (Training, Bewerb – auch ohne Ablauf – und Weiterbildung) für Wartung und Laufbelastung.
  - **Disziplin öffnen:** Einschätzung in Worten (letzte 5 Einträge gegen die 5 davor, ab 6 Einträgen): Ø, Streuung,
    ob der Treffpunkt gewandert ist, wie viele Ringe ein mittiger Treffpunkt brächte, bei Langwaffen die Visierkorrektur.
    Dazu alle Treffer auf einer Scheibe (letzte / davor / alle, Training / Bewerb), Verlauf je Eintrag (Punkt antippen
    öffnet ihn; ab 60 Einträgen Jahresmittel), Ø je Serie innerhalb des Trainings, Munition und Auflage hinten im Vergleich.
  - **Gefühl** (wenn angegeben): Gesicht unter jedem Punkt im Verlauf, Ø je Gefühl als Tabelle (ab zwei verschiedenen Angaben), Vergleich
    starker mit schwachen Tagen in Worten ab je 3 Einträgen und in der Einschätzung, ob du dich zuletzt besser gefühlt hast als davor.
  - **Streuung** (Rasterscheibe): verglichen wird der **Ø Abstand** der Treffer zum Treffpunkt ihrer Runde in mm, die Schusszahl ist herausgerechnet
    (Runden mit 3 und 10 Schuss sind vergleichbar); kleiner ist besser. Der Ø Streukreis steht daneben.
  - Aussagen zur Trefferlage brauchen Einträge mit Trefferbild (ab 15 Treffern). „Gewandert“ steht nur dort, wo der
    Unterschied größer ist als der Zufall. Streuung = mittlerer Abstand vom Treffpunkt, weil der Streukreis mit der
    Schusszahl wächst.
- **Nachweis** – eigene Kachel auf der Startseite. **Trainingsnachweis** zum Drucken oder als PDF (z. B. für Behörde/Verband): Zeitraum (letzte 12 Monate,
  dieses Jahr, Vorjahr, frei), Arten frei kombinierbar (Checkboxen) und Schießstände, Auswahl der Vereine; Ergebnisse,
  Spalte „Bestätigung Standaufsicht“, Erklärung des Schützen und Vereinsbestätigung je einzeln ein-/ausblendbar.
  Inhalt: Schütze & Vereine, Zusammenfassung mit aktiven Monaten, Waffenübersicht, Liste aller Termine (Siegerehrungen ohne Nummer, „zählt nicht als Termin“). Vorschau als
  A4-Blatt, dann „Drucken / PDF“ (im Druckdialog „Als PDF speichern“). Die gewählten Optionen bleiben gespeichert.
  Dazu **Behördenkontakte & Kontrollen**: Datum, Art (Kontrolle/Überprüfung, Kontakt/Gespräch, Schreiben/Bescheid,
  Antrag/Meldung, Sonstiges), Behörde/Stelle (mit Vorschlägen), Anlass, Sachbearbeiter/Kontrollorgan, Geschäftszahl,
  Ergebnis (ohne/mit Beanstandung, offen), Frist/Wiedervorlage und Notiz; fällige Fristen werden hervorgehoben
  (auch auf der Startseite). Im JSON-Backup enthalten; beim Einspielen Auswahl im Abgleich-Dialog.
- **Daten & Sicherung** (Einstellungen) – eine Seite für alles, was mit den Daten zu tun hat:
  - **Oben der Zustand** („Alle Daten gesichert“, „Backup fällig“, „Nur auf diesem Gerät gespeichert“ …) mit **„Jetzt sichern“** (alles Eingerichtete auf einmal: Backup zu
    GitHub und Cloud-Abgleich; ohne GitHub eine Backup-Datei).
  - **Speicherorte:** **Dieses Gerät** (lokaler Datenbestand: Gespeicherte Daten – Tagebuch und Stammdaten je Art –, Speicher mit Ort, Schutz vor
    Löschen und Belegung, Tagebuch leeren), **Cloud-Abgleich**, **GitHub-Backup** (Pille: letztes Backup), **Backup-Datei** („Backup speichern“:
    vollständiges Tagebuch als JSON, am Handy über das Teilen-Menü).
  - **Wiederherstellen:** frühere Stände von GitHub (drei, „Weitere Backups anzeigen“ bis 30), Backup-Datei (**ein** Import für alle
    Dateiarten, erkennt Backup bzw. Stammdaten am Inhalt), Papierkorb (gelöschte Einträge und „Tagebuch leeren“ – 30 Tage wiederherstellbar,
    einzeln endgültig löschen oder leeren), letzten Import rückgängig machen.
  - **Teilen:** „Stammdaten teilen“ mit Auswahl (nur Schießstände, Munition, Scheiben, Wertungsmodi, Vereine – ohne Trainings,
    Waffen und persönliche Daten; einer pflegt, die anderen übernehmen: neue Datensätze kommen dazu, gleichnamige werden aktualisiert) und „Stammdaten-Datei“
    („Datei auswählen“).
  - **Vorlage und Demo-Daten:** Stammdaten-Vorlage der App und Demo-Daten (beides s. u.).
  - **Hilfe:** Anleitungen zum Sichern und zum Teilen, Schnittstelle „Stammdaten-Datei“ (alle Felder, auch unter „Über die App“ → Schnittstellen).
  - Wörter überall gleich: **sichern** = Backup, **abgleichen** = Cloud, **teilen** = für andere.
  - **Vorschau „Stammdaten übernehmen“** bei Stammdaten-Dateien und Vorlage: je Art (Schießstände, Munition …) alle
    Datensätze mit Neu/Geändert/Gleich/Name vergeben, bei Geändert die Felder alt → neu; Häkchen je Datensatz (Neu und
    Geändert vorausgewählt), übernommen werden nur die angehakten. Eigene Datensätze, die in der Datei bzw. Vorlage fehlen,
    stehen als „Nur hier“ dabei (bleiben, nicht wählbar); Zählzeile und Begriffe wie beim Wiederherstellen eines Backups.
  - **Backup-Erinnerung:** Abzeichen auf der Startseite; zählt alle Daten – Einträge und Stammdaten – seit dem letzten
    Backup: ohne Cloud-Abgleich nach 14 Tagen oder 5 Änderungen, mit Cloud-Abgleich höchstens einmal im Monat; je Gerät
    abschaltbar (Schalter direkt auf „Daten & Sicherung“). Nach dem Speichern eines Eintrags erscheint nur ein Hinweis (kein Backup-/PNG-Angebot mehr).
- **Stammdaten-Vorlage** – `public/vorlagen/stammdaten.json` (eine mit „Stammdaten teilen“ erzeugte Datei; nur
  Scheiben – alle eingebauten – und die Wertungsmodi Ringwertung, IPSC Minor, Fallscheiben, Streuung; keine
  Personennamen oder Mitgliedsdaten, da öffentlich abrufbar) liegt neben
  der App auf GitHub Pages und wird nur auf Knopfdruck geladen (nicht im App-HTML, nicht im Offline-Cache; nur mit
  Internet). Aktualisieren: Datei im Git ersetzen und mergen – kein App-Update nötig.
- **Demo-Daten** – Einstellungen → Daten & Sicherung → Vorlage und Demo-Daten → „Demo-Daten laden“: 58 erfundene Einträge samt Stammdaten
  (Training, Bewerb, DryFire mit MantisX/Laser Academy, Streuung, Fallscheiben, IPSC, Weiterbildung, Siegerehrung, Ballistik) mit
  gezielten Fällen für die Analyse, Datum immer ab dem Tag des Ladens zurück, dazu 8 Termine ab diesem Tag (ein eigener
  Kalender-Link ersetzt sie). Nur in einer leeren App ohne Cloud-Verbindung
  (eine geladene Vorlage stört nicht), z. B. im Inkognito-Fenster; nur mit Internet. Solange sie geladen sind: Hinweis auf der
  Startseite, Cloud-Abgleich gesperrt, keine Backup-Erinnerung; Importieren bleibt möglich. **„Entfernen“ löscht alles auf
  diesem Gerät**, auch selbst Angelegtes und Importiertes, ohne Rückgängig. Datei `public/vorlagen/demo.json`, erzeugt mit
  `npm run demo` (`scripts/demo.mjs`); `tests/demo.test.js` meldet, wenn sie nicht mehr zum Speicherformat passt.
- **Löschen – überall gleich** (`deleteWithUndo` in `ui/dialogs.js`): Rückfrage (Knopf nennt die Aktion, z. B.
  „Löschen“, „Treffer leeren“), danach „Rückgängig“ im Hinweis (10 s) – für Einträge, „Tagebuch leeren“, Stammdaten,
  Messpunkte, „Alle Treffer leeren“, Runden; ein MantisX-Durchgang (✕) wird ohne Rückfrage entfernt, nur mit „Rückgängig“.
  Ausnahmen mit eigener deutlicher Rückfrage und ohne Rückgängig: endgültig aus dem Papierkorb löschen, Cloud-Daten löschen und Demo-Daten entfernen.
- **Einstellungen – Aufbau:** **Übersicht** mit einer Zeile je Bereich (Funktionen, Startseite, Daten & Sicherung, Verbindungen, Über die App; Kurzinfo als
  Pille, z. B. „Gesichert“, „Backup fällig“) und je Bereich eine **Unterseite** mit Zurück-Knopf (auch Android-Zurück); jede Seite hat unten
  eine Gruppe „Hilfe“ mit ihren Anleitungen (`src/views/help.html`).
- **Cloud-Abgleich** – Einstellungen → Verbindungen → Cloud: **eigenes, kostenloses Firebase-Projekt**
  verbinden, anmelden, Sicherheitsregeln prüfen, Sync-Passwort festlegen (Ende-zu-Ende-verschlüsselt; nur
  Webseite/installierte App). Unter Daten & Sicherung → Cloud-Abgleich: **„Jetzt abgleichen“** lädt Änderungen hoch und zeigt im **Abgleich-Dialog**, was aus der
  Cloud kommt (je Datenart; Häkchen = Cloud-Stand, ohne Häkchen gilt der Stand dieses Geräts überall). **Keine
  automatische Entscheidung bei Strittigem:** auf zwei Geräten geändert oder anderswo gelöscht → wartet (rote Wolke im
  App-Kopf, Hinweis einmal je Sitzung); Löschungen nie vorausgewählt (angehakt → Papierkorb). Vor dem Hochladen prüft
  die App, ob die Cloud inzwischen anders ist. Auch Einstellungen werden abgeglichen (MantisX- und Laser-Academy-Freigabe,
  Nachweis-Optionen, Startseite); gerätebezogen bleiben automatischer Abgleich, Cloud-Zugang, letztes Backup und Backup-Erinnerung.
  **Automatisch** (abschaltbar): beim Öffnen der App, wenn wieder eine Verbindung
  besteht und beim Zurückkehren in die App (beides höchstens alle 2 min); nach dem Speichern werden die Änderungen nach ~2 s
  hochgeladen; automatisch gelesen werden nur die seit dem letzten Abgleich geänderten Datensätze („Jetzt abgleichen“
  und spätestens alle 7 Tage: alle). Offline wird nur lokal gespeichert und später abgeglichen; noch nicht hochgeladene
  Änderungen stehen unter „Jetzt abgleichen“. **Cloud neu aufbauen** (für einen fehlerhaften Cloud-Stand) steht dort ganz unten,
  **Sync-Passwort ändern** bei der Verbindung. **Weiteres Gerät verbinden:** Link/QR-Code (nur Projekt-Konfiguration,
  kein Passwort) am eingerichteten Gerät erzeugen, am anderen öffnen und bestätigen. **Wolke rechts oben im App-Kopf** (nur mit eingerichteter Cloud;
  grün = abgeglichen · gelb = Änderungen ausstehend oder noch nicht abgeglichen, pulsiert beim Abgleichen · rot = du bist gefragt:
  Entscheidung, Fehler, Hinweis oder Einrichtung offen · grau durchgestrichen = offline/nicht erreichbar, holt es nach; Tippen öffnet die Cloud-Einstellungen) ([Anleitung](docs/Firebase-Einrichtung.md),
  [Technik](docs/Firebase-Sync-Konzept.md))
  Aufbau: „Cloud-Abgleich“ zeigt „Jetzt abgleichen“, „Automatisch abgleichen“ und **Cloud-Stand prüfen** (je Datenart Anzahl lokal/Cloud und was
  hoch- bzw. heruntergeladen würde); Verbindungen → Cloud zeigt **Weiteres Gerät verbinden** (QR/Link), **Sync-Passwort ändern**, **Konto und Projekt**
  (Abmelden, Projekt entfernen).

## Offline & Abhängigkeiten

`Schiesstagebuch.html` ist vollständig eigenständig: JavaScript, CSS (Tailwind) und die Schriften
Inter und Barlow Condensed (SIL Open Font License) sind eingebettet. Zur Laufzeit wird nichts aus dem
Internet geladen (Ausnahmen nur auf Knopfdruck: „Nach Update suchen“, siehe unten, und „Wetter abrufen“ im
Ballistik-Rechner – Anfrage an `api.open-meteo.com` mit dem auf ~1 km gerundeten Standort, ohne Kennung).

Auf der GitHub-Seite hält ein Service Worker die App offline bereit. Die App-Seite selbst wird bei
Internetverbindung immer frisch geladen, Updates sind also nach einmal Neuladen sichtbar.

**Über die App** (Startseite unten bzw. Einstellungen → „Über die App“) zeigt oben Stand und Update-Status,
darunter je eine Seite: **Hilfe** (App installieren, Problem melden, Schnittstellen), **Rechtliches** (Datenschutz, Urheberrecht und Nutzung,
Verwendete Software mit allen Lizenztexten, auch offline) und **Technik** (Technische Angaben: Version = Prüfsumme der App, Stand = Datum des
Commits, letzte Änderung = Commit/PR mit Link, Datenformat, Browser). „Nach Update suchen“
vergleicht mit der veröffentlichten `version.json`; auf der GitHub-Seite geschieht das automatisch beim Start
(höchstens alle 30 Minuten) und ein Hinweis bietet „Neu laden“ an. Die lokale Datei prüft nur auf Knopfdruck
und verweist bei einer neueren Version auf die Webseite. „Problem melden“ → „Angaben kopieren“ liefert alle Angaben als Text für
Fehlermeldungen. JSON-Backups enthalten die App-Version (`appVersion`, `appBuildDate`), die MantisX-IDs gelöschter Einträge (`mantisDeletedIds`)
und die Einstellungen (`settings`: MantisX- und Laser-Academy-Freigabe, Nachweis-Optionen, Startseite; beim Import nur
übernommen, wo auf dem Gerät noch nichts eingestellt ist).

## Entwicklung

Der Quellcode liegt aufgeteilt in `src/`; die Webseite wird daraus nach `dist/` **gebaut** (nicht im Repository).
Nach dem Merge in `main` baut GitHub Actions die Seite, testet sie und veröffentlicht `dist/` auf GitHub Pages
(Einstellung: *Settings → Pages → Source: GitHub Actions*).

```bash
npm install        # einmalig (Node.js 22 wie in der CI)
npm run build      # src/ + public/ -> dist/ (Schiesstagebuch.html als Single-File, sw.js, Manifest, Icons)
npm test           # Unit-Tests (Vitest)
npm run lint       # ESLint
npm run test:e2e   # baut dist/ und startet die Oberflächentests (Playwright)
npm run test:perf  # baut dist/ und misst Start, Tagebuch, Suche, Analyse, Speichern mit 5000 Einträgen (CPU 4× gedrosselt)
npm run test:firebase  # baut dist/, startet Firebase-Emulatoren (Auth, Firestore) und testet Regeln + Oberfläche des Cloud-Abgleichs
npm run demo       # nach Änderung an scripts/demo.mjs oder am Format der Einträge: erzeugt public/vorlagen/demo.json neu (committen)
npm run icons      # nur nach Änderung an public/icons/icon.svg: erzeugt die PNG-App-Icons neu (committen)
```

**Testdaten, Beispiele und Doku nur mit erfundenen Daten** (keine echten Vereine, Personen, Geburtsdaten,
MantisX-/Backup-Exporte oder Session-IDs) – das Repository und die Seite sind öffentlich.

Für die Oberflächentests einmalig den Browser installieren: `npx playwright install chromium`.
Sie laufen als Desktop-Chrome und als Pixel 7 und prüfen u. a. Erfassen, Speichern, Tagebuch, Navigation/Zurück,
PNG-Export (Speichern/Ansehen), Bewerbsbericht, Trefferbild, Stammdaten (inkl. Scheiben, Weitergeben, Vorlage),
Munition, MantisX-Import, Papierkorb, Analyse, JSON-Backup samt Erinnerung und „Über die App“
(als lokale Datei und über einen kleinen Test-Server als Webseite).

Lokal ansehen: `npm run build`, dann `dist/Schiesstagebuch.html` im Browser öffnen (als Datei ist der
Cloud-Abgleich ausgeblendet; dafür `node scripts/serve.mjs 4173` und <http://127.0.0.1:4173/Schiesstagebuch.html>).
Die GitHub Action (`.github/workflows/ci.yml`) führt bei jedem PR Lint, Unit-Tests, Oberflächentests und die
Firebase-Emulator-Tests aus; auf `main` zusätzlich die Veröffentlichung.

**Firebase-Emulator-Tests** (`npm run test:firebase`): brauchen **Java 21**; `firebase-tools` ist devDependency und
lädt die Emulatoren beim ersten Lauf nach `~/.cache/firebase/emulators`. Projekt-IDs mit `demo-` verbindet die App
immer mit den lokalen Emulatoren (Auth 9099, Firestore 8080) – nie mit Google. Details und manueller Start:
[docs/Firebase-Sync-Konzept.md](docs/Firebase-Sync-Konzept.md#14-tests-und-lokale-entwicklung).

### Struktur

```
src/
  index.html          HTML-Gerüst mit Platzhaltern für CSS und JS, bindet die Ansichten ein
  views/              Ansichten als Teildateien (home, editor, logbook, entry, stats, master, proof, item, backup, help = Anleitungen und Schnittstellen, dialogs),
                      eingebunden per <!-- @include views/….html --> (eigene Zeile, auch in eingebundenen Dateien)
    forms/            Formulare der Datensatz-Seite je Art (weapon, ammo, optic, combo, range, target, profile, shooter,
                      club, authority), eingebunden in views/item.html
  styles.css          Tailwind-Einstieg, gemeinsame Bausteine (field-label, field-input, collapse-head/-row) + eigene Styles
  js/
    main.js           Start: Bedienelemente verbinden (Liste BIND_EVENTS), Datenbank öffnen, Zustand wiederherstellen, Cloud im Hintergrund verbinden
    store.js          gemeinsamer UI-Zustand
    cloud/firebase.js einziges Modul mit Firebase-SDK (Anmeldung, Schlüsselbund, Datensätze, Regelprüfung)
    core/             reine Logik ohne DOM – per Unit-Tests abgedeckt
      constants.js    Presets, Farben, Wertungstabellen, Grenzen für Runden/Schuss
      scoring.js      Höchstwert des Eintrags, Farben, Einheiten
      sessionType.js  Arten (Training, Bewerb, DryFire, Weiterbildung, Siegerehrung): Schussdaten, Zählung
      record.js       Trainingsnachweis (Zeitraum, Filter, Druck-HTML); sensor.js MantisX-Daten; navStack.js Zurück-Verlauf
      competition.js  Name, Platzierung, Gesamtergebnis (Siegerehrung, Bewerb ohne Ablauf), Bericht/Notiz
      weapons.js      Stammdaten Waffen: Kaliber, Waffenart (Icon), Laufdaten je Kaliber, Munition zur Waffe, Übernahme in den Eintrag
      maintenance.js  Waffen-Wartung: Datensatz prüfen, Schüsse seit der letzten Reinigung je Kaliber, Fälligkeit, Texte
      profiles.js     Stammdaten Wertungsmodi: Wertung, Zielscheiben-Icon, Scheibe und Punkte, Standard-Wertungsmodi, Übernahme in den Eintrag
      optics.js       Stammdaten Optik (Ballistik): Datensatz, Winkel lesen (mrad/MOA/cm auf 100 m), Optik-Katalog
      reticles.js     Eingebaute Absehen (Ballistik): Einheit, Bildebene, Kalibrierung, Haltemarken, Maße zum Zeichnen
      ownReticles.js  Stammdaten Absehen (Ballistik): Datensatz aus Bausteinen, Textformen für Fall- und Windpunkte, Zuordnung zur Optik, Kopie eines eingebauten
      combos.js       Stammdaten Kombination (Ballistik): Waffe + Kaliber + Optik + Munition, Visierhöhe, Fleck, V0,
                      Messpunkte (`dope`) und Abgleich (`truing`)
      ballistics/     Rechenkern: dragTables (G1/G7-Normtabellen), atmosphere (Luftdichte, Schall), trajectory
                      (Punktmasse, Runge-Kutta, Wind, Schusswinkel, Erddrehung, Fleck), stability (Miller, Drall-Abdrift,
                      aerodynamischer Sprung), direction (Schussrichtung, Breitengrad, Kompass-Werte, Windrichtung als Uhrzeit),
                      shots (Kombination → Korrekturen in mrad/MOA/Klicks, V, Energie; gespeicherter Abgleich), hold (Turm/Absehen,
                      SFP-Umrechnung, Fallpunkte, Verstellweg, Tafel-Raster, gemerkte Eingaben),
                      reticleDraw (Absehen als SVG mit X-Haltepunkt, Hilfsraster, Teilung),
                      weather (Wetter per Knopf: Open-Meteo-Anfrage mit gerundetem Standort, Antwort prüfen)
                      dopeCard (Schusstafel zum Mitnehmen: Inhalt, PNG-Zeichnung, Druckblatt),
                      truing (Abgleich an Messpunkten: ein Wert – V0 oder BC-Faktor –, Rest je Punkt),
                      entryDope (Messpunkt aus einem Tagebuch-Eintrag: Distanz, Lage der Gruppe, Kombination),
                      watchExport (Text „STB1“ für die Uhr-App: Kombinationen samt Abgleich, Gegenrichtung zum Testen),
                      zeroCompare (Fleck vergleichen: Vorschlag, Kurven je Fleck in cm, Bereiche im Ziel, Tabellen-Zeilen; GEE suchen,
                      Einschießhilfe, GEE einer Kombination),
                      zeroCheck (Kontrolle nach dem Drehen: Klicks als Weg auf dem Fleck, Sollpunkt, Lage der Gruppe, Fleck umstellen),
                      zeroWizard (Fleck-Assistent: Wege, Start, Ziel-Entfernung, Sollpunkt beim Neu-Einschießen, Abweichung der Serie, gedrehte Klicks)
      ranges.js       Stammdaten: Schießstände (Öffnungszeiten, Distanzen)
      contact.js      Adresse und Kontakt für Stände, Vereine, Schütze: Land, Homepage, Telefon, Anschrift, Google-Maps-Route
      people.js       Stammdaten: Schütze und Vereine; authority.js Behördenkontakte & Kontrollen
      refs.js         Verknüpfung Eintrag ↔ Stammdaten über IDs (Zuordnung älterer Einträge, Namen nachführen)
      masterLists.js  Stammdaten-Listen an einer Stelle: Meta-Schlüssel → Prüffunktion, Lesen (Start, nach Cloud-Abgleich)
                      (neue Liste: hier und in journal.js SYNC_LIST_KINDS eintragen)
      masterRemoval.js Stammdaten löschen: Sperre bei Abhängigkeit, Rückfrage-Text, Wiederherstellen
      entry.js        Eintrag: Kurzfassung für die Tagebuch-Liste, Eckdaten für die Ansicht
      analysis.js     Tagebuch-Filter, Waffen-Tabelle der Analyse
      disciplines.js  Analyse je Disziplin: Einträge gruppieren, Entwicklung, Trefferlage über mehrere Einträge, Serien, Munition, Gefühl, Texte
      feeling.js      Gefühl eines Eintrags (1–5): Prüfung, Bezeichnungen
      position.js     Anschlag eines Eintrags mit Langwaffe (Körperhaltung, Auflage vorne/hinten, bewegtes Ziel): Listen, Prüfung, Bezeichnungen
      appointmentLink.js Verknüpfung eines Eintrags mit seinem Termin (Feld appointment)
      trend.js        Einschätzung besser/gleich/schlechter, kleine Kurve, Jahresmittel
      storage.js      Speicherort, Browser, Backup-Erinnerung (getBackupReminder, countChangesSince)
      settings.js     geteilte Einstellungen (MantisX, Laser, Ballistik, Nachweis-Optionen, Startseite, Analyse, Kürzel): eine Tabelle für Sync, Backup, Laden
      homeOptions.js  Startseite: Zeilen je Block (Aus, 1, 3, 5)
      analysisOptions.js Analyse: Wertung der Innenzone (nur Trefferlage gemeinsam, alles gemeinsam als eigene Zahl bzw. als X)
      appinfo.js      Über die App: Version/Stand, Update-Vergleich, Umgebung, kopierbarer Info-Text
      model.js        Datenmodell eines Eintrags
      rounds.js       Treffer-Raster und Ablauf (Runden, Ziele), Zeit, Schusszahl prüfen
      stages.js       IPSC-Stages/Durchgänge: Format, Schüsse laut Zielen, Schießhand, Umwandlung älterer Einträge, Vorlage; Dauer des Eintrags
      stats.js        Wertung & Statistik (Ringe, IPSC Minor/Major, Fallscheiben, Streuung)
      session.js      gespeichertes Format, Kennzahlen, Schema-Version
      backup.js       JSON-Backup, Import-Normalisierung, Änderungszeiten (changedAt)
      backupPlan.js   Backup wiederherstellen: Abgleich-Plan je Bereich (neu/geändert/gleich/nur hier), Auswahl anwenden
      importPlan.js   Gemeinsame Vergleichslogik für Backup und Stammdaten-Datei: Feldnamen, Werte, Unterschiede, Sortierung, Zählzeile
      sensorCsv.js    CSV-Export von MantisX bzw. Laser Academy: Datei erkennen, Zeilen, Zeiten, Sessions mit ihren Schüssen
      mantisImport.js MantisX: Session → Durchgang (laserImport.js: Laser Academy)
      sensorImportPlan.js Import planen (beide): Waffe zuordnen, schon Importiertes/Gelöschtes, neu/ergänzt, Texte
      mantisShots.js  MantisX-Einzelschüsse: Schuss aus der CSV lesen, normalisieren, Tabellen-Spalten
      laser.js        Laser Academy: Scheibenkatalog, Schüsse normalisieren, Lage in mm, Kennzahlen
      laserImport.js  Laser-Academy-CSV: Sessions/Schüsse lesen, Scheibe je Schuss, unbekannte Scheiben
      laserWall.js    Laser Academy: Schuss → Scheibe (Felder, Trefferflächen), Ringscheibe in mm, Scheibenwand
      laserCatalog.js Laser Academy: weitere 24 Scheiben (vereinfachte Zeichnung + Trefferflächen)
      moveRun.js      Durchgang zwischen Einträgen verschieben: Ziele, Plan mit beiden Einträgen
      share.js        Stammdaten teilen: Export der Auswahl, Import mit Aktualisierung (ID/Name),
                      Plan mit „Nur hier“-Zeilen und Übernahme nur der Auswahl
      trash.js        Papierkorb (30 Tage)
      welcome.js      leere App erkennen: Auswahl „Willkommen“ statt der Startseite (Oberfläche: ui/welcome.js)
      demo.js         Demo-Daten: Datei prüfen, Datumswerte einsetzen, nur in leerer App (Oberfläche: ui/demo.js)
      importUndo.js   Schnappschuss vor einem Import: geänderte Datensätze merken, Rückgängig planen (nur Unverändertes)
      journal.js      Änderungsprotokoll je Datensatz (Fingerabdruck, Grabsteine, Abgleich-Status)
      cloudSync.js    Cloud-Abgleich: Vergleich lokal ↔ Cloud (hier/Cloud geändert, Wartendes), Einspielen, Hochlade-Plan, Auto-Abgleich-Entscheidung
      cloudPlan.js    Cloud-Abgleich-Dialog: Posten je Datenart, gleiche Inhalte, Auswahl → einspielen bzw. Gerätestand behalten
      cloudSetup.js   Cloud-Einrichtungsschritte und Fehlertexte; cloudRules.js Firestore-Sicherheitsregeln
      crypto.js       Ende-zu-Ende-Verschlüsselung (Schlüsselbund, AES-GCM); firebaseConfig.js Konfiguration lesen;
                      deviceLink.js Geräte-Link `#stb1.…`; qrCode.js QR-Code als SVG (qrcode-generator, eingebettet)
      ammo.js         Munition (Bezeichnung, HV/SV, V0, Los) & Kaliber-Erkennung
      shotPlot.js     Trefferbild: Ring aus Lage + Kaliber (Maße aus der Scheibe), Grenzfälle, Treffpunkt/Streuung,
                      Distanz lesen, Visierkorrektur und Streuung als Winkel (mrad/MOA)
      spread.js       Wertung „Streuung“: Streukreis je Runde, Durchschnitt, beste Runde und ihre Texte
      targets.js      Scheiben (Stammdaten): Maße, Vorlagen, Kennung für den Link; Regeln der Punkte (Innenzone, Höchstwert); Rasterscheiben (kind „grid“)
      scoringSplit.js Umstellung „Scheibe und Wertung trennen“: Stammdaten, Karten, Kürzel, Einträge und Dateien alter Form umwandeln
      cards.js        Scheibenkarten: Kürzel, passender Eintrag, neuer Eintrag aus der Karte, Link im QR-Code (#start?…)
      keyExtras.js    Zusätze am Schlüssel (/AB=3x10/KH=LI/AV=BP): feste Kürzel, lesen, prüfen, schreiben
      cardEntry.js    Scheibenkarte → offener Eintrag, Tagebuch oder Termin des Tages; Auswahl, wenn mehrere passen
      shortCodes.js   Kürzel der Stammdaten: Vorschläge, Schlüssel der Karten bauen/lesen, Karten umbenennen
      ics.js          Kalenderdatei (.ics) lesen: Termine, Serien, Ausnahmen; appointments.js Titel der Termine verstehen, Auswahl, Eintrag dazu,
                      Kalender-Link, KI-Auftrag; appointmentNote.js Angaben und Schlüssel aus der Notiz
      connections.js  Kurzinfo der Zeile „Verbindungen“ (Anzahl aktiv, „Bitte prüfen“)
      dataStatus.js   Zustand der Sicherung in Worten (Karte und Pille „Daten & Sicherung“)
      githubBackup.js GitHub-Ablage: Backup-Datei packen, verschlüsseln und lesen, Fälligkeit
      githubStore.js  GitHub-Ablage: Zugriff auf das private Repo (REST-API), Zeitplan-Datei, Fehlertexte
      plotEdit.js     Trefferbild-Dialog: Arbeitsstand (setzen, verschieben, werten, aus dem Link einsetzen, fehlende ergänzen, Ergebnis)
      plotView.js     Trefferbild-Dialog: Zoom und Ausschnitt der Scheibe
      shotLink.js     Treffer-Link (#treffer?…) lesen/bauen/aus Text holen, Eintrag dafür vorbereiten, KI-Auftrag
      ammoLink.js     Munitions-Link (#munition?…) lesen/aus Text holen, Schreibweisen der Stammdaten, vorhandene Munition, KI-Auftrag
      opticLink.js    Optik-Link (#optik?…) lesen/aus Text holen, Absehen zuordnen, vorhandene Optik, KI-Auftrag (mit Absehen-Link)
      reticleLink.js  Absehen-Link (#absehen?…) lesen/aus Text holen, vorhandenes Absehen ergänzen, eingebaute erkennen
      kiLink.js       Gemeinsames der KI-Links: aus Text holen, Version und Werte prüfen, Quelle in der Bemerkung
      watchLink.js    Link von der Uhr (#uhr?…, Schüsse je Stage) lesen/bauen/aus Text holen, in Einträge schreiben
      format.js       Datums-/Zahlenformat, Mehrzahl (plural), Text säubern (cleanText), Escaping, Dateinamen
      util.js         kleine Helfer: createId, Zahl mit Komma/CSV einlesen, toNumberOrNull (Zahl im Bereich), MS_PER_FPS, runden, Mittelwert, clampInt, sanitizeList (Stammdaten-Listen prüfen)
      canvas.js       Zeichnen der 1920×1080-Grafik (Einstieg)
      canvas/         shapes (Hintergrund, Formen), weaponIcon/targetIcons (Symbole), frame (Rahmen), header (Kopf), summary (Kennzahlen),
                      text (Umbruch, Kürzen), textBox (Bericht, Eckdaten),
                      grid (Treffer-Raster), spread (Scheibe und Streukreis je Runde), report (Bewerbsbericht), plot (Trefferbild-PNG), cardSheet (Scheibenkarten, Druckbogen), activity (Arten ohne Schussdaten),
                      style (Schriften FONT, Farben COLOR, Kasten mit Reiter drawPanel, Kennzahl drawValue – für alle Grafiken)
      db.js           IndexedDB
    ui/               Ansichten: Home, Erfassen (Editor), Tagebuch, Eintrag (Ansicht), Stammdaten, Analyse, Nachweis (proof), Ballistik (Rechner + Schusstafel),
                      Einstellungen (Übersicht/Unterseiten und Zeichnen der offenen Seite in settingsNav; Beispiel-Links der Hilfeseiten in help; Daten & Sicherung in dataPage, Wiederherstellen in restorePage, Backup-Datei in backup, Stammdaten-Datei/Vorlage in masterShare, Neuzeichnen nach Import/Abgleich in masterRefresh, Dieses Gerät und Cloud-Stand in dbView), Papierkorb (trash), Import rückgängig (importUndo), Cloud-Einrichtung (cloud), -Abgleich (cloudSync) und Geräte-Link (deviceLink)
      laserSheet.js   Laser-Academy-Scheiben als SVG (Eintrag, Stammdaten); targetSvg.js Ringscheiben und Treffer
      statsView.js    Analyse (Übersicht und Detailseite einer Disziplin); lineChart.js Liniendiagramm; analysisOptions.js Einstellungen → Analyse
      stages.js       Reiter „Stages“/„Durchgänge“ (IPSC): Liste und geöffnete Stage zeichnen; stageEdit.js Bedienung, activeStage.js welche offen ist, stageRows.js Zeilen (auch Ansicht)
      feeling.js      Karte „Wie hast du dich gefühlt?“ im Editor; feelingFace.js Gesichter als SVG
      ballistics.js   Ballistik-Ansicht (Einstieg: Bedienung binden, Startseiten-Info)
      ballistics/     calcState (gemerkte Eingaben), view (Rechner, Ergebnis, Schusstafel), reticle (Absehen-Grafik, Vollbild),
                      dopeCardExport (Tafel als Bild/Druck), dope (Messpunkte), truing (Abgleich), weatherDialog (Wetter per Knopf),
                      watchCopy (Einstellungen › Funktionen › Garmin › Ballistik: „Für Uhr kopieren“),
                      compare (Unterseite „Fleck vergleichen“: Kurve, Trefferbild, Tabelle, GEE-Kasten),
                      gee (GEE im Rechner: Zeile, Hinweis „GEE jetzt … m“, „Übernehmen“),
                      zeroSwitch (Fleck umstellen: Speichern, Rückgängig), zeroWizard (Fleck-Assistent: neu einschießen in drei, umstellen in vier Schritten)
      appointments.js Termine: holen (Link, Datei), Startseite, Liste, einzelner Termin, Eintrag starten, Einstellungen
      githubStore.js  GitHub-Ablage: Verbindung des Geräts, Kalender lesen, Hinweis-Symbol; githubPage.js Seite Verbindungen → GitHub;
                      githubBackup.js sichern und Stände öffnen, githubBackupCard.js Seite „GitHub-Backup“;
                      githubCalendar.js Termine → „Automatische Aktualisierung“ (Schalter, Zeitplan);
                      githubCloud.js neues Gerät einrichten (Firebase-Projekt aus dem Repo)
      connections.js  Kurzinfos zu GitHub und Cloud (Übersicht, Verbindungen); settingsLink.js springt auf eine Einstellungsseite und merkt sich,
                      woher man kam („Zurück“)
      master.js       Stammdaten-Ansicht (Einstieg); masterNav.js Übersicht und Seite je Liste
      itemPage.js     Datensatz-Seite: Details, Bearbeiten, Zurück/Rückfrage, „Verwendet in“ (Arten melden sich mit registerRecordKind an)
      master/         common (Listenzeile, Löschen), weapons, maintenance (Wartung der Waffe: Karte, Fenster, Formular-Felder), optics (Optiken + Funktion „Ballistik“ ein-/ausblenden), reticles (Absehen: Liste, Formular mit Vorschau), combos (Kombinationen + Kontrolltabelle), targets (Scheiben), laserTargets (Laser-Scheiben, nur ansehen), profiles, cards (Scheibenkarten), cardPrint (Karten wählen, Vorschau, drucken), codes (Kürzel), people, ranges, ammo (Munition); Auswahl der Munition im Editor: ui/ammo.js
      dom.js          byId, Auswahlfelder füllen (fillSelect, „nicht in den Stammdaten“); persist.js Speichern mit Fehlerhinweis;
                      export.js = PNG-Export der drei Bilder, Vollbild-Vorschau (Zoom); download.js = Teilen-Menü bzw. Download; print.js = Druckdialog und Blatt-Vorschau;
                      shotPlot.js = Trefferbild-Dialog, plotGestures.js = Antippen/Ziehen/Zoomen auf der Scheibe (auch im Fleck-Assistenten),
                      shotLink.js = Treffer per Link und KI-Auftrag;
                      cardLink.js = Scheibenkarte → passender oder neuer Eintrag, Karte bzw. Eintrag wählen;
                      watchLink.js = Fenster „Schüsse von der Uhr“;
                      ammoLink.js = Munitions-Link → vorausgefülltes Formular, Rückfrage bei vorhandener Munition, Seite KI-Munitionsdaten;
                      opticLink.js = Optik-Link → vorausgefülltes Formular, Rückfrage bei vorhandener Optik, Seite KI-Optikdaten (Antwort mit beiden Links);
                      reticleLink.js = Absehen-Link → vorausgefülltes Formular, Rückfrage bei vorhandenem Absehen, danach ggf. die Optik;
                      kiLink.js = Gemeinsames der KI-Links: Hinweis und goldener Rand im Formular, „Antwort einfügen“, Ballistik einschalten;
                      kiInstructions.js = Karte „KI-Auftrag“ (kopieren, anzeigen);
                      router.js = Wechsel der Ansichten (switchView); jede Ansicht meldet ihr Zeichnen mit registerView an,
                      refreshView zeichnet eine offene Ansicht neu (der Router importiert keine Ansicht);
                      headerHints.js = Hinweis-Symbole im App-Kopf, nur solange etwas ansteht (Anmeldung mit registerHeaderHint);
                      Ereignisse: jeder Bereich verbindet seine Knöpfe selbst (bind…Events), editorEvents.js = Editor,
                      editorChange.js = Editor-Bausteine (laden, Rückfragen, Änderung übernehmen), roundsGrid.js = Treffer-Raster, roundEdit.js = Runde löschen,
                      editor.js = Status/Tabs, editorSetup.js = Setup (Waffe, Stand, Distanz, Wertungsmodus),
                      sessionStore.js = Tagebuch im Speicher, editorSession.js = Speichern/Laden/Neu/Löschen,
                      storeLoad.js = Stand aus der Datenbank laden (Start und nach dem Cloud-Abgleich),
                      events.js = Navigation und Escape; modal.js Fenster öffnen/schließen (✕, Zurück-Taste, Escape, Fokus)
scripts/build.mjs     baut dist/: bündelt die App in eine Datei (esbuild + Tailwind CLI + Base64-Schriften), sw.js,
                      version.json (Version, Commit, Datum, PR – auch in <meta name="app-build"> der App), public/
scripts/licenses.mjs  Lizenzen der eingebetteten Schriften und Bibliotheken (THIRD_PARTY), Texte für „Über die App“; scripts/licenses/ =
                      Texte, die ein Paket nicht mitliefert. Der Build bricht ab, wenn ein eingebettetes Paket keinen Eintrag hat
scripts/demo.mjs      erzeugt die Demo-Daten public/vorlagen/demo.json (erfunden, fester Startwert)
scripts/icons.mjs     erzeugt die PNG-App-Icons (192, 512, maskable, Apple 180) aus public/icons/icon.svg
scripts/serve.mjs     kleiner Webserver für dist/ (Tests mit Firebase; als Datei ist Firebase abgeschaltet)
src/sw.template.js    Offline-Cache für die GitHub-Seite (Version = Prüfsumme der App)
public/               unverändert veröffentlicht: index.html (Weiterleitung), manifest.webmanifest, icons/ (icon.svg = Quelle),
                      vorlagen/stammdaten.json (Stammdaten-Vorlage, nur auf Knopfdruck geladen)
tests/                Unit-Tests (Vitest; core/, dazu Build und ui/setupCards), u. a. dataConsistency (Datenkonsistenz)
e2e/                  Oberflächentests (Playwright)
tests-firebase/       Sicherheitsregeln gegen den Firestore-Emulator
e2e-firebase/         Oberflächentests des Cloud-Abgleichs gegen die Emulatoren
e2e-perf/             Laufzeit-Test mit 5000 Einträgen (npm run test:perf, Grenzwerte LIMIT_MS)
firebase.json, firebase/  Emulator-Einstellungen und Startregeln (alles gesperrt, wie ein neues Projekt)
docs/                 Anleitungen und Konzepte (siehe „Dokumentation“)
```

## Urheberrecht & Nutzung

© 2026 eWiesmair. Alle Rechte vorbehalten. Die App darf privat kostenlos genutzt werden. Den Link zur App darfst du gerne weitergeben. Code und Gestaltung kopieren,
ändern oder weiterverbreiten nur mit schriftlicher Zustimmung. Die in der App unter „Über die App“ → „Schnittstellen“
beschriebenen Link- und Textformate darf jeder für eigene Programme verwenden. Einzelheiten in [LICENSE](LICENSE). Kontakt über
[GitHub Issues](https://github.com/eWiesmair/Schiesstagebuch/issues).

Verwendete Software unter eigenen Lizenzen: Inter und Barlow Condensed (OFL 1.1), Firebase (Apache 2.0), idb (ISC),
tslib (0BSD), qrcode-generator und Tailwind CSS (MIT), Wetterdaten von [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0).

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
Alle Daten bleiben lokal im Browser (IndexedDB). Über **Einstellungen → Daten → JSON-Backup** lassen sie sich
sichern und auf ein anderes Gerät übertragen.

**Achtung:** GitHub-Seite und lokale Datei haben **getrennte** Datenbanken (ebenso jeder Browser).
Details und geplante Verbesserungen: [docs/Speicherkonzept.md](docs/Speicherkonzept.md);
Performance bei vielen Einträgen: [docs/Performance-Konzept.md](docs/Performance-Konzept.md).

## Funktionen

Beim Start erscheint ein **Home-Screen**: oben Kennzahlen (Einträge, Schuss und Termine der letzten 12 Monate) mit
Trend und kleiner Kurve (antippen → Analyse), darunter groß **Erfassen** und **Tagebuch**, dann **Zuletzt** (die drei
neuesten Einträge, antippen öffnet den Eintrag, „Zurück“ führt zur Startseite) und gruppiert **Auswerten** (Analyse,
Nachweis) sowie **Verwalten** (Stammdaten, Einstellungen). Warnungen stehen als Abzeichen am Ziel („⚠ Backup“ bei
Einstellungen, „⚠ Frist fällig“ beim Nachweis). Eine Navigationsleiste gibt es nicht – das Logo links oben
führt aus jedem Bereich zurück zum Home-Screen (mehr Platz für die Inhalte). Die Zurück-Taste des Handys bzw.
Browsers schließt zuerst einen offenen Dialog und führt dann zur vorherigen Ansicht; erst auf dem Home-Screen
verlässt sie die App.

- **Erfassen** – Training, Bewerb, DryFire, Weiterbildung oder Siegerehrung erfassen (Tabs *Treffer* und *Setup*). Vom Home-Screen startet immer eine
  leere Aktivität (bei ungespeicherter Aktivität: *Fortsetzen* oder *Verwerfen & neu*). Aktionen als Icons oben in der
  Statusleiste: Speichern, PNG erstellen, Neu, Als Kopie, Löschen
  - Setup mit **fester Kartenfolge für alle Arten** (nicht benötigte Felder fallen weg, die übrigen behalten ihre
    Reihenfolge): **Allgemein** (Art als Auswahlpunkte in 3 Spalten – Training/DryFire, Bewerb/Siegerehrung,
    Weiterbildung –, Datum, Schießstand aus den Stammdaten mit Route-Link, Name/Titel) → **Waffe & Munition**
    (Auswahl aus den Stammdaten; es wird **nur Munition im Kaliber der Waffe** angeboten, beim Waffenwechsel wird
    unpassende Munition entfernt) → **Wertung** (Wertungsmodus, Distanz – Schnellauswahl aus den Distanzen des
    Schießstands –, Ablauf; am Ende „Abgegebene Schuss“, wo von Hand; Weiterbildung: Karte „Schuss“) →
    **Ergebnis** (Platz/Teilnehmer, Gesamtergebnis, IPSC Hit Factor von Hand) → **MantisX** → **Notiz** bzw. Bewerbsbericht
  - **MantisX** (Training und DryFire, Häkchen „MantisX-Daten“) erst nach Freischalten unter **Einstellungen →
    Funktionen** (Standard: aus, gilt je Gerät); Einträge mit MantisX-Daten zeigen die Karte immer
  - Ablauf Ringe/Punkte: Runden × Schuss und Höchstwert (Standard 10 × 5, 0–10);
    IPSC: **Papierziele** (Standard 10, je 1–3 Treffer A/C/D/M) und **Stahlziele** (je 1 Treffer:
    S = fällt, M = Fehler) – ohne Distanz; **Fallscheiben**: Runden × Fallscheiben je Runde, je Scheibe
    S = getroffen (1 Treffer) oder M = Fehler (0, ohne Abzug) – Ergebnis in Treffern, Fehler und Trefferquote
  - IPSC-Wertung: Zeit, No-Shoots und Verfahrensfehler; je Fehler (M), No-Shoot und Verfahrensfehler
    10 Punkte Abzug (nie unter 0), **Hit Factor** = Punkte ÷ Zeit – in Grafik, Tagebuch und Analyse
  - Bewerb: Name und Platzierung erscheinen in der Grafik; der Bewerbsbericht ist ein eigenes PNG
  - **Ohne Ablauf** (Häkchen „Ablauf festlegen“ aus, Training/Bewerb): keine Treffer, Schusszahl von Hand; beim
    **Bewerb** zusätzlich Gesamtergebnis von Hand wie bei der Siegerehrung (Ringe/Punkte optional „von max.“, IPSC
    Hit Factor) – in Grafik (Kasten „Ergebnis“ mit Platzierung), Tagebuch, Ansicht und Nachweis
  - **DryFire** (Übung, Waffe, Notiz), **Weiterbildung** (Titel, Waffe, Schusszahl von Hand, Notiz) und **Siegerehrung**
    (Cup/Gesamtwertung: Platz/Teilnehmer, Gesamtpunkte (optional „von max.“) bzw. bei IPSC Hit Factor,
    Schusszahl von Hand, Wertungsmodus, Waffe, Notiz) haben
    keine Schussdaten: ohne Treffer-Tab, Munition, Distanz und Ablauf; Treffer werden beim Wechsel nach Rückfrage
    entfernt. Die Grafik zeigt Name, Eckdaten und Notiz (Siegerehrung zusätzlich Platzierung & Gesamtergebnis).
    DryFire und Weiterbildung zählen als Termin, die **Siegerehrung nicht** (die Cup-Runden sind schon als Bewerbe
    erfasst); ihre Schusszahl (Gesamtzahl des Cups) ist nur Info in Eintrag und Grafik und zählt **nicht** zu den
    Schüssen (Nachweis, Startseite) – sonst doppelt mit den Runden. Schuss je Cup-Runde im Bewerb pflegen. Die Analyse wertet nur Training und Bewerb aus.
  - Treffer per Touch-Tastenfeld oder Tastatur (0–9, T = 10, E = 11, X; IPSC: A/C/D/M bzw. S/M;
    Fallscheiben: S/T/1 = Treffer, M/F/0 = Fehler)
  - **PNG erstellen**: Ergebnis-Grafik bzw. Bewerbsbericht – **Speichern** legt die PNG auf allen Geräten im
    Download-Ordner ab (Android: Dateien › Downloads, iPhone: Dateien-App › Downloads); **Ansehen** zeigt das Bild groß
    (lange drücken → „Bild herunterladen“, kopieren oder teilen)
- **Tagebuch** – kompakte Liste (Datum, Art, Ergebnis; Bewerbsname bzw. beim Training die Disziplin „Wertung · Distanz“; darunter Waffe und Stand); Suche immer sichtbar, Filter (Jahr, Waffe,
  Distanz, Modus, Art) und Sortierung einklappbar (Standard: eingeklappt); zeigt je 50 Einträge, „Weitere anzeigen“ lädt
  die nächsten 50 (Suche/Filter wirken immer auf alle Einträge); mehrere Einträge eines Tages nach Titel (natürlich, „Runde 4“ über
  „Runde 3“ bei neu → alt), die Siegerehrung nach den Bewerben des Tages. Antippen öffnet die **Ansicht** des Eintrags – schreibgeschützt
  mit Grafik, Eckdaten, Bewerbsbericht und Treffern; dort Bearbeiten, PNG, Als Vorlage und Löschen
- **Stammdaten** – Waffen (Name, ein oder mehrere Kaliber – z. B. Wechselsystem 9×19 + .22lr, im Setup per
  Schnellauswahl; Waffenart → Waffen-Icon; nach Waffenart gruppiert), Munition
  (Hersteller, Produktlinie, Kaliber, Geschosstyp, Gewicht in gr mit Umrechnung in g, **Geschwindigkeitsklasse**
  Subsonic/SV/HV/Hyper, V0 in fps oder m/s mit Umrechnung, Stück je Packung, Artikel-Nr., **Los-Nr.** – das Los
  gehört zur Bezeichnung, „Als neue Munition speichern“ legt ein neues Los an; nach Kaliber gruppiert), **Schießstände** (Adresse mit Länderauswahl – Standard Österreich –, Homepage,
  Telefon, E-Mail, Distanzen als Checkboxen 25m/50m/100m/200m/300m/IPSC, Öffnungszeiten je Wochentag mit
  Von/Bis – in der Liste jeder Tag eine Zeile –, Checkboxen „An Feiertagen geschlossen“ und „Nur nach Voranmeldung“ plus weitere Hinweise; „Navigation“ öffnet die Route in Google Maps) und Wertungsmodi (Ringe/Punkte, IPSC Minor/Major oder Fallscheiben,
  Zielscheiben-Icon inkl. „Fallscheibe“, bei „Zielscheibe“ die Art: Präzision 26×26, Duell 26×26 oder Luftpistole bis 11 + Mitte – sie gibt
  beim Wählen den Höchstwert vor, bei der Luftpistole heißt X „Mitte“ –, Darstellung). In der Aktivität wird nur noch ausgewählt.
  Einträge sind über **eindeutige IDs** mit Waffe, Munition, Schießstand und Wertungsmodus verknüpft: Wird ein Datensatz
  umbenannt (oder die Waffenart geändert), übernehmen alle Einträge die Änderung automatisch. Ältere Einträge ohne ID
  werden beim Start einmalig über den Namen zugeordnet. Gelöschte Datensätze: Einträge behalten ihre Angaben (der
  Lösch-Dialog nennt die Anzahl betroffener Einträge). Beim Backup-Import gilt gleiche ID = gleicher Datensatz.
  Außerdem **Schütze** (Name, Geburtsdatum, Waffendokument-Nr., Adresse & Kontakt) und **Vereine** (mehrere möglich;
  wie bei den Schießständen Adresse, Homepage, Telefon, E-Mail, Ansprechperson mit Navigation, dazu Mitglieds-Nr.,
  Mitglied seit, Verband, Lizenz-Nr.) für den Trainingsnachweis (Nachweis) – Formulare einspaltig (eine Zeile je Feld).
  Reihenfolge: Waffen, Munition, Wertungsmodi, Schütze, Vereine, Schießstände.
- **Analyse** – Kennzahlen, Leistungsverlauf (Leistung %, Gesamt, Ø/Schuss, Hit Factor) mit Trendlinie
  (ab 60 Einträgen als Jahresmittel mit Anzahl je Jahr),
  Einschätzung „besser / gleichbleibend / schlechter“ und Schussbelastung je Waffe
- **Nachweis** – eigene Kachel auf der Startseite. **Trainingsnachweis** zum Drucken oder als PDF (z. B. für Behörde/Verband): Zeitraum (letzte 12 Monate,
  dieses Jahr, Vorjahr, frei), Arten frei kombinierbar (Checkboxen) und Schießstände, Auswahl der Vereine; Ergebnisse,
  Spalte „Bestätigung Standaufsicht“, Erklärung des Schützen und Vereinsbestätigung je einzeln ein-/ausblendbar.
  Inhalt: Schütze & Vereine, Zusammenfassung mit aktiven Monaten, Waffenübersicht, Liste aller Termine (Siegerehrungen ohne Nummer, „zählt nicht als Termin“). Vorschau als
  A4-Blatt, dann „Drucken / PDF“ (im Druckdialog „Als PDF speichern“). Die gewählten Optionen bleiben gespeichert.
  Dazu **Behördenkontakte & Kontrollen**: Datum, Art (Kontrolle/Überprüfung, Kontakt/Gespräch, Schreiben/Bescheid,
  Antrag/Meldung, Sonstiges), Behörde/Stelle (mit Vorschlägen), Anlass, Sachbearbeiter/Kontrollorgan, Geschäftszahl,
  Ergebnis (ohne/mit Beanstandung, offen), Frist/Wiedervorlage und Notiz; fällige Fristen werden hervorgehoben
  (auch auf der Startseite). Im JSON-Backup enthalten; der Import ergänzt neue und ersetzt nur neuere Stände.
- **Backup** – Einstellungen → „Daten“ mit den Unterbereichen **JSON-Backup & Import** (am Handy über das Teilen-Menü), Import mit Zusammenführen und Vorschau,
  **Stammdaten teilen** (nur Schießstände, Munition, Wertungsmodi, Vereine – ohne Trainings, Waffen und persönliche
  Daten; einer pflegt, die anderen importieren: neue Datensätze kommen dazu, gleichnamige werden aktualisiert),
  Backup-Erinnerung (Abzeichen auf der Startseite), Speicherort-/Schutzanzeige, **Bereinigung** mit Papierkorb (gelöschte Einträge und
  „Tagebuch leeren“ – 30 Tage wiederherstellbar, einzeln endgültig löschen oder Papierkorb leeren). Alle Bereiche
  auf- und zuklappbar (Standard: zu, Kopf zeigt Kurzinfo)
- **Cloud-Abgleich (in Arbeit)** – Einstellungen → „Cloud-Abgleich (Firebase)“: **eigenes, kostenloses Firebase-Projekt**
  verbinden, anmelden, Sicherheitsregeln prüfen, Sync-Passwort festlegen (Ende-zu-Ende-verschlüsselt; nur
  Webseite/installierte App). **„Jetzt abgleichen“** lädt Änderungen hoch und holt neuere Stände (neuester gewinnt,
  anderswo Gelöschtes → Papierkorb). **Automatisch** (abschaltbar): beim Öffnen der App, wenn wieder eine Verbindung
  besteht und beim Zurückkehren in die App (höchstens alle 2 min); nach dem Speichern werden die Änderungen nach ~2 s
  hochgeladen; gelesen werden dabei nur die seit dem letzten Abgleich geänderten Datensätze („Jetzt abgleichen“ und
  spätestens alle 7 Tage: alle). Offline wird nur lokal gespeichert und später abgeglichen; noch nicht hochgeladene Änderungen stehen
  unter „Jetzt abgleichen“
  ([Konzept](docs/Firebase-Sync-Konzept.md), [Einrichtung](docs/Firebase-Einrichtung.md))
- **Datenbanken** – Einstellungen → „Datenbanken“: **Lokal** (kompakte Übersicht: Tagebuch – Einträge, Schüsse, Behördenkontakte – und alle Stammdaten in der
  Reihenfolge der Stammdaten-Ansicht; letztes Backup, letzter Abgleich nur bei eingerichteter Cloud, Speicherort, Schutz) und **Cloud** („Cloud-Stand prüfen“: je Datenart Anzahl lokal/Cloud und was
  hoch- bzw. heruntergeladen würde)

## Offline & Abhängigkeiten

`Schiesstagebuch.html` ist vollständig eigenständig: JavaScript, CSS (Tailwind) und die Schriften
Inter und Barlow Condensed (SIL Open Font License) sind eingebettet. Zur Laufzeit wird nichts aus dem
Internet geladen (Ausnahme: „Nach Update suchen“ auf Knopfdruck, siehe unten).

Auf der GitHub-Seite hält ein Service Worker die App offline bereit. Die App-Seite selbst wird bei
Internetverbindung immer frisch geladen, Updates sind also nach einmal Neuladen sichtbar.

**Über die App** (Startseite unten bzw. „Daten“ → „Über die App“) zeigt Version (Prüfsumme der App),
Stand (Datum des Commits), Änderung (Commit/PR mit Link), Datenformat und Umgebung. „Nach Update suchen“
vergleicht mit der veröffentlichten `version.json`; auf der GitHub-Seite geschieht das automatisch beim Start
(höchstens alle 30 Minuten) und ein Hinweis bietet „Neu laden“ an. Die lokale Datei prüft nur auf Knopfdruck
und verweist bei einer neueren Version auf die Webseite. „Infos kopieren“ liefert alle Angaben als Text für
Fehlermeldungen. JSON-Backups enthalten die App-Version (`appVersion`, `appBuildDate`).

## Entwicklung

Der Quellcode liegt aufgeteilt in `src/`; die Webseite wird daraus nach `dist/` **gebaut** (nicht im Repository).
Nach dem Merge in `main` baut GitHub Actions die Seite, testet sie und veröffentlicht `dist/` auf GitHub Pages
(Einstellung: *Settings → Pages → Source: GitHub Actions*).

```bash
npm install        # einmalig (Node.js 20+)
npm run build      # src/ + public/ -> dist/ (Schiesstagebuch.html als Single-File, sw.js, Manifest, Icons)
npm test           # Unit-Tests (Vitest)
npm run lint       # ESLint
npm run test:e2e   # baut dist/ und startet die Oberflächentests (Playwright)
npm run test:perf  # baut dist/ und misst Start, Tagebuch, Suche, Analyse, Speichern mit 5000 Einträgen (CPU 4× gedrosselt)
npm run test:firebase  # Cloud-Abgleich gegen Firebase-Emulatoren (Regeln + Oberfläche; braucht Java 21)
npm run icons      # nur nach Änderung an public/icons/icon.svg: erzeugt die PNG-App-Icons neu (committen)
```

Für die Oberflächentests einmalig den Browser installieren: `npx playwright install chromium`.
Sie laufen als Desktop-Chrome und als Pixel 7 und prüfen u. a. Erfassen, Speichern, Tagebuch,
PNG-Export (Speichern/Ansehen), Bewerbsbericht, Stammdaten, Analyse, JSON-Backup und „Über die App“
(als lokale Datei und über einen kleinen Test-Server als Webseite).

Lokal ansehen: `npm run build`, dann `dist/Schiesstagebuch.html` im Browser öffnen. Die GitHub Action
(`.github/workflows/ci.yml`) führt bei jedem PR Lint, Unit-Tests und Oberflächentests aus; auf `main` zusätzlich
die Veröffentlichung.

### Struktur

```
src/
  index.html          HTML-Gerüst mit Platzhaltern für CSS und JS, bindet die Ansichten ein
  views/              Ansichten als Teildateien (home, editor, logbook, entry, stats, master, backup, dialogs),
                      eingebunden per <!-- @include views/….html --> (eigene Zeile)
  styles.css          Tailwind-Einstieg + eigene Styles
  js/
    main.js           Start: Datenbank öffnen, Zustand wiederherstellen
    store.js          gemeinsamer UI-Zustand
    core/             reine Logik ohne DOM – per Unit-Tests abgedeckt
      constants.js    Presets, Farben, Wertungstabellen, Grenzen für Runden/Schuss
      scoring.js      Höchstwert, Farben, Einheiten
      sessionType.js  Arten (Training, Bewerb, DryFire, Weiterbildung, Siegerehrung): Schussdaten, Zählung
      competition.js  Name, Platzierung, Gesamtergebnis (Siegerehrung, Bewerb ohne Ablauf), Bericht/Notiz, Textumbruch
      masterdata.js   Stammdaten: Waffen & Wertungsmodi (bestimmen die Icons), Munition zur Waffe
      ranges.js       Stammdaten: Schießstände, Adresse, Google-Maps-Route
      refs.js         Verknüpfung Eintrag ↔ Stammdaten über IDs (Zuordnung älterer Einträge, Namen nachführen)
      entry.js        Eintrag: Kurzfassung für die Tagebuch-Liste, Eckdaten für die Ansicht
      trend.js        Trendlinie & Einschätzung besser/gleich/schlechter
      storage.js      Speicherort, Browser, Backup-Erinnerung
      appinfo.js      Über die App: Version/Stand, Update-Vergleich, Umgebung, kopierbarer Info-Text
      model.js        Datenmodell eines Trainings
      stats.js        Wertung & Statistik (Ringe, IPSC Minor/Major, Fallscheiben)
      session.js      gespeichertes Format, Kennzahlen, Schema-Version
      backup.js       JSON-Backup, Import-Normalisierung
      share.js        Stammdaten teilen: Export der Auswahl, Import mit Aktualisierung (ID/Name)
      ammo.js         Munition (Bezeichnung, HV/SV, V0, Los) & Kaliber-Erkennung
      format.js       Datums-/Zahlenformat, Escaping, Dateinamen
      canvas.js       Zeichnen der 1920×1080-Grafik (Einstieg)
      canvas/         shapes (Hintergrund, Rundrechteck), icons (Waffen/Zielscheiben), header (Kopf + Kennzahlen),
                      grid (Treffer-Raster), report (Bewerbsbericht), activity (Arten ohne Schussdaten)
      db.js           IndexedDB
    ui/               Ansichten: Home, Erfassen (Editor), Tagebuch, Eintrag (Ansicht), Stammdaten, Analyse, Backup
      master.js       Stammdaten-Ansicht (Einstieg)
      master/         common (Listenzeile, Speichern), weapons, ranges, profiles; Munition in ui/ammo.js
scripts/build.mjs     baut dist/: bündelt die App in eine Datei (esbuild + Tailwind CLI + Base64-Schriften), sw.js,
                      version.json (Version, Commit, Datum, PR – auch in <meta name="app-build"> der App), public/
scripts/icons.mjs     erzeugt die PNG-App-Icons (192, 512, maskable, Apple 180) aus public/icons/icon.svg
src/sw.template.js    Offline-Cache für die GitHub-Seite (Version = Prüfsumme der App)
public/               unverändert veröffentlicht: index.html (Weiterleitung), manifest.webmanifest, icons/ (icon.svg = Quelle)
tests/                Unit-Tests (Vitest, nur core/)
e2e/                  Oberflächentests (Playwright)
```

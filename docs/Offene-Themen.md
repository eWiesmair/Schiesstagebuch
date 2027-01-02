# Offene Themen

Sammelstelle für alles, was nach den beiden Code-Analysen offen ist, mit genug Einzelheiten zum Weiterarbeiten. Der aktuelle
Arbeitsstand steht in [HANDOFF.md](../HANDOFF.md), was entschieden oder verworfen ist, in [Entscheidungen.md](Entscheidungen.md). Erledigtes hier entfernen.

Stand: 2027-01-02. Es ist kein konkreter Fehler bekannt.

## Vorgehen

- Themen aus Abschnitt 2 sind sichtbar: zuerst Konzept-Bild mit Auswahl A/B/C, gebaut wird erst nach „ok“ (`CLAUDE.md`).

## 1. Nur am echten Gerät prüfbar

| Was | Worauf achten |
|---|---|
| Cloud-Abgleich mit dem echten Firebase-Projekt | automatische Tests laufen nur gegen den Emulator; wichtigster Fall: derselbe Datensatz auf zwei Geräten geändert → Fenster „Cloud abgleichen“. Verschoben, bis der Nutzer ein zweites Gerät einsetzt (2026-12-25) |
| Ballistik-Abgleich an Messpunkten | noch nie mit echten Treffern geprüft (Treffer bestätigen → Abgleichen) |
| Anschlag & Auflage | Dropdowns am Handy gut bedienbar, Zeile in der Tagebuch-Liste; Wechsel des Anschlags über „Neuer Eintrag“ am Stand |
| IPSC-Stages | Eingabe je Stage am Stand (Größe der Felder, Zurück-Taste führt zur Liste), Ergebnisbild eines ganzen Matches; Schießhand (#316): Auswahl am Handy gut bedienbar |
| Link von der Uhr | Auf dem iPhone öffnet ein Link immer Safari; eine App auf dem Startbildschirm hat dort ein eigenes Tagebuch. Android: Öffnet er die installierte App? Aus der Uhr heraus erst mit der Uhr-App prüfbar |
| Sammelscheiben-Link (#302) | mit einem echten KI-Link: Frage „Auf N Schuss erhöhen“, Verteilung auf drei Runden, Ablauf nach „Übernehmen“ |
| KI-Auftrag (#291) | neuer Text, nur am Aufbau geprüft: mit 2–3 echten Fotos gegen den alten vergleichen, auch ein unbrauchbares Foto (soll ohne Link zurückkommen). Vor dem Verteilen der App |
| Termine (#277, #279) | Notiz am echten Kalender: Neujahrsschießen zeigt zwei Einträge, Training „Statisch“ drei (KI-Auftrag neu kopieren); nach Aktualisieren aller Geräte „GroßkaliberCup - Runde 1“ (`2x30`) ohne Hinweis |
| Ein Termin, ein Eintrag (#313) | am echten Kalender: Termin mit dem schon fertigen Eintrag (Scheibe und Runden ausgebessert) zeigt „Erfasst“ und öffnet ihn, vor und nach dem Ausbessern im Kalender |
| Innenzone in der Analyse (#328) | Einstellungen › Analyse am Handy mit eigenen Einträgen (1–10 + X und 1–11) prüfen |
| Fleck vergleichen | am Handy: Link neben „Kombination“ gut treffbar, Tippen in die Kurve, Zurück-Taste führt zum Rechner; mit eigener Kombination plausibel? |
| Kurz einschießen (25 m → 100 m) | am Stand mit dem Fleck-Assistenten: neu einschießen auf 25 m (Klicks zur Mitte prüfen), Klicks für 100 m drehen, Kontrollschüsse auf 25 m antippen, umstellen, danach auf 100 m prüfen, ob die Rechnung stimmt (bei KK V0 messen); Antippen kleiner Gruppen auf großen Ringscheiben am Handy prüfen |
| KI-Auftrag mit Rasterscheibe (#333) | mit echten Fotos der Rasterscheibe prüfen: Mitte und Maßstab an den Rasterlinien, Lage der Treffer, Link mit `scheibe=mradraster`; im Fleck-Assistenten einfügen bzw. fürs Tagebuch antippen |
| Rasterscheibe im Tagebuch | am Stand mit der Wertung „Streuung“: Treffer am Handy auf dem Raster antippen, Streukreis mit dem Lineal vergleichen, Fehlschuss, Ergebnisbild; Scheibenkarte `…-STR` drucken und mit dem Raster fotografieren (KI-Auftrag neu kopieren); Analyse nach 6 eigenen Einträgen plausibel? |
| GEE (Jagd) | am Handy: Häkchen an der Kombination, Einschießhilfe mit eigener Jagd-Kombination und Herstellerangabe vergleichen; „Übernehmen“ nach geänderter V0 |
| Ballistik-Rechner (#300, #304) | „Details“, Knöpfe im Vollbild; Steiner 4A-I in Ordnung (Nutzer 2027-01-02). Ohne Scrollen: Rückmeldung 2027-01-02 (Wetter unter das Absehen, Kopf des Absehens nach unten, Abstand unter dem App-Kopf bei Ballistik und Startseite wie bei Erfassen), eigenes Thema mit Konzept-Karte |
| Trefferbild: Grenzfälle (#305) | am Handy mit einer echten Sammelscheibe durchklicken: Rahmen gut sichtbar, Sprung in die nächste Runde, nach dem Speichern grün |
| Foto findet den Termin (#311) | an einem echten Termin mit mehreren Schlüsseln: Fotos ohne vorher gestartete Einträge, gleicher Schlüssel zweimal, Foto vom Vortag (liefert der Kalender vergangene Termine?) |
| Trefferbild: fehlende Treffer (#312) | nach einem echten Foto-Import: zwei Finger zoomen und verschieben, Treffer dicht neben einem anderen setzen, „+ Neuer Treffer“, volle Runde wächst; „+ Fehlschuss (0)“ im Eintrag und auf dem PNG |
| Knöpfe (#308) | am Handy ansehen: Passt die goldene Hauptaktion je Karte? |
| „Kalender verbinden“ | Schritte für Google Kalender am echten Konto ansehen (nicht geprüft) |
| KI-Munitionsdaten (#303) | mit der eigenen KI-App: Auftrag kopieren, 2–3 Munitionen (Name und Packungsfoto), Werte gegen das Datenblatt prüfen |
| KI-Optikdaten (#318) | mit der eigenen KI-App: Auftrag kopieren, 2–3 Optiken (Name und Datenblatt), Werte gegen das Datenblatt prüfen, auch eine bereits angelegte |
| Absehen als Stammdaten | eigenes Absehen anlegen, mit der Herstellerzeichnung vergleichen und Häkchen setzen; Zeichnung und „Kombiniert“ im Rechner |
| Stammdaten: Übersicht und Seiten | am Handy: Zurück-Taste Datensatz → Liste → Übersicht, Sprung aus dem Eintrag und zurück, Symbol „Reinigung“ im App-Kopf |
| KI-Absehen | Maßzeichnung an die KI, beide Links aus einer Antwort (Tippen und „Antwort einfügen“), Vorschau mit der Zeichnung vergleichen |
| Ballistik „Kombiniert“ neu | am Stand mit der Paragon: Marke auf dem Strich + ▲ Klicks, Seite am Turm, „Wind je 1 m/s“ bei Böen, Grenze „Absehen bis“ bei 6× und 15× |

Am Handy (Android) geprüft und in Ordnung (Nutzer 2026-12-25): „Wetter holen“, PNG teilen, Zurück-Taste, Datensatz-Seite,
Vorschlagsliste, Feld-Anordnung, Abgleich-Dialog beim Backup, Scheibenkarten (Kürzel am Foto, Lage der Treffer, richtiger Eintrag, QR-Code).
Ebenfalls geprüft (Nutzer 2027-01-02): Die KI liest das kleiner gedruckte fünfteilige Kürzel der Scheibenkarten am Foto sicher; die Texte der Gründe
im Ballistik-Rechner (#280) sind verständlich (Aufbereitung danach als Liste mit Pfeilen).

Angaben, die fehlen:
- **MantisX:** Einheiten von `rw` (Rückstoß-Breite), `mr` (Mündungshub) und „Angle“ an einem echten Export prüfen.
- **MantisX und Laser Academy:** Menüweg zum CSV-Export (Bilder vom Nutzer erbeten); die Anleitungen sagen bis dahin nur „Erstelle den CSV-Export“.

## 2. Mögliche nächste Themen

### GitHub-Ablage
- Verbinden mit echtem Schlüssel und Abholen des Kalenders klappen (2026-12-25). Am echten Repo noch zu prüfen: täglicher Lauf, Backup und Öffnen eines älteren Stands, Einrichten eines zweiten Geräts,
  vorausgefüllte GitHub-Seiten, „Aktualisieren“ (Dauer bis zum Ergebnis; ob Outlook Änderungen sofort in den ICS-Link stellt).

### Scheibenkarten mit Anschlag: Probedruck
- Seit 2027-01-01 (Zusätze `/KH=LI/AV=BP`, Klartext neben dem 26-mm-QR-Code): an echtem Drucker und Laminierfolie noch zu prüfen, ob der QR-Code am Handy sicher scannt und
  ob eine KI-App die Zusatzzeile im Foto sicher liest. Der freie Platz neben dem QR-Code (frühere Idee) ist damit vergeben: Klartext des Anschlags.

### Garmin Connect (zurückgestellt)
- Konzept vom 2026-12-28: [Garmin-Konzept.md](Garmin-Konzept.md). Bild hochladen und Puls/Dauer holen sind kostenlos möglich, Schreiben nur inoffiziell.
- Einstieg: Fragen in Abschnitt 7 klären, dann Machbarkeit testen (Bild über GitHub Actions an eine Test-Aktivität).

### Ballistik-Rechner auf der Garmin-Uhr
- [Garmin-Ballistik-Konzept.md](Garmin-Ballistik-Konzept.md), nichts gebaut. Kommt vor dem Schusszähler (Nutzer 2026-12-28), Tausch vorgeschlagen.
- Einstieg: Abschnitt 6 (Widget während einer Aktivität auf der Uhr testen, dann Freigabe).

### Schusszähler auf der Garmin-Uhr
- Konzept vom 2026-12-29: [Garmin-Schusszaehler-Konzept.md](Garmin-Schusszaehler-Konzept.md). Im Schießtagebuch ist alles vorbereitet (Stages, Übernahme per Link), die Uhr-App ist nicht gebaut.
- Einstieg: Fragen in Abschnitt 6 klären, der Nutzer richtet den SDK-Manager am PC ein (Abschnitt 7).

### Ballistik Phase 4
- Offen aus Phase 2 und 3: Abgleich auch für Seite/Wind (heute nur Höhe), Turm-Faktor, V0-Messreihen (Chrono), weitere Handy-Sensoren (Neigung für den Schusswinkel).
- Coriolis und aerodynamischer Sprung gebaut (2026-12-29); Kompass und „Wetter abrufen“ mit Windrichtung am echten Handy (Android/iPhone) noch nicht geprüft. Messpunkte speichern weder Wind noch Richtung, der Abgleich rechnet ohne beides.
- Erst sinnvoll, wenn der Höhen-Abgleich mit echten Treffern erprobt ist.

### Cloud
- Kein Rückgängig für übernommene Cloud-Stände (Papierkorb für Einträge bleibt). Vorbild wäre `core/importUndo.js`.
- Kombinationen werden im Cloud-Dialog ganz ersetzt, Messpunkte nicht vereinigt.
- Ältere App-Versionen gleichen nach „neuester gewinnt“ ab und kennen die Scheibenkarten nicht: alle Geräte aktualisieren.
- Vor Schema 10 (Scheibe und Wertung getrennt) übernehmen ältere App-Versionen neuere Datensätze nicht; eine dort danach geladene Vorlage oder Stammdaten-Datei
  zeigt Scheiben ohne Maße. Ein dort noch bearbeiteter Eintrag kann nach dem Update einmal als „beide geändert“ im Dialog stehen.
- Weitere kleine Punkte: `Firebase-Sync-Konzept.md`, Abschnitt 15.

### Analyse: Ballistik-Angaben bei Long Range (nur Idee)
Stand 2026-12-25: vom Nutzer nur gefragt, nicht beauftragt. Die Analyse je Disziplin (`core/disciplines.js`, `ui/statsView.js`) nennt bei Langwaffen heute die Visierkorrektur in mrad/MOA.
- Möglich: Streuung in mrad/MOA; gerechnete gegen tatsächliche Treffpunkthöhe (Hinweis auf V0/BC, führt zum vorhandenen Abgleich); Wind und Temperatur als Erklärung für eine Verschiebung.
- Fehlt dafür: Einträge speichern weder Wetter noch Turmverstellung (neue Felder, Checkliste „Datenkonsistenz“ in `CLAUDE.md`).
- Zu beachten: Ein zwischen zwei Trainings verstellter Turm verfälscht den gemeinsamen Treffpunkt.

## 3. Kleinigkeiten, können so bleiben

- Lange Waffennamen werden bei 360 px Breite im Auswahlfeld der Kombination gekürzt.
- Datensätze ab 700.000 Zeichen (verschlüsselt, `MAX_ENC_LENGTH` in `core/cloudRules.js`) bleiben nur auf dem Gerät.
- „Wertungsmodus wechseln“ (mit kleinerem Höchstwert) hat keinen eigenen E2E-Test; der Baustein `confirmHitLoss` ist geprüft.
- Drei Import-Kreise (`npx madge --circular src/js/main.js`): Erfassen (`editor.js` … `editorChange.js`), Eintrag (`editorSession.js` ↔ `entryView.js`),
  Cloud (`cloud.js` ↔ `cloudSync.js`).
- UI-Module haben keine Unit-Tests, sie sind nur über E2E abgesichert.
- Das Diagramm der Analyse behält beim Drehen des Geräts seine Breite bis zum nächsten Zeichnen.
- Absehen VPA-2 und VEP-CDR: Maße genähert.
- CI fest auf `ubuntu-24.04`: Dem neueren Image fehlen Schriftpakete für `playwright install --with-deps` (`.github/workflows/ci.yml`). Gelegentlich neu versuchen.

## 4. Umbauten prüfen

So wurden die Umbauten der Code-Analyse 2 abgesichert (die Skripte dafür sind nicht im Repository):
- **Grafiken:** `core/canvas.js` des alten und neuen Stands mit esbuild bündeln, in Chromium dieselben Beispiel-Einträge zeichnen (alle
  Eintragsarten, Symbole, Scheiben, Raster, Berichte, Trefferbilder, Schusstafeln) und Prüfsummen der Bilder vergleichen.
- **Abläufe:** alten und neuen Build (`dist/Schiesstagebuch.html`) mit demselben Playwright-Ablauf durchspielen. Nach jedem Schritt HTML, Hinweis und
  Inhalt der Datenbank protokollieren (Zeiten und IDs angleichen, Uhr festhalten) und die Protokolle vergleichen.
- Diese Vergleiche nur lokal, nicht in der CI: Schriftglättung unterscheidet sich je Rechner.
- ESLint meldet fehlende Exporte nicht. Nach Änderungen an Exporten immer `npm run build`.

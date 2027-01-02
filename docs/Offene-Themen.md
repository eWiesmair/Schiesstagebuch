# Offene Themen (To-do)

Die eine Liste für alles, was offen ist: testen, entscheiden, bauen. Der aktuelle Arbeitsstand steht in [HANDOFF.md](../HANDOFF.md),
was entschieden oder verworfen ist, in [Entscheidungen.md](Entscheidungen.md). Erledigtes hier entfernen (es steht in den PRs).

Stand: 2027-01-02, nach #338 Punkt für Punkt am Code abgeglichen. Es ist kein konkreter Fehler der App bekannt.

- **Als Nächstes am Stand:** „Kurz einschießen“, „KI-Auftrag mit Rasterscheibe“ und „Rasterscheibe im Tagebuch“ (Abschnitt 1).
- **Als Nächstes zu bauen:** Ballistik-Rechner auf der Garmin-Uhr (Abschnitt 2), zuerst Konzept-Karte.
- Themen aus Abschnitt 2 sind sichtbar: zuerst Konzept-Bild mit Auswahl A/B/C, gebaut wird erst nach „ok“ (`CLAUDE.md`).

## 1. Zu testen (nur am echten Gerät möglich)

### Am Stand
- [ ] **Kurz einschießen (25 m → 100 m):** mit dem Fleck-Assistenten auf 25 m neu einschießen (Klicks zur Mitte prüfen), Klicks für 100 m drehen,
  Kontrollschüsse auf 25 m antippen, umstellen, danach auf 100 m prüfen, ob die Rechnung stimmt (bei KK V0 messen). Lassen sich kleine Gruppen auf großen
  Ringscheiben am Handy gut antippen?
- [ ] **KI-Auftrag mit Rasterscheibe (#333):** Auftrag neu kopieren, echte Fotos der Rasterscheibe schicken. Mitte und Maßstab an den Rasterlinien, Lage der
  Treffer, Link mit `scheibe=mradraster`; im Fleck-Assistenten einfügen bzw. fürs Tagebuch antippen.
- [ ] **Rasterscheibe im Tagebuch (#335, #336):** Wertung „Streuung“: Treffer auf dem Raster antippen, Streukreis mit dem Lineal vergleichen, Fehlschuss,
  Ergebnisbild; Scheibenkarte `…-STR` drucken und mit dem Raster fotografieren; Analyse nach 6 eigenen Einträgen plausibel?
- [ ] **Ballistik „Kombiniert“ mit der Paragon (Anzeige neu in #337):** drei Kästen verständlich, Marke auf dem Strich + ▲ Klicks, Seite am Turm,
  „Wind je 1 m/s“ bei Böen, Grenze „Absehen bis“ bei 6× und 15×.
- [ ] **Ballistik-Abgleich an Messpunkten:** noch nie mit echten Treffern geprüft (Treffer bestätigen → Abgleichen). Voraussetzung für „Ballistik Phase 4“.
- [ ] **IPSC-Stages:** Eingabe je Stage (Größe der Felder, Zurück-Taste führt zur Liste), Ergebnisbild eines ganzen Matches; Schießhand (#316) gut bedienbar.
- [ ] **Anschlag & Auflage:** Dropdowns gut bedienbar, Zeile in der Tagebuch-Liste; Wechsel des Anschlags über „Neuer Eintrag“.

### Scheibenkarte mit Anschlag (Drucker)
- [ ] **Probedruck** (Zusätze `/KH=LI/AV=BP`, Klartext neben dem 26-mm-QR-Code) auf echtem Drucker mit Laminierfolie: Scannt der QR-Code am Handy sicher,
  liest eine KI-App die Zusatzzeile im Foto sicher?

### Mit der eigenen KI-App
- [ ] **KI-Auftrag für Scheibenfotos (#291), vor dem Verteilen der App:** neuer Text, nur am Aufbau geprüft. Mit 2–3 echten Fotos gegen den alten vergleichen,
  auch ein unbrauchbares Foto (soll ohne Link zurückkommen).
- [ ] **Sammelscheiben-Link (#302):** Frage „Auf N Schuss erhöhen“, Verteilung auf drei Runden, Ablauf nach „Übernehmen“.
- [ ] **KI-Munitionsdaten (#303):** 2–3 Munitionen (Name und Packungsfoto), Werte gegen das Datenblatt prüfen.
- [ ] **KI-Optikdaten (#318):** 2–3 Optiken (Name und Datenblatt), Werte gegen das Datenblatt prüfen, auch eine bereits angelegte.
- [ ] **KI-Absehen (#320):** Maßzeichnung an die KI, beide Links aus einer Antwort (Tippen und „Antwort einfügen“), Vorschau mit der Zeichnung vergleichen.

### Am Handy, ohne Stand
- [ ] **Analyse-Übersicht (#340):** Auswahl der Waffe und neue Zeilen mit eigenen Einträgen; bricht noch etwas um?
- [ ] **Ballistik-Kästen und Wetter (#341):** Pfeil ▾ in jedem Kasten (klappt alle), Wetter-Tabelle unter der Vergrößerung lesbar? (#338 ohne Scrollen
  vom Nutzer am Handy gesehen, Rückmeldung mit #341 umgesetzt.)
- [ ] **Ballistik-Rechner (#300, #304):** die Knöpfe im Vollbild.
- [ ] **Kompass und „Wetter abrufen“ mit Windrichtung:** auf Android und iPhone.
- [ ] **Fleck vergleichen (#323):** Link neben „Kombination“ gut treffbar, Tippen in die Kurve, Zurück-Taste führt zum Rechner; mit eigener Kombination plausibel?
- [ ] **GEE (Jagd, #324):** Häkchen an der Kombination, Einschießhilfe mit eigener Jagd-Kombination und Herstellerangabe vergleichen; „Übernehmen“ nach geänderter V0.
- [ ] **Eigenes Absehen (#319):** anlegen, mit der Herstellerzeichnung vergleichen und Häkchen setzen; Zeichnung und „Kombiniert“ im Rechner.
- [ ] **Trefferbild, Grenzfälle (#305):** echte Sammelscheibe durchklicken: Rahmen gut sichtbar, Sprung in die nächste Runde, nach dem Speichern grün.
- [ ] **Trefferbild, fehlende Treffer (#312):** nach einem echten Foto-Import mit zwei Fingern zoomen und verschieben, Treffer dicht neben einem anderen setzen,
  „+ Neuer Treffer“, volle Runde wächst; „+ Fehlschuss (0)“ im Eintrag und auf dem PNG.
- [ ] **Innenzone in der Analyse (#328):** Einstellungen › Analyse mit eigenen Einträgen (1–10 + X und 1–11).
- [ ] **Stammdaten, Übersicht und Seiten (#322):** Zurück-Taste Datensatz → Liste → Übersicht, Sprung aus dem Eintrag und zurück, Symbol „Reinigung“ im App-Kopf.
- [ ] **Knöpfe (#308):** Passt die goldene Hauptaktion je Karte?

### Am echten Kalender
- [ ] **Termine (#277, #279):** Neujahrsschießen zeigt zwei Einträge, Training „Statisch“ drei (KI-Auftrag neu kopieren); nach Aktualisieren aller Geräte
  „GroßkaliberCup - Runde 1“ (`2x30`) ohne Hinweis.
- [ ] **Ein Termin, ein Eintrag (#313):** Termin mit dem schon fertigen Eintrag (Scheibe und Runden ausgebessert) zeigt „Erfasst“ und öffnet ihn, vor und nach
  dem Ausbessern im Kalender.
- [ ] **Foto findet den Termin (#311):** Termin mit mehreren Schlüsseln: Fotos ohne vorher gestartete Einträge, gleicher Schlüssel zweimal, Foto vom Vortag
  (liefert der Kalender vergangene Termine?).
- [ ] **„Kalender verbinden“:** Schritte für Google Kalender am echten Konto ansehen.

### Am echten GitHub-Repo (Ablage)
Verbinden mit echtem Schlüssel und Abholen des Kalenders klappen (2026-12-25).
- [ ] Täglicher Lauf.
- [ ] Backup und Öffnen eines älteren Stands.
- [ ] Zweites Gerät einrichten, vorausgefüllte GitHub-Seiten.
- [ ] „Aktualisieren“: Dauer bis zum Ergebnis; stellt Outlook Änderungen sofort in den ICS-Link?

### Wartet auf etwas anderes
- [ ] **Cloud-Abgleich mit dem echten Firebase-Projekt:** verschoben, bis der Nutzer ein zweites Gerät einsetzt (2026-12-25). Automatische Tests laufen nur gegen
  den Emulator; wichtigster Fall: derselbe Datensatz auf zwei Geräten geändert → Fenster „Cloud abgleichen“.
- [ ] **Link von der Uhr:** Öffnet er unter Android die installierte App? Aus der Uhr heraus erst mit der Uhr-App prüfbar. Auf dem iPhone öffnet ein Link immer
  Safari; eine App auf dem Startbildschirm hat dort ein eigenes Tagebuch.

### Angaben, die fehlen
- [ ] **MantisX:** Einheiten von `rw` (Rückstoß-Breite), `mr` (Mündungshub) und „Angle“ an einem echten Export prüfen; die App zeigt `rw` und `mr` bis dahin ohne Einheit.
- [ ] **MantisX und Laser Academy:** Menüweg zum CSV-Export (Bilder vom Nutzer erbeten); die Anleitungen sagen bis dahin nur „Erstelle den CSV-Export“.

### Schon geprüft, in Ordnung
- Nutzer 2026-12-25 (Android): „Wetter holen“, PNG teilen, Zurück-Taste, Datensatz-Seite, Vorschlagsliste, Feld-Anordnung, Abgleich-Dialog beim Backup,
  Scheibenkarten (Kürzel am Foto, Lage der Treffer, richtiger Eintrag, QR-Code).
- Nutzer 2027-01-02: Die KI liest das kleiner gedruckte fünfteilige Kürzel der Scheibenkarten sicher; Texte der Gründe im Ballistik-Rechner (#280) verständlich
  (seit #334 als Liste mit Pfeilen); Steiner 4A-I.

## 2. Mögliche nächste Themen

### Garmin Connect (zurückgestellt)
- Konzept vom 2026-12-28: [Garmin-Konzept.md](Garmin-Konzept.md). Bild hochladen und Puls/Dauer holen sind kostenlos möglich, Schreiben nur inoffiziell.
- Einstieg: Fragen in Abschnitt 7 klären, dann Machbarkeit testen (Bild über GitHub Actions an eine Test-Aktivität).

### Ballistik-Rechner auf der Garmin-Uhr
- [Garmin-Ballistik-Konzept.md](Garmin-Ballistik-Konzept.md): E1–E13 entschieden, eigene Uhr-App mit Aufzeichnung. Gebaut ist nur „Für Uhr kopieren“ in der App.
  Kommt vor dem Schusszähler (Nutzer 2026-12-28), Tausch vorgeschlagen.
- Einstieg: Abschnitt 7 (kleine Beta-App, die die erlaubte Textlänge prüft), vorher Konzept-Karte; der Nutzer richtet den SDK-Manager am PC ein.

### Schusszähler auf der Garmin-Uhr
- Konzept vom 2026-12-29: [Garmin-Schusszaehler-Konzept.md](Garmin-Schusszaehler-Konzept.md). Im Schießtagebuch ist alles vorbereitet (Stages, Übernahme per Link), die Uhr-App ist nicht gebaut.
- Einstieg: Fragen in Abschnitt 6 klären, der Nutzer richtet den SDK-Manager am PC ein (Abschnitt 7).

### Ballistik Phase 4
- Offen aus Phase 2 und 3: Abgleich auch für Seite/Wind (heute nur Höhe), Turm-Faktor, V0-Messreihen (Chrono), weitere Handy-Sensoren (Neigung für den Schusswinkel).
- Messpunkte speichern weder Wind noch Richtung, der Abgleich rechnet ohne beides.
- Erst sinnvoll, wenn der Höhen-Abgleich mit echten Treffern erprobt ist.

### Cloud
- Kein Rückgängig für übernommene Cloud-Stände (Papierkorb für Einträge bleibt). Vorbild wäre `core/importUndo.js`.
- Kombinationen werden im Cloud-Dialog ganz ersetzt, Messpunkte nicht vereinigt.
- Ältere App-Versionen gleichen nach „neuester gewinnt“ ab und kennen die Scheibenkarten nicht: alle Geräte aktualisieren.
- Vor Schema 10 (Scheibe und Wertung getrennt) übernehmen ältere App-Versionen neuere Datensätze nicht; eine dort danach geladene Vorlage oder Stammdaten-Datei
  zeigt Scheiben ohne Maße. Ein dort noch bearbeiteter Eintrag kann nach dem Update einmal als „beide geändert“ im Dialog stehen.
- Ebenfalls offen (`Firebase-Sync-Konzept.md`, Abschnitt 15): gleichnamige Stammdaten zusammenführen statt überspringen, Abgleich alle 5 Minuten, Wiederholen
  mit wachsendem Abstand, Live-Abgleich (optional).

### Analyse: Ballistik-Angaben bei Long Range (nur Idee)
Stand 2026-12-25: vom Nutzer nur gefragt, nicht beauftragt. Die Analyse je Disziplin (`core/disciplines.js`, `ui/statsView.js`) nennt bei Langwaffen heute die Visierkorrektur in mrad/MOA.
- Möglich: Streuung in mrad/MOA; gerechnete gegen tatsächliche Treffpunkthöhe (Hinweis auf V0/BC, führt zum vorhandenen Abgleich); Wind und Temperatur als Erklärung für eine Verschiebung.
- Fehlt dafür: Einträge speichern weder Wetter noch Turmverstellung (neue Felder, Checkliste „Datenkonsistenz“ in `CLAUDE.md`).
- Zu beachten: Ein zwischen zwei Trainings verstellter Turm verfälscht den gemeinsamen Treffpunkt.

## 3. Kleinigkeiten, können so bleiben

- Lange Waffennamen werden bei 360 px Breite im Auswahlfeld der Kombination gekürzt.
- Datensätze ab 700.000 Zeichen (verschlüsselt, `MAX_ENC_LENGTH` in `core/cloudRules.js`) bleiben nur auf dem Gerät.
- „Wertungsmodus wechseln“ (mit kleinerem Höchstwert) hat keinen eigenen E2E-Test; der Baustein `confirmHitLoss` ist über `e2e/hitLoss.spec.js` geprüft.
- Import-Kreise (`npx madge --circular src/js/main.js`): 12 statt früher 3, der Ablauf ist davon nicht betroffen. Bekannt: Erfassen (`editor.js` … `editorChange.js`),
  Eintrag (`editorSession.js` ↔ `entryView.js`), Cloud (`cloud.js` ↔ `cloudSync.js`). Neu: 8 Kreise über die KI-Links (`kiLink.js` → `storage.js` → … → `master.js`
  und `shotLink.js` ↔ `opticLink.js`) und einer im Kern (`maintenance.js` → `model.js` → `position.js` → `weapons.js`). Interner Umbau, ohne Konzept-Karte möglich.
- UI-Module haben keine Unit-Tests, sie sind nur über E2E abgesichert.
- Das Diagramm der Analyse behält beim Drehen des Geräts seine Breite bis zum nächsten Zeichnen.
- Absehen VPA-2 und VEP-CDR: Maße genähert.
- Eigene Absehen und Kopien: Entfernungsmesser und großer 1×-Ring (z. B. VET-RAR 2, VCO-1) fehlen, dafür gibt es keinen Baustein. Im eingebauten VCO-1 sind beide da.
- Richtungszeichen am Turm: Buchstaben U/D statt ▲/▼ zurückgestellt (Nutzer unsicher, 2027-01-02).
- In manchen Claude-Umgebungen scheiterte der Laufzeit-Test lokal an `#panelHits`; am 2027-01-02 lief er durch.
- CI fest auf `ubuntu-24.04`: Dem neueren Image fehlen Schriftpakete für `playwright install --with-deps` (`.github/workflows/ci.yml`). Gelegentlich neu versuchen.

## 4. Umbauten prüfen

So wurden die Umbauten der Code-Analyse 2 abgesichert (die Skripte dafür sind nicht im Repository):
- **Grafiken:** `core/canvas.js` des alten und neuen Stands mit esbuild bündeln, in Chromium dieselben Beispiel-Einträge zeichnen (alle
  Eintragsarten, Symbole, Scheiben, Raster, Berichte, Trefferbilder, Schusstafeln) und Prüfsummen der Bilder vergleichen.
- **Abläufe:** alten und neuen Build (`dist/Schiesstagebuch.html`) mit demselben Playwright-Ablauf durchspielen. Nach jedem Schritt HTML, Hinweis und
  Inhalt der Datenbank protokollieren (Zeiten und IDs angleichen, Uhr festhalten) und die Protokolle vergleichen.
- Diese Vergleiche nur lokal, nicht in der CI: Schriftglättung unterscheidet sich je Rechner.
- ESLint meldet fehlende Exporte nicht. Nach Änderungen an Exporten immer `npm run build`.

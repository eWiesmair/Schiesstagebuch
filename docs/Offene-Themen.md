# Offene Themen

Sammelstelle für alles, was nach den beiden Code-Analysen offen ist, mit genug Einzelheiten zum Weiterarbeiten. Der aktuelle
Arbeitsstand steht in [HANDOFF.md](../HANDOFF.md), was entschieden oder verworfen ist, in [Entscheidungen.md](Entscheidungen.md). Erledigtes hier entfernen.

Stand: 2026-12-25. Es ist kein konkreter Fehler bekannt.

## Vorgehen

- Themen aus Abschnitt 2 sind sichtbar: zuerst Konzept-Bild mit Auswahl A/B/C, gebaut wird erst nach „ok“ (`CLAUDE.md`).

## 1. Nur am echten Gerät prüfbar

| Was | Worauf achten |
|---|---|
| Cloud-Abgleich mit dem echten Firebase-Projekt | automatische Tests laufen nur gegen den Emulator; wichtigster Fall: derselbe Datensatz auf zwei Geräten geändert → Fenster „Cloud abgleichen“. Verschoben, bis der Nutzer ein zweites Gerät einsetzt (2026-12-25) |
| Ballistik-Abgleich an Messpunkten | noch nie mit echten Treffern geprüft (Treffer bestätigen → Abgleichen) |
| Scheibenkarten, Druckgröße | Karte muss ausgedruckt 85 × 55 mm groß sein; fünfteiliges Kürzel ist kleiner gedruckt: Liest die KI es am Foto sicher? |

Am Handy (Android) geprüft und in Ordnung (Nutzer 2026-12-25): „Wetter holen“, PNG teilen, Zurück-Taste, Datensatz-Seite,
Vorschlagsliste, Feld-Anordnung, Abgleich-Dialog beim Backup, Scheibenkarten (Kürzel am Foto, Lage der Treffer, richtiger Eintrag, QR-Code).

Angaben, die fehlen:
- **Constantine 1-8x24:** echtes Sehfeld in m/100 m bei 8×. Eintragen in `core/optics.js` (`fovAtMaxMag`, jetzt 4,7 geschätzt; wirkt nur auf die Ansicht).
- **MantisX:** Einheiten von `rw` (Rückstoß-Breite), `mr` (Mündungshub) und „Angle“ an einem echten Export prüfen.

## 2. Mögliche nächste Themen

### Termine aus Outlook (Nutzer 2026-12-25: Entwurf freigegeben, als eigener PR in Arbeit)
- Eigener Kalender in outlook.com, als ICS-Link veröffentlicht. Die App liest nur; angelegt und geändert wird in Outlook, auch die Erinnerungen.
- Titel `Typ - Stand - Name`, nur die ersten beiden „ - “ trennen. Typen: Training, Bewerb, Weiterbildung, Siegerehrung, DryFire. Statt des Stands geht der
  ganze Schlüssel (`Training - CS2-K-FSV-25-P10`). Unbekannter Typ oder Stand: mit Hinweis zeigen, nicht weglassen.
- Funktion „Termine“ in den Einstellungen, anfangs aus: Kalender-Link, „Termine holen“, „Auftrag für Gemini“ (Text zum Kopieren).
- Startseite unter Erfassen: nächster Termin, dazu der nächste Bewerb, falls ein anderer; „Alle ›“ öffnet die Liste nach Monaten; Zeile öffnet den Termin, am Tag selbst gleich den Eintrag.
- Verschobene Termine aktualisieren (UID), nicht doppelt anlegen. Offen: Erlaubt Microsoft das Laden im Browser (CORS)? Sonst Datei laden und wählen.
- Verworfen: Microsoft-Anmeldung (braucht ein Entra-Verzeichnis, Zugang im Browser hält rund 24 Stunden).

### Startseite: „Auswerten“ kürzen (Vorschlag an den Nutzer, offen)
- Tagebuch, Analyse und Nachweis sind auch über „Alle ›“ erreichbar. Zu beachten: Frist-Abzeichen und ausgeblendete Blöcke.

### Ballistik Phase 4
- Offen aus Phase 2 und 3: Abgleich auch für Seite/Wind (heute nur Höhe), Turm-Faktor, V0-Messreihen (Chrono), Coriolis, aerodynamischer Sprung, Handy-Sensoren.
- Erst sinnvoll, wenn der Höhen-Abgleich mit echten Treffern erprobt ist.

### Cloud
- Kein Rückgängig für übernommene Cloud-Stände (Papierkorb für Einträge bleibt). Vorbild wäre `core/importUndo.js`.
- Kombinationen werden im Cloud-Dialog ganz ersetzt, Messpunkte nicht vereinigt.
- Ältere App-Versionen gleichen nach „neuester gewinnt“ ab und kennen die Scheibenkarten nicht: alle Geräte aktualisieren.
- Weitere kleine Punkte: `Firebase-Sync-Konzept.md`, Abschnitt 15.

### Analyse: Ballistik-Angaben bei Long Range (nur Idee)
Stand 2026-12-25: vom Nutzer nur gefragt, nicht beauftragt. Die Analyse je Disziplin (`core/disciplines.js`, `ui/statsView.js`) nennt bei Langwaffen heute die Visierkorrektur in mrad/MOA.
- Möglich: Streuung in mrad/MOA; gerechnete gegen tatsächliche Treffpunkthöhe (Hinweis auf V0/BC, führt zum vorhandenen Abgleich); Wind und Temperatur als Erklärung für eine Verschiebung.
- Fehlt dafür: Einträge speichern weder Wetter noch Turmverstellung (neue Felder, Checkliste „Datenkonsistenz“ in `CLAUDE.md`).
- Zu beachten: Ein zwischen zwei Trainings verstellter Turm verfälscht den gemeinsamen Treffpunkt.

## 3. Kleinigkeiten, können so bleiben

- Lange Waffennamen werden bei 360 px Breite im Auswahlfeld der Kombination gekürzt.
- Datensätze ab 700.000 Zeichen (verschlüsselt, `MAX_ENC_LENGTH` in `core/cloudRules.js`) bleiben nur auf dem Gerät.
- „Scheibe wechseln“ (Wertungsmodus mit kleinerem Höchstwert) hat keinen eigenen E2E-Test; der Baustein `confirmHitLoss` ist geprüft.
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

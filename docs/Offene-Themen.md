# Offene Themen

Sammelstelle für alles, was nach den beiden Code-Analysen offen ist, mit genug Einzelheiten zum Weiterarbeiten. Der aktuelle
Arbeitsstand steht in [HANDOFF.md](../HANDOFF.md), was entschieden oder verworfen ist, in [Entscheidungen.md](Entscheidungen.md). Erledigtes hier entfernen.

Stand: 2026-12-26. Es ist kein konkreter Fehler bekannt.

## Vorgehen

- Themen aus Abschnitt 2 sind sichtbar: zuerst Konzept-Bild mit Auswahl A/B/C, gebaut wird erst nach „ok“ (`CLAUDE.md`).

## 1. Nur am echten Gerät prüfbar

| Was | Worauf achten |
|---|---|
| Cloud-Abgleich mit dem echten Firebase-Projekt | automatische Tests laufen nur gegen den Emulator; wichtigster Fall: derselbe Datensatz auf zwei Geräten geändert → Fenster „Cloud abgleichen“. Verschoben, bis der Nutzer ein zweites Gerät einsetzt (2026-12-25) |
| Ballistik-Abgleich an Messpunkten | noch nie mit echten Treffern geprüft (Treffer bestätigen → Abgleichen) |
| Umstellung „Scheibe und Wertung trennen“ | nach dem Update: Übersicht lesen, Scheiben, Wertungsmodi, Karten und Kürzel durchsehen; alte Einträge zeigen dasselbe Ergebnis |
| Scheibenkarten, Druckgröße | Karte muss ausgedruckt 85 × 55 mm groß sein; fünfteiliges Kürzel ist kleiner gedruckt: Liest die KI es am Foto sicher? |

Am Handy (Android) geprüft und in Ordnung (Nutzer 2026-12-25): „Wetter holen“, PNG teilen, Zurück-Taste, Datensatz-Seite,
Vorschlagsliste, Feld-Anordnung, Abgleich-Dialog beim Backup, Scheibenkarten (Kürzel am Foto, Lage der Treffer, richtiger Eintrag, QR-Code).

Angaben, die fehlen:
- **Constantine 1-8x24:** echtes Sehfeld in m/100 m bei 8×. Eintragen in `core/optics.js` (`fovAtMaxMag`, jetzt 4,7 geschätzt; wirkt nur auf die Ansicht).
- **MantisX:** Einheiten von `rw` (Rückstoß-Breite), `mr` (Mündungshub) und „Angle“ an einem echten Export prüfen.

## 2. Mögliche nächste Themen

### Kürzel: Übersicht
- Nutzer 2026-12-26: Stammdaten → Kürzel ist unübersichtlich, eigener PR. Zuerst klären, was stört, dann Konzept-Bild (`ui/master/codes.js`, `core/shortCodes.js`).
- Wertungsmodi mit Scheibe haben seit 2026-12-26 ein Kürzel, IPSC und Fallscheiben noch nicht; in der Notiz eines Termins steht ihr Name.

### GitHub-Ablage
- Verbinden mit echtem Schlüssel und Abholen des Kalenders klappen (2026-12-25). Am echten Repo noch zu prüfen: täglicher Lauf, Backup und Öffnen eines älteren Stands, Einrichten eines zweiten Geräts,
  vorausgefüllte GitHub-Seiten.

### Ballistik Phase 4
- Offen aus Phase 2 und 3: Abgleich auch für Seite/Wind (heute nur Höhe), Turm-Faktor, V0-Messreihen (Chrono), Coriolis, aerodynamischer Sprung, Handy-Sensoren.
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
- `e2e/emptyApp.spec.js` („Leer starten“) schlägt selten fehl: Der Test lädt neu, bevor `welcomeDone` gespeichert ist (`ui/welcome.js`).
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

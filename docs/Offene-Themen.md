# Offene Themen

Sammelstelle für alles, was nach den beiden Code-Analysen offen ist, mit genug Einzelheiten zum Weiterarbeiten. Der aktuelle
Arbeitsstand steht in [HANDOFF.md](../HANDOFF.md). Erledigtes hier entfernen.

Stand: 2026-12-25. Es ist kein konkreter Fehler bekannt.

## Vorgehen

- Themen aus Abschnitt 2 sind sichtbar: zuerst Konzept-Bild mit Auswahl A/B/C, gebaut wird erst nach „ok“ (`CLAUDE.md`).
- Dem Nutzer am 2026-12-23 zur Auswahl gestellt, Antwort offen: A einheitlicher Stil (Empfehlung) · B Wiederherstellungs-Link ·
  C Ballistik Phase 4 · D Pause bis zum Test am Handy.

## 1. Nur am echten Gerät prüfbar

| Was | Worauf achten |
|---|---|
| PNG teilen (Grafik, Bericht, Trefferbild) | Teilen-Menü muss direkt beim Antippen aufgehen. Umgebaut in #233 (`ui/export.js`, `ui/download.js`); in den Tests nur nachgestellt |
| Zurück-Taste, Datensatz-Seite, Vorschlagslisten, Feld-Anordnung, Abgleich-Dialoge | Bedienung auf dem kleinen Bildschirm |
| „Wetter holen“ (Ballistik) | Standort-Freigabe, Antwort von Open-Meteo |
| Cloud-Abgleich mit dem echten Firebase-Projekt | automatische Tests laufen nur gegen den Emulator |
| Ballistik-Abgleich an Messpunkten | noch nie mit echten Treffern geprüft |
| Scheibenkarten | siehe `HANDOFF.md` |

Angaben, die fehlen:
- **Constantine 1-8x24:** echtes Sehfeld in m/100 m bei 8×. Eintragen in `core/optics.js` (`fovAtMaxMag`, jetzt 4,7 geschätzt; wirkt nur auf die Ansicht).
- **MantisX:** Einheiten von `rw` (Rückstoß-Breite), `mr` (Mündungshub) und „Angle“ an einem echten Export prüfen.

## 2. Mögliche nächste Themen

### Einheitlicher Stil, Teil 2 (Empfehlung)
- Ziel: Knöpfe und Chips für „gewählt/nicht gewählt“ überall gleich, als `.chip`/`.chip-on` in `src/styles.css` (`@layer components`).
- Heute stehen die Klassen je Datei von Hand, mit `bg-gold-500/15` oder `/20` und Hintergrund `tactical-800/900/950`: `ui/editorSetup.js`,
  `ui/record.js`, `ui/master/common.js`, `ui/ballistics/dope.js`, `reticle.js`, `view.js`; Einzelfälle in weiteren Dateien.
  Finden: `grep -rnE "bg-gold-500/(15|20)" src/js src/views`. Befund: `Code-Analyse-2.md`, „Bereichsübergreifend“.
- Bleibt getrennt: Status-Farben (Editor-Pille, Cloud) sind keine Auswahl.
- In älteren Übergaben stand dazu eine Nummernliste (3, 4, 5, 6, 9, 10, 12, 13). Ihre Bedeutung ist nicht mehr dokumentiert; Umfang neu festlegen.
- Prüfen: Screenshots vorher/nachher aller betroffenen Ansichten (Handy und PC).

### Wiederherstellungs-Link
- Ziel: Cloud auf einem neuen oder geleerten Gerät schnell wieder einrichten.
- Idee: Geräte-Link (`#stb1.…`, `core/deviceLink.js`) als Lesezeichen aufheben, oder die Cloud-Konfiguration ins JSON-Backup aufnehmen.
- Zu klären: Was darf im Link bzw. Backup stehen? Sync-Passwort und Schlüssel gehören nicht hinein. Beim Backup gilt die Checkliste „Datenkonsistenz“ in `CLAUDE.md`.

### Ballistik Phase 4
- Offen aus Phase 2 und 3: Abgleich auch für Seite/Wind (heute nur Höhe), Turm-Faktor, V0-Messreihen (Chrono), Coriolis, aerodynamischer Sprung, Handy-Sensoren.
- Erst sinnvoll, wenn der Höhen-Abgleich mit echten Treffern erprobt ist.
- Vom Nutzer abgelehnt (2026-12-18), nicht erneut anbieten: Warnhinweis bei unplausibel niedrigem G1-BC, Fallpunkt-Beschriftung am X.

### Cloud
- Kein Rückgängig für übernommene Cloud-Stände (Papierkorb für Einträge bleibt). Vorbild wäre `core/importUndo.js`.
- Kombinationen werden im Cloud-Dialog ganz ersetzt, Messpunkte nicht vereinigt.
- Weitere kleine Punkte: `Firebase-Sync-Konzept.md`, Abschnitt 15.

### Auswertung
- Idee: Verlauf für Ø Ring/Score, Treffpunkt und Tempo. Noch nicht ausgearbeitet.

## 3. Kleinigkeiten, können so bleiben

- Lange Waffennamen werden bei 360 px Breite im Auswahlfeld der Kombination gekürzt.
- Datensätze ab 700.000 Zeichen (verschlüsselt, `MAX_ENC_LENGTH` in `core/cloudRules.js`) bleiben nur auf dem Gerät.
- „Scheibe wechseln“ (Wertungsmodus mit kleinerem Höchstwert) hat keinen eigenen E2E-Test; der Baustein `confirmHitLoss` ist geprüft.
- Drei Import-Kreise (`npx madge --circular src/js/main.js`): Erfassen, Eintrag, Cloud.
- CI fest auf `ubuntu-24.04`: Dem neueren Image fehlen Schriftpakete für `playwright install --with-deps` (`.github/workflows/ci.yml`). Gelegentlich neu versuchen.

## 4. Umbauten prüfen

So wurden die Umbauten der Code-Analyse 2 abgesichert (die Skripte dafür sind nicht im Repository):
- **Grafiken:** `core/canvas.js` des alten und neuen Stands mit esbuild bündeln, in Chromium dieselben Beispiel-Einträge zeichnen (alle
  Eintragsarten, Symbole, Scheiben, Raster, Berichte, Trefferbilder, Schusstafeln) und Prüfsummen der Bilder vergleichen.
- **Abläufe:** alten und neuen Build (`dist/Schiesstagebuch.html`) mit demselben Playwright-Ablauf durchspielen. Nach jedem Schritt HTML, Hinweis und
  Inhalt der Datenbank protokollieren (Zeiten und IDs angleichen, Uhr festhalten) und die Protokolle vergleichen.
- Diese Vergleiche nur lokal, nicht in der CI: Schriftglättung unterscheidet sich je Rechner.
- ESLint meldet fehlende Exporte nicht. Nach Änderungen an Exporten immer `npm run build`.

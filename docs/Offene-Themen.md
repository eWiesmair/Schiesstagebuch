# Offene Themen

Sammelstelle für alles, was nach den beiden Code-Analysen offen ist, mit genug Einzelheiten zum Weiterarbeiten. Der aktuelle
Arbeitsstand steht in [HANDOFF.md](../HANDOFF.md). Erledigtes hier entfernen.

Stand: 2026-12-25. Es ist kein konkreter Fehler bekannt.

## Vorgehen

- Themen aus Abschnitt 2 sind sichtbar: zuerst Konzept-Bild mit Auswahl A/B/C, gebaut wird erst nach „ok“ (`CLAUDE.md`).
- Nutzer 2026-12-25: einheitlicher Stil gebaut. Wiederherstellungs-Link gestrichen, nicht erneut anbieten: Der Link aus „Weiteres Gerät
  verbinden“ erfüllt den Zweck (`Firebase-Einrichtung.md`, Abschnitt 8 und „Browserdaten gelöscht“).

## 1. Nur am echten Gerät prüfbar

| Was | Worauf achten |
|---|---|
| Cloud-Abgleich mit dem echten Firebase-Projekt | automatische Tests laufen nur gegen den Emulator; wichtigster Fall: derselbe Datensatz auf zwei Geräten geändert → Fenster „Cloud abgleichen“. Verschoben, bis der Nutzer ein zweites Gerät einsetzt (2026-12-25) |
| Ballistik-Abgleich an Messpunkten | noch nie mit echten Treffern geprüft |

Am Handy (Android) geprüft und in Ordnung (Nutzer 2026-12-25): „Wetter holen“, PNG teilen, Zurück-Taste, Datensatz-Seite,
Vorschlagsliste, Feld-Anordnung, Abgleich-Dialog beim Backup, Scheibenkarten (Kürzel am Foto, Lage der Treffer, richtiger Eintrag, QR-Code).

Angaben, die fehlen:
- **Constantine 1-8x24:** echtes Sehfeld in m/100 m bei 8×. Eintragen in `core/optics.js` (`fovAtMaxMag`, jetzt 4,7 geschätzt; wirkt nur auf die Ansicht).
- **MantisX:** Einheiten von `rw` (Rückstoß-Breite), `mr` (Mündungshub) und „Angle“ an einem echten Export prüfen.

## 2. Mögliche nächste Themen

### Geplante Bewerbe (Nutzer 2026-12-25: „sehr interessant“, Umsetzung offen)
- Termine stehen im Outlook-Kalender des Nutzers, dort nur die seines Vereins; doppelt pflegen will er nicht. Denkbar: Kalenderdatei (.ics) aus Outlook einlesen bzw. für Outlook ausgeben.
- Vor dem Konzept klären: Outlook am PC oder Handy, privates oder Firmenkonto, wie die Vereinstermine hineinkommen.
- Aus derselben Auswahl abgelehnt, nicht erneut anbieten: Munitionsbestand (Pflege zu aufwendig, bei IPSC keine genauen Schusszahlen), Bestleistung/Ziel je Disziplin (eher uninteressant).

### App-Kopf (Nutzer 2026-12-25)
- Wunsch: Cloud-Symbol statt der Zeichen im Status-Symbol, Zustand über Farbe (grün/gelb/rot). Konzept-Karte zuerst.
- Weitere Hinweise neben „Reinigung fällig“ möglich (`registerHeaderHint` in `ui/headerHints.js`), z. B. Backup fällig, Behörden-Frist fällig. Auswahl durch den Nutzer offen.

### Ballistik Phase 4
- Offen aus Phase 2 und 3: Abgleich auch für Seite/Wind (heute nur Höhe), Turm-Faktor, V0-Messreihen (Chrono), Coriolis, aerodynamischer Sprung, Handy-Sensoren.
- Erst sinnvoll, wenn der Höhen-Abgleich mit echten Treffern erprobt ist.
- Vom Nutzer abgelehnt (2026-12-18), nicht erneut anbieten: Warnhinweis bei unplausibel niedrigem G1-BC, Fallpunkt-Beschriftung am X.

### Cloud
- Kein Rückgängig für übernommene Cloud-Stände (Papierkorb für Einträge bleibt). Vorbild wäre `core/importUndo.js`.
- Kombinationen werden im Cloud-Dialog ganz ersetzt, Messpunkte nicht vereinigt.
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

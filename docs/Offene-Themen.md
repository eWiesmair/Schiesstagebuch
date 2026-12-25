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

### Ballistik Phase 4
- Offen aus Phase 2 und 3: Abgleich auch für Seite/Wind (heute nur Höhe), Turm-Faktor, V0-Messreihen (Chrono), Coriolis, aerodynamischer Sprung, Handy-Sensoren.
- Erst sinnvoll, wenn der Höhen-Abgleich mit echten Treffern erprobt ist.
- Vom Nutzer abgelehnt (2026-12-18), nicht erneut anbieten: Warnhinweis bei unplausibel niedrigem G1-BC, Fallpunkt-Beschriftung am X.

### Cloud
- Kein Rückgängig für übernommene Cloud-Stände (Papierkorb für Einträge bleibt). Vorbild wäre `core/importUndo.js`.
- Kombinationen werden im Cloud-Dialog ganz ersetzt, Messpunkte nicht vereinigt.
- Weitere kleine Punkte: `Firebase-Sync-Konzept.md`, Abschnitt 15.

### Analyse: Verlauf der Treffpunktlage (Vorschlag für die nächste Sitzung)
Stand 2026-12-25: nur vorgeschlagen, vom Nutzer noch nicht freigegeben. Erster Schritt ist die Konzept-Karte (Bild), kein Code.

**Ziel:** zeigen, ob die Gruppe über die Einträge wandert (Visier oder Technik) und ob sie enger wird. Heute zeigt die Analyse nur
Leistung %, Gesamt, Ø/Schuss und Hit Factor; die Lage der Treffer nutzt sie nicht.

**Vorhanden, wiederverwenden:**
- Ansicht `ui/statsView.js` (`renderStatsView`, `metricValue`, `formatMetric`, `renderTrendChart`: SVG, ein Wert je Eintrag, ab 60 Einträgen Jahresmittel), Markup `views/stats.html` (`#chartMetricSwitch`, Knöpfe `.chart-metric-btn chip`). Filter Waffe, Distanz, Wertungsmodus, Art: `core/analysis.js` `matchesEntryFilter`.
- Lage der Treffer je Eintrag: `shotPlots` `[{ r, s, x, y }]` in mm ab Mitte, x rechts +, y hoch +; nur Scheiben mit Trefferbild (`getPlotFace`). Einlesen mit `normalizeShotPlots(state.shotPlots, state.rounds)`.
- Kennzahlen der Gruppe: `computeGroupStats` → `count`, `meanX`, `meanY`, `spread` (größter Abstand Mitte zu Mitte), `meanRadius`. Text: `describeOffset`. Winkel: `parseDistance`, `getGroupAngles` (mrad/MOA, Korrektur ab 3 Treffern, nur Langwaffen). Alles in `core/shotPlot.js`; Muster für den Aufruf: `ui/entryView.js`.
- Trend: `core/trend.js` (`analyzeTrend`, `linearRegression`, `aggregateYearly`). `analyzeTrend` ist auf „Leistung %“ ausgelegt (mehr = besser, Schwelle 1,5 %-Punkte), bei Streuung gilt weniger = besser.
- Tempo: MantisX-Durchgänge `sensorRuns` (`time`, `avgTime`, `timeKind`; `core/sensor.js`), IPSC nur als Hit Factor.

**Zu beachten:**
- mm verschiedener Distanzen sind nicht vergleichbar: Distanz-Filter verlangen oder in mrad umrechnen (Distanz ist Freitext, `parseDistance` kann null liefern).
- `spread` wächst mit der Schusszahl; `meanRadius` ist bei ungleicher Schusszahl fairer.
- Einträge ohne Trefferbild auslassen und die Anzahl nennen. Zu wenige Treffer je Eintrag nicht werten.
- Mehrere Serien mit verstelltem Visier in einem Eintrag verfälschen den Mittelwert.
- Werte beim Anzeigen berechnen, dann bleiben Datenstruktur, Backup und Abgleich unverändert. Felder in `summary` nur, wenn die Messung (`npm run test:perf`) es verlangt; dann `SUMMARY_VERSION` erhöhen und Checkliste „Datenkonsistenz“ (`CLAUDE.md`).

**Im Konzept zu entscheiden:**
1. Darstellung: A eigene Karte „Trefferlage“ mit Scheibe (ein Punkt je Eintrag, neuere kräftiger) und Streuung als Linie · B nur weitere Kennzahlen im vorhandenen Diagramm. Empfehlung A: Der Treffpunkt hat zwei Richtungen, das Diagramm nur eine.
2. Einheit: A mm bei gewählter Distanz · B mrad/MOA über alle Distanzen. Empfehlung A.
3. Umfang: A Treffpunkt und Streuung · B dazu Tempo. Empfehlung A.

**Tests:** `tests/analysis.test.js`, `tests/shotPlot.test.js`, `tests/trend.test.js`; die Analyse im Browser prüfen `e2e/logbook.spec.js` und `e2e/session.spec.js`.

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

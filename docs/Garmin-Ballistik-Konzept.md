# Ballistik-Rechner auf der Garmin-Uhr (Konzept)

**Stand:** 2026-12-29 · **Status:** Entscheidungen E1–E13 getroffen, Entwurf der Uhr freigegeben. Gebaut ist der App-Teil „Für Uhr kopieren“
(Abschnitt 5); die Uhr-App selbst fehlt noch (Abschnitt 7).

**Wunsch des Nutzers:** Das Ergebnis des Ballistik-Rechners auf der Garmin Instinct 2 Solar sehen und die Daten dort auswählen, damit das
Handy am Stand weggesteckt bleibt.

## 1. Ablauf

1. **Zu Hause, nur bei Änderungen:** In der App unter Einstellungen › Funktionen › Garmin › Ballistik auf **Für Uhr kopieren** tippen.
   Den Text in Garmin Connect bei den Einstellungen der Uhr-App „Ballistik“ ins Feld „Daten“ einfügen; die Uhr übernimmt ihn beim nächsten
   Abgleich mit dem Handy.
2. **Am Stand:** Auf der Uhr Aktivitäten › Ballistik, Kombination wählen. Die Seiten rechnen sofort; GPS startet die Aufzeichnung.
3. **Ergebnis:** Höhe und Seite groß, in Klicks bzw. als Haltepunkt; die Entfernung steht im runden Fenster. Die Absehen-Grafik bleibt am Handy.

Klickbarer Entwurf aller Uhr-Bildschirme mit Konzept-Karte (privat, beim Nutzer).

## 2. Entscheidungen

Alle vom Nutzer am 2026-12-29, sofern nicht anders genannt.

| # | Frage | Entscheidung |
|---|---|---|
| Frage 1 | Zusammenspiel von Uhr und Handy | „Für Uhr kopieren“ und in Garmin Connect einfügen. Verworfen: Uhr holt die Daten aus der GitHub-Ablage (Schlüssel läge auf der Uhr); Handy rechnet auf Anfrage der Uhr |
| Reihenfolge | Ballistik oder Schusszähler zuerst | Ballistik (2026-12-28). Ballistik und Schusszähler sind zwei getrennte Uhr-Apps: der Zähler ist für IPSC, die Ballistik für Long Range |
| E1 | Entfernung einstellen | Schritte: Fleck bis 75 m 5 m, sonst 10 m; lang drücken 50 m. Verworfen: nur Entfernungen der Tafel; Ziffer für Ziffer |
| E2 | Wind | Stärke in 0,5 m/s, dann Richtung als Uhrzeit wie in der App |
| E3 | Wetter | Luftdruck vom Barometer der Uhr (von Hand änderbar), Temperatur von Hand (am Handgelenk misst die Uhr zu warm) |
| E4 | Ausgabe | Wie in der App je Kombination: Turm, Absehen, kombiniert; auf der Uhr umschaltbar, bei SFP mit Vergrößerung |
| E5 | Was kommt auf die Uhr | Alle Kombinationen mit vollständigen Angaben; welche fehlen, nennt die App beim Kopieren |
| E6 | Eingaben merken | Letzte Eingaben je Kombination bleiben auf der Uhr |
| E7 | Uhr-App installieren | Als Beta-App im Connect-IQ-Store (nur für den Nutzer sichtbar); nur dann lassen sich Einstellungen in Garmin Connect ändern. Verworfen: PRG per USB (kein Einfügen möglich) |
| E8 | Art der App | Eigene Uhr-App mit Aufzeichnung, gestartet statt Garmins „Taktisch“. Verworfen: Widget neben „Taktisch“ (Zeitlimit, nur über Hotkey erreichbar), Datenfeld (keine Tasten-Eingabe, 32 KB) |
| E9 | Schrift | Garmins Systemschriften, Bildschirme dafür vereinfacht (Ergebnis nur Höhe/Seite groß, Menü mit 4 Einträgen) |
| E10 | Tasten | Garmins Standard: GPS = Start/Stopp, Hoch/Runter = Seiten, UP halten = Menü, BACK = Runde (vor dem Start: zurück). Verworfen: Hoch/Runter = Entfernung |
| E11 | Start der Aufzeichnung | Mit GPS wie bei jeder Garmin-Aktivität (folgt aus E10); vorher rechnen die Seiten schon |
| E12 | Sportart in Garmin Connect | „Schießen“ |
| E13 | Entfernung schneller ändern | Nur über das Menü (UP halten, Entfernung, Hoch/Runter, GPS) oder Menü › Tafel. Verworfen: BACK auf Seite 1 = Entfernung |
| P1 | Ort des Knopfs „Für Uhr kopieren“ | Einstellungen › Funktionen › Garmin › Ballistik (selten gebraucht, kopiert alle; zuerst unter Ballistik, verschoben am 2026-12-29). Verworfen: im Rechner; an beiden Stellen |
| P2 | Textformat | Eigenes Format „STB1“ (Abschnitt 5). Verworfen: JSON (etwa doppelt so lang) |
| P3 | Inhalt je Kombination | Alles für Rechnung und Anzeige, samt Drall und Fallpunkten |

**Bildschirme der Uhr-App:** Kombination wählen · Seite 1 Ergebnis · Seite 2 Zeit, Puls, Runde · Menü (Entfernung, Wind, Winkel, Temperatur,
Luftdruck, Ausgabe, bei SFP Vergrößerung, Tafel, Kombination) · Gestoppt (Weiter, Speichern, Verwerfen) · Ohne Daten.

## 3. Geprüft

**Rechenkern mit gröberen Zeitschritten** (`src/js/core/ballistics/trajectory.js`) gegen die heutigen 0,5 ms, bei 5 °C, 980 hPa und
4 m/s Wind von rechts. Gerechnet am Computer, nicht auf der Uhr:

| Schritt | .22 lr bis 200 m | .223 bis 500 m |
|---|---|---|
| 5 ms | 0,0010 mrad, 146 Schritte | 0,0003 mrad, 177 Schritte |
| 10 ms | 0,0028 mrad, 73 Schritte | 0,0007 mrad, 89 Schritte |
| 20 ms | 0,0063 mrad, 37 Schritte | 0,0015 mrad, 45 Schritte |

Größte Abweichung in Höhe oder Seite; Schritte je Flugbahn bis zur größten Entfernung. Ein Klick ist 0,1 mrad, 10 ms reichen also.

**In Garmins Entwicklerdoku gelesen (2026-12-29):**
- Instinct 2: 176 × 176 Punkte, 2 Farben, kein Touch, rundes Zusatzfenster oben rechts (`WatchUi.getSubscreen()`, ab API 3.2.7).
- Speicher: Uhr-App 96 KB, Widget 64 KB, Kurzansicht 32 KB, Datenfeld 32 KB.
- Schriften: kleinste Systemschrift 21 Punkte Zeilenhöhe (Roboto Condensed), große Zahlen in Bebas Neue (37–59 Punkte).
- Einstellungen: Textfeld möglich (`alphaNumeric`); eine Höchstlänge nennt Garmin nicht. Die Einstellungen einer Beta-App lassen sich in
  Garmin Connect ändern.
- Eine Uhr-App darf aufzeichnen (`ActivityRecording`), Sportart u. a. `SPORT_SHOOTING`; eigene Werte können in Garmin Connect erscheinen.
  Aus der Aktivitätsliste gestartet, schließt die Uhr sie nicht von selbst. Widgets dürfen nicht aufzeichnen und schließen nach einer Wartezeit.
- Der Bau für die Instinct 2 braucht Garmins Gerätedatei (nur mit Anmeldung), siehe [Garmin-Schusszaehler-Konzept.md](Garmin-Schusszaehler-Konzept.md),
  Abschnitte 3 und 4.

**Nur aus Berichten Dritter (Garmin-Forum):**
- Nur eine Aufzeichnung gleichzeitig.
- Mit Code-Sperre endet die Aufzeichnung einer Connect-IQ-App, wenn die Uhr abgenommen wird (Garmins eigene Aktivitäten nicht).
- Lange Rechnungen bricht die Uhr ab; sie müssen in Teile zerlegt werden. Die Grenze der Instinct 2 ist nicht bekannt.
- TruFlite Ballistics läuft auf der Instinct 2, die Gratisversion nur mit einem Profil; Kombinationen wären dort von Hand einzutippen.

**Auf der Uhr selbst ist nichts ausprobiert.**

## 4. Risiken

- Die erlaubte Länge des Textfelds in Garmin Connect ist ungeprüft; die App zeigt beim Kopieren die Größe an (eine Kombination etwa 0,2 KB).
- Eingabe über fünf Tasten dauert länger als am Handy: große Schritte und gemerkte Werte.
- Auf der echten Uhr kann nur der Nutzer testen.

## 5. Textformat „STB1“ (gebaut, `core/ballistics/watchExport.js`)

Eine Zeile ohne Zeilenumbruch. Datensätze durch `|`, Werte durch `;`, Listen in einem Wert durch `,`. Zahlen mit Punkt, leerer Wert = keine
Angabe. Namen ohne diese Zeichen, gekürzt. Erster Datensatz: `STB1;Datum (JJJJ-MM-TT);Anzahl`. Dann je Kombination 24 Werte:

| # | Wert | # | Wert |
|---|---|---|---|
| 0 | Name (eigener Name bzw. Waffe, höchstens 20 Zeichen) | 12 | Geschossgewicht in grain |
| 1 | Optik (höchstens 32 Zeichen) | 13 | Drall: Geschosslänge mm, Durchmesser mm, Drall Zoll, `r`/`l` (leer = ohne Drall-Abdrift) |
| 2 | Widerstandsmodell `g1`/`g7`/`kk` | 14 | Einheit der Optik `mrad`/`moa` |
| 3 | BC (mit Abgleich) | 15 | Klickwert (leer bei Absehen „nur halten“) |
| 4 | V0 in m/s (mit Abgleich) | 16 | Bildebene `ffp`/`sfp` |
| 5 | Bezugstemperatur der V0 in °C | 17 | Kalibrier-Vergrößerung (SFP) |
| 6 | Temperatur-Einfluss in m/s je °C | 18 | Vergrößerung von, bis |
| 7 | Visierhöhe in mm | 19 | Start-Ausgabe `t`/`r`/`c` (Turm, Absehen, kombiniert) |
| 8 | Fleck in m | 20 | mögliche Ausgaben, z. B. `trc` |
| 9 | Fleck-Temperatur in °C | 21 | Fallpunkte `Name:mrad`, z. B. `Querstrich:0.7,4:1.63` |
| 10 | Fleck-Luftdruck in hPa | 22 | Verstellweg über dem Fleck bei Zero-Stop |
| 11 | Fleck-Luftfeuchte in % | 23 | Entfernung auf der Uhr: Schritt, von, bis (aus dem Tafel-Raster) |

Die Werte 2–13 sind die Rechengrundlage von `buildSetup` (`core/ballistics/shots.js`) mit angewandtem Abgleich; ein Test liest den Text zurück
und rechnet damit wie die App (`tests/ballisticsWatch.test.js`). Start-Ausgabe und Tafel-Raster kommen aus den gemerkten Eingaben des Rechners
auf diesem Gerät. Ändert sich das Format, wird die Kennung erhöht (`STB2`) und die Uhr-App liest beide.

„Kombiniert“ rechnet seit 2026-12-29 neu (Höhe auf dem Strich darunter bis zur Grenze „Absehen bis“, Rest und Seite am Turm,
`docs/Entscheidungen.md`, Ballistik). Für die Uhr fehlen dazu im Text die Teilung des Absehens (VPA-2: 0,5; Fallpunkte stehen in Wert 21)
und die Grenze; beim Bau der Uhr-App mit `STB2` ergänzen, bis dahin bleibt `STB1`.

Erddrehung (Coriolis) und aerodynamischer Sprung (App seit 2026-12-29): `STB1` bleibt. Der Sprung braucht nur die Drall-Angaben (Wert 13) und den
Wind auf der Uhr; die Erddrehung bräuchte Breitengrad und Schussrichtung und ist auf der Uhr vorerst nicht vorgesehen (Uhr-Kompass möglich, offen).

## 6. Nicht verändert

Keine neue Datenstruktur: kein Feld, kein Meta-Schlüssel, nichts in Backup oder Cloud-Abgleich. Die Uhr schickt nichts zurück.

## 7. Nächste Schritte

1. Uhr-App „Ballistik“ (Monkey C, eigener Ordner im Repo): zuerst eine kleine Beta-App, die prüft, wie lang der Text im Feld „Daten“ sein darf.
   Bauweg und Regeln wie beim Schusszähler ([Garmin-Schusszaehler-Konzept.md](Garmin-Schusszaehler-Konzept.md), Abschnitte 4 und 7):
   gebaut wird am PC des Nutzers, SDK und Gerätedateien nie ins Repo.
2. Danach Rechenkern mit 10-ms-Schritten nachbauen und gegen die Werte der App testen; dann Bildschirme und Aufzeichnung wie im Entwurf.

## 8. Quellen

- Garmin: [Instinct 2](https://developer.garmin.com/connect-iq/device-reference/instinct2/) ·
  [Einstellungen](https://developer.garmin.com/connect-iq/core-topics/properties-and-app-settings/) ·
  [Beta-Apps](https://developer.garmin.com/connect-iq/core-topics/beta-apps/) ·
  [Aufzeichnung](https://developer.garmin.com/connect-iq/core-topics/activity-recording/) ·
  [Sportarten](https://developer.garmin.com/connect-iq/api-docs/Toybox/Activity.html) ·
  [App-Arten](https://developer.garmin.com/connect-iq/connect-iq-basics/app-types/) ·
  [Zeitlimit beim Start](https://developer.garmin.com/connect-iq/core-topics/application-and-system-modules/)
- Code-Sperre: [Garmin-Forum](https://forums.garmin.com/developer/connect-iq/i/bug-reports/device-passcode-lock-terminates-watch-apps-with-an-active-activityrecording-session-native-activities-are-exempt)
- Lange Rechnungen: [Garmin-Forum](https://forums.garmin.com/developer/connect-iq/f/discussion/415036/handling-watchdog-limits-in-long-running-computations)
- TruFlite: [Garmin-Forum](https://forums.garmin.com/developer/connect-iq/f/showcase/6765/watch-app-truflite-ballistics/1932026)

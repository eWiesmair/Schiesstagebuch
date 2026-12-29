# Ballistik-Rechner auf der Garmin-Uhr (Konzept)

**Stand:** 2026-12-29 · **Status:** Zusammenspiel und Art der App entschieden, nichts gebaut.

**Wunsch des Nutzers:** Das Ergebnis des Ballistik-Rechners auf der Garmin Instinct 2 Solar sehen und die Daten dort auswählen, damit das
Handy am Stand weggesteckt bleibt.

**Ergebnis bisher:** Müsste gehen. Die Uhr rechnet selbst, das Handy überträgt nur vorher die Kombinationen. Auf der Uhr ist noch nichts ausprobiert.

## 1. Vorgeschlagener Ablauf

1. **Zu Hause:** Die App gibt die Kombinationen (Waffe, Optik, Munition) als kleines Datenpaket an die Uhr, samt Fleck, V0 und Abgleich mit
   den eigenen Treffern.
2. **Am Stand:** Kombination auf der Uhr wählen; Entfernung, Wind und bei Bedarf Winkel und Temperatur einstellen. Den Luftdruck könnte die Uhr messen.
3. **Ergebnis:** Höhe und Seite in Klicks und mrad/MOA. Die Absehen-Grafik bleibt am Handy, dafür ist das Display zu klein.

## 2. Entscheidungen

| # | Frage | Stand |
|---|---|---|
| 1 | Zusammenspiel von Uhr und Handy | **entschieden** (Nutzer 2026-12-29): A, siehe unten |
| 2 | Reihenfolge | **entschieden** (Nutzer 2026-12-28): Ballistik vor dem Schusszähler; Tausch vorgeschlagen, siehe [Garmin-Schusszaehler-Konzept.md](Garmin-Schusszaehler-Konzept.md), Abschnitt 6 |
| 3 | Art der App | **entschieden** (Nutzer 2026-12-29): Widget mit Kurzansicht in der Widget-Liste |

Zu Frage 1 standen im Raum:
- **A (gewählt):** In der App „Für Uhr kopieren“ tippen und den Text in Garmin Connect bei den Einstellungen der Uhr-App einfügen. Nur bei
  Änderungen nötig, ohne Schlüssel. Ob das auf der Instinct 2 so geht, ist vor dem Bauen zu prüfen.
- **B:** Die Uhr holt die Daten über das Handy aus der [GitHub-Ablage](GitHub-Ablage.md). Bequemer, aber der GitHub-Schlüssel läge auf der Uhr.
- **Idee des Nutzers:** Die Uhr schickt nur die Anfrage (Kombination, Entfernung, Wind), die App am Handy rechnet und antwortet. Machbarkeit nicht geklärt.

## 3. Geprüft

Der vorhandene Rechenkern (`src/js/core/ballistics/trajectory.js`) mit gröberen Zeitschritten gegen die heutigen 0,5 ms, bei 5 °C, 980 hPa und
4 m/s Wind von rechts. Gerechnet am Computer, nicht auf der Uhr:

| Schritt | .22 lr bis 200 m | .223 bis 500 m |
|---|---|---|
| 5 ms | 0,0010 mrad, 146 Schritte | 0,0003 mrad, 177 Schritte |
| 10 ms | 0,0028 mrad, 73 Schritte | 0,0007 mrad, 89 Schritte |
| 20 ms | 0,0063 mrad, 37 Schritte | 0,0015 mrad, 45 Schritte |

Größte Abweichung in Höhe oder Seite; Schritte je Flugbahn bis zur größten Entfernung. Ein Klick ist 0,1 mrad, 10 ms reichen also.

## 4. Nur aus Berichten Dritter

Garmins Seiten waren gesperrt, vor dem Bauen an der Quelle nachlesen:
- **Speicher:** Eine App bekommt auf der Instinct-2-Reihe nur etwa 96 KB. Deshalb Ballistik und Schusszähler als zwei getrennte Apps planen.
- **Lange Rechnungen** bricht die Uhr ab; sie müssen in Teile zerlegt werden. Die Grenze der Instinct 2 ist nicht bekannt.
- **Datenpaket** klein halten (im Forum genannt: höchstens etwa 10 KB).
- **Fertige Apps:** TruFlite Ballistics läuft laut Entwickler auf der Instinct 2, die Gratisversion nur mit einem Profil. Die Kombinationen wären
  dort von Hand einzutippen.

## 5. Risiken

- Die Eingabe über fünf Tasten dauert länger als am Handy: große Schritte und gemerkte Werte vorsehen.
- Auf der echten Uhr kann nur der Nutzer testen.
- Garmins Entwicklerseite (developer.garmin.com) war in der Cloud-Umgebung gesperrt.

## 6. Nächste Schritte

1. Auf der Uhr testen, ob sich ein Connect-IQ-Widget während einer laufenden Aktivität öffnen lässt (für die Instinct 2 nicht belegt).
2. Freigabe für den Bau abwarten; der Entwurf der Uhr-Bildschirme liegt dem Nutzer vor (2026-12-29).

## 7. Quellen

- Speicher: [Garmin-Forum](https://forums.garmin.com/developer/connect-iq/i/bug-reports/put-more-app-memory-into-newer-model-watches)
- Lange Rechnungen: [Garmin-Forum](https://forums.garmin.com/developer/connect-iq/f/discussion/415036/handling-watchdog-limits-in-long-running-computations)
- Größe des Datenpakets: [Garmin-Forum](https://forums.garmin.com/developer/connect-iq/f/discussion/1675/makejsonrequest-response-size-limit)
- TruFlite: [Garmin-Forum](https://forums.garmin.com/developer/connect-iq/f/showcase/6765/watch-app-truflite-ballistics/1932026)

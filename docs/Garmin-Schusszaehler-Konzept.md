# Schusszähler auf der Garmin-Uhr (Konzept)

**Stand:** 2026-12-29 · **Status:** Übernahme per Link im Schießtagebuch gebaut, Uhr-App nicht. Offen sind die Fragen in Abschnitt 6.

**Wunsch des Nutzers:** Die Garmin Instinct 2 Solar zählt die Schüsse mit, das Ergebnis kommt ohne Abtippen ins Schießtagebuch. Nur für IPSC;
statisches Training läuft über die KI-Bilderkennung.

**Ergebnis bisher:** Müsste gehen. Ungeklärt ist, ob die Uhr jeden Schuss erkennt. Deshalb als Erstes eine kleine Mess-App (Empfehlung).

## 1. Ablauf

1. **Start:** Die Uhr-App statt der Aktivität „Taktisch“ starten. Sie zeichnet selbst als Aktivität auf, ohne GPS.
2. **Schießen:** Die Uhr zählt über den Rückstoß, falsche Zählungen lassen sich per Taste korrigieren. Je Stage bzw. Durchgang eine Serie.
3. **Ende:** Die Uhr schickt einen Link an das Handy. Er öffnet das Schießtagebuch, dort entscheidet der Nutzer: neuer Eintrag, Eintrag vom selben Tag oder verwerfen.

| Ziel | Was ankommt |
|---|---|
| Schießtagebuch (Link) | Datum, Dauer (`duration`), Schüsse je Stage (`stages[].shots`), daraus die Summe |
| Garmin Connect (Aktivität) | Dauer, Puls, Kalorien, Schüsse gesamt und je Stage (Stage = Runde) |

Die gewertete Zeit je Stage kommt weiter vom Shot-Timer, nicht von der Uhr. Stages gibt es im Schießtagebuch seit #283.

### Link-Format (gebaut, `src/js/core/watchLink.js`)

`https://ewiesmair.github.io/Schiesstagebuch/Schiesstagebuch.html#uhr?v=1&datum=2026-12-29&dauer=42&s=24,12,32,19`

| Teil | Bedeutung |
|---|---|
| `v` | Version des Formats, derzeit 1. Eine höhere Version lehnt das Schießtagebuch mit dem Hinweis „aktualisieren“ ab |
| `datum` | Tag des Trainings (JJJJ-MM-TT), optional; fehlt er oder liegt er in der Zukunft, gilt heute |
| `dauer` | Minuten, ganze Zahl von 1 bis 1440, optional |
| `s` | Schüsse je Stage in der Reihenfolge der Uhr, mit Komma getrennt; höchstens 30 Stages, 0 ist erlaubt |

- Alles nach dem `#` bleibt am Handy und geht nicht an den Server. Eine unlesbare Zahl in `s` verwirft den ganzen Link.
- Ausprobieren ohne Uhr: Einstellungen → Funktionen → Garmin → IPSC → Link einfügen; mit geladenen Demo-Daten auch „Beispiel ansehen“.

## 2. Entscheidungen des Nutzers

| # | Frage | Entscheid | Datum |
|---|---|---|---|
| E1 | Fertige App testen oder selbst bauen | eigene Uhr-App, kein Vortest mit einer fertigen App | 2026-12-28 |
| E2 | Zählweise | automatisch über den Rückstoß, Korrektur per Taste | 2026-12-28 |
| E3 | Übergabe | als Link über das Handy | 2026-12-28 |
| E4 | Umfang | Schusszahl, Serien und Zeiten; eine Serie = eine Stage | 2026-12-28 |
| E5 | Art der App | Uhr-App mit eigener Aufzeichnung | 2026-12-29 |
| E6 | GPS | aus | 2026-12-29 |
| E7, E8 | Dynamisch oder statisch auf der Uhr | entfallen: Die Uhr-App zählt nur IPSC | 2026-12-29 |
| E9 | Eintrag hat schon Schusszahlen | Die Uhr überschreibt sie, mit „Rückgängig“ | 2026-12-29 |

Verworfen bei E5: **Widget** (darf nicht aufzeichnen und schließt sich nach Inaktivität) und **Datenfeld** (stürzt beim Zugriff auf den Bewegungssensor ab).

## 3. Geprüft (2026-12-29)

**Selbst ausprobiert:**
- Das Connect-IQ-SDK 9.3.1 lässt sich ohne Anmeldung laden, der Compiler läuft auch in der Cloud-Umgebung.
- Der Bau für die Instinct 2 bricht dort ab („Invalid device id: instinct2“), weil die Gerätedatei fehlt. Garmin liefert sie nur nach Anmeldung (Antwort 401).

**In Garmins Unterlagen gelesen:**
- Instinct 2: 176 × 176 Punkte, 2 Farben, 5 Tasten, kein Touch; eine Uhr-App bekommt 96 KB Speicher.
- Für die Instinct 2 aufgeführt sind der Bewegungssensor mit hoher Abtastrate, `SensorLogging` (Rohdaten in der Aktivitätsdatei), Vibration und
  `openWebPage` (Mitteilung am Handy, die nach Bestätigung einen Link öffnet; nur mit Bluetooth-Verbindung).
- Zusätzliche Werte wie die Schusszahl können je Runde und gesamt in Garmin Connect erscheinen. Zum Testen dafür sieht Garmin eine Beta-App im Store vor.
- Test-Apps kommen als PRG-Datei per USB in den Ordner `GARMIN/APPS` der Uhr, ohne Store.
- Der Entwicklervertrag verbietet, das SDK oder Teile davon weiterzugeben oder auf Server hochzuladen.

**Auf der Uhr selbst ist nichts ausprobiert.**

## 4. Regeln für den Bau

- Dieses Repo ist öffentlich: Hinein darf nur eigener Quellcode. **Nie** SDK, Gerätedateien oder der persönliche Entwicklerschlüssel.
- Gebaut wird daher am besten am PC des Nutzers (Frage 1), nicht in der Cloud oder in GitHub Actions.
- Ballistik und Schusszähler sind zwei getrennte Uhr-Apps, siehe [Garmin-Ballistik-Konzept.md](Garmin-Ballistik-Konzept.md).

## 5. Risiken

- **Erkennung:** Garmins Beispiel-App misst 25-mal je Sekunde, also alle 40 ms. Bei schnellen Schussfolgen bleiben wenige Messwerte je Schuss. Die
  höchste Abtastrate der Instinct 2 ist nicht bekannt, die Mess-App soll sie auslesen.
- **Falsche Zählungen** durch Ziehen, Magazinwechsel, Repetieren oder Trockentraining.
- **Schwacher Rückstoß:** .22 lr ist vermutlich nicht sicher erkennbar (nicht gemessen).
- **Handgelenk:** An der Hand, die nicht schießt, kommt vermutlich weniger Rückstoß an.
- Auf der echten Uhr kann nur der Nutzer testen.

## 6. Offene Fragen

| # | Frage | Möglichkeiten |
|---|---|---|
| 1 | Wo wird gebaut? | **A (Empfehlung):** am PC des Nutzers, Claude arbeitet über Remote Control in einem freigegebenen Ordner mit · **B:** der Nutzer baut mit VS Code nach Anleitung |
| 2 | Womit anfangen? | **A (Empfehlung):** Mess-App, die nur aufzeichnet · **B:** gleich die Zähler-App, Erkennung durch Probieren einstellen |
| 3 | Reihenfolge | **A (Empfehlung):** Zähler vorziehen, weil die Messung am Stand Zeit braucht · **B:** Ballistik zuerst (bisheriger Entscheid vom 2026-12-28) |
| 4 | Handgelenk | An welchem trägt der Nutzer die Uhr, und ist es die Schusshand? |
| 5 | Waffen und Kaliber | Womit soll die Uhr zählen? |

## 7. Vorbereitung durch den Nutzer

1. Am PC Garmins kostenlosen [SDK-Manager](https://developer.garmin.com/connect-iq/sdk/) installieren und mit dem Garmin-Konto anmelden. Dort das
   aktuelle SDK und das Gerät „Instinct 2“ laden.
2. USB-Kabel der Uhr bereitlegen.
3. Mit der Mess-App am Stand Serien mit bekannter Schusszahl schießen, langsam und schnell. Dazu Ziehen, Magazinwechsel und Trockentraining aufzeichnen.

Ein Entwicklerkonto im Connect-IQ-Store ist erst nötig, wenn die Schüsse auch in Garmin Connect erscheinen sollen.

## 8. Nächste Schritte

1. Fragen aus Abschnitt 6 klären, Vorbereitung 1 und 2.
2. Entwurf der Uhr-Bildschirme zeigen, Freigabe abwarten.
3. Mess-App bauen, am Stand messen, Schusserkennung aus den Messdaten ableiten.
4. Zähler-App bauen; sie öffnet am Ende den Link aus Abschnitt 1. Danach am Handy prüfen, wo er aufgeht (iPhone: Safari statt der App am Startbildschirm).

## 9. Quellen

- Garmin: [Instinct 2](https://developer.garmin.com/connect-iq/articles/device-reference/instinct2.html) ·
  [Sensoren](https://developer.garmin.com/connect-iq/articles/core-topics/Sensors.html) ·
  [Aufzeichnung](https://developer.garmin.com/connect-iq/articles/core-topics/Activity_Recording.html) ·
  [Beta-Apps](https://developer.garmin.com/connect-iq/articles/core-topics/Beta_Apps.html) ·
  [`openWebPage`](https://developer.garmin.com/connect-iq/api-docs/Toybox/Communications.html) ·
  [Entwicklervertrag](https://developer.garmin.com/downloads/connect-iq/sdks/agreement.html)

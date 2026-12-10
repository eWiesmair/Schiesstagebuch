# Scheibenfoto mit Claude auswerten

Claude wertet das Foto einer Serie aus und antwortet mit einem Link. Ein Tipp darauf öffnet im Schießtagebuch das
**Trefferbild** mit den erkannten Treffern zum Prüfen. Die Auswertung läuft über die Claude-App (Abo, z. B. Pro). Es gibt
keinen API-Schlüssel, keinen Server und keine Zusatzkosten. In die App kommen nur die Trefferlagen, das Foto bleibt bei Claude.

Voraussetzung: Ringwertung 0–10 mit **Präzisions-** oder **Duellscheibe**, also der Wertungsmodus „Ringwertung“ mit
Zielscheibe „Präzision 26×26“ bzw. „Duell 26×26“. Am Android-Handy öffnet der Link die installierte App direkt.

## Einmalig einrichten

1. Schießtagebuch → **Einstellungen → Funktionen → „Auftrag für Claude kopieren“**.
2. In der Claude-App ein **Projekt** anlegen (z. B. „Scheibenauswertung“) und den Text als **Projekt-Anweisung** einfügen.

Der Auftrag enthält die Scheibenmaße und die Adresse der App. Er sagt Claude, nur offene Löcher zu werten und
abgeklebte Treffer zu ignorieren, und legt die Form der Antwort fest. „Anzeigen“ zeigt den Text zum Nachlesen.

## Ablauf am Stand

1. Serie schießen.
2. **Vor dem Abkleben** fotografieren: möglichst gerade, der ganze schwarze Spiegel im Bild.
3. Foto in das Claude-Projekt schicken, z. B. mit „Serie 2, 9 mm“. Schusszahl und Kaliber helfen bei der Prüfung.
4. Claude antwortet mit einer Zeile je Treffer (Grenzfälle mit ⚠) und dem Link **„Im Schießtagebuch übernehmen“**.
5. Link antippen. Der Editor öffnet sich mit dem Trefferbild:
   - Die Treffer stehen in der angegebenen Serie bzw. in der nächsten freien Runde.
   - **Gelbe** Treffer sind Grenzfälle (weniger als 2 mm an einer Ringlinie): antippen und den Wert wählen.
   - Falsch erkannte Treffer verschieben (ziehen), löschen oder fehlende antippen.
6. **Übernehmen**, und bei der nächsten Serie weiter ab Schritt 1. Am Ende wie gewohnt **Speichern**.

Welche Aktivität bekommt die Treffer? Eine Aktivität von **heute** im Editor (Ringwertung mit passender Scheibe) wird
fortgesetzt, auch eine schon gespeicherte. Sonst legt die App eine neue Aktivität mit den bisherigen Einstellungen an
(Waffe, Munition, Stand, Ablauf). Ist noch eine unpassende, ungespeicherte Aktivität offen, fragt die App vorher nach.

Fotos ohne Netz am Stand: später zu Hause an Claude schicken; die Links funktionieren jederzeit.

## So rechnet die App

- Lage je Treffer in mm ab Scheibenmitte, x nach rechts, y nach oben.
- Maße der ISSF-Scheiben (Radius): Präzision Innenzehn 12,5 mm, 10 = 25 mm, jeder weitere Ring +25 mm, Spiegel bis
  Ring 7 (100 mm). Duell Innenzehn 25 mm, 10 = 50 mm, jeder weitere Ring +40 mm, Spiegel bis Ring 5 (250 mm). Die
  26×26-Scheiben sind der Mittelteil dieser Scheiben in Originalgröße.
- **Linienberührung zählt:** wirksamer Abstand = Abstand der Lochmitte − halber Geschossdurchmesser. Der Ring ist
  der kleinste, dessen Radius ≥ wirksamer Abstand ist.
- Das Kaliber kommt aus dem Link (`kal`), sonst aus Waffe bzw. Munition (z. B. „9 mm Luger“ → 9, „.22 lr“ → 5,6,
  „.45 ACP“ → 11,5), sonst 9 mm. Es lässt sich im Trefferbild ändern.
- Ein von Hand gewählter Wert (Grenzfall oder Tastenfeld) bleibt bestehen; die Lage bleibt erhalten. Wird ein Feld im
  Raster geleert, verschwindet auch seine Lage.

## Trefferbild von Hand

Auch ohne Foto: Im Treffer-Tab **„Trefferbild“** öffnen und die Treffer auf der Scheibe antippen. Der Ausschnitt zeigt
den Spiegel und alle Treffer, „Ganze Scheibe“ zeigt bis Ring 1.

## Link-Format (Version 1)

```
…/Schiesstagebuch.html#treffer?v=1&scheibe=praezision&kal=9&serie=2&t=-12.5,30;40,-5;3,-8
```

| Teil | Bedeutung |
|---|---|
| `v` | Format-Version (1). Höhere Versionen weist die App mit dem Hinweis „App aktualisieren“ ab |
| `scheibe` | `praezision` oder `duell` (optional) |
| `kal` | Geschossdurchmesser in mm (optional, 4–13) |
| `serie` | Runde 1–20 (optional; ohne: nächste freie Runde) |
| `t` | Treffer `x,y` in mm, mit `;` getrennt, höchstens 20, Werte über ±400 mm werden übersprungen |

Die Daten stehen nach dem `#` und werden deshalb nicht an GitHub übertragen. Die App entfernt den Link nach dem
Übernehmen aus der Adresse, damit er beim Neuladen nicht erneut greift.

## Grenzen

- Die Genauigkeit hängt vom Foto ab: Schräge, Licht und überlappende Pflaster. Linienentscheidungen brauchen ~1 mm,
  deshalb immer im Trefferbild prüfen.
- Ein neues Loch in einem alten Pflaster erkennt Claude nicht immer.
- Am iPhone öffnet ein Link Safari statt der App vom Home-Bildschirm (eigene Datenbank). Dort ist der Weg derzeit
  nicht sinnvoll.
- Andere Scheiben (Luftpistole, IPSC, Fallscheiben) haben kein Trefferbild.

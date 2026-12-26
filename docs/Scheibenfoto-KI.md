# Scheibenfoto mit KI auswerten (Claude oder Gemini)

Die KI wertet das Foto einer Serie aus und antwortet mit einem Link. Ein Tipp darauf öffnet im Schießtagebuch das
**Trefferbild** mit den erkannten Treffern zum Prüfen. Die Auswertung läuft in der **Claude-App** (Projekt) oder der
**Gemini-App** (Skill) mit dem vorhandenen Abo. Es gibt keinen API-Schlüssel, keinen Server und keine Zusatzkosten. In die
App kommen nur die Trefferlagen, das Foto bleibt bei Claude bzw. Gemini.

Voraussetzung: Training oder Bewerb mit Ablauf und ein Wertungsmodus mit Ringwertung und **Scheibe**
(Stammdaten → Scheiben, im Wertungsmodus gewählt). Gleiche Kreise können verschieden gewertet werden – dafür gibt es je
Wertung einen eigenen Wertungsmodus, die Scheibe bleibt dieselbe. Vorlagen:

| Scheibe (Kennung) | Punkte im Wertungsmodus (Höchstwert) | Maße |
|---|---|---|
| Präzision (`praezision`) | 1–10 + X (10) oder 1–11 (11) | ISSF 25-m-Präzision, Ringabstand 25 mm |
| Schnellfeuer/Duell (`duell`) | 1–10 + X (10) oder 1–11 (11) | ISSF Duell, Ringabstand 40 mm |
| Luftpistole 12-kreisig (`lp`) | 1–11 + X (11) oder 1–12 (12) | alle Ringe 5 mm breit, Mitte Ø 10 mm, 1er Ø 120 mm (Scheibendruck Schmid 1020 SN) |
| Luftpistole 10 m ISSF (`lp10`) | 1–10 + X (10) oder 1–11 (11) | 10er Ø 11,5 mm, Ringabstand 8 mm |

Eigene Scheiben (Maße, Kennung) lassen sich unter Stammdaten → Scheiben anlegen; gepflegte Scheiben bringt **Einstellungen → Daten & Sicherung → Weitergeben und laden → „Vorlage laden“** mit (nur online); ein Wertungsmodus ohne Scheibe
(z. B. 0–5) hat nur einen Höchstwert und kein Trefferbild. Bei „+ X“ trägt die App den
Innenzehner bzw. die Mitte als „X“ ein (zählt wie der höchste Ring), bei „1–11“ bzw. „1–12“ als Zahl 11 bzw. 12. Die KI
erkennt die Scheibe am Foto (`scheibe=` = Kennung); die Wertung kommt aus dem Eintrag oder aus der Nachricht („bis 11“,
„Mitte 12“ → Link mit `max=`, wählt die Punkte mit diesem Höchstwert). Die Luftpistolen-Maße sind aus einem Foto
abgeleitet (5-mm-Raster) – mit Lineal prüfen. Am Android-Handy öffnet der Link die installierte App direkt.

## Einmalig einrichten

1. Schießtagebuch → **Einstellungen → Funktionen → „KI-Scheibenfoto“ (aufklappen) → „Auftrag kopieren“**.
2. Den Text als feste Anweisung hinterlegen – derselbe Auftrag für beide:
   - **Claude:** in der Claude-App ein **Projekt** anlegen (z. B. „Scheibenauswertung“), Text als **Projekt-Anweisung**.
   - **Gemini:** einen **Skill** anlegen (z. B. „Scheibenauswertung“; am einfachsten im Browser unter gemini.google.com),
     Text als **Anweisungen** des Skills hinterlegen, speichern. Die genaue Menüführung ändert sich bei Gemini gelegentlich; der Skill steht danach auch in der Gemini-App bereit.

Der Auftrag enthält Kürzel, Maße und Wertungen aller Scheiben mit Maßen aus den Stammdaten und die Adresse der App –
nach dem Anlegen oder Ändern einer Scheibe neu kopieren. Er sagt der KI, nur offene Löcher zu werten und
abgeklebte Treffer zu ignorieren, und legt die Form der Antwort fest: Treffer-Liste, Link und die Adresse zusätzlich als
Text in einem Codeblock. „Anzeigen“ zeigt den Text zum Nachlesen.

## Ablauf am Stand

1. Serie schießen.
2. **Vor dem Abkleben** fotografieren: möglichst gerade, der ganze schwarze Spiegel im Bild.
3. Foto in das Claude-Projekt bzw. den Gemini-Skill schicken, z. B. mit „Serie 2, 9 mm“. Schusszahl und Kaliber helfen
   bei der Prüfung.
4. Die Antwort enthält eine Zeile je Treffer (Grenzfälle mit ⚠) und den Link **„Im Schießtagebuch übernehmen“**.
5. Link antippen. Lässt er sich nicht antippen oder öffnet er nicht die App (Weiterleitung, Browser), die Adresse aus dem
   Codeblock – oder die ganze Antwort – kopieren und unter **Einstellungen → Funktionen → „KI-Scheibenfoto“ → „Antwort oder Link hier
   einfügen“** einfügen, dann **Übernehmen**. Der Editor öffnet sich mit dem Trefferbild:
   - Die Treffer stehen in der angegebenen Serie bzw. in der nächsten freien Runde.
   - **Gelbe** Treffer sind Grenzfälle (näher als ein Zehntel der Ringbreite, höchstens 2 mm, an einer Ringlinie):
     antippen und den Wert wählen.
   - Falsch erkannte Treffer verschieben (ziehen), löschen oder fehlende antippen.
6. **Übernehmen**, und bei der nächsten Serie weiter ab Schritt 1. Am Ende wie gewohnt **Speichern**.

Welcher Eintrag bekommt die Treffer? Ein Eintrag von **heute** im Editor (Ringwertung mit Scheibe) wird
fortgesetzt, auch ein schon gespeicherter. Sonst legt die App einen neuen Eintrag mit den bisherigen Einstellungen an
(Waffe, Munition, Stand, Ablauf). Ist noch ein unpassender, ungespeicherter Eintrag offen, fragt die App vorher nach.
Passt die Scheibe aus dem Link (Kennung, `max`) nicht und hat der Eintrag noch keine Treffer, wechselt die App auf die
passende Scheibe – über einen Wertungsmodus mit dieser Scheibe, sonst direkt. Mit Treffern bleibt die Scheibe (Hinweis).

Fotos ohne Netz am Stand: später zu Hause an Claude bzw. Gemini schicken; die Links funktionieren jederzeit.

## Scheibenkarten: der richtige Eintrag von selbst

Eine **Scheibenkarte** steht für eine fertige Kombination aus Waffe, Kaliber, Schießstand, Distanz und Wertungsmodus (optional
Munition). Sie liegt ausgedruckt neben den Ringen im Bild; die KI liest das große **Kürzel** (z. B. „CS2-K-FSV-25-P10“) und
gibt es im Link als `karte` weiter.

Das Kürzel setzt die App zusammen: **Waffe-Kaliber-Stand-Distanz-Wertungsmodus**, fünf Teile, Distanz bis 9999 m; bei IPSC vier, ohne Distanz. Die Teile stehen
unter **Stammdaten → Kürzel** (je bis zu 6 Buchstaben und Ziffern; graue sind Vorschläge). Ändert sich eines, heißen die
Karten damit sofort um und die App sagt, wie viele neu zu drucken sind. Soll niemand die Waffe erkennen, dort ein neutrales
Kürzel vergeben. Der Schlüssel gilt auch ohne angelegte Karte (Link, QR-Code), sofern alle Teile vergeben sind.

1. **Stammdaten → Scheibenkarten → „+ Neue Karte“**: Stand, Waffe, Kaliber, Distanz und Wertungsmodus wählen. Das Kürzel
   steht darunter; noch nicht vergebene Teile legt die App beim Speichern an.
2. **„Druckbogen speichern“**: A4-Bild mit bis zu 10 Karten (85 × 55 mm) und Schnittlinien. In Originalgröße drucken.
3. **Auftrag neu kopieren** (Einstellungen → Funktionen → KI-Scheibenfoto) und im Claude-Projekt bzw. Gemini-Skill ersetzen – nach
   jeder neuen oder geänderten Karte. Der Auftrag enthält nur Kürzel und Scheibe der Karten, nicht Waffe oder Stand.
4. Am Stand die Karte so hinlegen, dass sie keinen Ring und keinen Treffer verdeckt, und mitfotografieren.

**Welcher Eintrag bekommt die Treffer?** Der vom selben Tag mit gleichem Stand, gleicher Waffe, gleichem Kaliber, gleicher Distanz,
Scheibe und Wertung – zuerst der offene, sonst der zuletzt angelegte im Tagebuch. Andere **Munition** ergibt keinen eigenen
Eintrag, ein anderes **Kaliber** derselben Waffe schon. Passt keiner, legt die App einen neuen Eintrag (Training) mit den
Angaben der Karte an; Runden und Schüsse kommen vom letzten Eintrag mit derselben Karte. Ein anderer offener,
ungespeicherter Eintrag wird vorher gespeichert.

- Sind alle Runden belegt, kommt eine neue dazu (höchstens 20) – erst mit „Übernehmen“.
- Hat der gefundene Eintrag schon Treffer, legt **„Stattdessen neuer Eintrag“** im Trefferbild einen eigenen an (zweites
  Training am selben Tag).
- Foto erst später geschickt: „von gestern“ oder das Datum dazuschreiben – die KI gibt es als `datum` weiter.
- Kürzel unbekannt (falsch gelesen): Die App fragt, welche Karte es ist; „Ohne Karte weiter“ geht wie bisher. O/0 und I/1
  sowie fehlende Bindestriche erkennt sie von selbst.
- Es gilt immer die Scheibe der Karte; hat die KI eine andere erkannt, steht das im Hinweis. Das Kaliber der Karte gilt vor dem
  aus dem Link.

**Ohne Foto:** Den QR-Code der Karte mit der Handy-Kamera scannen – die App öffnet den passenden Eintrag von heute oder
bereitet einen neuen vor.

**IPSC und Fallscheiben:** Karten gibt es auch dafür (z. B. „CS2-K-FSV-IPMI“, „CS2-K-FSV-10-FS“). QR-Code und Termin-Notiz gehen wie bei
Ringscheiben, der passende Eintrag hat die gleiche Wertung (Minor/Major bzw. Fallscheiben). Treffer aus dem Foto gibt es dort nicht: Der
KI-Auftrag nennt diese Karten nicht, und ein Treffer-Link mit so einer Karte öffnet nur den Eintrag. Wertungsmodi mit Ringen, aber ohne
Scheibe gehen nicht auf eine Karte.

## So rechnet die App

- Lage je Treffer in mm ab Scheibenmitte, x nach rechts, y nach oben.
- Maße aus der Scheibe des Eintrags (Radius = halber Durchmesser): höchster Ring, jeder weitere Ring + Ringbreite,
  Innenzone. Beispiel Präzision: Innenzehn 12,5 mm, 10 = 25 mm, jeder weitere Ring +25 mm, Spiegel bis Ring 7 (100 mm);
  Duell: Innenzehn 25 mm, 10 = 50 mm, +40 mm, Spiegel bis Ring 5 (250 mm). Die 26×26-Scheiben sind der Mittelteil
  dieser Scheiben in Originalgröße.
- Der Eintrag speichert eine Kopie seiner Scheibe und seine Punkte: spätere Änderungen in den Stammdaten ändern gespeicherte Einträge nicht.
- **Linienberührung zählt:** wirksamer Abstand = Abstand der Lochmitte − halber Geschossdurchmesser. Der Ring ist
  der kleinste, dessen Radius ≥ wirksamer Abstand ist.
- Das Kaliber kommt aus dem Link (`kal`), sonst aus Waffe bzw. Munition (z. B. „9 mm Luger“ → 9, „.22 lr“ → 5,6,
  „.45 ACP“ → 11,5), sonst 9 mm. Es lässt sich im Trefferbild ändern.
- Ein von Hand gewählter Wert (Grenzfall oder Tastenfeld) bleibt bestehen; die Lage bleibt erhalten. Wird ein Feld im
  Raster geleert, verschwindet auch seine Lage.

## Trefferbild als PNG

Sind Treffer mit Lage gespeichert, gibt es das Trefferbild auch als Bild (1920 × 1320 px, gleiche Optik wie die
Ergebnisgrafik): **PNG erstellen → Trefferbild → Speichern/Ansehen** oder in der Eintrag-Ansicht in der Karte
„Trefferbild“ **Als PNG**. Es zeigt Kopf und Kennzahlen, die Scheibe mit allen Treffern (eine Farbe je Runde), den
mittleren Treffpunkt (✚), Treffpunkt-Lage, Streuung, Ø Abstand und eine Legende mit den Ringsummen je Runde.
Dateiname: `JJJJ-MM-TT_Trefferbild_<Waffe>.png`.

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
| `scheibe` | „Kennung im Foto-Link“ der Scheibe aus den Stammdaten (nicht das Karten-Kürzel), z. B. `praezision`, `duell`, `lp` (optional; auch `luftpistole`, `precision`) |
| `max` | Höchstwert der Wertung (optional), wählt die Punkte zur Scheibe, z. B. `11` = Präzision 1–11 |
| `kal` | Geschossdurchmesser in mm (optional, 4–13) |
| `serie` | Runde 1–20 (optional; ohne: nächste freie Runde) |
| `karte` | Kürzel der Scheibenkarte (optional), z. B. `CS2-K-FSV-25-P10`; bestimmt den Eintrag |
| `datum` | Tag des Fotos `JJJJ-MM-TT` (optional, sonst heute); ungültig oder in der Zukunft → heute, mit Hinweis |
| `t` | Treffer `x,y` in mm, mit `;` getrennt, höchstens 30, Werte über ±400 mm werden übersprungen |

Im QR-Code einer Scheibenkarte steht `…/Schiesstagebuch.html#start?karte=CS2-K-FSV-25-P10`.

Die Daten stehen nach dem `#` und werden deshalb nicht an GitHub übertragen. Die App entfernt den Link nach dem
Übernehmen aus der Adresse, damit er beim Neuladen nicht erneut greift. Das Einfügefeld findet `#treffer?…` bzw.
`treffer?…` auch mitten in einer Antwort, mit `&amp;` und URL-kodiert in einer Weiterleitungsadresse.

## Grenzen

- Die Genauigkeit hängt vom Foto ab: Schräge, Licht und überlappende Pflaster. Linienentscheidungen brauchen ~1 mm,
  deshalb immer im Trefferbild prüfen.
- Ein neues Loch in einem alten Pflaster erkennt die KI nicht immer. Claude und Gemini können unterschiedlich genau
  sein – bei Abweichungen beide mit demselben Foto vergleichen.
- Am iPhone öffnet ein Link Safari statt der App vom Home-Bildschirm (eigene Datenbank). Dort ist der Weg derzeit
  nicht sinnvoll.
- Scheiben ohne Maße, IPSC und Fallscheiben haben kein Trefferbild.

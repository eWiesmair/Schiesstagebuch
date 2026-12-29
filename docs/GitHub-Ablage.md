# GitHub-Ablage einrichten

Die Ablage ist ein eigenes, **privates** Repo in deinem GitHub-Konto. Die App sichert dorthin von selbst ein verschlüsseltes
Backup. Außerdem holt GitHub dort einmal am Tag deinen veröffentlichten Kalender ab, und die App zeigt die Termine von
selbst. Direkt bei Outlook kann die App nicht laden, das sperrt Microsoft im Browser.

Alles läuft über dein eigenes Konto, niemand sonst sieht deine Daten. Du brauchst ein kostenloses GitHub-Konto und den
ICS-Link deines Kalenders (Outlook im Browser → Einstellungen → Kalender → Freigegebene Kalender → Kalender veröffentlichen).

## Einrichten (einmal, etwa 15 Minuten)

In der App: **Einstellungen → Verbindungen → GitHub**. Die Knöpfe dort öffnen GitHub mit ausgefüllten Feldern.

1. **Repo anlegen:** „Private“ muss gewählt sein, dann „Create repository“. Der Name ist egal.
2. **Schlüssel erstellen** (fine-grained personal access token):
   - *Repository access* → **Only select repositories** → nur dieses Repo wählen
   - *Permissions* → **Contents: Read and write** (ausgefüllt), sonst nichts
   - *Expiration*: höchstens ein Jahr ist ausgefüllt
   - „Generate token“, den Schlüssel (`github_pat_…`) kopieren. GitHub zeigt ihn nur einmal.
3. **Verbinden:** Repository und Schlüssel in der App eintragen, „Verbinden“ tippen.
4. **Termine:** Einstellungen → Funktionen → Termine einschalten und den ICS-Link eintragen.
5. **Zeitplan anlegen:** Auf der Seite Termine unter „Automatische Aktualisierung“ den Knopf „Zeitplan anlegen“ tippen, bei GitHub „Commit changes“, zurück in der App
   „Erledigt“. Ist das Textfeld bei GitHub leer: „Text kopieren“ und dort einfügen, Dateiname `.github/workflows/termine.yml`.

Nach ein paar Minuten liegt der Kalender in der Ablage. Danach holt die App ihn beim Öffnen, wenn ihr Stand älter als 6 Stunden ist.
Der Zeitplan läuft täglich am frühen Morgen, bei GitHub manchmal verspätet, dazu gleich nach einem neuen Kalender-Link.

**Änderung sofort holen:** In der App bei den Terminen „Aktualisieren“ tippen (oder „Termine aktualisieren“ in den Einstellungen). Die App stößt den Zeitplan an, indem sie
einen Zeitstempel in `kalender.json` schreibt, und zeigt Neues von selbst. Schlüssel und Zeitplan musst du dafür nicht ändern. Kommt 2 Minuten lang nichts Neues,
steht dort „Keine Änderung gefunden“: Dann hat sich im Kalender nichts geändert, oder der Lauf ist fehlgeschlagen (im Repo unter *Actions* zu sehen).

## Weiteres oder neues Gerät

1. Dort unter **Einstellungen → Verbindungen → GitHub** dasselbe Repo und einen Schlüssel eintragen (am besten einen eigenen für jedes Gerät).
2. **Mit Cloud-Abgleich:** Die App findet dein Firebase-Projekt im Repo. E-Mail, Anmelde-Passwort und Sync-Passwort eingeben, „Einrichten“.
   Danach sind Daten, Termine und Backup da. Das geht nur auf der Webseite oder in der installierten App, nicht in der lokalen HTML-Datei.
3. **Ohne Cloud-Abgleich** (oder „Ohne Cloud fortfahren“): das Passwort des Backups eingeben; danach zeigt „Wiederherstellen“ die Stände, den neuesten öffnen.

Das bisherige Gerät legt das Firebase-Projekt beim Verbinden oder beim nächsten Backup von selbst ab.

## Andere Kalender

- **Mit ICS-Link** (z. B. Google, Apple, Vereinskalender): den Link in der App eintragen, der Zeitplan holt ihn genauso.
- **Ohne Link:** Leg die Kalenderdatei selbst als `termine.ics` ins Repo (von Hand, mit einem Skript oder einem anderen Gerät) und lass den
  Kalender-Link in der App leer. Die App zeigt, was dort liegt. Trägst du später einen Link ein, ersetzt der Zeitplan diese Datei.
- Der Titel heißt immer `Typ - Schießstand - Name`; bei Weiterbildung, DryFire und Siegerehrung darf der Schießstand fehlen.

## Backup

- **Von selbst:** nach Änderungen, höchstens einmal am Tag, solange die App offen ist. „Jetzt sichern“ (Seite „Daten & Sicherung“) geht jederzeit. Aus einer leeren App sichert
  sie nicht von selbst, damit ein neues Gerät nichts überdeckt.
- **Passwort:** mit Cloud-Abgleich dein Sync-Passwort, du musst nichts eingeben. Ohne Cloud legst du unter Daten & Sicherung → GitHub-Backup eines fest (mindestens 10 Zeichen).
  Ohne das Passwort ist das Backup nicht lesbar, und es lässt sich nicht zurücksetzen.
- **Früheren Stand zurückholen:** Daten & Sicherung → „Wiederherstellen“ zeigt die letzten 30 Backups. „Öffnen“ zeigt zuerst, was sich ändert;
  nichts muss heruntergeladen werden. „Fehlendes ergänzen“ lässt, was du seither geändert hast; „Vollständig zurücksetzen“ setzt auch das zurück.
- **Mehrere Geräte ohne Cloud:** Jedes sichert seinen eigenen Stand in dieselbe Datei. Alle Stände bleiben in der Liste.
- **Passwort geändert:** Frühere Backups öffnet weiterhin das alte Passwort. Geräte, die schon entsperrt sind, brauchen keines.
- **Passwort vergessen (ohne Cloud):** `backup.json` im Repo löschen, in der App unter Verbindungen → GitHub „Trennen“ und neu verbinden, dann ein neues festlegen.

## Was im Repo liegt

| Datei | Inhalt | schreibt |
|---|---|---|
| `kalender.json` | dein ICS-Link, nach „Aktualisieren“ auch der Zeitpunkt | App |
| `backup.json` | Backup, verschlüsselt; lesbar sind nur Zeitpunkt und Zahl der Einträge | App |
| `cloud.json` | dein Firebase-Projekt (nicht geheim), keine E-Mail und keine Passwörter | App |
| `termine.ics` | Kopie des Kalenders, unverschlüsselt | Zeitplan, nur bei Änderungen, oder du selbst |
| `.github/workflows/termine.yml` | Zeitplan | du (Schritt 5) |
| `LIESMICH.md` | kurze Beschreibung | App |

GitHub behält ältere Stände dieser Dateien im Verlauf. Ganz weg sind sie erst, wenn du das Repo löschst.

## Sicherheit

- Der Schlüssel bleibt auf dem Gerät (Meta `githubStore`), kommt weder ins Backup noch in den Cloud-Abgleich.
- Er gilt nur für dieses eine Repo und darf keine Zeitpläne ändern. Deshalb legst du den Zeitplan selbst an.
- Ein öffentliches Repo lehnt die App ab. Stell es auch später nicht auf öffentlich.
- Gerät verloren: Schlüssel bei GitHub löschen (Settings → Developer settings → Personal access tokens).

## Wenn etwas nicht geht

| Anzeige | Lösung |
|---|---|
| Schlüssel-Symbol oben rechts, „ungültig oder abgelaufen“ | neuen Schlüssel erstellen und unter Verbindungen → GitHub einfügen |
| „darf hier nicht schreiben“ | dem Schlüssel *Contents: Read and write* geben |
| „Repo nicht gefunden“ | Name prüfen; der Schlüssel muss für dieses Repo gelten |
| „Keine Änderung gefunden“ oder „Noch kein Kalender vorhanden“, obwohl etwas da sein müsste | im Repo unter *Actions* nachsehen, ob „Termine holen“ rot ist; meist stimmt der ICS-Link nicht mehr |
| „Backup fällig“ trotz Ablage | Das Backup schlägt seit mindestens 3 Tagen fehl; „Jetzt sichern“ nennt den Grund |
| Termine veraltet | wie oben; GitHub schickt bei einem fehlgeschlagenen Lauf in der Regel eine E-Mail |

Kostenlos sind bei privaten Repos 2.000 Minuten im Monat, der Zeitplan braucht rund 30, jedes „Aktualisieren“ etwa eine.
Kalenderdatei von Hand wählen geht weiterhin (Einstellungen → Funktionen → Termine).

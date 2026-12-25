# GitHub-Ablage einrichten

Die Ablage ist ein eigenes, **privates** Repo in deinem GitHub-Konto. Die App sichert dorthin von selbst ein verschlüsseltes Backup. Außerdem holt GitHub holt darin einmal am Tag deinen veröffentlichten
Outlook-Kalender ab, die App liest ihn dort und zeigt die Termine von selbst. Direkt bei Outlook kann die App nicht laden, das
sperrt Microsoft im Browser.

Alles läuft über dein eigenes Konto, niemand sonst sieht deine Termine. Du brauchst ein kostenloses GitHub-Konto und den
ICS-Link deines Kalenders (Outlook im Browser → Einstellungen → Kalender → Freigegebene Kalender → Kalender veröffentlichen).

## Einrichten (einmal, etwa 15 Minuten)

In der App: **Einstellungen → GitHub-Ablage**. Die Knöpfe dort öffnen GitHub mit ausgefüllten Feldern.

1. **Repo anlegen:** „Private“ muss gewählt sein, dann „Create repository“. Der Name ist egal.
2. **Schlüssel erstellen** (fine-grained personal access token):
   - *Repository access* → **Only select repositories** → nur dieses Repo wählen
   - *Permissions* → **Contents: Read and write** (ausgefüllt), sonst nichts
   - *Expiration*: höchstens ein Jahr ist ausgefüllt
   - „Generate token“, den Schlüssel (`github_pat_…`) kopieren. GitHub zeigt ihn nur einmal.
3. **Verbinden:** Repo und Schlüssel in der App eintragen, „Verbinden“ tippen.
4. **Termine:** Einstellungen → Funktionen → Termine einschalten und den ICS-Link eintragen.
5. **Zeitplan anlegen:** Auf der Seite GitHub-Ablage „Zeitplan anlegen“ tippen, bei GitHub „Commit changes“, zurück in der App
   „Erledigt“. Ist das Textfeld bei GitHub leer: „Text kopieren“ und dort einfügen, Dateiname `.github/workflows/termine.yml`.

Nach ein paar Minuten liegt der Kalender in der Ablage. Danach holt die App ihn beim Öffnen, wenn ihr Stand älter als 6 Stunden ist.
Der Zeitplan läuft täglich am frühen Morgen, bei GitHub manchmal verspätet, dazu gleich nach einem neuen Kalender-Link. Soll eine Änderung sofort
da sein: im Repo unter *Actions* → „Termine holen“ → „Run workflow“, danach in der App „Termine holen“.

**Weiteres Gerät:** dort dasselbe Repo und einen Schlüssel eintragen (am besten einen eigenen), die Schritte 1 und 5 entfallen.

## Backup

- **Von selbst:** nach Änderungen, höchstens einmal am Tag, solange die App offen ist. „Jetzt sichern“ geht jederzeit. Aus einer leeren App sichert
  sie nicht von selbst, damit ein neues Gerät nichts überdeckt.
- **Passwort:** mit Cloud-Abgleich dein Sync-Passwort, du musst nichts eingeben. Ohne Cloud legst du auf der Seite eines fest (mindestens 10 Zeichen).
  Ohne das Passwort ist das Backup nicht lesbar, und es lässt sich nicht zurücksetzen.
- **Ältere Stände:** zeigt die letzten 30 Backups. „Öffnen“ zeigt wie beim Import zuerst, was sich ändert.
- **Neues Gerät ohne Cloud:** Repo und Schlüssel eintragen, Passwort eingeben, neuesten Stand öffnen.
- **Mehrere Geräte ohne Cloud:** Jedes sichert seinen eigenen Stand in dieselbe Datei. Alle Stände bleiben in der Liste.
- **Passwort geändert:** Ältere Stände öffnet weiterhin das alte Passwort. Geräte, die schon entsperrt sind, brauchen keines.
- **Passwort vergessen (ohne Cloud):** `backup.json` im Repo löschen, in der App „Trennen“ und neu verbinden, dann ein neues festlegen.

## Was im Repo liegt

| Datei | Inhalt | schreibt |
|---|---|---|
| `kalender.json` | dein ICS-Link | App |
| `backup.json` | Backup, verschlüsselt; lesbar sind nur Zeitpunkt und Zahl der Einträge | App |
| `termine.ics` | Kopie des Kalenders, unverschlüsselt | Zeitplan, nur bei Änderungen |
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
| Schlüssel-Symbol oben rechts, „ungültig oder abgelaufen“ | neuen Schlüssel erstellen und auf der Seite GitHub-Ablage einfügen |
| „darf hier nicht schreiben“ | dem Schlüssel *Contents: Read and write* geben |
| „Repo nicht gefunden“ | Name prüfen; der Schlüssel muss für dieses Repo gelten |
| „GitHub holt den Kalender gerade“ über längere Zeit | im Repo unter *Actions* nachsehen, ob „Termine holen“ rot ist; meist stimmt der ICS-Link nicht mehr |
| „Backup fällig“ trotz Ablage | Das Backup klappt seit mindestens 3 Tagen nicht; „Jetzt sichern“ nennt den Grund |
| Termine veraltet | wie oben; GitHub schickt bei einem fehlgeschlagenen Lauf in der Regel eine E-Mail |

Kostenlos sind bei privaten Repos 2.000 Minuten im Monat, der Zeitplan braucht rund 30.
Kalenderdatei von Hand wählen geht weiterhin (Einstellungen → Funktionen → Termine).

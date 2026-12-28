# Garmin Connect anbinden (Konzept)

**Stand:** 2026-12-28 · **Status:** zurückgestellt, nichts gebaut, keine der Fragen in Abschnitt 7 ist entschieden.

**Wunsch des Nutzers:** Austausch in beide Richtungen, vor allem das Ergebnisbild zu Garmin hochladen. Es dürfen keine Kosten entstehen.
Trainings zeichnet die Uhr als Aktivität „Taktisch“ auf.

**Ergebnis:** Beides ist kostenlos möglich. Lesen geht über Garmins offiziellen Zugang, Schreiben nur über einen inoffiziellen. Die App kann
Garmin nicht direkt ansprechen, vermitteln könnte die [GitHub-Ablage](GitHub-Ablage.md).

## 1. Was möglich wäre

### App → Garmin (inoffiziell)

| Idee | Anmerkung |
|---|---|
| **Ergebnisbild** als Foto an die Aktivität hängen | Hauptwunsch; JPEG oder PNG, die App erzeugt das Bild schon |
| **Name** setzen, z. B. „Training – FSV – 9 mm – 25 m“ | |
| **Beschreibung** füllen: Ringe, Serien, Waffe, Munition | höchstens 2000 Zeichen (Bericht Dritter) |
| **Aktivität nachtragen**, wenn die Uhr vergessen wurde | nur Eckdaten, ohne Puls |
| **Termine** in den Garmin-Kalender | unsicher: Die Bibliothek plant nur Workouts ein, für „Taktisch“ ungeklärt |

### Garmin → App (offiziell)

| Idee | Anmerkung |
|---|---|
| **Eintrag vorschlagen**, wenn es zu einer Aktivität keinen gibt | Schießstand über GPS; Ablauf ähnlich dem MantisX-Import |
| **Beginn, Dauer, Puls** (Schnitt, höchster) im Eintrag | auch für den Trainingsnachweis; Einträge haben heute nur ein Datum |
| **Puls je Serie** | nur, wenn auf der Uhr je Serie die Rundentaste gedrückt wird |
| **Schlaf, Stress, Body Battery** neben Gefühl und Ergebnis | erst nach vielen Einträgen aussagekräftig |

Treffer, Ringe und Schusszahlen liefert Garmin nicht.

**Eigene Uhren-App** (Connect IQ, z. B. Schüsse zählen): möglich, aber ein eigenes großes Projekt. Hier nicht weiter verfolgt.

## 2. Zugänge

| Weg | Lesen | Schreiben | Kosten | Bewertung |
|---|---|---|---|---|
| **Personal API** (offiziell, seit Oktober 2026) | ja, samt FIT-Datei | nein | keine | für das Lesen |
| **`garminconnect`** (inoffizielle Python-Bibliothek) | ja | ja | keine | einziger gefundener Weg für das Bild |
| Partner-Zugang von Garmin (Starter, Enterprise) | ja | teilweise | Enterprise kostet | für Firmen gedacht, scheidet aus |
| FIT- oder CSV-Datei von Hand holen | ja | nein | keine | Rückfall für das Lesen |
| Bild und Text in Garmin Connect selbst einfügen | – | von Hand | keine | Rückfall für das Schreiben |

**Selbst geprüft (2026-12-28):**
- Die Personal API (`personal.connectapi.garmin.com`) lehnt die Vorabfrage des Browsers ab (CORS: 403, keine Freigabe), getestet mit drei
  Adressen und ohne Anmeldung. Eine Webseite kann sie deshalb nicht direkt lesen.
- `garminconnect` 0.3.23 enthält im Quelltext `upload_activity_image`, `delete_activity_image`, `set_activity_name`,
  `set_activity_description` und `create_manual_activity`. **Mit einem echten Konto nicht ausprobiert.**

**Nur aus Berichten Dritter** (Garmins Seiten waren gesperrt), vor dem Bauen an der Quelle nachlesen:
- Personal API: kostenlos, nur für die eigenen Daten, nur lesend. Schlüssel in den Einstellungen von Garmin Connect im Browser, daraus
  ein Token für 24 Stunden. Grenzwerte sind nicht veröffentlicht.
- **Der Schlüssel der Personal API läuft ab:** beim Erstellen wählbar 30, 90 oder 180 Tage oder ein Jahr. Garmin zeigt ihn nur einmal an
  und erinnert etwa eine Woche vorher per E-Mail. Ohne neuen Schlüssel endet das Lesen.
- Garmin blockierte 2026 zeitweise Anmeldungen inoffizieller Programme (Fehler 429), besonders aus Rechenzentren.
- Der inoffizielle Zugang erneuert sein Token selbst, bei jeder Erneuerung wird das alte ungültig.

## 3. Vorgeschlagener Ablauf

```mermaid
flowchart LR
  A["Eintrag in der App<br/>Knopf „Zu Garmin“"] -->|"Bild und Text"| B["GitHub-Ablage<br/>(privates Repo)"]
  B -->|"startet"| C["GitHub Actions<br/>sucht die Aktivität"]
  C -->|"Bild, Name, Beschreibung<br/>(inoffiziell)"| D["Garmin Connect"]
  D -->|"Beginn, Dauer, Puls<br/>(offiziell)"| C
  C -->|"Ergebnis als Datei"| B
  B -->|"App liest"| A
```

- **Vermittler:** Die GitHub-Ablage holt schon den Kalender ab. Alternative ist ein Gerät zu Hause (z. B. mit Home Assistant): Es meldet sich
  vom eigenen Anschluss an und wird eher nicht blockiert, muss aber laufen und eigens eingerichtet werden.
- **Lesen und Schreiben getrennt halten:** Fällt der inoffizielle Teil aus, läuft das Lesen weiter.
- **Zuordnung:** Tag und Art der Aktivität; bei mehreren möglichen wählt der Nutzer. Eigene Änderungen werden nie still überschrieben.
- **Abgelehnte Vorschläge merken:** Verworfene oder gelöschte Garmin-Aktivitäten erscheinen beim nächsten Abholen nicht wieder
  (Liste der Garmin-Kennungen wie die MantisX-Löschliste).
- **Garmin-Zugang** liegt nur als Geheimnis (Secret) bei GitHub, nie in der App, im Backup oder in der Cloud. Der Schlüssel der App darf
  Secrets und Zeitpläne nicht ändern (nur *Contents*); das Skript gehört deshalb ganz in die Zeitplan-Datei.
- **Kosten:** ein kurzer Lauf je Hochladen, sollte im Gratis-Kontingent von GitHub Actions bleiben.

## 4. Risiken

- **Ausfall:** Garmin kann den inoffiziellen Weg jederzeit sperren oder ändern.
- **Bedingungen:** Ob er erlaubt ist, ist ungeprüft. Berichte über gesperrte Konten fand eine kurze Suche nicht.
- **Voller Zugriff:** Der inoffizielle Zugang öffnet das ganze Garmin-Konto.
- **Datenschutz:** Bild, Text und Puls lägen unverschlüsselt im privaten Repo; auch Gelöschtes bleibt in dessen Verlauf.

## 5. Was sich in der App ändern würde

- Neue Felder im Eintrag: Garmin-Kennung, Beginn, Dauer, Puls (Schnitt, höchster), hochgeladen am.
- Neue Liste abgelehnter Garmin-Kennungen, auf allen Geräten gleich.
- Hinweis in der App, wenn der Garmin-Schlüssel abgelaufen ist; die Anleitung erklärt das Erneuern.
- Das ist eine Änderung der Datenstruktur: Checkliste „Datenkonsistenz“ in `CLAUDE.md` (DB, Backup, Abgleich, Ausgaben, Tests, Doku).
- GitHub-Seite in den Einstellungen: zweite Zeitplan-Datei und Anleitung für die Secrets.
- Knopf „Zu Garmin“ im Eintrag mit Zustand (wartet, hochgeladen, fehlgeschlagen).

## 6. Reihenfolge

1. **Machbarkeit testen, ohne App-Änderung:** Kommt ein Bild über GitHub Actions bei einer Test-Aktivität an? Erneuert sich der Zugang über mehrere Tage?
2. Klappt es nicht: dasselbe von einem Gerät zu Hause, sonst nur lesen oder von Hand einfügen.
3. Offene Fragen klären, Konzept-Karte zur Freigabe.
4. Bauen: zuerst Hochladen, dann Beginn/Dauer/Puls, danach Vorschläge für fehlende Einträge und die Auswertung.

## 7. Offene Fragen

| # | Frage | A (Empfehlung) | B | C |
|---|---|---|---|---|
| 1 | Umfang | beide Richtungen, Schreiben inoffiziell | nur lesen | ohne Anbindung: App bereitet Bild und Text vor |
| 2 | Vermittler | GitHub-Ablage | Gerät zu Hause | – |
| 3 | Hochladen | per Knopf im Eintrag | automatisch nach dem Speichern | – |

Dazu noch offen:
- Welche Garmin-Uhr ist im Einsatz?
- Mehrere Einträge an einem Tag, aber nur eine Aktivität: alle Bilder anhängen oder eines wählen?
- Hat die Aktivität schon einen eigenen Namen oder eine Beschreibung: ergänzen, ersetzen oder fragen?
- Wohin mit dem erneuerten Token? Der Lauf kann sein eigenes Secret nicht ohne Weiteres ändern.

## 8. Quellen

- Garmin: [Personal API](https://developer.garmin.com/gc-developer-program/personal/personal-api),
  [FAQ mit Laufzeit des Schlüssels](https://developer.garmin.com/gc-developer-program/personal/personal-faq/), [Python-Client](https://github.com/garmin/connect-personal-api-python)
- Berichte: [DC Rainmaker](https://www.dcrainmaker.com/2026/10/garmin-connect-api-revamps-connect-developer.html),
  [Personal API nur lesend](https://www.badgehero.io/post/2026-10-21-garmin-personal-api-badges/), [Kosten](https://aifitnessapi.com/pricing/garmin-api-pricing)
- Inoffiziell: [garminconnect](https://pypi.org/project/garminconnect/), [Anmeldeprobleme](https://github.com/cyberjunky/python-garminconnect/issues/337),
  [Sperre aus Rechenzentren](https://github.com/BenWang24/garmin-to-notion/pull/7)

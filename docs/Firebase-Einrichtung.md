# Cloud-Abgleich einrichten: eigenes Firebase-Projekt

> **Stand:** Die Einrichtung (Schritte 1–7) ist in der App verfügbar. Der eigentliche Abgleich der Einträge folgt
> mit den nächsten Versionen (siehe [Firebase-Sync-Konzept.md](Firebase-Sync-Konzept.md)).

Mit einem eigenen, kostenlosen Firebase-Projekt (Google) gleicht das Schießtagebuch Handy und PC ab und
sichert alles außerhalb des Browsers. **Niemand außer dir hat Zugriff**, und alle Inhalte werden auf deinem
Gerät verschlüsselt, bevor sie hochgeladen werden. Dauer: ca. 15–20 Minuten, einmalig.

Du brauchst: ein Google-Konto und die App über die GitHub-Seite
(<https://ewiesmair.github.io/Schiesstagebuch/>, nicht die lokale HTML-Datei).

## 1. Projekt anlegen
1. <https://console.firebase.google.com> öffnen, mit deinem Google-Konto anmelden.
2. **Projekt erstellen** → Name z. B. `schiesstagebuch-max` → Google Analytics **nicht** nötig (ausschalten) → erstellen.
3. Es fallen **keine Kosten** an: Das Projekt bleibt im kostenlosen Spark-Tarif, ohne Zahlungsmittel.

## 2. Anmeldung einrichten
1. Links **Build → Authentication** → **Jetzt starten**.
2. Reiter **Anmeldemethode** → **E-Mail-Adresse/Passwort** → aktivieren (nur den ersten Schalter) → speichern.
3. Reiter **Nutzer** → **Nutzer hinzufügen** → deine E-Mail-Adresse und ein **Anmelde-Passwort** → hinzufügen.
4. Optional, falls angeboten: Reiter **Einstellungen → Nutzeraktionen** → „Registrierung (Erstellen) aktivieren“
   ausschalten. (Nicht zwingend – die Sicherheitsregeln aus Schritt 6 sperren ohnehin alle anderen aus.)

## 3. Datenbank anlegen
1. Links **Build → Firestore Database** → **Datenbank erstellen**.
2. Edition **Standard**, Speicherort **`europe-west3` (Frankfurt)** – lässt sich später nicht ändern.
3. **Im Produktionsmodus starten** (alles gesperrt, bis die Regeln aus Schritt 6 gesetzt sind) → erstellen.

## 4. Web-App registrieren und Konfiguration kopieren
1. Zahnrad oben links → **Projekteinstellungen** → Reiter **Allgemein** → unten **Meine Apps** → Symbol **`</>`** (Web).
2. Spitzname z. B. `Schießtagebuch` → Firebase Hosting **nicht** ankreuzen → **App registrieren**.
3. Den angezeigten Block `const firebaseConfig = { … };` **komplett kopieren**. Er ist kein Geheimnis, aber nur für dich nötig.
   (Später wieder zu finden unter Projekteinstellungen → Allgemein → Meine Apps.)

## 5. In der App verbinden
1. Schießtagebuch (Webseite oder installierte App) → **Einstellungen → Cloud-Abgleich (Firebase)** →
   Konfiguration einfügen → **Übernehmen**.
2. Mit E-Mail und **Anmelde-Passwort** aus Schritt 2 anmelden.

## 6. Sicherheitsregeln setzen
1. Die App zeigt die passenden Regeln **mit deiner Benutzer-ID** an → **Regeln kopieren**.
2. Firebase-Konsole → **Firestore Database → Regeln** → gesamten Inhalt ersetzen → **Veröffentlichen**.
3. In der App **Prüfen** (kann bis zu einer Minute dauern, bis die Regeln wirken). Die App erkennt auch zu offene
   Regeln (z. B. „Testmodus“) und meldet sie.

## 7. Sync-Passwort festlegen
- Zweimal eingeben → **Festlegen**. Danach zeigt der Abschnitt „Eingerichtet“ und den Knopf **Jetzt abgleichen**.
  Mit „Automatisch abgleichen“ (Standard: an) gleicht die App beim Öffnen, nach dem Speichern und bei wieder
  bestehender Verbindung selbst ab. Auf einem weiteren Gerät mit eigenen Daten den **ersten** Abgleich einmal mit
  „Jetzt abgleichen“ bestätigen.
- Mindestens 10 Zeichen, **anders** als das Anmelde-Passwort.
- **Gut aufbewahren** (z. B. Passwort-Manager): Es kann **nicht** zurückgesetzt werden – auch nicht von Google.
  Ohne Sync-Passwort ist die Cloud-Kopie unlesbar; die Daten auf deinen Geräten bleiben aber erhalten.

## 8. Weiteres Gerät verbinden
- Jetzt schon: am zweiten Gerät Schritt 5 wiederholen (gleiche Konfiguration, gleicher Benutzer) → die App fragt
  nach dem **Sync-Passwort** → **Entsperren**.
- Später einfacher *(kommt mit Stufe C)*: am ersten Gerät **Weiteres Gerät verbinden** → Link oder QR-Code am
  zweiten Gerät öffnen → anmelden → Sync-Passwort eingeben.

## Häufige Fragen
- **Was sieht Google?** Nur verschlüsselte Datenblöcke, zufällige IDs und Zeitstempel – keine Trainings, Waffen,
  Namen oder Adressen.
- **Was, wenn ich das Anmelde-Passwort vergesse?** In der Firebase-Konsole unter Authentication → Nutzer neu setzen.
- **Was, wenn ich das Sync-Passwort vergesse?** In der App „Cloud-Daten löschen und neu hochladen“ mit neuem
  Sync-Passwort (die Daten kommen vom Gerät).
- **Geht es auch ohne?** Ja. Ohne Cloud-Abgleich funktioniert die App wie bisher; Sicherung per JSON-Backup.

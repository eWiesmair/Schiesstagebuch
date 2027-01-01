# Cloud-Abgleich: Anleitung (eigenes Firebase-Projekt)

> **Stand 2026-12-12:** Einrichtung, „Jetzt abgleichen“, automatischer Abgleich, „Sync-Passwort ändern“ und
> „Cloud neu aufbauen“ sind in der App verfügbar (Abschnitt „Pflege“ unten), ebenso
> „Weiteres Gerät verbinden“ per Link/QR-Code (Abschnitt 8). Technik: [Firebase-Sync-Konzept.md](Firebase-Sync-Konzept.md).

Mit einem eigenen, kostenlosen Firebase-Projekt (Google) gleicht das Schießtagebuch Handy und PC ab und
sichert alles außerhalb des Browsers. **Niemand außer dir hat Zugriff**, und alle Inhalte werden auf deinem
Gerät verschlüsselt, bevor sie hochgeladen werden. Dauer: ca. 15–20 Minuten, einmalig.

Du brauchst: ein Google-Konto und die App über die GitHub-Seite
(<https://ewiesmair.github.io/Schiesstagebuch/>) oder die daraus installierte App – **nicht** die lokal
gespeicherte HTML-Datei (dort ist der Abschnitt ausgeblendet).

**Inhalt:** [Einrichtung (1–7)](#1-projekt-anlegen) · [Weiteres Gerät](#8-weiteres-gerät-verbinden) ·
[Im Alltag](#im-alltag) · [Pflege](#pflege-im-eingerichteten-zustand) · [Abmelden & Projekt entfernen](#abmelden-projekt-entfernen-gerät-wechseln) ·
[Fehlermeldungen](#fehlermeldungen-und-lösungen) · [Notfälle](#notfälle) · [Häufige Fragen](#häufige-fragen)

## 1. Projekt anlegen
1. <https://console.firebase.google.com> öffnen, mit deinem Google-Konto anmelden.
2. **Projekt erstellen** → Name z. B. `schiesstagebuch-max` → Google Analytics **nicht** nötig (ausschalten) → erstellen.
3. Es fallen **keine Kosten** an: Das Projekt bleibt im kostenlosen Spark-Tarif, ohne Zahlungsmittel.

## 2. Anmeldung einrichten
1. Links **Build → Authentication** → **Jetzt starten**.
2. Reiter **Anmeldemethode** → **E-Mail-Adresse/Passwort** → aktivieren (nur den ersten Schalter) → speichern.
3. Reiter **Nutzer** → **Nutzer hinzufügen** → deine E-Mail-Adresse und ein **Anmelde-Passwort** → hinzufügen.
   Eine echte E-Mail-Adresse verwenden – nur darüber lässt sich das Anmelde-Passwort später zurücksetzen.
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
   (Später wieder zu finden unter Projekteinstellungen → Allgemein → Meine Apps – dort holst du ihn auch für weitere Geräte.)

## 5. In der App verbinden
1. Schießtagebuch → **Einstellungen → Verbindungen → Cloud** öffnen →
   Konfiguration einfügen → **Übernehmen**.
   Die App prüft den Block sofort (Pflicht: `apiKey`, `authDomain`, `projectId`, `appId`; JSON oder JavaScript).
2. Mit E-Mail und **Anmelde-Passwort** aus Schritt 2 anmelden.

## 6. Sicherheitsregeln setzen
1. Die App zeigt die passenden Regeln **mit deiner Benutzer-ID** an → **Regeln kopieren**.
2. Firebase-Konsole → **Firestore Database → Regeln** → gesamten Inhalt ersetzen → **Veröffentlichen**.
3. In der App **Prüfen** (kann bis zu einer Minute dauern, bis die Regeln wirken). Die App erkennt auch zu offene
   Regeln (z. B. „Testmodus“) und meldet sie. Die Regeln lassen nur **deinen** Benutzer zu und nur korrekt
   aufgebaute, verschlüsselte Datensätze, die neuer sind als der Stand in der Cloud.

## 7. Sync-Passwort festlegen
- Zweimal eingeben → **Festlegen**. Danach öffnet die App **Daten & Sicherung → Cloud-Abgleich** mit dem Knopf **Jetzt abgleichen**;
  bei eingeschaltetem „Automatisch abgleichen“ startet der erste Abgleich sofort.
- Mindestens 10 Zeichen, **anders** als das Anmelde-Passwort.
- **Gut aufbewahren** (z. B. Passwort-Manager): Es kann **nicht** zurückgesetzt werden – auch nicht von Google.
  Ohne Sync-Passwort ist die Cloud-Kopie unlesbar; die Daten auf deinen Geräten bleiben aber erhalten.

## 8. Weiteres Gerät verbinden

**Am einfachsten per Link/QR-Code:**
1. Am eingerichteten Gerät: **Einstellungen → Verbindungen → Cloud → Weiteres Gerät verbinden** (QR-Code,
   Link kopieren oder teilen). Der Link enthält nur die Projekt-Konfiguration – **kein** Anmelde- oder Sync-Passwort und keine Daten.
2. Am zweiten Gerät den QR-Code mit der Kamera scannen bzw. den Link öffnen und **Verbinden** bestätigen (die App
   fragt immer nach und nennt das Projekt – nur bestätigen, wenn du den Link selbst erzeugt hast). Ist das Gerät schon
   mit einem anderen Projekt verbunden, wird die Verbindung ersetzt (Daten bleiben).
3. Weiter mit Schritt 3 unten (anmelden, Sync-Passwort eingeben). Ein Link, der in einem Browser statt in der
   installierten App aufgeht, genügt: Die Verbindung gilt für die App, in der du ihn bestätigst – sonst die
   Konfiguration (Schritt 2 unten) dort einfügen; der Code `stb1.…` aus dem Link geht auch im Eingabefeld.

**Oder über GitHub** (falls eingerichtet): Repository und Schlüssel am neuen Gerät eintragen, dann E-Mail, Anmelde- und Sync-Passwort. Siehe
[GitHub-Ablage.md](GitHub-Ablage.md).

**Oder von Hand:**
1. Am zweiten Gerät die App über die GitHub-Seite öffnen (am Handy am besten installieren, siehe README).
2. **Einstellungen → Verbindungen → Cloud** → dieselbe Konfiguration einfügen (aus der Firebase-Konsole, Schritt 4) →
   mit **demselben** Benutzer anmelden. Die Regeln sind schon gesetzt, die App prüft sie selbst.
3. Die App fragt nach dem **Sync-Passwort** → **Entsperren**.
4. Liegen auf diesem Gerät **und** in der Cloud verschiedene Daten, wartet der Abgleich: **„Jetzt abgleichen“** zeigt
   im Abgleich-Dialog, was aus der Cloud kommt und was sich ändert (siehe „Im Alltag“) – vorher am besten ein
   JSON-Backup sichern. Ist eine Seite leer oder sind die Daten gleich, läuft der Abgleich ohne Rückfrage.

## Im Alltag

**Wolke oben rechts** (erscheint, sobald die Cloud verbunden ist; Tippen öffnet Daten & Sicherung → Cloud-Abgleich, vor dem Ende der Einrichtung Verbindungen → Cloud):

| Farbe | Bedeutung |
|---|---|
| Grün | alles abgeglichen |
| Gelb | Änderungen warten auf den Abgleich oder noch nicht abgeglichen (z. B. direkt nach der Einrichtung); pulsiert, während abgeglichen wird |
| Rot | du bist gefragt: Datensätze warten auf deine Entscheidung („Jetzt abgleichen“), Einrichtung nicht abgeschlossen (z. B. neu anmelden/entsperren) oder der letzte Abgleich meldete einen Hinweis/Fehler – Text im Abschnitt „Cloud-Abgleich“ |
| Grau, durchgestrichen | offline bzw. Cloud nicht erreichbar (normal – der Abgleich folgt automatisch) |

**Automatisch abgleichen** (Schalter auf der Seite „Cloud-Abgleich“, Standard: an, gilt je Gerät):

| Wann | Was passiert |
|---|---|
| App öffnen | Abgleich (hoch und herunter; aus der Cloud nur das seit dem letzten Abgleich Geänderte) |
| Nach Speichern/Löschen/Stammdaten-Änderung | nach ca. 2 s werden **nur** die Änderungen hochgeladen |
| Verbindung wieder da | Abgleich |
| Zur App zurückkehren | Abgleich, höchstens alle 2 Minuten |

- **Ohne Internet** (am Stand) wird ganz normal lokal gespeichert. Unter „Jetzt abgleichen“ steht dann
  „offline, Abgleich folgt bei Verbindung“ bzw. „N Änderungen ausstehend“.
- **Jetzt abgleichen** startet jederzeit von Hand einen Abgleich, der **alle** Cloud-Daten liest (gründlicher, etwas
  langsamer). Kommt etwas aus der Cloud, zeigt der **Abgleich-Dialog** je Datenart, was neu ist und was sich ändert
  (Häkchen = Cloud-Stand übernehmen); gibt es nur Eigenes hochzuladen, läuft er ohne Dialog. Danach das Ergebnis, z. B.
  „3 hochgeladen · 1 heruntergeladen · 1 in den Papierkorb“ oder „Alles aktuell“.
- Abgeglichen wird nur, solange die App offen ist. Vor dem Wechsel aufs andere Gerät die App kurz online öffnen
  (oder „Jetzt abgleichen“), damit die letzten Änderungen oben sind.
- **Nur auf einem Gerät geändert:** kommt automatisch auf die anderen (bzw. im Dialog vorausgewählt, „Cloud neuer“).
- **Gleicher Datensatz auf zwei Geräten geändert:** die App entscheidet **nicht** selbst. Der Datensatz wartet (⚠ im
  App-Kopf, Hinweis einmal je Sitzung); „Jetzt abgleichen“ zeigt beide Stände („Beide geändert · Cloud neuer“ ist
  angehakt, „… Gerät neuer“ nicht). Ohne Häkchen gilt der Stand dieses Geräts überall und wird hochgeladen.
  Entschieden wird je ganzem Datensatz (keine Mischung). Auch beim Hochladen nach dem Speichern prüft die App
  vorher, ob ein anderes Gerät denselben Datensatz inzwischen geändert hat.
- **Auf einem Gerät gelöscht:** am anderen wartet die Löschung auf deine Entscheidung – sie ist im Dialog **nie**
  vorausgewählt. Angehakt: der Eintrag kommt in den **Papierkorb** (Daten & Sicherung → Wiederherstellen, 30 Tage), gelöschte
  Stammdaten werden entfernt. Ohne Häkchen bleibt er und kommt auch in der Cloud wieder.
- **Was wird abgeglichen?** Einträge, Waffen, Munition, Optiken, Absehen, Kombinationen, Schießstände, Scheiben, Wertungsmodi, Scheibenkarten, Vereine, Behördenkontakte,
  Schützendaten, MantisX-IDs gelöschter Einträge (damit der CSV-Import sie auf keinem Gerät erneut anlegt),
  Einstellungen (MantisX-, Laser-Academy- und Ballistik-Freigabe, Optionen des Trainingsnachweises, Startseite, Analyse, Kürzel, Termine mit Kalender-Link;
  wie alles andere: eindeutig automatisch, sonst im Dialog). **Nicht:** gerätebezogene Einstellungen (automatischer Abgleich, Cloud-Zugang,
  letztes Backup, Backup-Erinnerung), ungespeicherter Entwurf, Papierkorb.
- **Kontrolle:** Einstellungen → Daten & Sicherung → **Cloud-Abgleich → „Cloud-Stand prüfen“** zeigt je Datenart, wie viele
  Datensätze hier und in der Cloud liegen und was hoch- bzw. heruntergeladen würde.
- Der Cloud-Abgleich **ersetzt das JSON-Backup nicht**: Die Cloud ist eine Kopie desselben Bestands (ein versehentlich
  gelöschter oder überschriebener Eintrag wird mit abgeglichen). Deshalb erinnert die App auch mit Cloud-Abgleich
  **höchstens einmal im Monat** an ein JSON-Backup – und nur, wenn sich Einträge oder Stammdaten seit dem letzten Backup
  geändert haben (ohne Cloud: nach 14 Tagen oder 5 Änderungen). Abschaltbar unter Einstellungen → Daten & Sicherung →
  „Backup-Erinnerung“ (gilt je Gerät).

## Abmelden, Projekt entfernen, Gerät wechseln

- **Abmelden:** entfernt Anmeldung und entsperrten Schlüssel von diesem Gerät. Konfiguration, lokale Daten und
  Cloud-Daten bleiben. Wieder anmelden → Sync-Passwort eingeben.
- **Projekt entfernen:** zusätzlich die Konfiguration. Danach arbeitet das Gerät wieder rein lokal.
- Mit einem **anderen** Benutzer/Projekt anmelden: Der gespeicherte Schlüssel wird verworfen, die lokalen Daten
  bleiben – und werden beim nächsten Abgleich **in das neue Projekt hochgeladen**. Wer zwei Tagebücher getrennt
  halten will, nutzt dafür getrennte Browser bzw. Geräte.
- **„Gesperrt (Demo-Daten)“** beim Cloud-Abgleich: Auf diesem Gerät sind Demo-Daten geladen. Erst entfernen (Startseite oder
  Daten & Sicherung → Vorlage und Demo-Daten; löscht alles auf diesem Gerät), dann verbinden.
- **Browserdaten gelöscht** (oder App neu installiert): Die Cloud-Daten sind nicht weg. Den Geräte-Link (Abschnitt 8)
  öffnen bzw. die Konfiguration eintragen, anmelden, Sync-Passwort eingeben – die App holt alles ohne Rückfrage. Eine
  neue App startet ohne Wertungsmodi und Scheiben, es wird also nichts darüber hochgeladen. Tipp: den Geräte-Link
  („Link kopieren“) z. B. in einer Notiz aufheben.
- Altes Gerät abgeben: **Projekt entfernen**, dann die Website-Daten im Browser löschen (sonst bleiben die lokalen
  Daten dort lesbar).

## Fehlermeldungen und Lösungen

| Meldung in der App | Ursache / Lösung |
|---|---|
| „Als lokal geöffnete HTML-Datei nicht verfügbar“ | Webseite oder installierte App verwenden |
| „In der Konfiguration fehlt …“ / „… sieht nicht wie ein Wert aus der Firebase-Konsole aus“ | Block aus Schritt 4 vollständig und unverändert kopieren |
| „E-Mail oder Anmelde-Passwort ist falsch.“ | Eingaben prüfen; ggf. Passwort zurücksetzen (Notfälle) |
| „Die Anmeldung mit E-Mail/Passwort ist … nicht aktiviert“ | Schritt 2.2 |
| „Authentication ist … noch nicht eingerichtet“ | Schritt 2.1 (Jetzt starten) |
| „Der apiKey passt nicht.“ | Konfiguration erneut aus der Konsole kopieren |
| „Diese Adresse ist im Firebase-Projekt nicht freigegeben“ | Authentication → Einstellungen → Autorisierte Domains → `ewiesmair.github.io` hinzufügen |
| „Zu viele Versuche.“ | einige Minuten warten |
| „Die Regeln sind noch nicht veröffentlicht oder noch nicht aktiv.“ | Schritt 6; nach dem Veröffentlichen bis zu 1 min warten, erneut **Prüfen** |
| „Die Datenbank erlaubt mehr als vorgesehen (z. B. „Testmodus“)“ | genau die Regeln aus der App einfügen und veröffentlichen |
| „Im Projekt gibt es noch keine Firestore-Datenbank“ | Schritt 3 |
| „Zugriff verweigert. Bitte prüfe, ob die Sicherheitsregeln veröffentlicht sind.“ | Regeln prüfen; wurde der Benutzer neu angelegt, hat er eine neue Benutzer-ID → Regeln neu kopieren und veröffentlichen |
| „Das Sync-Passwort braucht mindestens 10 Zeichen.“ / „… stimmen nicht überein“ | Eingabe korrigieren |
| „Für dieses Projekt wurde inzwischen auf einem anderen Gerät ein Sync-Passwort festgelegt.“ | dort festgelegtes Sync-Passwort eingeben |
| „Das Sync-Passwort ist falsch.“ | richtiges Sync-Passwort eingeben (Groß-/Kleinschreibung) |
| „Cloud-Daten lassen sich mit dem Schlüssel dieses Geräts nicht entschlüsseln.“ | Sync-Passwort wurde neu festgelegt: **Abmelden**, wieder anmelden, aktuelles Sync-Passwort eingeben |
| „Der Schlüsselbund in der Cloud ist beschädigt oder stammt von einer neueren App-Version.“ | App neu laden (Update); sonst Notfall „Sync-Passwort vergessen“ |
| „Keine Verbindung zu Firebase.“ / „Firebase antwortet nicht.“ | Internet prüfen; der Abgleich folgt automatisch |
| „Tageskontingent des Firebase-Projekts erreicht.“ | morgen geht es weiter; lokal wird normal gespeichert |
| „Erster Abgleich dieses Geräts (…): Bitte tippe auf „Jetzt abgleichen“.“ | „Jetzt abgleichen“ → im Abgleich-Dialog prüfen und übernehmen (Schritt 8.4) |
| „N Datensätze warten auf deine Entscheidung („Jetzt abgleichen“)“ | auf zwei Geräten geändert bzw. anderswo gelöscht: „Jetzt abgleichen“ → je Datensatz wählen |
| „N inzwischen in der Cloud geändert, Übertragung beim nächsten Abgleich“ | ein anderes Gerät war schneller; der nächste Abgleich zeigt den Datensatz zur Entscheidung |
| „Abgleich angehalten: Das Konto weicht vom letzten Abgleich ab. …“ | Gerät war mit einem anderen Konto abgeglichen: „Jetzt abgleichen“ → „Ja, abgleichen“, wenn die Daten dieses Geräts in das angemeldete Konto sollen; sonst abmelden und mit dem bisherigen Konto anmelden |
| „N nicht übernommen (Name bereits vergeben, bitte einen Datensatz umbenennen)“ | gleichnamige Stammdaten wurden auf zwei Geräten getrennt angelegt: auf einem Gerät umbenennen (oder löschen), dann erneut abgleichen |
| „N nicht übernommen (in dieser App-Version unbekannt, bitte aktualisiere die App)“ | ein Gerät mit neuerer App hat eine neue Datenart oder Einstellung hochgeladen: Seite neu laden („Nach Update suchen“); der nächste Abgleich übernimmt sie |
| „N aus neuerer App-Version, bitte aktualisiere die App“ | dieses Gerät hat eine ältere App: Seite neu laden („Nach Update suchen“) |
| „N fehlgeschlagen, bitte erneut abgleichen“ | erneut abgleichen; bleibt es: „Über die App → Problem melden → Angaben kopieren“ und melden |
| „N Datensatz ist zu groß für die Cloud – nur lokal …“ | der Eintrag (verschlüsselt ≥ 700.000 Zeichen) liegt nur auf diesem Gerät: JSON-Backup sichern, Eintrag verkleinern oder aufteilen (z. B. weniger Durchgänge je Eintrag) |
| „Unerwarteter Fehler (…)“ | erneut versuchen; sonst „Über die App → Problem melden → Angaben kopieren“ und melden |

## Pflege (im eingerichteten Zustand)

„Sync-Passwort ändern“ steht unter Einstellungen → Verbindungen → Cloud, „Cloud neu aufbauen“ unter Einstellungen →
Daten & Sicherung → Cloud-Abgleich ganz unten.

- **Sync-Passwort ändern:** bisheriges Passwort, neues Passwort (mind. 10 Zeichen) und Wiederholung eingeben. Die
  Datensätze bleiben unverändert – nur der Datenschlüssel wird mit dem neuen Passwort neu verpackt. Andere Geräte
  bleiben entsperrt und brauchen das neue Passwort erst, wenn sie neu entsperrt werden (z. B. nach Abmelden). Das
  Passwort lässt sich auch hier nicht zurücksetzen. Wurde es inzwischen auf einem anderen Gerät geändert, erscheint
  ein Hinweis – dann erneut versuchen.
- **Cloud neu aufbauen:** für einen fehlerhaften Cloud-Stand. Löscht **alle Datensätze in der
  Cloud** und lädt danach den Stand **dieses Geräts** vollständig neu hoch. Sync-Passwort und Anmeldung bleiben.
  Was nur in der Cloud oder auf einem anderen Gerät liegt und hier fehlt, ist weg, bis das andere Gerät es beim
  nächsten Abgleich wieder hochlädt – deshalb am besten auf dem Gerät mit dem vollständigsten Stand ausführen, vorher
  abgleichen und ein JSON-Backup sichern. Hilft **nicht** bei vergessenem Sync-Passwort (siehe unten).

## Notfälle

- **Anmelde-Passwort vergessen:** Firebase-Konsole → Authentication → Nutzer → Menü der Zeile → **Passwort
  zurücksetzen** (Mail an die hinterlegte Adresse). Benutzer **nicht** löschen und neu anlegen – der neue hätte eine
  andere Benutzer-ID (Regeln neu setzen, alte Cloud-Daten wären verwaist).
- **Sync-Passwort vergessen** (die App kann es nicht zurücksetzen; „Sync-Passwort ändern“ braucht das alte): Die Cloud-Kopie ist dann unlesbar, die Daten
  auf den Geräten bleiben. Neu beginnen:
  1. Auf **jedem** Gerät: JSON-Backup sichern, dann **Abmelden**.
  2. Firebase-Konsole → Firestore Database → Daten → Sammlung `users` löschen (samt Unterdaten).
  3. Am Gerät mit dem vollständigsten Stand anmelden → neues Sync-Passwort festlegen → es lädt alles hoch.
  4. Übrige Geräte anmelden → neues Sync-Passwort eingeben → abgleichen.
- **Gerät verloren:** Anmelde-Passwort zurücksetzen (siehe oben) – Firebase beendet dann die Anmeldung auf allen
  Geräten. Die übrigen Geräte neu anmelden und entsperren.
- **Daten in der Cloud versehentlich gelöscht** (Konsole): Geräte behalten ihre Daten; „Jetzt abgleichen“ lädt
  sie wieder hoch.

## Häufige Fragen
- **Was sieht Google?** Nur verschlüsselte Datenblöcke, zufällige IDs und Zeitstempel – keine Trainings, Waffen,
  Namen oder Adressen.
- **Kostet das etwas?** Nein. Die kostenlosen Tageskontingente (u. a. 50.000 Lese- und 20.000 Schreibvorgänge pro
  Tag) reichen für normale Nutzung: Der automatische Abgleich liest nur Geändertes; alles gelesen wird bei
  „Jetzt abgleichen“, „Cloud-Stand prüfen“ und spätestens alle 7 Tage. Wird ein Kontingent doch erreicht, pausiert
  der Abgleich bis zum nächsten Tag.
- **Können zwei Personen ein Projekt teilen?** Nein. Die Regeln lassen genau einen Benutzer zu; jede Person richtet
  ihr eigenes Projekt ein. Schießstände, Munition usw. lassen sich über Einstellungen → Daten & Sicherung → „Teilen“ weitergeben.
- **Geht es auch ohne?** Ja. Ohne Cloud-Abgleich funktioniert die App wie bisher; Sicherung per JSON-Backup.

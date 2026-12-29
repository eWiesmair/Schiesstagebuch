# HANDOFF
- **Datum:** 2026-12-29 | **Branch/Tag:** `claude/magical-newton-lpmn51` (Basis main nach #302) | **Status:** `stabil`, Stand inkl. #303

## Aktueller Stand
Letzte 3 Themen (ältere: PRs auf GitHub, Funktionen in der README):
- **KI-Munitionsdaten (#303, Nutzer 2026-12-29, E1–E7 A):** Link `#munition?…` der KI öffnet „Neue Munition“ vorausgefüllt (gold, Speichern von Hand);
  gleiche Bezeichnung → „Vorhandene ergänzen“ / „Als neue anlegen“. Regeln: `docs/Entscheidungen.md`, Stammdaten.
- **Treffer-Link: mehr Treffer als eine Runde (#302, Nutzer 2026-12-29, 1–4 je A):** Sammelscheibe (61 Treffer, vorher nur 5 übernommen): Eintrag ohne Treffer fragt „Auf N Schuss erhöhen“ / „Bei 5 Schuss bleiben“, sonst folgende leere Runden; Link bis 600 Treffer. Regeln: `docs/Entscheidungen.md`, Scheibenkarten und Scheibenfoto.
- **Sprache Deutsch (#301, Nutzer 2026-12-29):** `CLAUDE.md` legt Deutsch als Kommunikationssprache fest (Chat, Commits, PRs, Doku).

## Relevante Dateien
- Welche Datei was macht: README, Abschnitt „Struktur“.
- Hilfeseiten: `src/views/help.html`, `ui/help.js`, `ui/settingsNav.js` (`anywhere`); Tests `tests/help.test.js`, `e2e/help.spec.js`.
- KI-Auftrag: `build…Instructions` in `core/shotLink.js`, `core/appointments.js`, `core/ammoLink.js`; Karte `ui/kiInstructions.js`.
- KI-Munitionsdaten: `core/ammoLink.js`, `ui/ammoLink.js`, `ui/master/ammo.js` (`openAmmoPrefilled`), `ui/itemPage.js` (`unsaved`); Tests `tests/ammoLink.test.js`, `e2e/ammoLink.spec.js`.
- Treffer-Link: `core/shotLink.js` (`parseShotLink`, `planLinkFormat`, `describeLinkFormat`), `core/plotEdit.js` (`insertLinkShots`, Verteilung), `ui/shotLink.js` (Frage), `ui/dialogs.js` (`openConfirm` mit `alt`); Tests `tests/plotEdit.test.js`, `tests/shotPlot.test.js`, `e2e/shotPlot.spec.js`.
- Schüsse von der Uhr: `core/watchLink.js`, `ui/watchLink.js`, Einstellungen → Funktionen → Garmin → IPSC; Tests `tests/watchLink.test.js`, `e2e/watchLink.spec.js`.
- IPSC-Stages: `core/stages.js` (Format, Umwandlung), `core/rounds.js` (Raster), `core/stats.js`, `core/canvas/stageTable.js`, `ui/stages.js` (Anzeige), `ui/stageEdit.js` (Bedienung); Tests `tests/stages.test.js`, `e2e/stages.spec.js`.
- Ballistik: `core/ballistics/shots.js` (Rechnung), `trajectory.js` (Flugbahn, Coriolis), `stability.js` (Drall, Sprung), `direction.js` + `ui/ballistics/direction.js` (Schussrichtung, Kompass, Breitengrad), `core/ballistics/text.js` (Texte), `hold.js` (`sessionStartState`), `reticleDraw.js` (Absehen), `ui/ballistics/view.js` + `src/views/ballistics.html` (Anordnung); Uhr: `core/ballistics/watchExport.js` (Format STB1), `ui/ballistics/watchCopy.js`; Tests `tests/ballistics*.test.js`, `e2e/ballistics.spec.js`.
- Gefühl: `core/feeling.js`, `core/disciplines.js` (`compareFeelings`), `ui/feeling.js`, `ui/feelingFace.js`; Tests `tests/feeling.test.js`, `e2e/feeling.spec.js`, `e2e/stats.spec.js`.
- Verbindungen: `ui/githubPage.js`, `ui/cloud.js`, `ui/githubCalendar.js`, `ui/connections.js`, `ui/settingsLink.js` (Zurück-Ziel), `core/connections.js`; Tests `tests/connections.test.js`, `e2e/help.spec.js`, `e2e/githubStore.spec.js`.
- Daten & Sicherung: `ui/settingsNav.js` (Seiten), `ui/dataPage.js`, `ui/restorePage.js`, `core/dataStatus.js`, `core/backupPlan.js` (`restoreModes`), `core/share.js`, `src/views/backup.html`; Tests `tests/dataStatus.test.js`, `e2e/backup.spec.js`, `e2e/githubBackup.spec.js`.
- Scheibe/Wertung: `core/targets.js` (Regeln), `core/scoringSplit.js` (Umstellung), `ui/storeLoad.js`, `ui/scoringReport.js`; Tests `tests/scoringSplit.test.js`, `e2e/scoringSplit.spec.js`.
- Cloud-Abgleich: `core/cloudSync.js` (`planCloudRead`, `nextReadCursor`), `ui/cloudSync.js`, `cloud/firebase.js`; Tests `tests/cloudSync.test.js`, `e2e-firebase/cloud.spec.js`.
- Kürzel und Karten: `core/shortCodes.js`, `core/cards.js`, `core/canvas/cardSheet.js`, `ui/master/codes.js`, `ui/master/cards.js`, `ui/master/cardPrint.js`, `ui/print.js`, `ui/cardLink.js`; Tests `tests/shortCodes.test.js`, `tests/cards.test.js`, `e2e/cards.spec.js`.
- GitHub-Ablage: `core/githubStore.js`, `core/githubBackup.js`, `ui/githubStore.js`, `ui/githubPage.js`, `ui/githubBackup.js`, `ui/githubBackupCard.js`, `ui/githubCloud.js`, `docs/GitHub-Ablage.md`; Tests `tests/github*.test.js`, `e2e/github*.spec.js`.
- Über die App: `ui/about.js`, `src/views/backup.html` (`about…`), `scripts/licenses.mjs` (Bestandteile, Texte), `LICENSE`; Tests `tests/licenses.test.js`, `e2e/about.spec.js`.
- Startseite: `ui/home.js`, `ui/welcome.js`, `src/views/home.html`, `core/homeOptions.js`; Tests `e2e/session.spec.js`, `e2e/emptyApp.spec.js`.
- Demo-Daten: `scripts/demo.mjs` (erzeugt `public/vorlagen/demo.json`), `core/demo.js`, `ui/demo.js`; Tests `tests/demo.test.js`, `e2e/demo.spec.js`.
- Termine: `core/ics.js`, `core/appointments.js`, `core/appointmentNote.js` (Notiz lesen), `core/shortCodes.js` (`splitKeyFormat`), `ui/appointments.js`, `src/views/appointments.html`, Hilfe `src/views/help.html` (`settingsInfoCalendar`, `settingsInfoAppointments`); Tests `tests/ics.test.js`, `tests/appointments.test.js`, `e2e/appointments.spec.js`.

## Entscheidungen & verworfene Ansätze
- Dauerhaftes je Bereich in `docs/Entscheidungen.md`; vor Arbeiten an einem Bereich dessen Abschnitt lesen.

## Offene Punkte & bekannte Bugs
- Kein konkreter Fehler bekannt. Laufzeit-Test (`playwright.perf.config.js`) scheitert in der Claude-Umgebung an `#panelHits`, auch auf `main` (#299 nicht ursächlich).
- Am echten Gerät zu prüfen, Ideen, bekannte Einschränkungen: `docs/Offene-Themen.md`.

## Nächster Schritt
- KI-Munitionsdaten (#303) mit der eigenen KI-App am Handy ausprobieren: Auftrag kopieren, 2–3 Munitionen (Name und Packungsfoto), Werte gegen das Datenblatt prüfen.
- Sammelscheiben-Link (#302) am Handy mit einem echten KI-Link prüfen: Frage, drei Runden, Ablauf nach „Übernehmen“.
- Kompakten Rechner (#300) am Handy prüfen: Ergebnis und Absehen ohne Scrollen, Zeile „Ändern“, Vergrößerung unter dem Absehen.
- Kompass „Mit Kompass messen“ und „Wetter abrufen“ mit Windrichtung am echten Handy prüfen (Android Chrome, iPhone Safari), siehe `docs/Offene-Themen.md`.
- Der Nutzer verteilt die App an andere; Rückmeldungen abwarten. Textüberarbeitung (Schritte 1–3) ist abgeschlossen.
- Google-Kalender-Schritte in „Kalender verbinden“ am echten Konto ansehen (nicht geprüft).
- Nutzer vergleicht den neuen KI-Auftrag mit 2–3 echten Fotos; Bilder vom CSV-Export in MantisX/Laser Academy erbeten.
- Rückmeldung zu den IPSC-Stages (#283) am Stand (Eingabe am Handy, Bild mit vielen Stages).
- Schusszähler auf der Garmin-Uhr: `docs/Garmin-Schusszaehler-Konzept.md`, Fragen in Abschnitt 6 klären; der Nutzer richtet am PC den SDK-Manager ein (Abschnitt 7). Danach Entwurf der Uhr-Bildschirme, Bau erst nach Freigabe. Das Link-Format steht in Abschnitt 1.
- Ballistik auf der Garmin-Uhr, PR 2 (Uhr-App): `docs/Garmin-Ballistik-Konzept.md`, Abschnitt 7; zuerst Beta-App zur Länge des Felds „Daten“, Bau am PC des Nutzers. Konzept-Karte vor dem Bau. Reihenfolge zum Schusszähler: dort Abschnitt 6, Frage 3.
- Garmin Connect nur auf Wunsch wieder aufnehmen: Einstieg `docs/Garmin-Konzept.md`, Abschnitte 6 und 7.
- Rückmeldung des Nutzers zu den neuen Texten im Ballistik-Rechner (#280) angekündigt.
- Am echten Gerät: alle Geräte aktualisieren, dann „GroßkaliberCup - Runde 1“ (`2x30`) ohne Hinweis (#279).
- Notiz am echten Kalender prüfen (#277): Neujahrsschießen zeigt zwei Einträge, Training „Statisch“ drei; KI-Auftrag neu kopieren.
- „Aktualisieren“ am echten Kalender prüfen: Dauer, und ob Outlook Änderungen sofort in den ICS-Link stellt.
- Rückmeldung zum Backup und zum Einrichten eines zweiten Geräts im echten Repo.
- Rückmeldungen des Nutzers abwarten: Startseite und Analyse (trägt fehlende Treffer nach), Ballistik-Abgleich mit echten Treffern am Stand (Rest von Phase 4: Abgleich Seite/Wind, Turm-Faktor, Chrono), Cloud-Abgleich mit zwei Geräten, sobald ein zweites im Einsatz ist.

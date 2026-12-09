# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-322f28c9-6svxs7` (PR „Startseite neu: Kennzahlen, Zuletzt, Gruppen“) | **Status:** `stabil`

## Aktueller Stand
- **Startseite neu (Nutzer-Freigabe: Entwurf B + „Zuletzt“ aus A):** Reihenfolge ① Kennzahlen (Einträge, Schuss / 12 Mon., Termine / 12 Mon.) + Trend-Zeile mit Kurve der letzten 12 Leistungswerte (`#homeTrendLink` → Analyse) · ② Kacheln Erfassen (gold) / Tagebuch · ③ „Zuletzt“: 3 neueste Einträge (`store.sessions`-Reihenfolge), Datum links, Art/Titel/Details, Ergebnis rechts; antippen → Eintrag, „Zurück“ → Startseite; „Alle ›“ → Tagebuch · ④ Auswerten: Analyse, Nachweis · ⑤ Verwalten: Stammdaten, Einstellungen · „Über die App“.
- **Backup-Banner entfernt** (`#backupReminder`, „Jetzt sichern/Später“, `store.reminderDismissed`, `renderBackupReminder`). Hinweis nur noch als Abzeichen `#homeBackupBadge` „⚠ Backup“ bei Einstellungen, Begründung in `#homeBackupInfo`. Fällige Behörden-Frist als Abzeichen `#homeProofBadge`.
- Eintrag-Ansicht: `openEntryView(id, from)` merkt Ziel von „Zurück“ (`store.entryBackView`: `logbook` | `home`); ohne `from` bleibt das bisherige Ziel (Speichern/Bearbeiten).
- `refreshSessionsFromDb` zeichnet die Startseite neu, wenn sie offen ist (z. B. Cloud-Abgleich, Import).
- Aus `main` (#84): Tagebuch-Karte Zeile 3 ohne Wertung auch bei Bewerb/Siegerehrung.
- Verifiziert lokal nach Merge von `main`: Lint, 365 Unit-Tests, 96 E2E (Desktop + Pixel 7); Screenshot Startseite Pixel 7 geprüft.

## Relevante Dateien
- `src/views/home.html`: neues Layout; IDs der Einstiege beibehalten (`homeTile*`, `home*Info`), neu `homeKpi*`, `homeTrendLink`, `homeTrendSpark`, `homeRecent*`, `homeProofBadge`, `homeBackupBadge`.
- `src/js/ui/home.js`: `renderHomeView` (Kennzahlen, Trend, `renderRecent`, Abzeichen), `HOME_RECENT_COUNT = 3`.
- `src/js/core/record.js`: `summarizeRecentRecord` liefert zusätzlich `shots` (alle Einträge im Zeitraum, wie Kopfzeilen-Summe).
- `src/js/core/trend.js`: `sparklinePoints(values, w, h)` (gleiche Werte → Mitte).
- `src/js/ui/entryView.js`, `src/js/store.js` (`entryBackView`), `src/js/ui/events.js`, `src/js/ui/storage.js`, `src/js/ui/sessions.js`, `src/js/main.js`, `src/index.html` (Banner raus).
- Tests: `tests/record.test.js` (shots), `tests/trend.test.js` (Kurve), `e2e/session.spec.js` (Startseite, Zuletzt, Zurück), `e2e/backupReminder.spec.js` (Abzeichen), `e2e/record.spec.js`, `e2e/sessionTypes.spec.js`.
- Doku: README (Home-Screen-Beschreibung, Backup-Erinnerung).

## Entscheidungen & verworfene Ansätze
- Startseite: Entwurf B (Kennzahlen + Gruppen) mit „Zuletzt“ aus A, vom Nutzer per Mockup freigegeben. Backup-Hinweis nur als Abzeichen unten (Nutzer: „reicht vollkommen“).
- Verworfen: A pur (großer „Neuer Eintrag“-Knopf, Einstellungen als Zahnrad), C (feste Navigationsleiste unten mit +-Knopf – zu großer Umbau).
- „Zuletzt“ nutzt `store.sessions` (Datum + `updatedAt`), nicht die Tagebuch-Sortierung nach Titel.
- Analyse aus der Eintrag-Ansicht: „Zurück“ weiter zum Tagebuch (unverändert).
- Bisherige gelten: Tagebuch-Karte (Titel = Name bzw. Disziplin, Wertung nie in Zeile 3); Sortierung am selben Tag nach Titel; Siegerehrung-Schusszahl zählt zu Schuss-Summen, nicht als Termin; eigenes Firebase-Projekt je Nutzer, Verschlüsselung Pflicht, neuerer Stand gewinnt; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export.

## Offene Punkte & bekannte Bugs
- Startseite nur mit Testdaten geprüft (nicht mit echtem Datenbestand des Nutzers); kein direkter „Jetzt sichern“-Knopf mehr auf der Startseite (Absicht).
- Siegerehrung: keine Munition wählbar; nicht mit Cup-Runden verknüpft.
- Auto-Abgleich noch nicht mit dem echten Projekt des Nutzers getestet (nur Emulator); voller Abgleich liest alle Cloud-Dokumente (kein `serverTime`-Lesezeiger).
- Kein Status-Symbol im App-Kopf; Abgleich zählt nicht als Backup; ungespeicherter Editor-Entwurf beim Hintergrund-Abgleich nicht gesondert behandelt.
- Namensgleiche Stammdaten mit verschiedener ID nur gemeldet. Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen.
- Papierkorb: kein „Rückgängig“; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline (Service Worker), Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: neue Startseite auf dem Handy mit echten Daten ansehen (Kennzahlen, Trend-Kurve, „Zuletzt“, Abzeichen).
- Danach: Status-Symbol im App-Kopf (`ui/cloudSync.js`, `sync.pending`), Lesezeiger über `serverTime` in `listRecords`, Abgleich als Backup werten.

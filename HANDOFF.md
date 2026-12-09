# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-e1b4bf74-mm40kz` (PR #91 „App-Kopf: Statuszeile entfernt“, inkl. main nach #89) | **Status:** `stabil`

## Aktueller Stand
- **Neu – App-Kopf ohne Statuszeile (#91):** „IndexedDB • N Einträge • N Schüsse“ unter dem Titel entfernt (alle Ansichten); Kopf zeigt nur Titel bzw. „‹ Home · Titel“. `updateGlobalCounters` gelöscht.
- **Schusszahl der Siegerehrung zählt nicht (#89)** (war doppelt mit den Cup-Runden): weder in Nachweis (Summe, Zeile ohne „Schuss“, Zählzeile im Dialog) noch Startseite (KPI 12 Monate). Feld bleibt als Info (Eintrag, Tagebuch-Karte, Grafik); Hinweis `shotCountHint` im Editor nur bei der Siegerehrung. Schuss je Cup-Runde im Bewerb pflegen.
- **Tagebuch-Sortierung am selben Tag (#88):** Siegerehrung zählt als zuletzt (nach den Bewerben), dann Titel natürlich sortiert (`Intl.Collator` numeric), dann `updatedAt` – alles in Datumsrichtung (neu → alt: Siegerehrung oben, „Runde 4“ über „Runde 3“; alt → neu umgekehrt). Wert-Sortierungen bei Gleichstand nach Datum.
- **Tagebuch-Karte (#81, #84):** Zeile 2 = Bewerbs-/Cupname bzw. beim Training (und Bewerb ohne Name) Disziplin „Wertung · Distanz“; Zeile 3 = Waffe · Distanz (nur benannte Bewerbe) · MantisX · Schießstand, keine Wertung. Art nur bei Bewerb/Siegerehrung gold. Platzierung „3 / 17“ ohne Punkt (#80, auch Grafik).
- **Bewerb ohne Ablauf** (Häkchen „Ablauf festlegen“ aus): Gesamtergebnis von Hand wie bei der Siegerehrung – Ringe/Punkte/Treffer mit optionalem „von max.“, bei IPSC Hit Factor (ohne Höchstwert).
  - Editor: Felder `awardResultWrap` (Gesamtringe | von max. Ringe) unter Platz/Teilnehmer.
  - Grafik: Kasten „ERGEBNIS“ (Platzierung + Gesamtergebnis) oben, Platz nicht mehr doppelt in den Eckdaten.
  - Tagebuch-Karte: Ergebnis (bzw. Platz + Ergebnis), daneben Schusszahl; ohne Ergebnis wie bisher die Schusszahl. Ansicht/Nachweis: „Ergebnis“.
  - „Ablauf festlegen“ wieder an: `awardResult`/`awardMax` werden geleert (Ergebnis kommt aus den Treffern); beim Speichern ohnehin entfernt.
- Training ohne Ablauf unverändert (kein Gesamtergebnis).
- Zurück-Taste (PR #86) und Startseite (PR #85) unverändert.
- Verifiziert lokal: Lint, 371 Unit-Tests, 104 E2E (Desktop + Pixel 7).

## Relevante Dateien
- `src/index.html`: `headerDbStatus` entfernt; `src/js/ui/editor.js`/`ui/sessions.js`: `updateGlobalCounters` samt Aufruf entfernt (#91).
- `src/js/core/model.js`: neu `getCountedShots` (0 bei nicht gezählter Art = Siegerehrung), genutzt in `core/record.js` (`summarizeRecentRecord`, `buildRecordData` Zeilen `shots`/`shotsKnown`). `getShotsFired` bleibt für die Anzeige des Eintrags.
- `src/views/editor.html` + `src/js/ui/discipline.js`: `shotCountHint`. Tests: `tests/record.test.js`, `e2e/sessionTypes.spec.js` (150 → 120 Schuss). README angepasst.
- `src/js/core/entry.js`: `compareEntriesByDate({date, ceremony, title, updatedAt}, …, ascending)`, `summarizeEntry` (Titel `name || discipline || weapon`, `highlight`); `src/js/ui/logbook.js`: `dateKey` (ceremony über `getSessionType`), Map `cards`. Tests: `tests/entry.test.js` (Sortierung), `e2e/sessionTypes.spec.js` (Runde 3/4 + Siegerehrung).
- `src/js/core/sessionType.js`: `WITHOUT_FORMAT` setzt `result: id === 'competition'` → Bewerb ohne Ablauf bekommt das Flag der Siegerehrung.
- `src/js/core/canvas/activity.js`: `drawAwardBox` Titel „ERGEBNIS“ beim Bewerb; Meta-Zeile ohne Platz, wenn `type.result`.
- `src/js/core/entry.js`: `summarizeResult` – Schusszahl als Zweitwert bei Bewerb ohne Ablauf mit Ergebnis.
- `src/js/ui/discipline.js`: `setWithFormat` leert Ergebnis beim Einschalten des Ablaufs.
- Tests: `tests/entry.test.js` („Bewerb ohne Ablauf“), `e2e/sessionTypes.spec.js` (gleichnamiger Test). README ergänzt.
- Unverändert relevant: `src/js/core/navStack.js`, `src/js/ui/navHistory.js`, `src/js/ui/backButton.js` (Zurück-Taste).

## Entscheidungen & verworfene Ansätze
- App-Kopf: keine Zähler/DB-Info mehr (Wunsch des Nutzers, irrelevant); Schuss-Summe nur noch Startseite + Nachweis.
- Siegerehrung: Schusszahl-Feld behalten (Gesamtzahl des Cups, Wunsch des Nutzers), aber aus allen Summen raus; Nachweis-Zeile zeigt keine Schusszahl. Analyse/Waffenübersicht zählten sie ohnehin nicht.
- Tagebuch: am selben Tag Siegerehrung nach den Bewerben (folgt zeitlich den Runden), dann sichtbarer Titel statt Bearbeitungszeit; Startseite „Zuletzt“ weiter nach `store.sessions` (Datum + `updatedAt`). Karte: Zeile 2 = was geschossen wurde, Wertung nie in Zeile 3. Verworfen: Art bei allen Einträgen gold (#79).
- Wiederverwendung der Siegerehrungs-Felder (`awardResult`, `awardMax`, Flag `result`) statt eigener Felder – Grafik, Tagebuch, Nachweis und Datenbereinigung (`stripUnusedFields`) greifen automatisch.
- Nur Bewerb, nicht Training ohne Ablauf (Wunsch des Nutzers).
- Bisherige gelten: ein Verlaufseintrag je Ansicht (nur bei Klick); Dialoge ohne eigenen Verlaufseintrag; Startseite Entwurf B + „Zuletzt“; Backup-Hinweis nur als Abzeichen; eigenes Firebase-Projekt je Nutzer, Verschlüsselung Pflicht, neuerer Stand gewinnt; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): „Wächter“-Verlaufseintrag, eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export, feste Navigationsleiste unten.

## Offene Punkte & bekannte Bugs
- Bewerb ohne Ablauf: Grafik-Kasten unten heißt weiterhin „NOTIZ“ (Bewerbsbericht steht darin); Ergebnis fließt nicht in die Analyse (nur Einträge mit Ablauf).
- Zurück-Taste nicht auf echtem Android (installierte PWA) geprüft; Dialog auf der Startseite + Zurück schließt die App.
- Startseite nur mit Testdaten geprüft; Tagebuch-Sortierung/Karte nur per Tests bzw. Testdaten-Screenshot geprüft.
- Siegerehrung: keine Munition wählbar; nicht mit Cup-Runden verknüpft.
- Auto-Abgleich nicht mit echtem Projekt getestet (nur Emulator); voller Abgleich liest alle Cloud-Dokumente (kein `serverTime`-Lesezeiger).
- Kein Status-Symbol im App-Kopf; Abgleich zählt nicht als Backup; ungespeicherter Editor-Entwurf beim Hintergrund-Abgleich nicht gesondert behandelt.
- Namensgleiche Stammdaten mit verschiedener ID nur gemeldet. Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen.
- Papierkorb: kein „Rückgängig“; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline (Service Worker), Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Bewerb ohne Ablauf mit Gesamtergebnis erfassen und Grafik/Tagebuch prüfen; Zurück-Taste auf dem Android-Handy testen.
- Danach: Status-Symbol im App-Kopf (`ui/cloudSync.js`, `sync.pending`), Lesezeiger über `serverTime` in `listRecords`, Abgleich als Backup werten.

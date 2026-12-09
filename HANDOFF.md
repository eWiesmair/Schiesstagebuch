# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-e8650127-lx71j5` (PR „Bewerb ohne Ablauf: Gesamtergebnis von Hand“) | **Status:** `stabil`

## Aktueller Stand
- **Bewerb ohne Ablauf** (Häkchen „Ablauf festlegen“ aus): Gesamtergebnis von Hand wie bei der Siegerehrung – Ringe/Punkte/Treffer mit optionalem „von max.“, bei IPSC Hit Factor (ohne Höchstwert).
  - Editor: Felder `awardResultWrap` (Gesamtringe | von max. Ringe) unter Platz/Teilnehmer.
  - Grafik: Kasten „ERGEBNIS“ (Platzierung + Gesamtergebnis) oben, Platz nicht mehr doppelt in den Eckdaten.
  - Tagebuch-Karte: Ergebnis (bzw. Platz + Ergebnis), daneben Schusszahl; ohne Ergebnis wie bisher die Schusszahl. Ansicht/Nachweis: „Ergebnis“.
  - „Ablauf festlegen“ wieder an: `awardResult`/`awardMax` werden geleert (Ergebnis kommt aus den Treffern); beim Speichern ohnehin entfernt.
- Training ohne Ablauf unverändert (kein Gesamtergebnis).
- Zurück-Taste (PR #86) und Startseite (PR #85) unverändert.
- Verifiziert lokal: Lint, 370 Unit-Tests, 104 E2E (Desktop + Pixel 7); Grafik per Screenshot geprüft.

## Relevante Dateien
- `src/js/core/sessionType.js`: `WITHOUT_FORMAT` setzt `result: id === 'competition'` → Bewerb ohne Ablauf bekommt das Flag der Siegerehrung.
- `src/js/core/canvas/activity.js`: `drawAwardBox` Titel „ERGEBNIS“ beim Bewerb; Meta-Zeile ohne Platz, wenn `type.result`.
- `src/js/core/entry.js`: `summarizeResult` – Schusszahl als Zweitwert bei Bewerb ohne Ablauf mit Ergebnis.
- `src/js/ui/discipline.js`: `setWithFormat` leert Ergebnis beim Einschalten des Ablaufs.
- Tests: `tests/entry.test.js` („Bewerb ohne Ablauf“), `e2e/sessionTypes.spec.js` (gleichnamiger Test). README ergänzt.
- Unverändert relevant: `src/js/core/navStack.js`, `src/js/ui/navHistory.js`, `src/js/ui/backButton.js` (Zurück-Taste).

## Entscheidungen & verworfene Ansätze
- Wiederverwendung der Siegerehrungs-Felder (`awardResult`, `awardMax`, Flag `result`) statt eigener Felder – Grafik, Tagebuch, Nachweis und Datenbereinigung (`stripUnusedFields`) greifen automatisch.
- Nur Bewerb, nicht Training ohne Ablauf (Wunsch des Nutzers).
- Bisherige gelten: ein Verlaufseintrag je Ansicht (nur bei Klick); Dialoge ohne eigenen Verlaufseintrag; Startseite Entwurf B + „Zuletzt“; Backup-Hinweis nur als Abzeichen; eigenes Firebase-Projekt je Nutzer, Verschlüsselung Pflicht, neuerer Stand gewinnt; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): „Wächter“-Verlaufseintrag, eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export, feste Navigationsleiste unten.

## Offene Punkte & bekannte Bugs
- Bewerb ohne Ablauf: Grafik-Kasten unten heißt weiterhin „NOTIZ“ (Bewerbsbericht steht darin); Ergebnis fließt nicht in die Analyse (nur Einträge mit Ablauf).
- Zurück-Taste nicht auf echtem Android (installierte PWA) geprüft; Dialog auf der Startseite + Zurück schließt die App.
- Startseite nur mit Testdaten geprüft.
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

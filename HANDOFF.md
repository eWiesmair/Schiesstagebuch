# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-963d9c67-0pi89j` (PR „Tagebuch: Sortierung am selben Tag nach Titel“) | **Status:** `stabil`

## Aktueller Stand
- **Neu – Sortierung Tagebuch:** gleiches Datum → Titel der Karte (Bewerbsname bzw. Disziplin) natürlich sortiert (`Intl.Collator` numeric, ohne Groß/klein), in Datumsrichtung (neu → alt: „Runde 4“ über „Runde 3“), danach `updatedAt`. Wert-Sortierungen (Ergebnis, Ø, HF) bei Gleichstand nach Datum. Kartendaten je Eintrag nur einmal berechnet.
- **Tagebuch-Karte Training:** Titel (Zeile 2) = Disziplin „Wertung · Distanz“ (z. B. „Fallscheiben · 200m“, IPSC nur „IPSC Minor“), Zeile 3 = Waffe · MantisX · Schießstand. Gilt auch für Bewerb ohne Name. Bewerb/Siegerehrung mit Name unverändert (Name als Titel).
- **Art-Farbe:** wieder nur Bewerb/Siegerehrung gold (`highlight: type.placement`); einheitliches Gold aus #79 zurückgenommen (Nutzer: Training grau passte).
- **Platzierung ohne Punkt:** `getPlacementParts` liefert `rank: '3'` → Tagebuch-Liste „3 / 17“, Grafik (Kopf-Spalte „PLATZIERUNG“, Aktivitäts-Kachel) ebenso; Text „Platz 3 von 17“ unverändert.
- Siegerehrung, Formular: Label „Gesamtringe“/„Gesamtpunkte“ ohne „(Gesamtwertung)“; Feldpaare mit `items-end`, Labels `truncate`. IPSC „Hit Factor (Gesamtwertung)“.
- **Siegerehrung mit Schusszahl:** `SESSION_TYPES.ceremony.shotCount = true`; Feld „Abgegebene Schuss (optional)“ (`#shotCountWrap`, jetzt unter `#awardResultWrap`, auch für Weiterbildung). Anzeige: Grafik-Eckdaten („… • 30 Schuss“), Eintrag-Details „Schuss“, Kopfzeile „N Schüsse“, Nachweis-Summe „… Schuss“. Liste: weiterhin Platz + Gesamtergebnis (keine Schusszahl).
- Siegerehrung zählt weiterhin **nicht** als Termin und nicht in der Waffenübersicht des Nachweises (nur gezählte Termine).
- Einstellungen (Status-Pillen, Cloud-Abgleich manuell/automatisch, Datenbanken, Bereinigung) unverändert.
- Verifiziert lokal: Lint, 362 Unit-Tests, 94 E2E (Desktop + Pixel 7).

## Relevante Dateien
- `src/js/core/entry.js`: `compareEntriesByDate({date,title,updatedAt}, …, ascending)`; `src/js/ui/logbook.js`: Sortierung über Map `cards`. Tests: `tests/entry.test.js` (Sortierung), `e2e/sessionTypes.spec.js` (Runde 4/3).
- `src/js/core/competition.js`: `getPlacementParts` ohne Punkt; Tests `tests/competition.test.js`, `tests/entry.test.js`, `e2e/sessionTypes.spec.js` angepasst.
- `src/js/core/entry.js`: `summarizeEntry` – `discipline` (Wertung · Distanz) als Titel bei Training/Bewerb ohne Name, `highlight` wieder da; `src/js/ui/logbook.js`: Art gold nur bei `highlight`. Tests: `tests/entry.test.js`, `tests/plates.test.js`, `tests/sensor.test.js`.
- `src/views/editor.html`: `#awardResultWrap`/`#placementFields` (`items-end`), `#shotCountWrap` verschoben.
- `src/js/ui/discipline.js`: Label `Gesamt${unit}`; Sichtbarkeit `shotCountWrap` über `cfg.shotCount`.
- `src/js/core/constants.js`: `ceremony.shotCount`; `src/js/core/model.js`: Kommentare (`getShotsFired`, `stripUnusedFields`).
- Tests: `tests/model.test.js`, `tests/entry.test.js` (Zeile „Schuss“), `e2e/sessionTypes.spec.js` (30 Schuss, Nachweis 150 statt 120 Schuss).
- Doku: README (Siegerehrung: Schusszahl, zählt zu Schuss-Summen).
- Cloud-Abgleich: `src/js/core/cloudSync.js`, `src/js/ui/cloudSync.js`, `src/js/core/db.js`, `src/js/core/journal.js`, `src/js/ui/cloud.js`; Pillen: `src/js/ui/collapsible.js`.

## Entscheidungen & verworfene Ansätze
- Sortierung am selben Tag nach sichtbarem Titel statt Bearbeitungszeit (Nutzerwunsch); Startseite („Letzte Aktivität“) und `store.sessions` weiter nach Datum + `updatedAt`.
- Tagebuch-Karte: mittlere Zeile beschreibt *was* geschossen wurde (Bewerbsname bzw. Disziplin), Waffe immer in Zeile 3 (Nutzerwunsch).
- Verworfen: Art bei allen Einträgen gold (#79) – Nutzer wollte nur den Titel angleichen.
- Schusszahl der Siegerehrung zählt zu Schuss-Summen (tatsächlich abgegeben, z. B. Extra-Bewerb bei der Ehrung); wer Cup-Runden schon als Bewerbe erfasst hat, lässt das Feld leer (sonst doppelt).
- Wiederverwendung von `shotCount`/`#shotCountWrap` statt eigenem Feld (gleiche Normalisierung 0 … 99999, gleiche Anzeigepfade).
- Status-Anzeigen in Köpfen nur über `setSectionSummary`; ausstehende Änderungen nur in der Cloud-Sektion nach erstem Abgleich.
- Bisherige gelten: eigenes Firebase-Projekt je Nutzer, E-Mail+Passwort, Verschlüsselung Pflicht, neuerer Stand gewinnt; erster Abgleich mit Daten auf beiden Seiten nie automatisch; nach Speichern nur Hochladen; interne IDs „backup“; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export.

## Offene Punkte & bekannte Bugs
- Siegerehrung: keine Munition wählbar (Schusszahl ohne Munitionsbezug); nicht mit Cup-Runden verknüpft.
- Auto-Abgleich noch nicht mit dem echten Projekt des Nutzers getestet (nur Emulator); voller Abgleich liest alle Cloud-Dokumente (kein `serverTime`-Lesezeiger).
- Kein Status-Symbol im App-Kopf; Abgleich zählt nicht als Backup; ungespeicherter Editor-Entwurf beim Hintergrund-Abgleich nicht gesondert behandelt.
- Namensgleiche Stammdaten mit verschiedener ID nur gemeldet. Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen.
- Papierkorb: kein „Rückgängig“; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline (Service Worker), Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Tagebuch auf dem Handy ansehen (Reihenfolge mehrerer Einträge eines Tages, Training mit Disziplin als Titel).
- Danach: Status-Symbol im App-Kopf (`ui/cloudSync.js`, `sync.pending`), Lesezeiger über `serverTime` in `listRecords`, Abgleich als Backup werten.

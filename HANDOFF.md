# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-963d9c67-0pi89j` (PR „Tagebuch: Wertung nicht mehr in der unteren Zeile“) | **Status:** `stabil`

## Aktueller Stand
- **Tagebuch-Sortierung (#82):** gleiches Datum → Titel der Karte (Bewerbsname bzw. Disziplin) natürlich sortiert (`Intl.Collator` numeric, ohne Groß/klein), in Datumsrichtung (neu → alt: „Runde 4“ über „Runde 3“), danach `updatedAt`. Wert-Sortierungen (Ergebnis, Ø, HF) bei Gleichstand nach Datum.
- **Tagebuch-Karte (#81):** Zeile 2 (Titel) = Bewerbs-/Cupname, bei Training (und Bewerb ohne Name) Disziplin „Wertung · Distanz“ (z. B. „Fallscheiben · 200m“, IPSC nur „IPSC Minor“); Zeile 3 = Waffe · (Distanz, falls nicht im Titel) · MantisX · Schießstand – **keine Wertung mehr** bei Bewerb/Siegerehrung (wie Training, Nutzerwunsch). Art in Zeile 1 nur bei Bewerb/Siegerehrung gold.
- **Platzierung ohne Punkt (#80):** „3 / 17“ in Liste und Grafik (Kopf-Spalte „PLATZIERUNG“, Aktivitäts-Kachel); Text „Platz 3 von 17“ unverändert.
- Siegerehrung: Schusszahl von Hand (`ceremony.shotCount`), Gesamtergebnis, Formular-Felder bündig; zählt **nicht** als Termin, Schusszahl zählt zu Schuss-Summen.
- Einstellungen (Status-Pillen, Cloud-Abgleich manuell/automatisch, Datenbanken, Bereinigung) unverändert.
- Verifiziert: Lint, 362 Unit-Tests, 94 E2E (Desktop + Pixel 7) lokal; CI grün auf #79–#83; Screenshot Tagebuch-Liste (Pixel 7) für #81 geprüft.

## Relevante Dateien
- `src/js/core/entry.js`: `summarizeEntry` (Titel `name || discipline || weapon`, `highlight: type.placement`), `compareEntriesByDate({date,title,updatedAt}, …, ascending)`.
- `src/js/ui/logbook.js`: Kartendaten einmal je Eintrag (Map `cards`), Sortierung, Art gold nur bei `highlight`.
- `src/js/core/competition.js`: `getPlacementParts` → `rank: '3'` (ohne Punkt).
- Tests: `tests/entry.test.js` (Karte, Sortierung), `tests/plates.test.js`, `tests/sensor.test.js`, `tests/competition.test.js`, `e2e/sessionTypes.spec.js` („2 / 31“, Runde 4/3).
- Doku: README (Tagebuch-Karte, -Sortierung, Siegerehrung).
- Cloud-Abgleich: `src/js/core/cloudSync.js`, `src/js/ui/cloudSync.js`, `src/js/core/db.js`, `src/js/core/journal.js`, `src/js/ui/cloud.js`; Pillen: `src/js/ui/collapsible.js`.

## Entscheidungen & verworfene Ansätze
- Tagebuch-Karte: mittlere Zeile beschreibt *was* geschossen wurde (Name bzw. Disziplin), Waffe immer in Zeile 3; Wertung nie in Zeile 3 (Nutzerwunsch). Distanz bei benannten Bewerben bleibt in Zeile 3.
- Sortierung am selben Tag nach sichtbarem Titel statt Bearbeitungszeit; Startseite („Letzte Aktivität“) und `store.sessions` weiter Datum + `updatedAt`.
- Verworfen: Art bei allen Einträgen gold (#79, in #81 zurückgenommen) – Nutzer wollte nur den Titel angleichen.
- Schusszahl der Siegerehrung zählt zu Schuss-Summen; wer Cup-Runden schon als Bewerbe erfasst hat, lässt das Feld leer (sonst doppelt). Wiederverwendung von `shotCount`/`#shotCountWrap`.
- Status-Anzeigen in Köpfen nur über `setSectionSummary`; ausstehende Änderungen nur in der Cloud-Sektion nach erstem Abgleich.
- Bisherige gelten: eigenes Firebase-Projekt je Nutzer, E-Mail+Passwort, Verschlüsselung Pflicht, neuerer Stand gewinnt; erster Abgleich mit Daten auf beiden Seiten nie automatisch; nach Speichern nur Hochladen; interne IDs „backup“; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export.

## Offene Punkte & bekannte Bugs
- Platzierung ohne Punkt und Sortierung nur per Tests geprüft, nicht per Screenshot auf dem Handy.
- Siegerehrung: keine Munition wählbar; nicht mit Cup-Runden verknüpft.
- Auto-Abgleich noch nicht mit dem echten Projekt des Nutzers getestet (nur Emulator); voller Abgleich liest alle Cloud-Dokumente (kein `serverTime`-Lesezeiger).
- Kein Status-Symbol im App-Kopf; Abgleich zählt nicht als Backup; ungespeicherter Editor-Entwurf beim Hintergrund-Abgleich nicht gesondert behandelt.
- Namensgleiche Stammdaten mit verschiedener ID nur gemeldet. Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen.
- Papierkorb: kein „Rückgängig“; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline (Service Worker), Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Tagebuch auf dem Handy ansehen (Reihenfolge eines Tages, Training-Titel, „3 / 17“).
- Danach: Status-Symbol im App-Kopf (`ui/cloudSync.js`, `sync.pending`), Lesezeiger über `serverTime` in `listRecords`, Abgleich als Backup werten.

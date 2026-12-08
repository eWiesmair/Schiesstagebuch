# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-395946c7-a51v3l` (PR #67 „Ablauf optional“) | **Status:** `stabil`

## Aktueller Stand
- **Ablauf optional** (dieser PR): Häkchen „Ablauf festlegen“ in Karte Wertung (nur Training/Bewerb, Standard an).
  - Aus: keine Treffererfassung (Treffer-Tab weg, Rückfrage wenn Treffer vorhanden), Feld „Abgegebene Schuss (optional)“ statt Runden/Schuss; IPSC-Zeit/Strafen und Hit Factor von Hand entfallen.
  - Munition, Wertungsmodus und Distanz bleiben (Distanz bei Ringen und Fallscheiben, nicht IPSC) – Nutzerwunsch „Distanz trotzdem anzeigen“.
  - Nachweis: Disziplin + Distanz, aber kein Ablauf („10 × 5“) und kein Ergebnis; Schuss nur wenn von Hand eingetragen; Platz (Bewerb) bleibt.
  - Tagebuch-Karte/Ansicht: Schusszahl als Hauptwert, kein Ablauf; Grafik = Aktivitätskarte (Distanz im Kopf, Platz · Wertung · Munition · Schuss · Stand), Bewerbsbericht erscheint dort als Notiz; Dateiname wie Training (Waffe_Distanz). Analyse ignoriert diese Einträge (wie Arten ohne Schussdaten).
- PR #68 (in `main`, hier eingemergt): Nachweis-Spalte Schuss / Ergebnis rechtsbündig inkl. Kopf (`th.tn-r`), Kopf zweizeilig `Schuss /<br>Ergebnis`, `.tn-score`; Waffenname `nowrap`, Bindestrich-Wörter in der Disziplin per `noHyphenBreak` nicht getrennt.
- Davor (stabil): Datum mit Wochentag, Schuss + Ergebnis in einer Spalte, leer ohne Treffer (PR #66); keine Summenzeile (PR #64); Terminzählung je Tag (PR #62); N/A bei Zielscheiben (PR #61); Fallscheiben (PR #60).
- Verifiziert: Lint, 284 Unit-Tests, 84 E2E-Tests (Desktop + Pixel 7; 6 übersprungen) lokal grün; Setup und Grafik per Screenshot geprüft.

## Relevante Dateien
- `src/js/core/sessionType.js`: `getSessionTypeConfig(state)` liefert bei `withFormat === false` die wirksame Art (`shooting: false`, `shotCount: true`, `noFormat: true`); `canDefineFormat`.
- `src/js/core/constants.js`: Flag `live` je Art (Munition + Distanz; Training/Bewerb).
- `src/js/core/model.js`: Feld `withFormat` (fehlt = true; nur bei Training/Bewerb false möglich); `stripUnusedFields`/`getShotsFired` über wirksame Art.
- `src/js/ui/discipline.js`: `setWithFormat` (Rückfrage bei Treffern), Sichtbarkeiten über `cfg.live`/`cfg.noFormat`; `pickDiscipline` übernimmt `withFormat`.
- `src/views/editor.html`: `#inputWithFormat`, `#formatShotCountWrap`/`#inputFormatShotCount`, `#formatDetails`.
- `src/js/core/record.js`: Zeilen über wirksame Art; `listTable` (Kopf zweizeilig, `.tn-score`), `noHyphenBreak`.
- `src/js/core/{entry,format,backup}.js`, `canvas/{header,activity}.js`: Munition/Distanz/Wertung über `live` statt `shooting`.
- `src/styles.css`: `.tn-list th.tn-r`, `.tn-list .tn-score`.
- Tests: `tests/{model,record,entry}.test.js` („ohne Ablauf“), `e2e/sessionTypes.spec.js` („Training ohne Ablauf …“).

## Entscheidungen & verworfene Ansätze
- Ohne Ablauf: keine Treffer + Schusszahl von Hand (Nutzerwahl; verworfen: Treffer behalten und nur „10 × 5“ ausblenden; ganz ohne Schusszahl).
- Eigene Eingabe `inputFormatShotCount` (gleiches Feld `shotCount`), weil `#shotCountWrap` in den nur bei benannten Arten sichtbaren Bewerbsfeldern liegt.
- Wirksame Art statt neuer Sonderfälle: alle Stellen mit `type.shooting` behandeln „ohne Ablauf“ automatisch wie Arten ohne Treffer.
- Nachweis-Spalte: Kopf nicht `nowrap`; `hyphens: manual` verworfen (Span mit `nowrap` je Bindestrich-Wort).
- Bisherige gelten: leere Zelle statt „–“/„0“ in Schuss/Ergebnis; Reihenfolge Schuss, Ergebnis, Platz; Termin-Schlüssel = Datum + Art + Name/Waffe; E2E vor `reload` per `expect.poll`; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR, Merge-Commit, Merge nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Layout-Vorschläge Nachweis (A feste Spaltenbreiten, B Umbruch an „·“, C Waffenart kürzen, D2, E, F, G): nicht gewählt, weiter verfügbar.

## Offene Punkte & bekannte Bugs
- Training ohne Ablauf: Grafik zeigt Notiz-Kasten „Keine Notiz eingetragen.“ (Training hat kein Notizfeld).
- Nachweis mit Unterschriftsspalte (30 mm): Schießstand, Bewerbsname, „.223 Rem · Langwaffe“ brechen weiter um (Abhilfe A/B/C); sehr lange Waffennamen (nowrap) verbreitern die Spalte.
- Nachweis: Arten-Chips im Dialog zählen Einträge, nicht Termine; Dokument erklärt Terminzählung nicht.
- Fallscheiben: keine Zeitnahme; bestehende Installationen erhalten den Standard-Wertungsmodus nicht automatisch; Analyse-KPIs zeigen Dezimalwerte statt Trefferquote.
- Hit Factor von Hand: Grafik-Kopf zeigt bei fehlenden Treffern Punkte 0 / Zeit „–“; „von Hand“ nicht gekennzeichnet.
- `normalizeAwardResult` liest „1.200“ als 1,2.
- Kein E2E prüft Kartenzeilen im Detail oder das Nachweis-Layout visuell.
- Unverändert offen: Siegerehrung nicht mit Cup-Runden verknüpft; Federal-SV Art.-Nr. „7141“ prüfen; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Training/Bewerb ohne Ablauf erfassen und Nachweis (PDF) prüfen; entscheiden, ob Training ohne Ablauf ein Notizfeld bekommt bzw. die Grafik ohne Notiz-Kasten auskommt.
- Optionen: Vorschläge A/B/C für Unterschriftsspalte; Zeitnahme/Trefferquote für Fallscheiben; „1.200“ als Tausenderpunkt.

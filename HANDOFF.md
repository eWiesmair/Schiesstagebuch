# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-4ffa9660-xho4qa` (PR „Nachweis-Liste: Datum/Wochentag, Schuss + Ergebnis“) | **Status:** `stabil`

## Aktueller Stand
- **Nachweis-Liste kompakter** (dieser PR, Nutzerwahl D1 + H + I aus Layout-Vorschlägen gegen Zeilenumbrüche):
  - Datum-Spalte: Datum oben, Wochentag ausgeschrieben („Mittwoch“) als `.tn-sub` darunter (`WEEKDAYS` in `core/record.js` jetzt Langform; `rows[].weekday` = „Samstag“ usw.).
  - Spalten Schuss und Ergebnis zusammengelegt: Kopf „Schuss / Ergebnis“ (ohne Ergebnisse: „Schuss“); Zeile 1 „50 Schuss“, darunter Ergebnis, dann Platz (Siegerehrung: Ergebnis oben, Platz darunter). `.tn-res` entfernt.
  - Ohne Treffer (0 Schuss) leer statt „0“ / „0 / 500“; `resultText` gibt '' bei `totalShots = 0`, außer IPSC-Bewerb mit Hit Factor von Hand. Gilt für alle Arten: Zelle ohne Inhalt bleibt leer (kein „–“, auch DryFire).
  - Geprüft per Rendering mit Nutzerdaten: ohne Unterschriftsspalte keine Umbrüche mehr; mit Spalte „Bestätigung Standaufsicht“ (30 mm) brechen Waffe/Schießstand weiter um.
- Davor (stabil): keine Summenzeile unter der Liste (PR #64); Terminzählung je Tag nach Bewerbsname bzw. Waffe (PR #62, `recordTerminKey`/`countTermine`, Nr.-Spalte mit `.tn-repeat`); N/A bei Zielscheiben (PR #61); Wertungsmodus Fallscheiben (PR #60); Nachweis-Zusammenfassung (PR #59).
- Verifiziert: Lint, 280 Unit-Tests, 82 E2E-Tests (Desktop + Pixel 7; 6 übersprungen) lokal grün.

## Relevante Dateien
- `src/js/core/record.js`: `WEEKDAYS` (Langform), `resultText` (leer ohne Treffer), `listTable` (Datum + Wochentag, kombinierte Spalte, `colspan` = 7 + Unterschrift).
- `src/styles.css`: `.tn-list`-Styles; `.tn-res` entfernt.
- `tests/record.test.js`: Datum/Wochentag, kombinierte Spalte, „ohne Treffer: weder 0 Schuss noch 0 / 500“, ohne Ergebnisse nur „Schuss“.
- Fallscheiben/N/A: `core/scoring.js`, `core/stats.js`, `core/constants.js`, `core/masterdata.js`, `ui/hits.js`, `ui/events.js`, `ui/discipline.js`.

## Entscheidungen & verworfene Ansätze
- Layout-Vorschläge an Nutzer (A feste Spaltenbreiten, B Umbruch nur an „·“/geschützte Leerzeichen, C Waffenart kürzen/weglassen, D2 Jahr kürzen, E nur Ort, F Bewerbsname über zwei Spalten, G 8 pt): nicht gewählt, weiter verfügbar.
- Leere Zelle statt „–“ in Schuss/Ergebnis (Nutzer: „nichts anzeigen und nicht 0“); Summen (Zusammenfassung, Waffen im Zeitraum) unverändert inkl. „0 Schuss“.
- Termin-Schlüssel = Datum + Art + (Bewerb/Weiterbildung: Name | Training/DryFire: Waffenname, sonst Waffenart); Folgeaktivitäten zeigen Termin-Nummer grau.
- N/A bei Ringen = Token `'N/A'` wie IPSC; Fallscheiben eigene Wertungsart (Tokens `S`/`M`).
- Bisherige gelten: Platz Hauptwert vor Ergebnis; Name ist Titel; Nachweis-Ergebnis ohne Einheit; E2E vor `reload` per `expect.poll` auf IndexedDB warten; E2E braucht vorher `npm run build`; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge, Merge nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Nachweis mit Unterschriftsspalte: Waffenname/Schießstand/„.223 Rem · Langwaffe“ brechen weiterhin um (Abhilfe: Vorschläge A/B/C).
- Nachweis: Arten-Chips im Dialog zählen Einträge, nicht Termine; Dokument erklärt die Terminzählung nicht.
- Fallscheiben: keine Zeitnahme; bestehende Installationen erhalten den Standard-Wertungsmodus nicht automatisch; Analyse-KPIs „Ø je Serie/Schuss“ zeigen Dezimalwerte statt Trefferquote.
- Kein E2E-Test prüft die Kartenzeilen im Detail (nur Unit-Tests auf `summarizeEntry`).
- Hit Factor von Hand: Grafik-Kopf zeigt bei fehlenden Treffern Punkte 0 / Zeit „–“; Grafik kennzeichnet „von Hand“ nicht.
- `normalizeAwardResult` liest „1.200“ als 1,2 (Punkt = Dezimaltrenner).
- Unverändert offen: Siegerehrung nicht mit Cup-Runden verknüpft; Federal-SV Art.-Nr. „7141“ prüfen; Import-Duplikate bei Munition unter anderem Namen; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: gedruckten Nachweis (PDF) mit neuer Datum- und Schuss/Ergebnis-Spalte prüfen; entscheiden, ob A/B/C für die Unterschriftsspalte folgen.
- Optionen: Zeitnahme für Fallscheiben; Analyse-KPIs für Fallscheiben als Trefferquote; „1.200“ als Tausenderpunkt erkennen.

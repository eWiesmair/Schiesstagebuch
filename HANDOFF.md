# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-8a150933-8mwcz8` (PR „Nachweis-Liste: Spalte Schuss / Ergebnis“) | **Status:** `stabil`

## Aktueller Stand
- **Nachweis-Liste, Spalte Schuss / Ergebnis aufgeräumt** (dieser PR, Nutzer: „sieht nicht schön aus“):
  - Bug: Kopf von „Nr.“ und „Schuss / Ergebnis“ war linksbündig, Werte rechtsbündig (`.tn-list th { text-align: left }` überstimmte `.tn-r`) → `.tn-list th.tn-r { text-align: right }`.
  - Kopf bewusst zweizeilig `Schuss /<br>Ergebnis` (ohne Ergebnisse: „Schuss“): Spalte ~81 px statt ~109 px; ohne Unterschriftsspalte brechen Schießstand, Waffe, Disziplin, Bewerbsname nicht mehr um.
  - `.tn-score` (10 px Abstand links) an Kopf und Zelle; Waffenname als `<span class="tn-nowrap">`; Wörter mit Bindestrich in der Disziplin („IPSC-Production“) per `noHyphenBreak` nicht am Bindestrich getrennt.
  - Geprüft per Rendering (Playwright, A4-Breite, Daten wie Nutzer-Screenshot) mit und ohne Unterschriftsspalte.
- Davor (stabil): Datum mit Wochentag, Schuss + Ergebnis in einer Spalte, leer ohne Treffer (PR #66); keine Summenzeile (PR #64); Terminzählung je Tag (PR #62); N/A bei Zielscheiben (PR #61); Wertungsmodus Fallscheiben (PR #60); Nachweis-Zusammenfassung (PR #59).
- Verifiziert: Lint, 281 Unit-Tests, 82 E2E-Tests (Desktop + Pixel 7; 6 übersprungen) lokal grün.

## Relevante Dateien
- `src/js/core/record.js`: `listTable` (Kopf zweizeilig, `.tn-score`, Waffenname nowrap), `noHyphenBreak`; `WEEKDAYS`, `resultText` unverändert.
- `src/styles.css`: `.tn-list th.tn-r`, `.tn-list .tn-score`.
- `tests/record.test.js`: Klassen `tn-score` in Erwartungen; neuer Test „Waffenname und Wörter mit Bindestrich ohne Umbruch“.

## Entscheidungen & verworfene Ansätze
- Reihenfolge in der Zelle bleibt (Nutzerwahl PR #66): erste Zeile Schuss, darunter Ergebnis, dann Platz; ohne Schuss rückt Ergebnis nach oben.
- Kopf nicht `nowrap` (würde Spalte verbreitern und andere Spalten umbrechen lassen).
- `hyphens: manual` verworfen: verhindert keinen Umbruch an echten Bindestrichen; stattdessen Span mit `nowrap` je Bindestrich-Wort (Text bleibt unverändert, kein U+2011).
- Layout-Vorschläge an Nutzer (A feste Spaltenbreiten, B Umbruch nur an „·“, C Waffenart kürzen/weglassen, D2 Jahr kürzen, E nur Ort, F Bewerbsname über zwei Spalten, G 8 pt): weiter verfügbar.
- Leere Zelle statt „–“ in Schuss/Ergebnis; Summen (Zusammenfassung, Waffen im Zeitraum) inkl. „0 Schuss“.
- Termin-Schlüssel = Datum + Art + (Bewerb/Weiterbildung: Name | Training/DryFire: Waffenname, sonst Waffenart); Folgeaktivitäten zeigen Termin-Nummer grau.
- Bisherige gelten: Platz Hauptwert vor Ergebnis; Nachweis-Ergebnis ohne Einheit; E2E vor `reload` per `expect.poll` auf IndexedDB warten; E2E braucht vorher `npm run build`; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge, Merge nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Nachweis mit Unterschriftsspalte (30 mm): Schießstand, Bewerbsname, „.223 Rem · Langwaffe“, „(Minor)“ brechen weiter um (an Leerzeichen); Abhilfe: Vorschläge A/B/C.
- Sehr lange Waffennamen (nowrap) können die Spalte verbreitern.
- Nachweis: Arten-Chips im Dialog zählen Einträge, nicht Termine; Dokument erklärt die Terminzählung nicht.
- Fallscheiben: keine Zeitnahme; bestehende Installationen erhalten den Standard-Wertungsmodus nicht automatisch; Analyse-KPIs „Ø je Serie/Schuss“ zeigen Dezimalwerte statt Trefferquote.
- Kein E2E-Test prüft die Kartenzeilen im Detail; keiner prüft das Nachweis-Layout visuell.
- Hit Factor von Hand: Grafik-Kopf zeigt bei fehlenden Treffern Punkte 0 / Zeit „–“; Grafik kennzeichnet „von Hand“ nicht.
- `normalizeAwardResult` liest „1.200“ als 1,2 (Punkt = Dezimaltrenner).
- Unverändert offen: Siegerehrung nicht mit Cup-Runden verknüpft; Federal-SV Art.-Nr. „7141“ prüfen; Import-Duplikate bei Munition unter anderem Namen; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Nachweis am Handy/PDF prüfen (Spalte Schuss / Ergebnis, Umbrüche); entscheiden, ob A/B/C für die Unterschriftsspalte folgen.
- Optionen: Zeitnahme für Fallscheiben; Analyse-KPIs für Fallscheiben als Trefferquote; „1.200“ als Tausenderpunkt erkennen.

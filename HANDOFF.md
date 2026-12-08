# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `main` = `740a66b` (inkl. PR #64; veröffentlicht, CI + Deploy grün) | **Status:** `stabil`

## Aktueller Stand
- **Keine Summenzeile unter der Liste** (PR #64; Nutzer: „steht ja oben schon“): Zeile „Summe: x Termine (…)“ samt Schuss-Summe entfällt (davor PR #63: nur „zzgl. x Siegerehrungen“ entfernt); Termine, Arten und Schuss nur in der Zusammenfassung oben. Siegerehrungen bleiben in der Liste (Nr. „–“), Dialog-Zähler „+ x Siegerehrung(en)“ bleibt (Nutzerwunsch).
- **Nachweis-Terminzählung** (PR #62, vom Nutzer bestätigt, `recordTerminKey`/`countTermine` in `core/record.js`): mehrere Aktivitäten am selben Tag = ein Termin, außer andere Art, beim Bewerb/Weiterbildung anderer Name (ohne Groß-/Kleinschreibung), bei Training/DryFire andere Waffe (ohne Waffenname: Waffenart `weaponIcon`). Gleiche Waffe mit anderer Distanz/Disziplin zählt nicht extra.
  - Gilt für Zusammenfassung (Termine, Arten),  Monatsband, Waffenübersicht (Termine je Waffe), Modal-Zähler, Nachweis-Seite und Startseite („x Termine in 12 Mon.“); Schuss weiter Summe aller Aktivitäten.
  - Liste: Nr. = Termin-Nummer; weitere Aktivitäten desselben Termins tragen dieselbe Nummer grau (`.tn-repeat`); Siegerehrung „–“.
  - Hinweis im Nachweis-Dialog (Art) ergänzt; Arten-Chips zählen weiterhin Einträge.
  - Text „Ergebnisse dienen nur der Information.“ unter dem Nachweis entfernt (PR #62, `.tn-note` gelöscht).
- Davor (stabil): N/A bei Zielscheiben (PR #61), Wertungsmodus Fallscheiben (PR #60), Nachweis-Zusammenfassung (PR #59), einheitliche Tagebuch-Karten, Hit Factor von Hand, Siegerehrung-Höchstwert, Scheibenarten Präzision/Duell/LP, Arten DryFire/Weiterbildung/Siegerehrung.
- Verifiziert: Lint, 279 Unit-Tests, 82 E2E-Tests (Desktop + Pixel 7; 6 übersprungen) lokal grün.

## Relevante Dateien
- `src/js/core/record.js`: `recordTerminKey`, `countTermine`, `buildMonthStrip`/`summarizeRecentRecord`/`buildRecordData` (Zeilen mit `terminKey`, `nr`, `repeat`), `listTable` (Nr.-Spalte, keine Summenzeile; `ceremonyText`/`describeTypeBreakdown` entfernt), `buildRecordHtml` (ohne Hinweistext).
- `src/styles.css`: `.tn-repeat` statt `.tn-note`, `.tn-sum` entfernt; `src/views/dialogs.html`: Hinweis zur Terminzählung.
- Tests: `tests/record.test.js` („mehrere Aktivitäten am selben Tag …“, keine „Summe:“), `e2e/record.spec.js` (2 Trainings gleicher Tag/Waffe = 1 Termin, KPI), `e2e/sessionTypes.spec.js` (Arten in der Zusammenfassung, keine Summe).
- Fallscheiben/N/A: `core/scoring.js`, `core/stats.js`, `core/constants.js`, `core/masterdata.js`, `ui/hits.js`, `ui/events.js`, `ui/discipline.js`; Tests `tests/plates.test.js`, `e2e/plates.spec.js`, `e2e/session.spec.js`.

## Entscheidungen & verworfene Ansätze
- Termin-Schlüssel = Datum + Art + (Bewerb/Weiterbildung: Name | Training/DryFire: Waffenname, sonst Waffenart) (Nutzerwunsch). Bewerb mit gleichem Namen, aber anderer Waffe = ein Termin. „Art“ beim Training als Art der Aktivität bzw. Waffenart gedeutet.
- Folgeaktivitäten eines Termins zeigen die Termin-Nummer grau statt leer (auch nicht benachbarte Zeilen eindeutig zuordenbar).
- N/A bei Ringen nutzt dasselbe Token `'N/A'` (`IPSC_NOT_SCORED`) wie IPSC: kein neues Datenformat, Grafik/Ansicht/CSV ohne Sonderfall.
- Fallscheiben als eigene Wertungsart statt Ringmodus mit Höchstwert 1 (klare Tasten S/M, Einheit „Treffer“, eigene Kennzahlen).
- Tokens `S`/`M` und Kachelfarben von IPSC-Stahl übernommen (Nutzerwunsch: „wie Stahlziele bei IPSC“); Fehler ohne Strafpunkte, keine Zeit/kein Hit Factor.
- Wechsel Ringe ↔ Fallscheiben leert Treffer und Ablauf (wie Ringe ↔ IPSC).
- Bisherige gelten: Platz Hauptwert vor Ergebnis; Name ist Titel; Nachweis-Ergebnis ohne Einheit; Scheibenart Unterart von `targetType: 'target'`; LP-Mitte = `X` (11); Analyse nur Training/Bewerb; E2E vor `reload` per `expect.poll` auf IndexedDB warten; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge, Merge nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Nachweis: Arten-Chips im Dialog zählen Einträge, nicht Termine (Zahlen weichen bei mehreren Aktivitäten je Tag von der Termin-Zahl ab); Dokument erklärt die Terminzählung nicht.
- Fallscheiben: keine Zeitnahme; bestehende Installationen erhalten den Standard-Wertungsmodus nicht automatisch; Analyse-KPIs „Ø je Serie/Schuss“ zeigen bei Fallscheiben Dezimalwerte statt Trefferquote.
- Kein E2E-Test prüft die Kartenzeilen im Detail (nur Unit-Tests auf `summarizeEntry`).
- Hit Factor von Hand: Grafik-Kopf zeigt bei fehlenden Treffern Punkte 0 / Zeit „–“; Grafik kennzeichnet „von Hand“ nicht.
- `normalizeAwardResult` liest „1.200“ als 1,2 (Punkt = Dezimaltrenner).
- Scheibenarten-Icons auf echten Geräten unverifiziert; Bearbeiten eines genutzten Modus übernimmt Scheibenart/Höchstwert ohne Rückfrage; Analyse-KPI „× Innenzehner (X)“ ohne Scheibenart.
- Unverändert offen: Siegerehrung nicht mit Cup-Runden verknüpft; Federal-SV Art.-Nr. „7141“ prüfen; Import-Duplikate bei Munition unter anderem Namen; 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: gedruckten Nachweis (PDF) ohne Summenzeile prüfen.
- Nutzer: N/A bei einer Zielscheiben-Aktivität auf dem Handy testen.
- Nutzer: in Stammdaten Wertungsmodus „Fallscheiben“ anlegen, auf dem Handy erfassen und Grafik prüfen.
- Optionen: Zeitnahme für Fallscheiben; Analyse-KPIs für Fallscheiben als Trefferquote; „1.200“ als Tausenderpunkt erkennen.

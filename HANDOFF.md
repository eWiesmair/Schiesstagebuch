# HANDOFF
- **Datum:** 2026-12-18 | **Branch/Tag:** `claude/nifty-cerf-3xzl4x` (PR „Ballistik Phase 2 · Schusstafel als Bild und Druck“, Basis main nach #165) | **Status:** `stabil`

## Aktueller Stand
- **Ballistik Phase 2 komplett** (Entscheidungen 1A–5A umgesetzt; 6A → Phase 4).
- **Neu: PR 3 – Schusstafel als Bild und Druck** (5A).
  - Rechner › Schusstafel: Knöpfe `#btnBalShareTable` „Bild teilen“ und `#btnBalPrintTable` „Drucken“.
  - Inhalt (`core/ballistics/dopeCard.js` `buildDopeCard`): Titel = Kombination; Kopf: Fleck, Wetter (°C, hPa, Feuchte nur wenn eingegeben; Quelle „Fleck-Wetter“/„online HH:MM“), Wind (Text aus `windText`) bzw. „kein Wind“, Winkel ≠ 0, Datum TT.MM.JJJJ. Spalten: m · Höhe Kl. · Höhe mrad/MOA · Seite Kl. · je 1 m/s mrad/MOA · m/s · J (Turm-Werte, Zero-Stop „+“ mit Fußzeilen-Hinweis).
  - „je 1 m/s“ = |Seite bei 1 m/s von 3 Uhr − Seite ohne Wind| (nur Wind, ohne Drall-Abdrift); dafür rechnet `currentDopeCard()` in `ui/ballistics.js` beim Tippen bis zu zwei Zusatz-Flugbahnen.
  - Bild: Canvas 1080 px breit, synchron per `toDataURL` erzeugt (iPhone verlangt Teilen direkt nach dem Tippen); Handy (`pointer: coarse` + `navigator.canShare`) → Teilen-Menü, sonst/bei Fehler Download + Toast. Dateiname `JJJJ-MM-TT_Schusstafel_<Kombination>.png`.
  - Druck: `#balPrintSheet` (in `views/dialogs.html`, Body-Kind) mit `dopeCardHtml`; Body-Klasse `print-dope` blendet beim Drucken alles andere aus; Karte 128 mm breit oben auf A4, gestrichelte Schnittkante; `afterprint` räumt auf, Titel = Dateiname (PDF-Vorschlag).
  - Verifiziert lokal: Lint, 696 Unit-Tests, E2E 194/194 (Desktop: PNG-Download 1080 px; Pixel 7: Teilen nachgebildet; Druck mit `emulateMedia('print')`). Echter Druck/Teilen am Handy nicht geprüft.
- **#165:** Wetter per Knopf (Open-Meteo, Standort ~1 km gerundet, nur Werte gespeichert) + Feld Luftfeuchte. Nicht live gegen Open-Meteo geprüft (Host in der Claude-Cloud gesperrt).
- **#164:** Absehen-Grafik (`reticleDraw.js`: VPA-2, VCO-1, Hilfsraster, X = Stelle aufs Ziel; Vollbild mit Zoom; Optik-Vorschau).
- **#163:** Rechner + Schusstafel. **#162:** Kombinationen + Rechenkern (G1/G7, RK4, gegen py-ballisticcalc geprüft). **#161:** Funktion „Ballistik“, Optiken, Laufdaten, Munition-Ballistik. **#160:** Phase 0.

## Relevante Dateien
- `src/js/core/ballistics/dopeCard.js` (neu): `buildDopeCard`, `dopeCardFilename`, `dateText`/`isoDate`, `layoutDopeCard`/`renderDopeCardTo` (`DOPE_PNG`), `dopeCardHtml`.
- `src/js/ui/ballistics.js`: `currentDopeCard`, `shareDopeCard`, `printDopeCard`; `src/js/ui/export.js`: `dataUrlToBlob` jetzt exportiert.
- `src/views/ballistics.html` (Knöpfe + Hinweis), `src/views/dialogs.html` (`#balPrintSheet`), `src/styles.css` (`.dope-card`, `@media print` `body.print-dope`).
- `src/js/core/ballistics/weather.js` (#165), `reticleDraw.js` (#164), `hold.js` (Ausgabe, Raster, `sanitizeCalcState`).
- Tests: `tests/ballisticsDopeCard.test.js` (neu), `e2e/ballistics.spec.js` (Test „Schusstafel als Bild und zum Drucken …“).
- Doku: README (Ballistik-Absatz, Dateibaum).

## Entscheidungen & verworfene Ansätze
- **Phase 2 (Nutzer, 1A–6A):** 1 Absehen klein + Vollbild; 2 Hilfsraster für eigene Absehen; 3 Wetter nur beim Tippen, Standort gerundet, nichts außer Werten gespeichert; 4 Wind des Dienstes nur anzeigen, Stärke optional; 5 Tafel als Bild **und** Druck mit Kopfzeile + „je 1 m/s“; 6 Sensoren/Coriolis/aerodynamischer Sprung → Phase 4.
- Tafel-Ausgabe: Spalte „Seite Kl.“ statt „Wind-Klicks“ (enthält auch Drall-Abdrift, wie die Tafel am Schirm); „je 1 m/s“ in der Einheit der Optik mit 2 Nachkommastellen. Keine neuen Daten gespeichert → DB/Backup/Sync unverändert.
- Druck über eigenes Body-Kind + Body-Klasse (wie `printRecord`), keine eigene Vorschau-Seite.
- X-Semantik: Ziel kommt auf das X; Kombiniert ohne Höhe im Absehen. Tafel zeigt Turm-Werte; Eingaben nur gerätebezogen (`ballisticsCalc`); Luftdruck am Ort; Vorzeichen `upMrad`/`rightMrad` + = hoch/rechts; Wind 3 Uhr = von rechts.
- **Nutzer-Waffen:** Ruger Precision Rifle .22 lr + Paragon (VPA-2, kein Zero-Stop, kal. 10×); AR15 + Constantine (VCO-1); Steiner Ranger 6 (4A-I) auf geplantem Jagdgewehr.
- Bisherige gelten: Datenkonsistenz-Test nie abschwächen; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen; nur erfundene Testdaten.

## Offene Punkte & bekannte Bugs
- Teilen/Drucken der Tafel und „Wetter holen“ noch nicht am echten Handy geprüft (Nutzer bitten).
- VPA-2-Feinmaße geschätzt; VCO-1 Wind-Punkte und Entfernungsmesser nicht gezeichnet.
- Herstellertafeln der Nutzer-Munition fehlen; Miller für Rundkopf-Blei nur grob.
- Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung auch auf main; in der CI grün.
- Vorlage-Namen „Schnellfeuer …“ (Datei) ≠ eingebaut „Duell …“; „Ringwertung“ aus Vorlage ohne Scheibe → „Scheibe fehlt“.
- Mehrbenutzer: Regeln an eine `uid` gebunden; Kontowechsel im selben Browser lädt lokale Daten ins neue Konto.
- MantisX: Einheiten `rw`/`mr`/„Angle“ nicht am echten Export geprüft; ältere Versionen verwerfen `mantisShots`/`laser`/`laserShots` beim Neuspeichern.
- **Git-Historie enthält alte echte Werte** – Nutzerentscheid offen.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Schnappschuss vor Import, „Rückgängig“ im Lösch-Hinweis, Geräte-Link/QR am Handy, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Phase 3 (Truing: V0/BC aus echten Treffern abgleichen) – erst Konzept-Karte zeigen, Bau nach Freigabe.

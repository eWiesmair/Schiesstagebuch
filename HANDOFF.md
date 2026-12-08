# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-eeb478cd-lpmbkn` (PR #51 gegen `main` = `a51c1dc`) | **Status:** `stabil` (lokal alle Tests grün; Merge nach grüner CI)

## Aktueller Stand
- **Munition erweitert** (neu): Felder `product` (Produktlinie), `velocityClass` (`subsonic|standard|high|hyper`), `velocity` + `velocityUnit` (`fps|m/s`), `packSize`, `articleNo`, `lotNo` zusätzlich zu Hersteller, Kaliber, Geschosstyp, Gewicht, Bemerkung.
  - Bezeichnung: „Hersteller Produktlinie Kaliber Gewicht Typ Kürzel (Los …)“, z. B. „SK Rifle Match .22 LR SV (Los 19260/23554)“; Kürzel (SV/HV/…) entfällt, wenn Produktlinie/Typ die Klasse schon nennt.
  - Gewicht zusätzlich in g, V0 mit Umrechnung fps↔m/s; Zusatzangaben (`describeAmmoDetails`) in Stammdaten-Liste, Formular-Vorschau und Setup-Auswahl (`#ammoInfo`).
  - Beim Bearbeiten „Als neue Munition speichern“ (`#btnAmmoFormSaveCopy`) → neuer Datensatz, z. B. neues Los; gleiche Bezeichnung wird abgelehnt.
  - Sanitizer akzeptiert Importschreibweisen („HV“, „High Velocity“, „1,130 FPS“, „378 m/s“, „500 Stk“); ältere Datensätze erhalten leere neue Felder.
- Importdatei für den Munitionsbestand des Nutzers (10 Sorten, Stammdaten-Format) erzeugt und übergeben, **nicht committet** (persönlicher Bestand).
- Davor (stabil): Stammdaten teilen (PR #50), Direkt-Sync am Handy aus (PR #49), Backup-Bereiche klappbar (PR #45), Über die App (PR #46), Stammdaten über IDs (PR #38).
- Verifiziert lokal: Lint, 239 Unit-Tests, 72 E2E-Tests (Desktop + Pixel 7; 6 übersprungen wie bisher); Formular-Screenshot Pixel 7 geprüft.

## Relevante Dateien
- `src/js/core/ammo.js`: `AMMO_VELOCITY_CLASSES` (label/option/short/pattern), `normalizeVelocityClass`, `normalizeVelocity`, `normalizeVelocityUnit`, `formatVelocity`, `normalizePackSize`, `formatBulletWeightGrams`, `buildAmmoLabel`, `describeAmmoDetails`, `sanitizeAmmoRecord`.
- `src/js/ui/ammo.js`: `AMMO_FORM_FIELDS` (Feld↔Input), `writeAmmoForm`, `saveAmmoForm({ asNew })`, Datalists Hersteller/Produktlinie/Typ.
- `src/views/master.html`: Munitionsformular (neue Felder, Los-Hinweis, Kopie-Knopf).
- `src/js/core/constants.js`: `COMMON_AMMO_MANUFACTURERS`, erweiterte `COMMON_BULLET_TYPES`.
- Tests: `tests/ammo.test.js`, `e2e/ammo.spec.js` (alle Felder, neues Los, Import mit HV/SV, Setup-Info).
- README: Funktionsliste Munition.

## Entscheidungen & verworfene Ansätze
- Los gehört zur Bezeichnung: je Los eigener Datensatz, Trainings behalten ihr Los; Los nur im Feld (ohne Bezeichnung) verworfen, da Eindeutigkeit/Namensabgleich (Share-Import, Altbestand) am Namen hängen.
- E2E: vor `page.reload()` per `expect.poll` auf den IndexedDB-Stand warten – Formulare schließen vor dem asynchronen Speichern (CI-Fehler Pixel 7 in PR #51).
- Kurze Optionstexte in der Klassen-Auswahl („Standard (SV)“), lange wurden am Handy abgeschnitten.
- Importdatei nur mit aufgedruckten Angaben (+ Klassenzuordnung Federal 510 = HV, SK Rifle Match = SV, CCI Mini Mag 100 Stk.).
- Bisherige gelten: Waffen/Schützendaten nicht teilbar; Share-Import Datei maßgeblich, Voll-Import überschreibt nichts; Direkt-Sync nur PC; `dist/` nicht committen; je Thema ein PR, Merge-Commit, kein Auto-Merge, Merge nur bei grüner CI; HANDOFF als letzter PR-Commit.

## Offene Punkte & bekannte Bugs
- Nutzer prüfen: Federal-SV Art.-Nr. „7141“ (Foto unscharf), HV/SV-Zuordnungen, fehlende Gewichte/V0 (SK, Geco, S&B).
- Import erzeugt Duplikate, wenn der Nutzer gleiche Munition schon unter anderem Namen hat (Trainings bleiben am alten Datensatz).
- Analyse wertet Munitionsfelder (HV/SV, Los) noch nicht aus; keine Bestandsführung (Stückzahl nur Packungsgröße).
- Stammdaten teilen / „Über die App“ auf echten Geräten unverifiziert; Share-Import löscht nichts; Direkt-Sync am Handy abgeschaltet.
- Unverändert offen: 2× „Speichern“ in Android-Chrome; abgelehnter Mehrfach-Download sperrt Tab; Escape schließt Schießstand-Formular nicht; Datumsfelder folgen Systemsprache; „Letzte 12 Monate“ meist 13 angebrochene Monate; E2E ohne Offline, Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: nach Deploy Importdatei über Backup → „Stammdaten teilen“ → Import einspielen, Angaben prüfen/ergänzen.
- Optionen: Analyse nach Munition/Los; Munitionsbestand (Zu-/Abgang je Training); Sammel-Zuordnung unverknüpfter Namen.

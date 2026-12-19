# HANDOFF
- **Datum:** 2026-12-19 | **Branch/Tag:** `claude/youthful-edison-dmuepj` (PR „Feld-Anordnung“, Basis main nach #199) | **Status:** `stabil`

## Aktueller Stand
- **Neu: Formularfelder einheitlich (Umbau Stammdaten ②, Nutzer F3 A):**
  - `styles.css`: `.field-label` einzeilig (`truncate`), `.field-affix` + `.field-suffix` (Einheit im Feld, Eingabe `pr-12`), `.field-hint` (Erklärung unter dem Feld), `.field-off` (graut `.field-input`/`.field-suffix`/`.field-dim` aus, Hinweis heller).
  - `ui/dom.js` `setFieldOff(wrap, off)`: Klasse + `disabled` für alle Eingaben im Bereich. Werte bleiben im Feld; `sanitizeOptic` verwirft sie beim Speichern wie bisher.
  - Optik: Zeile „Vergrößerung [von] – [bis ×]“ (aria-labels); „Kalibriert bei“ (nur bei SFP), „Verstellweg über Null“ (nur mit Zero-Stop), „Name des Absehens“ (nur ohne Katalog) ausgegraut statt ausgeblendet; `.optic-unit-suffix` zeigt mrad/MOA.
  - Munition/Kombination/Scheibe: Einheiten im Feld (Einheit für Screenreader als `sr-only` in der Beschriftung), Zusätze darunter; Munition V0 und Los-Nr. ganze Zeile. Waffe/Schütze: Zusatz als Hinweis; Schütze/Verein PLZ | Ort zweispaltig.
  - Wertungsmodus: Scheibe + „X-Anzahl“ außerhalb Ringwertung ausgegraut („nur bei Ringwertung“), Vorschau bleibt. Scheibe: „Wertung der Innenzone“ ohne Ø ausgegraut.
  - Verifiziert: Lint, 810 Unit-Tests, E2E 245 + 1 übersprungen; per Skript bei 360 px keine abgeschnittene Beschriftung in 10 Formularen; Screenshots vorher/nachher.
- **#199 Vorschlagsliste unter dem Feld (①):** `ui/suggest.js` + `core/suggest.js` statt `<datalist>` (`data-suggest="<datalist-id>"`, 8 Felder); Escape schließt erst die Liste.
- **#198** Code-Analyse auf Stand nach #197. **#197** Kleinkram (Vorlage-Hinweis im Abgleich-Dialog, „Aktivität“ → „Eintrag“). **#196** Zurück-Taste auf der Startseite schließt offene Fenster (`guardModal`/`guardBack` in `ui/navHistory.js`).
- **#195** Cloud-Abgleich ohne automatische Entscheidung bei Strittigem (Journal-Basis `c`, `compareSyncState`, `core/cloudPlan.js`, Dialog „Cloud abgleichen“, ⚠N, Hochladen mit Prüfung per Transaktion). **#194** Abgleich-Dialog Stammdaten-Datei/Vorlage. **#193** 3.4 Dialoge (`ui/modal.js`). **#192** Abgleich-Dialog JSON-Backup.
- Früher: #191 Scheiben-Kaliber, #190 Exporte, #189 PNG-Speichern, #188 `bind…Events`, #184–#187 Pakete B/C/E/D, #182/#183 Löschen, #179 Schnappschuss vor Import, Ballistik Phase 0–3.

## Relevante Dateien
- `src/styles.css` (Feld-Bausteine), `src/js/ui/dom.js` (`setFieldOff`), `src/views/master.html`, `src/views/proof.html` (Platzhalter).
- `src/js/ui/master/optics.js` (`updateOpticFormVisibility`), `profiles.js` (`renderProfileFormButtons`), `targets.js` (`renderFormState`).
- `e2e/ballistics.spec.js`, `e2e/master.spec.js`, `e2e/plates.spec.js` (ausgegraut statt ausgeblendet).
- `src/js/ui/suggest.js`, `core/suggest.js`, `tests/suggest.test.js` (Vorschlagsliste).
- `core/masterRemoval.js` `planMasterRemoval` (Quelle für „Verwendet in“ in ③); `ui/master/*.js`, `ui/proof.js` (Formulare für ③).
- Doku: README (Abschnitte „Vorschläge“, „Formularfelder“), `docs/Code-Analyse.md` (3.5: ① ✅, ② ✅).

## Entscheidungen & verworfene Ansätze
- **Umbau Stammdaten (Nutzer 2026-12-19, ersetzt Code-Analyse 3.5):**
  - F1 A: eigene Detailseite je Datensatz; „Bearbeiten“ auf derselben Seite; Zurück: Bearbeiten → Details → Liste.
  - F2 A: alle 9 Listen + Schütze; gemeinsamer Formular-Baustein.
  - F3 A: Feld-Regel (umgesetzt).
  - F4 A: Vorschlagsliste (umgesetzt).
  - G1 A: Liste nur „›“; ✎/× entfallen; Löschen auf der Detailseite.
  - G2 A: nach Speichern zurück zu den Details, mit Hinweis.
  - G3 A: Rückfrage „Änderungen verwerfen?“.
  - G4 A: „Verwendet in“ (Waffe/Munition: Kombinationen + Anzahl Einträge; Optik: Kombinationen; Scheibe: Wertungsmodi; Wertungsmodus/Schießstand: Anzahl Einträge), zuklappbar, standardmäßig zu.
  - 3 PRs: ① ✅ → ② ✅ → ③.
  - Entwurf (privat): https://claude.ai/artifact/U5WozX4WpqnmYah7xv7rRi
- Ein-/Ausblenden bleibt nur bei Schaltern, die einen ganzen Abschnitt steuern (Scheibe „Maßstabsgetreu“, Munition „Ballistik“, Waffe „Läufe“); einzelne abhängige Felder werden ausgegraut.
- Einheit im Feld statt in der Beschriftung. Verworfen: Einheit in Klammern in der Beschriftung (diese brach in halben Spalten zweizeilig um, und die Felder standen versetzt).
- Abgleich (Nutzer 2026-12-19): keine automatische Entscheidung bei Backup/Datei/Vorlage/Cloud; Löschungen nie vorausgewählt; Cloud D1–D4 je A. Verworfen: „neuester gewinnt“ automatisch; Fenster öffnet sich von selbst; Backdrop-Klick schließt.
- Gelten weiter: neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`; Escape = Zurück-Taste; Datenkonsistenz-Test nie abschwächen; je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- **Umbau Stammdaten ③** (Detailseite + Formular-Baustein) offen.
- Kombination: Auswahlfelder (Waffe/Kaliber/Optik/Munition) schneiden bei 360 px den Text ab; das bestand schon vorher und ist für ③ vorgemerkt.
- Lange Platzhalter (Name/Bemerkung) können abgeschnitten werden; die störendsten sind gekürzt.
- Am echten Handy nicht geprüft: Vorschlagsliste, Feld-Anordnung, Abgleich-Dialoge, ⚠N, Zurück-Taste, PNG-Teilen, Toast-Rückgängig, „Wetter holen“, Kontowechsel. Cloud ist nur gegen den Emulator getestet.
- Cloud: Ältere App-Versionen gleichen weiter nach „neuester gewinnt“ ab. Für übernommene Cloud-Stände gibt es kein Rückgängig. Kombinationen werden im Cloud-Dialog ganz ersetzt. „Abbrechen“ lässt Wartendes liegen.
- Ballistik: Der Abgleich deckt nur die Höhe ab; Seite/Wind, Turm-Faktor und Chrono-Serien fehlen (Phase 4). Die Maße von VPA-2, VEP-CDR und Constantine sind genähert.
- Der Perf-Test (`e2e-perf`) scheitert in der Claude-Cloud-Umgebung, in der CI ist er grün. Die MantisX-Einheiten `rw`/`mr`/„Angle“ sind nicht am echten Export geprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Umbau Stammdaten ③:
  - Detailseite je Datensatz (read-only) mit „Bearbeiten“, „Löschen“ und „Verwendet in“ (aus `planMasterRemoval`, zugeklappt).
  - Liste nur mit „›“; „+ Neu“ öffnet direkt im Bearbeiten-Modus.
  - Zurück-Kette über `ui/navHistory.js`; Rückfrage „Änderungen verwerfen?“.
  - Gemeinsamer Formular-Baustein für `ui/master/*.js` + `ui/proof.js` (open/close/save).
  - Danach Code-Analyse 3.5 → ✅.

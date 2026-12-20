# HANDOFF
- **Datum:** 2026-12-20 | **Branch/Tag:** `claude/dreamy-hamilton-iodhr8` (PR „Untertitel Funktionen“, Basis main nach #202) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR):** Einstellungen → Zeile „Funktionen“: Untertitel „MantisX, KI-Scheibenauswertung“ → „Zusatzfunktionen ein- und ausschalten“ (`src/views/backup.html`). Grund: Seite enthält auch Laser Academy und Ballistik; Aufzählung würde mit jeder neuen Funktion länger (Nutzer: Variante C). Verifiziert: Lint, 810 Unit-Tests, `e2e/backup.spec.js`, Screenshot vorher/nachher (Pixel 7).
- **#202** Enter speichert in allen Stammdaten-Formularen (Scheiben, Wertungsmodi ergänzt); Kombination: Optik/Munition ganzzeilig (`col-span-2`). Code-Analyse (`docs/Code-Analyse.md`) vollständig erledigt.
- **#201 eigene Datensatz-Seite (Umbau Stammdaten ③, Nutzer F1/F2/G1–G4 je A):**
  - Ansicht `item` (`src/views/item.html`) + `src/js/ui/itemPage.js`. Gilt für die 9 Listen (Waffen, Optiken, Munition, Kombinationen, Scheiben, Wertungsmodi, Schießstände, Vereine, Behördenkontakte) und die Schützendaten.
  - Listenzeile = ganze Zeile als Knopf mit „›“ (`createMasterRow`, aria-label „… öffnen“); ✎/× entfallen.
  - Details (nur lesen): Angaben als `dl#itemFacts` (leere Werte ausgelassen), Grafik in `#itemExtra` (Scheibe, Absehen der Optik, Waffen-Icon), Links (Navigation/Homepage/Telefon/E-Mail).
  - „Bearbeiten“: das Formular der Liste wird in `#itemFormHost` umgehängt. Der Seitenkopf zeigt „Optik bearbeiten“ und den vollen Namen (bis 2 Zeilen); der alte Formulartitel ist per CSS ausgeblendet.
  - „+ Neu“ öffnet direkt das Formular. Speichern → Details (Hinweis wie bisher). Löschen auf der Detailseite (Sperre/Rückfrage/Rückgängig wie bisher); Schützendaten ohne Löschen.
  - Zurück (Knopf, Escape, Zurück-Taste): Bearbeiten → Details → Liste. Bei ungespeicherten Änderungen kommt die Rückfrage „Änderungen verwerfen?“ (Verwerfen / Weiter bearbeiten). Vergleich: Schnappschuss aller Feldwerte und Knopf-Klassen beim Öffnen.
  - Verlauf: `item` und `item:edit` sind eigene Einträge (`parseViewName`). Nach dem Speichern wird der Formular-Eintrag zurückgenommen (`previousView`), damit kein Eintrag doppelt im Verlauf liegt. Zurück-Taste aus geändertem Formular: `handleRecordHistory` in `ui/backButton.js` (undo + Rückfrage).
  - „Verwendet in“ (zugeklappt, Pille mit Zählung, aus `planMasterRemoval`): Waffe/Munition → Kombinationen + Anzahl Einträge; Optik → Kombinationen; Scheibe → Wertungsmodi; Wertungsmodus/Schießstand → Anzahl Einträge; sonst keine Box.
  - Vereine: in der Liste Mitgliedsnummer · Adresse.
- **#200** Feld-Anordnung (②): `.field-affix`/`.field-suffix`/`.field-hint`/`.field-off`, `setFieldOff` (ausgrauen statt ausblenden).
- **#199** Vorschlagsliste (①): `ui/suggest.js` statt `<datalist>`.
- **#198** Code-Analyse. **#197** Kleinkram. **#196** Zurück-Taste auf der Startseite. **#192–#195** Abgleich-Dialoge (Backup, Datei/Vorlage, Cloud). **#193** 3.4 Dialoge (`ui/modal.js`).
- Früher: #191 Scheiben-Kaliber, #190 Exporte, #188 `bind…Events`, #184–#187 Pakete B/C/E/D, #182/#183 Löschen, Ballistik Phase 0–3.

## Relevante Dateien
- `src/js/ui/itemPage.js`: `registerRecordKind(def)` mit kind, label, newTitle, formId, find, title, facts, extra?, open, close, remove?, canRemove?, listView ('master'), header.
  - Weitere Funktionen: `openRecord`, `newRecord`, `openRecordEditor`, `cancelRecordEdit`, `recordBack`, `recordSaved`, `recordRemoved`, `handleRecordHistory`, `renderItemPage`.
- `src/views/item.html`; `src/styles.css` (`#itemFormHost [id$="FormTitle"]`).
- `src/views/backup.html`: Einstellungen-Übersicht (Hub) + Seite „Funktionen“ (MantisX, Laser Academy, Ballistik, KI-Scheibenfoto).
- `src/views/master.html` (Kombination: Optik/Munition `col-span-2`), `ui/master/targets.js` + `profiles.js` (Enter speichert), `e2e/master.spec.js`.
- `ui/master/*.js` + `ui/proof.js`: je Art `…Facts()` und Anmeldung. Formulare schließen über `recordSaved`/`cancelRecordEdit`.
- `ui/master/common.js`: `createMasterRow`, `contactLinks`, `confirmRemoveMaster` (ruft `recordRemoved`).
- `ui/navHistory.js` (`previousView`), `ui/settingsNav.js` (`parseViewName`), `ui/editor.js` (VIEWS/`switchView`), `ui/events.js` (Escape → `recordBack`), `ui/backButton.js`.
- E2E: `e2e/helpers.js` (`openItem`/`editItem`/`removeItem`/`backToList`); angepasst: master, ammo, masterRefs, record, trash, ballistics, `e2e-firebase/cloud.spec.js`.
- Doku: README (Absatz „Datensätze – eigene Seite“), `docs/Code-Analyse.md` (3.5 ✅).

## Entscheidungen & verworfene Ansätze
- **Umbau Stammdaten (Nutzer 2026-12-19):**
  - F1 A Detailseite, Bearbeiten auf derselben Seite. F2 A alle Listen. F3 A Feld-Regel. F4 A Vorschlagsliste.
  - G1 A Liste nur „›“. G2 A Speichern → Details. G3 A Rückfrage. G4 A „Verwendet in“ zugeklappt.
  - 3 PRs: #199, #200, #201.
  - Entwurf (privat): https://claude.ai/artifact/U5WozX4WpqnmYah7xv7rRi
- Untertitel „Funktionen“ allgemein gehalten statt Aufzählung (wächst sonst mit jeder Funktion). Verworfen: alle vier nennen / Kurzformen.
- Gemeinsam ist nur der Ablauf (`itemPage.js`). Lesen, Füllen und Prüfen der Felder bleibt je Formular: Waffen (Kaliber-Chips, Läufe) und Optiken (Winkel mit Einheit) passen nicht in eine Feldtabelle. Die Bearbeitungs-ID je Art bleibt im `store`.
- IDs der neuen Ansicht heißen `item*`. Verworfen: `record*`, weil es mit dem Trainingsnachweis-Fenster (`btnRecordBack`, `recordModal`) kollidiert.
- Formulare werden umgehängt, nicht kopiert: Ereignisse und IDs bleiben, keine doppelten Felder.
- Ein-/Ausblenden nur für ganze Abschnitte; einzelne Felder werden ausgegraut. Einheit steht im Feld.
- Abgleich: keine automatische Entscheidung bei Backup, Datei, Vorlage oder Cloud.
- Gelten weiter:
  - Neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`. Escape = Zurück-Taste.
  - Datenkonsistenz-Test nie abschwächen.
  - Je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Kombination: Auswahlfeld Waffe ist bei 360 px weiter halb breit und kürzt lange Waffennamen (Optik/Munition jetzt ganzzeilig).
- Lange Platzhalter (Name/Bemerkung) können abgeschnitten werden.
- Am echten Handy nicht geprüft: Detailseite und Zurück-Taste mit Rückfrage, Vorschlagsliste, Feld-Anordnung, Abgleich-Dialoge, PNG-Teilen, „Wetter holen“. Cloud ist nur gegen den Emulator getestet.
- Cloud: Ältere App-Versionen gleichen nach „neuester gewinnt“ ab. Für übernommene Cloud-Stände gibt es kein Rückgängig. Kombinationen werden im Cloud-Dialog ganz ersetzt.
- Ballistik: Der Abgleich deckt nur die Höhe ab; Seite/Wind, Turm-Faktor und Chrono fehlen (Phase 4). Die Maße von VPA-2, VEP-CDR und Constantine sind genähert.
- `e2e-perf` scheitert in der Claude-Cloud-Umgebung, in der CI ist er grün. MantisX `rw`/`mr`/„Angle“ ungeprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Code-Analyse ist vollständig abgeschlossen (`docs/Code-Analyse.md`, kein ⏳/❓ mehr).
- Nutzer fragen, ob die Detailseite am Handy getestet ist und welches Thema als Nächstes kommt. Kandidaten:
  - Lange Platzhalter (Name/Bemerkung), ggf. Waffe in der Kombination ganzzeilig.
  - Ballistik Phase 4.

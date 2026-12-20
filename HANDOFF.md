# HANDOFF
- **Datum:** 2026-12-20 | **Branch/Tag:** `claude/inspiring-davinci-yb3n9n` (PR „Code-Analyse 2: Stammdaten“, Basis main nach #203) | **Status:** `stabil`

## Aktueller Stand
- **Neu (dieser PR, nur Doku):** `docs/Code-Analyse-2.md` angelegt, eine zweite Analyse zur Wartbarkeit je Bereich (Nutzer 2026-12-20, „alles A“).
  - Reihenfolge: Stammdaten → Einträge → Einstellungen/Daten/Sync → Ballistik → Sensor/Import → Grafiken.
  - Nach jedem Bereich anhalten; Nutzer entscheidet; nach jedem Abschluss die Datei aktualisieren und mergen.
  - Bereich 1 Stammdaten analysiert: gut wartbar. Befunde S1–S6, alle ⏳:
    - S1 Reste seit der Detailseite: Formular-Titel, `scrollIntoView`, unnötige `export`.
    - S2 gemeinsames Speichern, Löschen und Anmelden (`storeKey` in `registerRecordKind`, `saveMasterRecord`, Bearbeitungs-ID aus `itemPage.js`).
    - S3 kleine Sonderlösungen: Enter, Auswahl-Knöpfe, E-Mail-Prüfung, `fillSelect`, `formatPlain`, Absehen-Vorschau.
    - S4 `core/masterdata.js` aufteilen (`weapons.js`, `profiles.js`), `toNumberOrNull`/`MS_PER_FPS` nach `util`, neu `core/contact.js`.
    - S5 Formulare in eigene `views/forms/*.html`, direkt in `item.html` (rekursives `@include`).
    - S6 Neuzeichnen entwirren (Kombinationen werden 5× gezeichnet; Ballistik-Schalter aus `optics.js` lösen).
  - Offene Entscheidungen E1–E4 (Liste aufklappen, Formular-Dateien, Konzept-Karte, Reihenfolge).
  - Bereichsübergreifend festgehalten: 68 Import-Kreise in `ui/` (Ursache: `ui/editor.js` ist Router und importiert alle Ansichten); wird in Bereich 3 behandelt.
  - README: Doku-Tabelle um `docs/Code-Analyse-2.md` ergänzt.
- **#203** Einstellungen → „Funktionen“: Untertitel allgemein („Zusatzfunktionen ein- und ausschalten“).
- **#202** Enter speichert in allen Stammdaten-Formularen; Kombination: Optik/Munition ganzzeilig. Code-Analyse 1 vollständig erledigt.
- **#201** Eigene Datensatz-Seite (`views/item.html`, `ui/itemPage.js`) für 8 Stammdaten-Listen, Schützendaten und Behördenkontakte:
  - Details nur lesen, „Bearbeiten“ auf derselben Seite (Formular wird in `#itemFormHost` umgehängt), „+ Neu“ direkt im Formular.
  - Zurück: Bearbeiten → Details → Liste, mit Rückfrage bei ungespeicherten Änderungen. „Verwendet in“ zugeklappt.
- **#199/#200** Vorschlagsliste (`ui/suggest.js`) und Feld-Anordnung (`setFieldOff`, Einheit im Feld).
- Früher: #192–#197 Abgleich-Dialoge, Dialoge (`ui/modal.js`), Zurück-Taste Startseite, Kleinkram; #181–#191 Code-Analyse 1; Ballistik Phase 0–3.

## Relevante Dateien
- `docs/Code-Analyse-2.md`: neue Analyse, Abschnitt je Bereich mit Status ✅/⏳/❓/➖ und Entscheidungstabelle.
- `docs/Code-Analyse.md`: erste Analyse (abgeschlossen).
- `src/js/ui/itemPage.js`: `registerRecordKind(def)` (kind, label, newTitle, formId, find, title, facts, extra?, open, close, remove?, canRemove?, listView, header).
- `src/js/ui/master/*.js`, `src/js/ui/proof.js`: Liste, Formular, `…Facts()` je Art; `ui/master/common.js` (`createMasterRow`, `contactLinks`, `confirmRemoveMaster`).
- `src/js/core/masterdata.js`: Waffen, Läufe, Wertungsmodi, Munition sortieren, `countHits` (Aufteilung laut S4 geplant).
- `src/views/master.html` (801 Zeilen, davon ca. 600 Formulare), `src/views/item.html`, `scripts/build.mjs` (`@include` nur in `index.html`).

## Entscheidungen & verworfene Ansätze
- Code-Analyse 2 (Nutzer 2026-12-20): Reihenfolge der Bereiche wie oben; Ergebnisse in `docs/Code-Analyse-2.md` per PR; nach jedem Bereich anhalten und entscheiden lassen; Datei nach jedem Abschluss aktualisieren.
- Umbau Stammdaten (Nutzer 2026-12-19): F1–F4 A, G1–G4 A. Entwurf (privat): https://claude.ai/artifact/U5WozX4WpqnmYah7xv7rRi
  - Gemeinsam ist nur der Ablauf (`itemPage.js`); Lesen, Füllen und Prüfen der Felder bleibt je Formular (Waffen und Optiken passen nicht in eine Feldtabelle).
  - IDs der Detailseite heißen `item*`. Verworfen: `record*` (kollidiert mit dem Trainingsnachweis).
  - Formulare werden umgehängt, nicht kopiert (IDs/Ereignisse bleiben). S5 schlägt vor, sie gleich in `item.html` einzubinden.
- Ein-/Ausblenden nur für ganze Abschnitte; einzelne Felder ausgrauen. Abgleich: keine automatische Entscheidung (Backup, Datei, Vorlage, Cloud).
- Gelten weiter:
  - Neue Stammdaten-Liste = `MASTER_LISTS` + `SYNC_LIST_KINDS`. Escape = Zurück-Taste. Datenkonsistenz-Test nie abschwächen.
  - Je Thema ein PR, Merge-Commit bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- Code-Analyse 2, Stammdaten: Entscheidungen E1–E4 offen, S1–S6 nicht umgesetzt. Bereiche 2–6 noch nicht analysiert.
- Kombination: Auswahlfeld Waffe bei 360 px halb breit, lange Waffennamen werden gekürzt. Lange Platzhalter (Name/Bemerkung) können abgeschnitten werden.
- Am echten Handy nicht geprüft: Detailseite und Zurück-Taste mit Rückfrage, Vorschlagsliste, Feld-Anordnung, Abgleich-Dialoge, PNG-Teilen, „Wetter holen“. Cloud nur gegen den Emulator getestet.
- Cloud: Ältere App-Versionen gleichen nach „neuester gewinnt“ ab; kein Rückgängig für übernommene Cloud-Stände; Kombinationen werden im Cloud-Dialog ganz ersetzt.
- Ballistik: Abgleich nur für die Höhe; Seite/Wind, Turm-Faktor und Chrono fehlen (Phase 4). Maße von VPA-2, VEP-CDR und Constantine genähert.
- `e2e-perf` scheitert in der Claude-Cloud-Umgebung (in der CI grün). MantisX `rw`/`mr`/„Angle“ ungeprüft.
- Unverändert offen: Treffer-Tab-Wertungs-Chip, Stil-Standard Teil 2, Wiederherstellungs-Link, Datensätze ≥ 700.000 Zeichen nur lokal, CI-Pin `ubuntu-24.04`.

## Nächster Schritt
- Nutzer entscheidet E1–E4 in `docs/Code-Analyse-2.md` (Abschnitt 1, „Entscheidungen“).
- Danach Stammdaten-Pakete je als eigener PR in der gewählten Reihenfolge (Empfehlung S1 → S4 → S3 → S2 + S6 → S5); nach jedem PR `docs/Code-Analyse-2.md` aktualisieren.
- Wenn die Stammdaten erledigt sind: Bereich 2 Einträge analysieren.

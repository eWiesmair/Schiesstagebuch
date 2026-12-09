# HANDOFF
- **Datum:** 2026-12-09 | **Branch/Tag:** `ccr-963d9c67-0pi89j` (PR „Tagebuch: Siegerehrung nach den Bewerben des Tages“) | **Status:** `stabil`

## Aktueller Stand
- **Neu – Tagebuch-Sortierung am selben Tag:** Siegerehrung zählt als zuletzt (nach den Bewerben), dann Titel natürlich sortiert (`Intl.Collator` numeric), dann `updatedAt` – alles in Datumsrichtung (neu → alt: Siegerehrung oben, „Runde 4“ über „Runde 3“; alt → neu umgekehrt). Wert-Sortierungen bei Gleichstand nach Datum.
- **Tagebuch-Karte (#81, #84):** Zeile 2 = Bewerbs-/Cupname bzw. beim Training (und Bewerb ohne Name) Disziplin „Wertung · Distanz“; Zeile 3 = Waffe · Distanz (nur benannte Bewerbe) · MantisX · Schießstand, keine Wertung. Art nur bei Bewerb/Siegerehrung gold. Platzierung „3 / 17“ ohne Punkt (#80, auch Grafik).
- **Zurück-Taste (Android-Navigationsleiste/Browser):** schließt zuerst offenen Dialog (Bestätigung, Vollbild, PNG, Nach-dem-Speichern, Nachweis-Vorschau, Nachweis-Optionen), sonst vorherige Ansicht; erst auf der Startseite verlässt sie die App (kein Verlaufseintrag hinter `home`).
- Umsetzung: jede Ansicht ein Eintrag im Browser-Verlauf (`history.pushState`, Zustand `{ stbNav: [...Ansichten], stbLoad }`). Wechsel zu einer Ansicht, die schon im Verlauf liegt (Logo → Startseite, Eintrag nach Bearbeiten/Speichern), springt per `history.go(-n)` zurück statt neu aufzulegen.
- Editor aus „Bearbeiten“ (Eintrag-Ansicht): Zurück ohne Änderungen → Eintrag; mit Änderungen → Rückfrage wie Zurück-Knopf im Editor (`returnFromEditorToEntry`).
- Gelöschter Eintrag im Verlauf wird übersprungen; Verlaufseinträge aus der Zeit vor einem Neuladen ebenfalls (`history.back()`).
- Startseite (vorheriger PR #85): Kennzahlen + Trend, Kacheln, „Zuletzt“, Gruppen Auswerten/Verwalten, Abzeichen „⚠ Backup“/Frist.
- Verifiziert lokal: Lint, 370 Unit-Tests, 102 E2E (Desktop + Pixel 7). Nicht auf echtem Android-Gerät getestet (nur Playwright `page.goBack()`).

## Relevante Dateien
- `src/js/core/entry.js`: `summarizeEntry` (Titel `name || discipline || weapon`, `highlight`), `compareEntriesByDate({date, ceremony, title, updatedAt}, …, ascending)`; `src/js/ui/logbook.js`: `dateKey` (ceremony über `getSessionType`), Map `cards`. Tests: `tests/entry.test.js`, `e2e/sessionTypes.spec.js` (Runde 3/4 + Siegerehrung).
- `src/js/core/navStack.js`: `planNavigation(stack, view)` → `none` | `back` (steps) | `push`.
- `src/js/ui/navHistory.js`: Verlaufsstapel, `initNavHistory`, `recordView` (von `switchView`), `bindNavHistory` (popstate, `undo()` stellt Eintrag wieder her), Zähler `ignorePops` für eigene `history.go()`.
- `src/js/ui/backButton.js`: `bindBackButton` – Dialoge schließen (Reihenfolge `OVERLAYS`), Editor-aus-Eintrag-Sonderfall, sonst `switchView(to, { fromHistory: true })`.
- `src/js/ui/editor.js`: `switchView(view, { fromHistory })` ruft `recordView`.
- `src/js/main.js`: `initNavHistory('home')` + `bindBackButton()` nach erstem `switchView('home')`.
- Tests: `tests/navStack.test.js`, `e2e/navigation.spec.js`. Doku: README (Navigation).

## Entscheidungen & verworfene Ansätze
- Tagebuch: am selben Tag Siegerehrung nach den Bewerben (sie folgt zeitlich den Runden), dann sichtbarer Titel statt Bearbeitungszeit; Startseite „Zuletzt“ weiter nach `store.sessions` (Datum + `updatedAt`). Karte: Zeile 2 = was geschossen wurde, Wertung nie in Zeile 3. Verworfen: Art bei allen Einträgen gold (#79).
- Ein Verlaufseintrag je Ansicht, nur bei Klick erzeugt (Chrome überspringt per `pushState` ohne Nutzeraktion erzeugte Einträge beim Zurück).
- Verworfen: einzelner „Wächter“-Eintrag, der im `popstate` neu gepusht wird (ohne Nutzeraktion → von Chrome übersprungen, App würde trotzdem schließen; zudem doppeltes Zurück zum Verlassen nötig).
- Dialoge erzeugen keinen eigenen Verlaufseintrag; Zurück schließt sie und springt per `history.go(+1)` wieder vor. Folge: Dialog auf der Startseite → Zurück verlässt die App.
- Inline-Formulare (Stammdaten, Behörden) und Filter-Panel werden von Zurück nicht gesondert geschlossen.
- Bisherige gelten: Startseite Entwurf B + „Zuletzt“; Backup-Hinweis nur als Abzeichen; „Zuletzt“ nach `store.sessions`; eigenes Firebase-Projekt je Nutzer, Verschlüsselung Pflicht, neuerer Stand gewinnt; E2E braucht `npm run build`; `dist/` nicht committen; je Thema ein PR; Merge-Commit nur bei grüner CI; HANDOFF als letzter PR-Commit.
- Verworfen (unverändert): eigener SQL-Server, gemeinsames Firebase-Projekt, optionale Verschlüsselung, ganze DB als ein Dokument, Google Drive/Tabellen, Home Assistant, Direkt-Sync/CSV-Export, feste Navigationsleiste unten.

## Offene Punkte & bekannte Bugs
- Zurück-Taste nicht auf echtem Android (installierte PWA) geprüft; Dialog auf der Startseite + Zurück schließt die App.
- Startseite nur mit Testdaten geprüft; Tagebuch-Sortierung/Karte nur per Tests bzw. Testdaten-Screenshot geprüft.
- Siegerehrung: keine Munition wählbar; nicht mit Cup-Runden verknüpft.
- Auto-Abgleich noch nicht mit dem echten Projekt des Nutzers getestet (nur Emulator); voller Abgleich liest alle Cloud-Dokumente (kein `serverTime`-Lesezeiger).
- Kein Status-Symbol im App-Kopf; Abgleich zählt nicht als Backup; ungespeicherter Editor-Entwurf beim Hintergrund-Abgleich nicht gesondert behandelt.
- Namensgleiche Stammdaten mit verschiedener ID nur gemeldet. Stufe C offen: Geräte-Link/QR, Sync-Passwort ändern, Cloud-Daten löschen, Kontowechsel-Schutz.
- Datensätze > 700.000 Zeichen (verschlüsselt) werden nicht hochgeladen.
- Papierkorb: kein „Rückgängig“; Schnappschuss vor Import fehlt. MantisX: CSV-Import fehlt.
- Unverändert offen: Training ohne Ablauf zeigt Notiz-Kasten ohne Notizfeld; Nachweis lange Namen; Fallscheiben ohne Zeitnahme; `normalizeAwardResult` liest „1.200“ als 1,2; Import-Duplikate bei Munition; 2× „Speichern“ in Android-Chrome; Escape schließt Schießstand-Formular nicht; E2E ohne Offline (Service Worker), Teilen-Menü, IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: Zurück-Taste auf dem Android-Handy (installierte App) testen: Bereiche, Eintrag, Bearbeiten, Dialoge, Startseite → App schließt.
- Danach: Status-Symbol im App-Kopf (`ui/cloudSync.js`, `sync.pending`), Lesezeiger über `serverTime` in `listRecords`, Abgleich als Backup werten.

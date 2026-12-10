# HANDOFF
- **Datum:** 2026-12-10 | **Branch/Tag:** `claude/sweet-cannon-0ymlw4` (PR „Tastenfeld: kein X bei Wertung +1, flachere Tasten“, Basis main nach #113) | **Status:** `stabil`

## Aktueller Stand
- **Tastenfeld** (dieser PR): Scheibe mit Wertung Innenzone „plus“ (höchster Ring + 1, z. B. 1–11/1–12) → keine X-Taste, X auch per Tastatur gesperrt (`offersX(state)`, `getRingTokens(ringMax, withX)`; `getKeypadTokens` filtert `handleHitInput`). Bei „x“ und Scheiben ohne Innenzone bleibt X. Tasten Zurück/Löschen/Nächste Runde flacher (`py-1.5`, `whitespace-nowrap`, Spalten 1fr 1fr 1.4fr): 30 px statt 46 px auf Pixel 7 (Text brach vorher um), bei 360 px Breite geprüft.
- **Stammdaten alphanumerisch sortiert** (#113): Vereine, Stände, Wertungsmodi, Scheiben, Waffen je Waffenart, Munition je Kaliber; Zahlen natürlich („P2“ vor „P10“), Groß-/Kleinschreibung egal. Ebenso Auswahl Stand/Wertungsmodus im Setup, Scheiben-Auswahl im Wertungsmodus-Formular, Vereine im Trainingsnachweis. Gruppenreihenfolge unverändert (Waffenart wie `WEAPON_TYPES`, Kaliber wie bisher).
- **CI:** Test-Job läuft fest auf `ubuntu-24.04` (auf Ubuntu 26.04 scheitert `playwright install --with-deps`). Deploy-Job unverändert.
- **Umbau „Scheiben über Stammdaten“ abgeschlossen** (#110, #111).
- **Stammdaten → Scheiben** (`core/targets.js`, `ui/master/targets.js`): Maße (höchster Ring, Ø, Ringbreite, Ø Innenzone, Spiegel, Kaliber), Name Innenzone, Kürzel, Wertung Innenzone „x“/„plus“ → `ringMax`; ohne Maße nur `ringMax`. Bild aus Maßen. 8 Vorlagen. Meta `targets`, Sync-Art `target`, Backup, Teilen. Löschen gesperrt, solange ein Wertungsmodus die Scheibe nutzt; Ändern aktualisiert die offene Aktivität mit dieser Scheibe.
- **Wertungsmodus** (Ringwertung): Auswahl `targetId` mit Bild + Hinweis (statt Präzision/Duell/LP-Knöpfe). Liste: „Ringe/Punkte • Zielscheibe • <Scheibe>“ bzw. „Scheibe fehlt“.
- **Aktivität:** speichert Kopie `target` (nur Ringwertung, sonst `null`); `ringMax` = `target.ringMax`; Treffer über dem Höchstwert entfallen (`dropAboveRingMax` in `cloneSessionToEditor`); `targetFace` nur noch abgeleitetes Symbol (`iconFaceForTarget`); X-Bezeichnung aus `target.innerLabel` (`getXLabel`).
- **Setup:** Feld „Höchstwert“ und „Wertung der Scheibe“ entfernt; Anzeige `#sessionTargetInfo` (Bild, „Scheibe: …“, Wertung, Ø, Höchstwert).
- **Trefferbild:** jede Scheibe mit Maßen (`getPlotFace` = `getTargetGeometry(state.target)`), Innenzone-Eintrag `face.innerToken` („X“ oder Zahl), ohne Innenzone zählt die Mitte den höchsten Ring; Grenzfall = 1/10 Ringbreite, max. 2 mm.
- **Treffer-Link** `scheibe=<Kürzel>` (Aliase praezision/precision/p, duell/duel/d, lp/luftpistole/lupi; sonst Kürzel wie Stammdaten), `max` wählt unter Scheiben gleichen Kürzels (`findTargetForLink`). Import: ohne Treffer Wechsel auf passende Scheibe (Wertungsmodus mit dieser Scheibe, sonst direkt); mit Treffern bleibt sie (Hinweis). Unbekanntes Kürzel → Toast, Scheibe der Aktivität.
- **KI-Auftrag** aus Stammdaten: je Kürzel Aufbau, Radien, Grenzfall, Wertungen (`max=`); Scheiben ohne Maße fehlen.
- **Migration (ohne Schreiben):** Profile ohne `targetId` → `legacyProfileTargetId` (precision/duel/lp → `tg_*_x`/`tg_lp_mitte`, sonst `tg_rings_10`); Aktivitäten ohne `target` → `legacySessionTarget(Art, Höchstwert)`, Sonderwerte → Standard der Art (Nutzer: dürfen entfallen), Wild 0–N → „Ringe 0–N“ ohne Maße. `SUMMARY_VERSION` 2 (Kennzahlen neu berechnet).
- Verifiziert lokal (nach Merge von main): Lint, 435 Unit-Tests, Build, 136 E2E (desktop + pixel7); Screenshot Tastenfeld 1–11 (Pixel 7, 360 px) geprüft.

## Relevante Dateien
- `src/js/core/scoring.js` (`offersX`, `getRingTokens(ringMax, withX)`), `src/js/ui/hits.js` (`getKeypadTokens`, `renderKeypadUI`), `src/views/editor.html` (Tasten `#btnKey*`). Tests: `tests/scoring.test.js`, `e2e/master.spec.js` (LP 1–12: kein X, 14 Tasten, Taste „x“ ohne Wirkung).
- `src/js/core/format.js`: neu `compareAlphanumeric`, `sortByName` (Kopie, sortiert). Genutzt in `sanitizeWeaponList`/`sanitizeRangeList`/`sanitizeClubList`, `groupWeaponsByType`, `sortAmmo` (Name), `ui/master/*.js`, `ui/editor.js`, `ui/record.js`. Tests: `tests/format|masterdata.test.js`, E2E `e2e/master.spec.js` (Sortierung).
- `src/js/core/targets.js`: Vorlagen, `sanitizeTarget`, `getTargetGeometry` (+ `ringMax`, `innerToken`), neu `legacyProfileTargetId`, `legacySessionTarget`, `resolveSessionTarget`, `iconFaceForTarget`, `getInnerLabel`, `findTargetForLink`.
- `src/js/core/model.js` (`cloneSessionToEditor`: `target`, `ringMax`, `dropAboveRingMax`), `core/scoring.js` (`getXLabel`; `normalizeTargetFace`/`getTargetFace` entfernt), `core/constants.js` (`TARGET_FACES`, `RING_MAX_PRESETS` entfernt), `core/session.js` (`SUMMARY_VERSION` 2).
- `src/js/core/masterdata.js`: Profil `targetId`, `getProfileTarget`, `findProfileForState` (Schlüssel mit Scheiben-ID, alte Einträge abgeleitet), `describeProfile(p, targets)`, `ringMaxForProfile(st, p, targets)`, `applyProfileToState(st, p, targets)` – Aufrufer übergeben `store.targets`.
- `src/js/core/shotPlot.js`: `PLOT_FACES`, `getPlotRingMax`, `getPlotScorings`, `getInnerToken`, `isPlotFaceId` entfernt; `scoreShot(face, x, y, kal)`.
- `src/js/core/shotLink.js`: `normalizeLinkCode`, `parseShotLink` → `code`, `buildShotLink({ code })`, `buildPhotoInstructions(url, targets)`.
- UI: `ui/master/profiles.js` + `views/master.html` (`#profileFormTarget*`), `ui/discipline.js` (`renderSessionTarget`; `applyRingMax`/`renderPlotScoring` entfernt), `views/editor.html` (`#sessionTargetInfo`), `ui/events.js`, `ui/editor.js`, `ui/shotPlot.js` (`setTargetForLink`, `prepareStateForImport(code, ringMax)`), `ui/targetSvg.js` (`renderTargetPreview` hierher verschoben), `ui/master/targets.js`, `core/canvas/plot.js` (Info „Scheibe <Name>“).
- `.github/workflows/ci.yml`: `test` auf `runs-on: ubuntu-24.04` (Grund im Kommentar).
- Tests: `tests/targets|masterdata|shotPlot|plates.test.js`, `e2e/master|shotPlot|plates|logbook.spec.js`. Doku: README, `docs/Scheibenfoto-KI.md`.

## Entscheidungen & verworfene Ansätze
- Bereits gespeicherte X-Treffer in einer Aktivität mit Wertung „plus“ bleiben stehen (Anzeige/Wertung unverändert), nur neue Eingabe ohne X.
- **Sortierung nur in der Anzeige** für Wertungsmodi und Scheiben: gespeicherte Reihenfolge bleibt, weil `scoringProfiles[0]` Standard-Wertungsmodus neuer Aktivitäten und `targets[0]` Vorauswahl im Formular ist. Waffen/Stände/Vereine waren schon gespeichert sortiert, jetzt mit natürlichem Vergleich.
- Kaliber-Gruppen nicht numerisch sortiert (normalisiert „765“ für 7,65 würde ans Ende rutschen).
- **Je Wertung eine Scheibe** (z. B. „Präzision 1–10 + X“ und „Präzision 1–11“); Höchstwert nie mehr pro Aktivität einstellbar.
- **Aktivität speichert Kopie der Scheibe** (nicht nur ID): gespeicherte Einträge bleiben bei Stammdaten-Änderung/Löschung gleich; nur die offene Aktivität übernimmt Änderungen.
- Alte Daten werden beim Lesen abgeleitet, nicht in der DB umgeschrieben (Einträge erhalten `target` beim nächsten Speichern).
- `targetType` (Icon Zielscheibe/Wild/IPSC/Fallscheibe) bleibt Teil des Wertungsmodus; Scheibe unabhängig davon.
- KI erkennt nur die Scheibe (Kürzel), nicht die Wertung. Foto → Claude-/Gemini-App → Link → App; verworfen: API, MCP-Posteingang, OpenCV.js.
- Bisherige gelten: `SUMMARY_VERSION` bei Kennzahl-Änderung erhöhen; neue Stores → `DB_VERSION` + Migration; `store.sessions` nie in place ändern; IndexedDB nur über `core/db.js`; je Thema ein PR, Merge-Commit nur bei grüner CI; `dist/` nicht committen.

## Offene Punkte & bekannte Bugs
- CI-Pin `ubuntu-24.04` wieder lösen, sobald Playwright Ubuntu 26.04 unterstützt (Playwright-Update, dann `ubuntu-latest` testen).
- **LP-Maße nicht nachgemessen** (Spiegel Ø 30 mm, 1er Ø 120 mm erwartet) → Vorlage bzw. eigene Scheibe in Stammdaten anpassen.
- Bei Wertung „plus“ (1–11/1–12) zählt die X-Statistik die Zahl 11/12 nicht als Innenzehner.
- Alte Einträge ohne `scoringProfileId` mit anderer Wild-Wertung als 0–10 finden keinen Wertungsmodus (Anzeige technische Beschreibung).
- Profil-Formular aktualisiert die Scheiben-Auswahl nicht live, wenn währenddessen eine Scheibe angelegt wird (beim nächsten Öffnen ok).
- Echter Praxistest fehlt: Genauigkeit Claude/Gemini, Scheibenerkennung, Link-Öffnen in der Android-App.
- Unverändert offen: Journal-Beobachter lesen alle Zeilen; Migration/Lesezeiger nicht auf echtem Handy geprüft; „Sync-Passwort vergessen“ nur manuell; Stufe C Cloud; Datensätze > 700.000 Zeichen; Papierkorb ohne „Rückgängig“; MantisX-CSV-Import; 320-px-Displays; Fallscheiben ohne Zeitnahme; E2E ohne Offline/Teilen/IPSC-Tastenfeld.

## Nächster Schritt
- Nutzer: App aktualisieren, Wertungsmodi prüfen (Scheibe je Modus, z. B. eigener Modus „LP 1–12“), KI-Auftrag neu kopieren, LP-Scheibe nachmessen, je Scheibe ein Foto testen.
- Danach optional: X-Zählung bei Wertung „plus“, Treffpunkt-Verlauf in der Analyse.

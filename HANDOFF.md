# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-2b46b6e2-csahh2` (PR #24 offen, `main` = `8d051e2`) | **Status:** `in Arbeit`

## Aktueller Stand
- PR #24 „Aufräumen, Oberflächentests und Aufteilung großer Dateien“: 6 Commits, keine Funktionsänderung; CI auf GitHub grün (inkl. Playwright-Install und E2E).
- Lokal verifiziert: Lint, 146 Unit-Tests, `npm run check`, 28 E2E-Tests (14 × Desktop-Chrome + Pixel 7) grün.
- PNGs (Ringe, Bewerb, Bewerbsbericht, IPSC) vor/nach Umbau bytegleich (Playwright-Skript mit fester Uhrzeit, SHA-256 der Downloads).
- Mutationsprobe: kaputte Tastatur-Eingabe bzw. fehlende Bindung „Schießstand speichern“ → E2E-Tests schlagen fehl.
- App-Version im Build nach #24: `b22711027bbd` (vorher `834fb4464afc`; Änderung nur durch `byId`-Umbau im JS).
- Funktionsstand der App unverändert gegenüber PR #22/#23 (PNG-Dialog Speichern | Ansehen, Zoom als `blob:`, SW network-first).

## Relevante Dateien
- `e2e/helpers.js`: Fixture `page` (öffnet `file://…/Schiesstagebuch.html`, sammelt Konsolenfehler → Test schlägt fehl), `captureHits`, `saveSession`, `expectPngDownload`.
- `e2e/session.spec.js`, `export.spec.js`, `master.spec.js`, `backup.spec.js`: Oberflächentests.
- `playwright.config.js`: Projekte `desktop`, `pixel7`; `vitest.config.js`: Vitest nur `tests/**`.
- `package.json`: `test:e2e`, `@playwright/test` exakt `1.63.0` (passt zum vorinstallierten Chromium der Sitzung).
- `.github/workflows/ci.yml`: `push` nur `main`; zusätzlich `npx playwright install --with-deps chromium`, `npm run test:e2e`, Bericht-Upload bei Fehler.
- `src/js/core/canvas.js`: nur `renderCanvasTo` + Re-Exporte; Bausteine in `core/canvas/` (shapes, icons, header, grid, report).
- `src/js/ui/master.js`: Ansicht, `gotoMaster`, `bindMasterEvents`; Bereiche in `ui/master/` (common, weapons, ranges, profiles, je `bind*Events`); Munition-Bindungen in `ui/ammo.js` (`bindAmmoFormEvents`).
- `src/index.html`: Gerüst + `<!-- @include views/….html -->`; Ansichten in `src/views/` (home, editor, logbook, entry, stats, master, backup, dialogs).
- `scripts/build.mjs`: `loadTemplate()` löst Includes auf (eigene Zeile, Fehler bei Rest-`@include`); `tailwind.config.js` liest `src/views/**`.
- `src/js/ui/dom.js`: `byId()`; ersetzt alle `document.getElementById` in `ui/`.
- `tests/build.test.js`: neuer Test „jede Ansicht genau einmal eingebunden“.
- `README.md`: Entwicklung (E2E), Struktur (canvas/, master/, views/, e2e/).

## Entscheidungen & verworfene Ansätze
- E2E gegen gebaute Datei per `file://` (kein Testserver nötig); Service Worker dadurch nicht abgedeckt.
- Umbauten rein verschiebend; Nachweis über bytegleiche PNGs bzw. bytegleiche `Schiesstagebuch.html` (Views-Split).
- Leerzeilen in `src/index.html` um Includes bewusst belassen (Ausgabe bytegleich).
- Ein PR für alle Themen (nur ein Push-Branch erlaubt), je Thema ein Commit.
- Verworfen: Tailwind 3 → 4 (kein Nutzen, große Umstellung); Generierte `Schiesstagebuch.html` aus Repo entfernen (wird von GitHub Pages + als Download gebraucht).
- Merges per Merge-Commit; Commits/Pushes nur auf ausdrückliche Anweisung.

## Offene Punkte & bekannte Bugs
- Remote-Branches `ccr-493880ff-tdm5lm`, `ccr-f6156fba-xxupsn`, `claude/repo-review-kwkoxg` vollständig gemergt, aber nicht gelöscht (Push-Delete 403, API-Delete aus Sitzung blockiert) → Nutzer löscht manuell.
- GitHub-Einstellung „Automatically delete head branches“ aus → Nutzer einschalten.
- Lokaler Branch `main` veraltet (nur `origin/main` aktuell).
- Unverändert offen: 2× „Speichern“ nacheinander in Android-Chrome nicht explizit bestätigt; abgelehnter Mehrfach-Download sperrt Tab bis Neuladen; Großansicht kurz `data:` vor fertigem PNG; iPhone/In-App-Browser unverifiziert.
- Alte Einträge mit Kaliber im Waffennamen getrennt in Analyse/Filter; Escape schließt Schießstand-Formular nicht; Uhrzeitfelder folgen Systemsprache.
- E2E deckt nicht ab: Service Worker/Offline, JSON-Import, Direkt-Synchronisierung (Datei), IPSC-Treffereingabe per Tastenfeld.

## Nächster Schritt
- Nutzer mergt PR #24 (CI grün); danach Branches löschen und neues Thema nach Nutzerwunsch.

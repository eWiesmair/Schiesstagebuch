# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `ccr-2b46b6e2-csahh2` (PR #24–#26 gemergt) | **Status:** `stabil`

## Aktueller Stand
- GitHub Pages wird per GitHub Actions veröffentlicht (Source: „GitHub Actions“); erste Veröffentlichung von `17a43c3` laut API erfolgreich.
- Live-Inhalt aus Sitzung nicht abrufbar (Proxy blockt `github.io` und Artefakt-Download); erwartete App-Version `b22711027bbd` (Build aus identischem Quellstand), Bestätigung durch Nutzer offen.
- `npm run build` → `dist/` (Schiesstagebuch.html Single-File, sw.js, Inhalt von `public/`); `dist/` nicht im Repo.
- Lokal verifiziert: Lint, 147 Unit-Tests, 28 E2E-Tests (Desktop + Pixel 7); `dist/` per HTTP: Weiterleitung, SW aktiv, offline lauffähig.
- Repo: nur Branch `main` auf GitHub; „Automatically delete head branches“ an; „Allow auto-merge“ aus.
- Claude mergt eigene PRs direkt per API (`PUT pulls/N/merge`, Merge-Commit) nach grüner CI; erprobt mit PR #26.
- App-Funktionen unverändert seit PR #22 (PNG-Dialog Speichern | Ansehen, Zoom als `blob:`, SW network-first).

## Relevante Dateien
- `.github/workflows/ci.yml`: Job `test` (Lint, Unit, Playwright inkl. Build; auf `main` Upload `dist/` via `upload-pages-artifact@v5`), Job `deploy` (`deploy-pages@v5`, nur `main`); Abbruch alter Läufe nur außerhalb `main`.
- `scripts/build.mjs`: `loadTemplate` (Includes aus `src/views/`), `buildHtml`, `buildVersion`, `buildServiceWorker`, `buildAll` (im Speicher, für Tests); Hauptlauf schreibt `dist/`.
- `public/`: `index.html` (Weiterleitung), `manifest.webmanifest`, `icons/`.
- `src/index.html` + `src/views/*.html`; `src/sw.template.js`.
- `src/js/core/canvas.js` + `core/canvas/` (shapes, icons, header, grid, report).
- `src/js/ui/master.js` + `ui/master/` (common, weapons, ranges, profiles); `ui/ammo.js` (`bindAmmoFormEvents`); `ui/dom.js` (`byId`).
- `tests/build.test.js`: baut via `buildAll`; prüft Offline-Einbettung, SW-Version, SW-Dateien in `public/`, Includes.
- `e2e/*.spec.js`, `e2e/helpers.js` (öffnet `dist/Schiesstagebuch.html` per `file://`, Konsolenfehler → Testfehler); `package.json`: `pretest:e2e` baut.
- `CLAUDE.md`: Abschnitt „Git & Pull Requests“ (Claude mergt eigene PRs selbst nach grüner CI, kein Auto-Merge).

## Entscheidungen & verworfene Ansätze
- Build-Ergebnis nicht mehr committen (Pages via Actions); Single-File-App bleibt (SW cacht eine Datei, lokale Nutzung möglich).
- Installierte App = `Schiesstagebuch.html` der GitHub-Seite; lokale Datei auf dem Handy nicht nötig (vorher JSON-Backup → Import, getrennte Datenbanken).
- Umbauten rein verschiebend, Nachweis über bytegleiche PNGs/HTML.
- Verworfen: Tailwind 3 → 4; JS/CSS in Einzeldateien aufteilen.
- Je Thema ein PR, Merge-Commit; Commits/Pushes nur auf Anweisung.
- Verworfen: Auto-Merge (ohne Pflicht-Checks würde GitHub sofort mergen; vom Nutzer deaktiviert).

## Offene Punkte & bekannte Bugs
- Keine Pflicht-Checks auf `main` (kein Ruleset): grüne CI vor dem Merge prüft Claude selbst.
- App-Version der Live-Seite vom Nutzer zu bestätigen.
- Unverändert offen: 2× „Speichern“ nacheinander in Android-Chrome nicht explizit bestätigt; abgelehnter Mehrfach-Download sperrt Tab bis Neuladen; Großansicht kurz `data:` vor fertigem PNG; iPhone/In-App-Browser unverifiziert.
- Alte Einträge mit Kaliber im Waffennamen getrennt in Analyse/Filter; Escape schließt Schießstand-Formular nicht; Uhrzeitfelder folgen Systemsprache.
- E2E deckt nicht ab: Service Worker/Offline (nur manuell geprüft), JSON-Import, Direkt-Synchronisierung, IPSC-Tastenfeld.

## Nächster Schritt
- Neues Thema nach Nutzerwunsch (PR → grüne CI → Claude mergt).

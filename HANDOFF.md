# HANDOFF
- **Datum:** 2026-12-08 | **Branch/Tag:** `main` = `c21575c` (PR #24–#27 gemergt; Arbeits-Branch `ccr-2b46b6e2-csahh2` lokal = `main`, remote gelöscht) | **Status:** `stabil`

## Aktueller Stand
- GitHub Pages wird per GitHub Actions veröffentlicht (Source: „GitHub Actions“); Veröffentlichungen von `17a43c3` und `bbe4186` erfolgreich; Lauf für `c21575c` (nur Doku) bei Übergabe gestartet.
- Live-Inhalt aus Sitzung nicht abrufbar (Proxy blockt `github.io` und Artefakt-Download); erwartete App-Version `b22711027bbd`, Bestätigung durch Nutzer offen.
- `npm run build` → `dist/` (Schiesstagebuch.html Single-File, sw.js, Inhalt von `public/`); `dist/` nicht im Repo.
- Verifiziert: Lint, 147 Unit-Tests, 28 E2E-Tests (Desktop + Pixel 7) lokal und in CI; `dist/` per HTTP: Weiterleitung, SW aktiv, offline lauffähig.
- Repo: nur Branch `main`; „Automatically delete head branches“ an; „Allow auto-merge“ aus; kein Ruleset/keine Pflicht-Checks.
- Claude mergt eigene PRs direkt per API (`PUT pulls/N/merge`, Merge-Commit) nach grüner CI ohne Konflikte; erprobt mit PR #26 und #27.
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
- `CLAUDE.md`: Abschnitt „Git & Pull Requests“ (je Thema ein PR, Merge-Commit, Claude mergt selbst nach grüner CI, kein Auto-Merge, `dist/` nicht committen).

## Entscheidungen & verworfene Ansätze
- Build-Ergebnis nicht committen (Pages via Actions); Single-File-App bleibt (SW cacht eine Datei, lokale Nutzung möglich).
- Installierte App = `Schiesstagebuch.html` der GitHub-Seite; lokale Datei auf dem Handy nicht nötig (vorher JSON-Backup → Import, getrennte Datenbanken).
- Umbauten rein verschiebend, Nachweis über bytegleiche PNGs/HTML.
- Je Thema ein PR, Merge-Commit; Commits/Pushes nur auf Anweisung.
- Verworfen: Auto-Merge (ohne Pflicht-Checks würde GitHub sofort mergen; vom Nutzer deaktiviert); Tailwind 3 → 4; JS/CSS in Einzeldateien aufteilen.
- Remote-Branches/Branch-Löschen per Push oder API aus Sitzung nicht möglich (403 bzw. blockiert) → erledigt GitHub automatisch nach Merge.

## Offene Punkte & bekannte Bugs
- App-Version der Live-Seite vom Nutzer zu bestätigen.
- Stop-Hook meldet nach Merge „unpushed commit“, obwohl Branch = `origin/main` (vergleicht mit gelöschtem Remote-Branch) → ignorieren, nicht pushen.
- Unverändert offen: 2× „Speichern“ nacheinander in Android-Chrome nicht explizit bestätigt; abgelehnter Mehrfach-Download sperrt Tab bis Neuladen; Großansicht kurz `data:` vor fertigem PNG; iPhone/In-App-Browser unverifiziert.
- Alte Einträge mit Kaliber im Waffennamen getrennt in Analyse/Filter; Escape schließt Schießstand-Formular nicht; Uhrzeitfelder folgen Systemsprache.
- E2E deckt nicht ab: Service Worker/Offline (nur manuell geprüft), JSON-Import, Direkt-Synchronisierung, IPSC-Tastenfeld.

## Nächster Schritt
- Neues Thema nach Nutzerwunsch: Branch `ccr-2b46b6e2-csahh2` von `origin/main`, PR → grüne CI → Claude mergt.
